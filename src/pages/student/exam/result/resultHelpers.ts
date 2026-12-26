import {
    QuestionType,
    SkillArea,
    type AttemptDetail,
    type QuestionOption,
    type QuestionResultDetail,
    type WritingCorrectionItem,
} from '@/types/test.types'
import { getQuestionTypeLabel } from '@/utils/exam.helpers'

export type ResultSkill = 'reading' | 'listening' | 'writing' | 'speaking'

export type ObjectiveStatus = 'correct' | 'incorrect' | 'unanswered'

export interface ObjectiveSummary {
    total: number
    correct: number
    incorrect: number
    unanswered: number
    accuracyPct: number
}

export interface QuestionTypeStat {
    questionType: QuestionType
    label: string
    total: number
    correct: number
    incorrect: number
    unanswered: number
    accuracyPct: number
    isWeakest: boolean
}

export interface BandDisplay {
    value: number | null
    source: 'official' | 'ai' | 'none'
    label: string
}

export interface RubricCriterionEntry {
    key: string
    shortCode: string
    label: string
    score: number
    aiScore: number | null
    teacherScore: number | null
    shortFeedback: string | null
}

const WRITING_TYPES = new Set<QuestionType>([
    QuestionType.WRITING_TASK_1,
    QuestionType.WRITING_TASK_2,
])

const SPEAKING_TYPES = new Set<QuestionType>([
    QuestionType.SPEAKING_PART_1,
    QuestionType.SPEAKING_PART_2,
    QuestionType.SPEAKING_PART_3,
])

export function getSkillDisplayLabel(skill: ResultSkill | string): string {
    switch (skill) {
        case 'reading':
            return 'Reading'
        case 'listening':
            return 'Listening'
        case 'writing':
            return 'Writing'
        case 'speaking':
            return 'Speaking'
        case 'mixed':
            return 'Tổng hợp'
        default:
            return String(skill || 'Bài thi')
    }
}

export function detectQuestionSkill(detail: QuestionResultDetail): ResultSkill {
    if (
        detail.skillArea === SkillArea.READING ||
        detail.skillArea === SkillArea.LISTENING ||
        detail.skillArea === SkillArea.WRITING ||
        detail.skillArea === SkillArea.SPEAKING
    ) {
        return detail.skillArea
    }

    if (WRITING_TYPES.has(detail.questionType)) {
        return 'writing'
    }
    if (SPEAKING_TYPES.has(detail.questionType)) {
        return 'speaking'
    }

    const combinedLabel =
        `${detail.sectionName ?? ''} ${detail.partName ?? ''}`.toLowerCase()
    if (combinedLabel.includes('listening')) return 'listening'
    if (combinedLabel.includes('writing')) return 'writing'
    if (combinedLabel.includes('speaking')) return 'speaking'
    if (combinedLabel.includes('reading')) return 'reading'

    if (detail.audioUrl || detail.passageAudioUrl) {
        return 'listening'
    }

    return 'reading'
}

export function groupDetailsBySkill(
    details: QuestionResultDetail[]
): Record<ResultSkill, QuestionResultDetail[]> {
    const groups: Record<ResultSkill, QuestionResultDetail[]> = {
        reading: [],
        listening: [],
        writing: [],
        speaking: [],
    }
    for (const detail of details) {
        const skill = detectQuestionSkill(detail)
        groups[skill].push(detail)
    }
    return groups
}

export function formatDuration(seconds: number | null | undefined): string {
    if (seconds == null || !Number.isFinite(seconds) || seconds < 0) {
        return '--'
    }
    const totalSecs = Math.round(seconds)
    const hours = Math.floor(totalSecs / 3600)
    const mins = Math.floor((totalSecs % 3600) / 60)
    const secs = totalSecs % 60

    if (hours > 0) {
        return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatSubmittedDate(iso: string | null | undefined): string {
    if (!iso) return '--'
    const parsed = new Date(iso)
    if (Number.isNaN(parsed.getTime())) return '--'
    try {
        return new Intl.DateTimeFormat('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(parsed)
    } catch {
        return parsed.toLocaleString('vi-VN')
    }
}

export function extractUserAnswerText(
    detail: QuestionResultDetail
): string | null {
    const selected = detail.responseData?.selected
    if (Array.isArray(selected)) {
        const cleaned = selected
            .map((item) => String(item).trim())
            .filter(Boolean)
        if (cleaned.length > 0) {
            return cleaned.join(', ')
        }
    } else if (typeof selected === 'string' && selected.trim()) {
        return selected.trim()
    }

    if (typeof detail.userAnswer === 'string' && detail.userAnswer.trim()) {
        return detail.userAnswer.trim()
    }

    return null
}

export function normalizeAnswerTokenSet(
    raw: string | null | undefined
): string[] {
    if (!raw) return []
    return raw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
}

export function isOptionMatchedByAnswer(
    optionKey: string,
    rawAnswer: string | null | undefined
): boolean {
    if (!rawAnswer) return false
    const keyNorm = optionKey.trim().toLowerCase()
    const alternatives = rawAnswer
        .split(/\||\/|,/g)
        .map((token) => token.trim().toLowerCase())
        .filter(Boolean)
    return alternatives.includes(keyNorm)
}

export function formatAnswerWithOptions(
    rawAnswer: string | null | undefined,
    options?: QuestionOption[] | null
): string | null {
    if (!rawAnswer || !rawAnswer.trim()) return null
    const trimmed = rawAnswer.trim()
    if (!options || options.length === 0) return trimmed

    const tokens = trimmed
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)

    const formatted = tokens.map((token) => {
        const opt = options.find(
            (o) => o.key.trim().toLowerCase() === token.toLowerCase()
        )
        return opt && opt.text ? `${opt.key}. ${opt.text}` : token
    })

    return formatted.join(' • ')
}

export function classifyObjectiveStatus(
    detail: QuestionResultDetail
): ObjectiveStatus {
    if (detail.isCorrect === true) return 'correct'
    const answerText = extractUserAnswerText(detail)
    if (!answerText) return 'unanswered'
    if (detail.isCorrect === false) return 'incorrect'
    return 'unanswered'
}

export function computeObjectiveSummary(
    details: QuestionResultDetail[]
): ObjectiveSummary {
    let correct = 0
    let incorrect = 0
    let unanswered = 0

    for (const detail of details) {
        const status = classifyObjectiveStatus(detail)
        if (status === 'correct') correct += 1
        else if (status === 'incorrect') incorrect += 1
        else unanswered += 1
    }

    const total = details.length
    const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0

    return {
        total,
        correct,
        incorrect,
        unanswered,
        accuracyPct,
    }
}

export function computeQuestionTypeStats(
    details: QuestionResultDetail[]
): QuestionTypeStat[] {
    const byType = new Map<QuestionType, QuestionResultDetail[]>()

    for (const detail of details) {
        const list = byType.get(detail.questionType)
        if (list) {
            list.push(detail)
        } else {
            byType.set(detail.questionType, [detail])
        }
    }

    const stats: QuestionTypeStat[] = Array.from(byType.entries()).map(
        ([questionType, items]) => {
            const summary = computeObjectiveSummary(items)
            return {
                questionType,
                label: getQuestionTypeLabel(questionType),
                ...summary,
                isWeakest: false,
            }
        }
    )

    // Flag the question type with the highest error count (tie-broken by lowest accuracy)
    let weakestIndex = -1
    for (let i = 0; i < stats.length; i += 1) {
        if (stats[i].incorrect <= 0) continue
        if (weakestIndex === -1) {
            weakestIndex = i
            continue
        }
        const current = stats[i]
        const weakest = stats[weakestIndex]
        if (
            current.incorrect > weakest.incorrect ||
            (current.incorrect === weakest.incorrect &&
                current.accuracyPct < weakest.accuracyPct)
        ) {
            weakestIndex = i
        }
    }

    if (weakestIndex >= 0) {
        stats[weakestIndex].isWeakest = true
    }

    return stats
}

export function roundToIeltsHalf(score: number): number {
    return Math.round(score * 2) / 2
}

export function computeBandDisplay(result: AttemptDetail): BandDisplay {
    if (result.bandScore != null && Number.isFinite(result.bandScore)) {
        return {
            value: result.bandScore,
            source: 'official',
            label: 'Band IELTS chính thức',
        }
    }

    const questionBands = result.details
        .map((d) => d.teacherBandScore ?? d.bandScore ?? d.aiBandScore)
        .filter((val): val is number => val != null && Number.isFinite(val))

    if (questionBands.length > 0) {
        const avg =
            questionBands.reduce((sum, val) => sum + val, 0) /
            questionBands.length
        return {
            value: roundToIeltsHalf(avg),
            source: 'ai',
            label: 'Band AI đề xuất',
        }
    }

    return {
        value: null,
        source: 'none',
        label: 'Chưa có Band',
    }
}

function readNumericFromMap(
    map: Record<string, number> | null | undefined,
    keys: string[]
): number | null {
    if (!map || typeof map !== 'object') return null
    for (const key of keys) {
        const val = map[key]
        if (typeof val === 'number' && Number.isFinite(val)) {
            return val
        }
    }
    return null
}

function readFeedbackFromMap(
    map: Record<string, string> | null | undefined,
    keys: string[]
): string | null {
    if (!map || typeof map !== 'object') return null
    const lowerEntries = Object.entries(map).map(([k, v]) => [
        k.toLowerCase().trim(),
        v,
    ])
    for (const key of keys) {
        const found = lowerEntries.find(([k]) => k === key.toLowerCase().trim())
        if (found && typeof found[1] === 'string' && found[1].trim()) {
            return found[1].trim()
        }
    }
    return null
}

interface CriterionSpec {
    key: string
    shortCode: string
    label: string
    scoreKeys: string[]
    feedbackKeys: string[]
}

const WRITING_CRITERIA: CriterionSpec[] = [
    {
        key: 'task_response',
        shortCode: 'TR / TA',
        label: 'Task Achievement / Response',
        scoreKeys: [
            'task_response',
            'taskResponse',
            'task_achievement',
            'taskAchievement',
        ],
        feedbackKeys: [
            'Task Response',
            'Task Achievement',
            'task_response',
            'taskResponse',
            'task_achievement',
        ],
    },
    {
        key: 'coherence_cohesion',
        shortCode: 'CC',
        label: 'Coherence & Cohesion',
        scoreKeys: ['coherence_cohesion', 'coherenceCohesion', 'coherence'],
        feedbackKeys: [
            'Coherence and Cohesion',
            'Coherence & Cohesion',
            'coherence_cohesion',
            'coherenceCohesion',
        ],
    },
    {
        key: 'lexical_resource',
        shortCode: 'LR',
        label: 'Lexical Resource',
        scoreKeys: ['lexical_resource', 'lexicalResource'],
        feedbackKeys: [
            'Lexical Resource',
            'lexical_resource',
            'lexicalResource',
        ],
    },
    {
        key: 'grammatical_range',
        shortCode: 'GRA',
        label: 'Grammatical Range & Accuracy',
        scoreKeys: ['grammatical_range', 'grammaticalRange', 'grammar'],
        feedbackKeys: [
            'Grammatical Range and Accuracy',
            'Grammatical Range & Accuracy',
            'Grammatical Range',
            'grammatical_range',
            'grammaticalRange',
        ],
    },
]

const SPEAKING_CRITERIA: CriterionSpec[] = [
    {
        key: 'fluency_coherence',
        shortCode: 'FC',
        label: 'Fluency & Coherence',
        scoreKeys: ['fluency_coherence', 'fluencyCoherence', 'fluency'],
        feedbackKeys: [
            'Fluency',
            'Fluency and Coherence',
            'Fluency & Coherence',
            'fluency_coherence',
            'fluencyCoherence',
        ],
    },
    {
        key: 'lexical_resource',
        shortCode: 'LR',
        label: 'Lexical Resource',
        scoreKeys: ['lexical_resource', 'lexicalResource', 'vocabulary'],
        feedbackKeys: [
            'Vocabulary',
            'Lexical Resource',
            'lexical_resource',
            'lexicalResource',
        ],
    },
    {
        key: 'grammatical_range',
        shortCode: 'GRA',
        label: 'Grammatical Range & Accuracy',
        scoreKeys: ['grammatical_range', 'grammaticalRange', 'grammar'],
        feedbackKeys: [
            'Grammar',
            'Grammatical Range',
            'Grammatical Range and Accuracy',
            'grammatical_range',
            'grammaticalRange',
        ],
    },
    {
        key: 'pronunciation',
        shortCode: 'PR',
        label: 'Pronunciation',
        scoreKeys: ['pronunciation'],
        feedbackKeys: ['Pronunciation', 'pronunciation'],
    },
]

export function extractRubricEntries(
    detail: QuestionResultDetail,
    skill: 'writing' | 'speaking'
): RubricCriterionEntry[] {
    const specs = skill === 'writing' ? WRITING_CRITERIA : SPEAKING_CRITERIA
    const shortFb = detail.responseData?.short_feedback

    const hasAnyScores = Boolean(
        detail.teacherRubricScores ||
        detail.rubricScores ||
        detail.aiRubricScores
    )
    if (!hasAnyScores) return []

    return specs.map((spec) => {
        const isTask1 = detail.questionType === QuestionType.WRITING_TASK_1
        const label =
            spec.key === 'task_response'
                ? isTask1
                    ? 'Task Achievement'
                    : 'Task Response'
                : spec.label
        const shortCode =
            spec.key === 'task_response'
                ? isTask1
                    ? 'TA'
                    : 'TR'
                : spec.shortCode

        const teacherScore = readNumericFromMap(
            detail.teacherRubricScores,
            spec.scoreKeys
        )
        const aiScore = readNumericFromMap(
            detail.aiRubricScores,
            spec.scoreKeys
        )
        const fallbackScore = readNumericFromMap(
            detail.rubricScores,
            spec.scoreKeys
        )
        const effectiveScore = teacherScore ?? fallbackScore ?? aiScore ?? 0

        return {
            key: spec.key,
            shortCode,
            label,
            score: effectiveScore,
            aiScore,
            teacherScore,
            shortFeedback: readFeedbackFromMap(shortFb, spec.feedbackKeys),
        }
    })
}

export function parseLegacyWritingCorrections(
    aiFeedback: string | null | undefined
): WritingCorrectionItem[] {
    if (!aiFeedback || !aiFeedback.trim()) return []

    const items: WritingCorrectionItem[] = []
    const lines = aiFeedback.split(/\r?\n/)

    // Pattern 1: Original: "..." -> Better/Correction: "..." (Explanation: ...)
    const labeledArrowRe =
        /Original:\s*[""“'`]([^""”'`]+)[""”'`]\s*(?:->|→)\s*(?:Correction|Corrected|Better):\s*[""“'`]([^""”'`]+)[""”'`](?:\s*\((?:Explanation:\s*)?([^)]+)\))?/i

    // Pattern 2: - "wrong" -> "right" (explanation)
    const quotedArrowRe =
        /[-*•]?\s*[""“'`]([^""”'`]{3,180})[""”'`]\s*(?:->|→)\s*[""“'`]([^""”'`]{3,180})[""”'`](?:\s*\((?:Explanation:\s*)?([^)]+)\))?/i

    for (const rawLine of lines) {
        const line = rawLine.trim().replace(/^\*+|\*+$/g, '')
        if (!line) continue

        const match = line.match(labeledArrowRe) ?? line.match(quotedArrowRe)
        if (!match) continue

        const original = match[1]?.trim()
        const corrected = match[2]?.trim()
        const explanation = match[3]?.trim() ?? ''

        if (!original || !corrected || original === corrected) continue

        const exists = items.some(
            (x) => x.original === original && x.corrected === corrected
        )
        if (exists) continue

        items.push({
            original,
            corrected,
            category: 'grammar',
            label: 'Đề xuất sửa lỗi',
            explanation,
        })
    }

    return items
}

export function normalizePronunciationScore(score: number): number {
    if (!Number.isFinite(score) || score <= 0) return 0
    return score <= 10
        ? Math.min(100, Math.round(score * 10))
        : Math.min(100, Math.round(score))
}

export function countWords(text: string | null | undefined): number {
    if (!text || !text.trim()) return 0
    return text.trim().split(/\s+/).length
}

export interface PassageParagraph {
    index: number
    label: string
    text: string
    startOffset: number
    endOffset: number
}

export interface PassageEvidenceMatch {
    quote: string
    paragraphIndex: number
    paragraphLabel: string
    startOffset: number
    endOffset: number
    confidence: 'exact' | 'inferred'
    matchedKeywords: string[]
}

const STOP_WORDS = new Set([
    'that',
    'this',
    'with',
    'from',
    'have',
    'were',
    'been',
    'will',
    'would',
    'could',
    'should',
    'which',
    'what',
    'when',
    'where',
    'their',
    'there',
    'these',
    'those',
    'about',
    'into',
    'than',
    'then',
    'them',
    'they',
    'some',
    'such',
    'more',
    'most',
    'only',
    'also',
    'both',
    'each',
    'many',
    'much',
    'very',
    'just',
    'like',
    'does',
    'doing',
    'done',
    'make',
    'made',
    'being',
    'because',
    'while',
    'according',
    'passage',
    'writer',
    'author',
    'paragraph',
    'following',
    'statement',
    'true',
    'false',
    'given',
    'correct',
    'answer',
    'choose',
    'letter',
])

function reflowRawSingleLineTranscript(raw: string): string {
    const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !/^Q\d{1,2}$/.test(l))
    if (lines.length <= 1) return raw

    const speakerRe = /^[A-Z][A-Za-z0-9\s.'-]{0,24}:\s+/
    const narratorRe =
        /^(?:You will hear|Now listen|Listen carefully|Before you hear|That is the end)\b/i

    const blocks: string[] = []
    for (const line of lines) {
        if (!blocks.length || speakerRe.test(line) || narratorRe.test(line)) {
            blocks.push(line)
        } else {
            const prev = blocks[blocks.length - 1]
            if (prev.endsWith('-') && /[a-z]/.test(line[0] || '')) {
                blocks[blocks.length - 1] = prev.slice(0, -1) + line
            } else {
                blocks[blocks.length - 1] = `${prev} ${line}`
            }
        }
    }
    return blocks.join('\n\n')
}

export function normalizePassageForDisplay(passage: string): string {
    const hasDoubleBreak = /\r?\n\s*\r?\n/.test(passage)
    if (hasDoubleBreak) return passage
    if (/^[A-Z][A-Za-z0-9\s.'-]{0,24}:\s+/m.test(passage)) {
        return reflowRawSingleLineTranscript(passage)
    }
    return passage
}

export function splitPassageIntoParagraphs(
    passage: string | null | undefined
): PassageParagraph[] {
    if (!passage || !passage.trim()) return []

    const normalizedPassage = normalizePassageForDisplay(passage)
    const effectiveDoubleBreak = /\r?\n\s*\r?\n/.test(normalizedPassage)
    const separatorRe = effectiveDoubleBreak ? /\r?\n\s*\r?\n/g : /\r?\n/g

    const paragraphs: PassageParagraph[] = []
    let cursor = 0

    const pushSlice = (rawStart: number, rawEnd: number) => {
        const rawSlice = normalizedPassage.slice(rawStart, rawEnd)
        const leadingTrim = rawSlice.length - rawSlice.trimStart().length
        const trailingTrim = rawSlice.length - rawSlice.trimEnd().length
        const startOffset = rawStart + leadingTrim
        const endOffset = rawEnd - trailingTrim
        if (endOffset <= startOffset) return

        const text = normalizedPassage.slice(startOffset, endOffset)
        const idx = paragraphs.length
        const prefixMatch = text.match(/^([A-Z])(?:\s*[.)\]:-]|\s{2,})/)
        const label = prefixMatch ? `Đoạn ${prefixMatch[1]}` : `Đoạn ${idx + 1}`

        paragraphs.push({
            index: idx,
            label,
            text,
            startOffset,
            endOffset,
        })
    }

    separatorRe.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = separatorRe.exec(normalizedPassage)) !== null) {
        pushSlice(cursor, match.index)
        cursor = match.index + match[0].length
    }
    pushSlice(cursor, normalizedPassage.length)

    return paragraphs
}

function findNormalizedSubstringRange(
    haystack: string,
    needleRaw: string
): { startOffset: number; endOffset: number } | null {
    const cleaned = needleRaw
        .trim()
        .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
        .trim()
    if (cleaned.length < 6) return null

    // Exact case-insensitive substring first
    const directIdx = haystack.toLowerCase().indexOf(cleaned.toLowerCase())
    if (directIdx >= 0) {
        return { startOffset: directIdx, endOffset: directIdx + cleaned.length }
    }

    // Whitespace-normalized fallback mapping normalized indices back to raw indices
    const normChars: string[] = []
    const normToRawStart: number[] = []
    const normToRawEnd: number[] = []
    let inSpace = true

    for (let i = 0; i < haystack.length; i += 1) {
        const ch = haystack[i]
        if (/\s/.test(ch)) {
            if (!inSpace && normChars.length > 0) {
                normChars.push(' ')
                normToRawStart.push(i)
                normToRawEnd.push(i + 1)
                inSpace = true
            }
        } else {
            normChars.push(ch.toLowerCase())
            normToRawStart.push(i)
            normToRawEnd.push(i + 1)
            inSpace = false
        }
    }

    const normHaystack = normChars.join('')
    const normNeedle = cleaned.replace(/\s+/g, ' ').trim().toLowerCase()
    const matchIdx = normHaystack.indexOf(normNeedle)
    if (matchIdx < 0) return null

    const endNormIdx = matchIdx + normNeedle.length - 1
    const startOffset = normToRawStart[matchIdx]
    const endOffset = normToRawEnd[endNormIdx]
    if (
        startOffset === undefined ||
        endOffset === undefined ||
        endOffset <= startOffset
    ) {
        return null
    }
    return { startOffset, endOffset }
}

function resolveParagraphForOffset(
    paragraphs: PassageParagraph[],
    startOffset: number
): PassageParagraph | null {
    for (const para of paragraphs) {
        if (startOffset >= para.startOffset && startOffset < para.endOffset) {
            return para
        }
    }
    return paragraphs[0] ?? null
}

function stemSimpleToken(token: string): string {
    if (token.length > 4 && token.endsWith('es') && !token.endsWith('ies')) {
        return token.slice(0, -2)
    }
    if (token.length > 4 && token.endsWith('ies')) {
        return `${token.slice(0, -3)}y`
    }
    if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
        return token.slice(0, -1)
    }
    return token
}

function extractContentTokens(text: string): string[] {
    const matches = text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []
    const unique: string[] = []
    for (const raw of matches) {
        if (STOP_WORDS.has(raw)) continue
        if (!unique.includes(raw)) unique.push(raw)
    }
    return unique
}

function stripRepeatedQuestionPrefix(text: string | null | undefined): string {
    const raw = (text ?? '').trim()
    const m = raw.match(
        /^\s*[‘'“"]?[^‘'“":–—-][^:–—]{1,52}?[’'”"]?\s*(?::|\s+[-–—]\s+)\s*(.+)$/
    )
    return m ? m[1].trim() : raw
}

export interface FindEvidenceParams {
    passageContent: string | null | undefined
    explicitQuote?: string | null
    explanation?: string | null
    questionText?: string | null
    correctAnswerText?: string | null
}

export function findEvidenceInPassage({
    passageContent,
    explicitQuote,
    explanation,
    questionText,
    correctAnswerText,
}: FindEvidenceParams): PassageEvidenceMatch | null {
    if (!passageContent || !passageContent.trim()) return null

    const normalizedContent = normalizePassageForDisplay(passageContent)
    const paragraphs = splitPassageIntoParagraphs(normalizedContent)
    if (paragraphs.length === 0) return null

    // 1. Explicit AI verbatim quote (also support "..." split clauses)
    if (explicitQuote && explicitQuote.trim()) {
        const candidates = [
            explicitQuote.trim(),
            ...explicitQuote
                .split(/\.{3}|…/)
                .map((s) => s.trim())
                .filter((s) => s.length >= 16),
        ]
        for (const candidate of candidates) {
            const hit = findNormalizedSubstringRange(
                normalizedContent,
                candidate
            )
            if (hit) {
                const para = resolveParagraphForOffset(
                    paragraphs,
                    hit.startOffset
                )
                return {
                    quote: normalizedContent.slice(
                        hit.startOffset,
                        hit.endOffset
                    ),
                    paragraphIndex: para?.index ?? 0,
                    paragraphLabel: para?.label ?? 'Đoạn 1',
                    startOffset: hit.startOffset,
                    endOffset: hit.endOffset,
                    confidence: 'exact',
                    matchedKeywords: [],
                }
            }
        }
    }

    // 2. Quoted English excerpt inside author explanation
    if (explanation && explanation.trim()) {
        const quoteRe =
            /[""“'`]([A-Za-z][A-Za-z0-9 ,;:'"()\-–—]{10,240}[.!?]?)[""”'`]/g
        let qMatch: RegExpExecArray | null
        while ((qMatch = quoteRe.exec(explanation)) !== null) {
            const snippet = qMatch[1]?.trim()
            if (!snippet) continue
            const hit = findNormalizedSubstringRange(normalizedContent, snippet)
            if (hit) {
                const para = resolveParagraphForOffset(
                    paragraphs,
                    hit.startOffset
                )
                return {
                    quote: normalizedContent.slice(
                        hit.startOffset,
                        hit.endOffset
                    ),
                    paragraphIndex: para?.index ?? 0,
                    paragraphLabel: para?.label ?? 'Đoạn 1',
                    startOffset: hit.startOffset,
                    endOffset: hit.endOffset,
                    confidence: 'exact',
                    matchedKeywords: [],
                }
            }
        }
    }

    // 3. Sentence-level & 2-sentence sliding window content-word overlap fallback
    const answerTokens = extractContentTokens(correctAnswerText ?? '')
    const explanationTokens = extractContentTokens(explanation ?? '')
    const questionTokens = extractContentTokens(
        stripRepeatedQuestionPrefix(questionText)
    ).filter((t) => !explanationTokens.includes(t))
    if (
        answerTokens.length === 0 &&
        explanationTokens.length === 0 &&
        questionTokens.length === 0
    ) {
        return null
    }

    const tokenMatchesSet = (
        tok: string,
        sentSet: Set<string>,
        stemSet: Set<string>
    ) => sentSet.has(tok) || stemSet.has(stemSimpleToken(tok))

    let best: {
        score: number
        len: number
        para: PassageParagraph
        startOffset: number
        endOffset: number
        matchedKeywords: string[]
    } | null = null

    for (const para of paragraphs) {
        const sentenceRe = /[^.!?\n]+(?:[.!?]+|$)/g
        const sentences: Array<{
            startOffset: number
            endOffset: number
            len: number
            tokenSet: Set<string>
            stemSet: Set<string>
        }> = []

        let sMatch: RegExpExecArray | null
        while ((sMatch = sentenceRe.exec(para.text)) !== null) {
            const rawSent = sMatch[0]
            const trimmed = rawSent.trim()
            if (trimmed.length < 14) continue
            const toks = extractContentTokens(trimmed)
            if (toks.length === 0) continue
            const lead = rawSent.length - rawSent.trimStart().length
            const startOffset = para.startOffset + sMatch.index + lead
            const endOffset = startOffset + trimmed.length
            sentences.push({
                startOffset,
                endOffset,
                len: endOffset - startOffset,
                tokenSet: new Set(toks),
                stemSet: new Set(toks.map(stemSimpleToken)),
            })
        }

        const candidateWindows: Array<{
            startOffset: number
            endOffset: number
            len: number
            tokenSet: Set<string>
            stemSet: Set<string>
            isWindow: boolean
        }> = []

        for (let idx = 0; idx < sentences.length; idx += 1) {
            candidateWindows.push({ ...sentences[idx], isWindow: false })
            if (idx < sentences.length - 1) {
                const a = sentences[idx]
                const b = sentences[idx + 1]
                const combinedToks = new Set([...a.tokenSet, ...b.tokenSet])
                const combinedStems = new Set([...a.stemSet, ...b.stemSet])
                candidateWindows.push({
                    startOffset: a.startOffset,
                    endOffset: b.endOffset,
                    len: b.endOffset - a.startOffset,
                    tokenSet: combinedToks,
                    stemSet: combinedStems,
                    isWindow: true,
                })
            }
        }

        for (const win of candidateWindows) {
            let score = 0
            let hasAnswerHit = false
            let hasContextHit = false
            const matched: string[] = []

            for (const tok of answerTokens) {
                if (tokenMatchesSet(tok, win.tokenSet, win.stemSet)) {
                    score += win.tokenSet.has(tok) ? 3.8 : 3.2
                    hasAnswerHit = true
                    if (!matched.includes(tok)) matched.push(tok)
                }
            }
            for (const tok of explanationTokens) {
                if (tokenMatchesSet(tok, win.tokenSet, win.stemSet)) {
                    score += 1.4
                    hasContextHit = true
                    if (!matched.includes(tok)) matched.push(tok)
                }
            }
            for (const tok of questionTokens) {
                if (tokenMatchesSet(tok, win.tokenSet, win.stemSet)) {
                    score += 0.7
                    hasContextHit = true
                    if (!matched.includes(tok)) matched.push(tok)
                }
            }

            if (hasAnswerHit && hasContextHit) {
                score += 2.5
            }
            // Slight penalty for 2-sentence window so a single exact sentence wins ties
            if (win.isWindow) {
                score -= 0.4
            }

            const hasStrongSingleAnswerHit =
                hasAnswerHit &&
                answerTokens.some(
                    (tok) =>
                        (tok.length >= 4 || /^\d+$/.test(tok)) &&
                        tokenMatchesSet(tok, win.tokenSet, win.stemSet)
                )

            if (matched.length < 2 && !hasStrongSingleAnswerHit) continue

            if (
                !best ||
                score > best.score + 0.01 ||
                (Math.abs(score - best.score) <= 0.01 && win.len < best.len)
            ) {
                best = {
                    score,
                    len: win.len,
                    para,
                    startOffset: win.startOffset,
                    endOffset: win.endOffset,
                    matchedKeywords: matched.slice(0, 6),
                }
            }
        }
    }

    if (!best) return null

    const quoted =
        normalizedContent.slice(best.startOffset, best.endOffset).trim() ||
        best.para.text
    return {
        quote: quoted,
        paragraphIndex: best.para.index,
        paragraphLabel: best.para.label,
        startOffset: best.startOffset,
        endOffset: best.endOffset,
        confidence: 'inferred',
        matchedKeywords: best.matchedKeywords,
    }
}

export type ValidBackendWordType =
    | 'noun'
    | 'verb'
    | 'adjective'
    | 'adverb'
    | 'pronoun'
    | 'preposition'
    | 'conjunction'
    | 'interjection'
    | 'phrase'

const WORD_TYPE_ALIASES: Record<string, ValidBackendWordType> = {
    noun: 'noun',
    n: 'noun',
    'n.': 'noun',
    verb: 'verb',
    v: 'verb',
    'v.': 'verb',
    adjective: 'adjective',
    adj: 'adjective',
    'adj.': 'adjective',
    adverb: 'adverb',
    adv: 'adverb',
    'adv.': 'adverb',
    pronoun: 'pronoun',
    pron: 'pronoun',
    preposition: 'preposition',
    prep: 'preposition',
    conjunction: 'conjunction',
    conj: 'conjunction',
    interjection: 'interjection',
    exclamation: 'interjection',
    phrase: 'phrase',
    idiom: 'phrase',
    collocation: 'phrase',
    'phrasal verb': 'phrase',
}

export function normalizeBackendWordType(
    rawWordType: string | null | undefined,
    selectedText: string
): ValidBackendWordType | null {
    const key = (rawWordType ?? '').trim().toLowerCase()
    if (key && WORD_TYPE_ALIASES[key]) {
        return WORD_TYPE_ALIASES[key]
    }
    return selectedText.trim().includes(' ') ? 'phrase' : null
}

export function inferPronunciationTargetType(
    selectedText: string
): 'word' | 'phrase' | 'sentence' {
    const clean = selectedText.trim().replace(/\s+/g, ' ')
    const words = clean.split(' ').filter(Boolean)
    if (words.length <= 1) return 'word'
    if (words.length <= 6 && !/[.!?]$/.test(clean)) return 'phrase'
    return 'sentence'
}

export interface ChatbotQuestionPromptParams {
    skillLabel: string
    questionNumber: number
    detail: QuestionResultDetail
    userAnswerFormatted: string | null
    correctAnswerFormatted: string | null
    evidenceQuote?: string | null
    existingExplanation?: string | null
}

export function buildQuestionChatbotPrompt({
    skillLabel,
    questionNumber,
    detail,
    userAnswerFormatted,
    correctAnswerFormatted,
    evidenceQuote,
    existingExplanation,
}: ChatbotQuestionPromptParams): string {
    const parts: string[] = [
        `Mình đang xem lại kết quả bài ${skillLabel} — Câu ${questionNumber} (${getQuestionTypeLabel(detail.questionType)}).`,
    ]

    if (detail.passageTitle) {
        parts.push(`Bài đọc / Phần thi: "${detail.passageTitle}"`)
    }
    if (detail.questionText?.trim()) {
        parts.push(`Câu hỏi: ${detail.questionText.trim()}`)
    }
    if (detail.options && detail.options.length > 0) {
        const optLines = detail.options
            .map((opt) => `${opt.key}. ${opt.text}`)
            .join(' | ')
        parts.push(`Các lựa chọn: ${optLines}`)
    }

    parts.push(`Câu trả lời của mình: ${userAnswerFormatted || 'Bỏ trống'}`)
    parts.push(`Đáp án đúng: ${correctAnswerFormatted || 'Chưa công bố'}`)

    if (evidenceQuote?.trim()) {
        parts.push(`Dẫn chứng liên quan trong bài: "${evidenceQuote.trim()}"`)
    }
    if (existingExplanation?.trim()) {
        parts.push(
            `Giải thích sẵn có: ${existingExplanation.trim().slice(0, 400)}`
        )
    }

    parts.push(
        'Hãy giải thích dễ hiểu vì sao đáp án đúng là như vậy, chỉ ra từ khóa/paraphrase và bẫy cần tránh ở câu này để mình hỏi tiếp nếu còn thắc mắc nhé!'
    )
    return parts.join('\n')
}
