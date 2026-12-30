import type { Flashcard } from '@/types/flashcard'

const FSRS_FACTOR = 19 / 81
const FSRS_DECAY = -0.5

export function calculateRetentionPct(
    stability: number | null | undefined,
    elapsedDays = 0
): number {
    if (!stability || stability <= 0) return 0
    const safeElapsed = Math.max(0, elapsedDays)
    const r = Math.pow(1 + FSRS_FACTOR * (safeElapsed / stability), FSRS_DECAY)
    return Math.round(Math.max(0, Math.min(1, r)) * 100)
}

export function formatNextReviewVi(
    dueDateIso: string | null | undefined,
    intervalDays: number | null | undefined,
    shortTermRequeue = false
): string {
    if (shortTermRequeue) {
        return 'Sẽ đưa lại vào phiên ôn tiếp theo để bạn nhớ chắc hơn'
    }
    if (!dueDateIso) {
        return 'Sẽ nhắc ôn định kỳ để bạn không quên'
    }
    const d = new Date(dueDateIso)
    const dateLabel = Number.isNaN(d.getTime())
        ? ''
        : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
    const days = Math.max(0, Math.round(intervalDays ?? 0))
    if (days <= 0) {
        return dateLabel
            ? `Đến hạn ôn hôm nay (${dateLabel})`
            : 'Đến hạn ôn hôm nay'
    }
    return dateLabel
        ? `Đã nhớ — sẽ nhắc ôn lại vào ${dateLabel} (sau ${days} ngày)`
        : `Đã nhớ — sẽ nhắc ôn lại sau ${days} ngày`
}

export function formatMemoryStatusVi(
    reviewState: string | null | undefined,
    difficulty: number | null | undefined,
    shortTermRequeue = false
): string {
    if (shortTermRequeue) return 'Cần ôn lại sớm'
    if (!reviewState || reviewState === 'new') return 'Từ mới'
    if (reviewState === 'learning') return 'Đang làm quen'
    if (reviewState === 'relearning') return 'Đang ôn lại'
    if (typeof difficulty === 'number' && difficulty >= 7.0) {
        return 'Từ khó với bạn'
    }
    return 'Đã nhớ'
}

export type DueMixedQuestionType = 'meaning_mcq' | 'audio_mcq' | 'typing_cloze'

export interface DueMixedQuestion {
    id: string
    card: Flashcard
    type: DueMixedQuestionType
    prompt: string
    options: string[]
    correctIndex: number
    expectedText: string
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
    const arr = [...items]
    let hash = 0
    for (let i = 0; i < seedStr.length; i++) {
        hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0
    }
    for (let i = arr.length - 1; i > 0; i--) {
        hash = (hash * 1664525 + 1013904223) >>> 0
        const j = hash % (i + 1)
        const tmp = arr[i]
        arr[i] = arr[j]
        arr[j] = tmp
    }
    return arr
}

export function buildDueMixedQuestions(
    cards: Flashcard[],
    distractorPool?: Flashcard[]
): DueMixedQuestion[] {
    const pool =
        distractorPool && distractorPool.length >= 2 ? distractorPool : cards

    return cards.map((card, idx) => {
        const mod = idx % 3
        let type: DueMixedQuestionType = 'meaning_mcq'
        if (mod === 1 && card.audioUrl) type = 'audio_mcq'
        else if (mod === 2 && card.word.length >= 3) type = 'typing_cloze'

        if (type === 'typing_cloze') {
            const meaning =
                card.definitionVi || card.definitionEn || 'Từ cần ôn tập'
            const escaped = card.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            const replaced = card.exampleSentence
                ? card.exampleSentence.replace(
                      new RegExp(`\\b${escaped}\\b`, 'gi'),
                      '_____'
                  )
                : ''
            const hasMask = replaced.includes('_____')
            return {
                id: `${card.id}-typing`,
                card,
                type,
                prompt: hasMask
                    ? `Điền từ còn thiếu (${meaning}): ${replaced}`
                    : `Gõ từ tiếng Anh có nghĩa: "${meaning}"`,
                options: [],
                correctIndex: -1,
                expectedText: card.word.trim(),
            }
        }

        if (type === 'audio_mcq') {
            const correct = card.word
            const seen = new Set<string>([correct.toLowerCase()])
            const distractors: string[] = []
            for (const c of pool) {
                if (
                    c.id !== card.id &&
                    c.word &&
                    !seen.has(c.word.toLowerCase())
                ) {
                    seen.add(c.word.toLowerCase())
                    distractors.push(c.word)
                }
            }
            const shuffledDistractors = deterministicShuffle(
                distractors,
                card.id
            ).slice(0, 3)
            const options = deterministicShuffle(
                [correct, ...shuffledDistractors],
                `${card.id}-opts`
            )
            return {
                id: `${card.id}-audio`,
                card,
                type,
                prompt: 'Nghe phát âm và chọn từ vựng tương ứng:',
                options,
                correctIndex: options.indexOf(correct),
                expectedText: correct,
            }
        }

        const correct = (
            card.definitionVi ||
            card.definitionEn ||
            card.word
        ).trim()
        const seen = new Set<string>([correct.toLowerCase()])
        const distractors: string[] = []
        for (const c of pool) {
            const val = (c.definitionVi || c.definitionEn || c.word).trim()
            if (c.id !== card.id && val && !seen.has(val.toLowerCase())) {
                seen.add(val.toLowerCase())
                distractors.push(val)
            }
        }
        const shuffledDistractors = deterministicShuffle(
            distractors,
            card.id
        ).slice(0, 3)
        const options = deterministicShuffle(
            [correct, ...shuffledDistractors],
            `${card.id}-opts`
        )
        return {
            id: `${card.id}-meaning`,
            card,
            type: 'meaning_mcq',
            prompt: `Chọn nghĩa đúng nhất của từ "${card.word}":`,
            options,
            correctIndex: options.indexOf(correct),
            expectedText: correct,
        }
    })
}
