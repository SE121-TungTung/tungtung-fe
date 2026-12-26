export type NoteSegment =
    { kind: 'text'; value: string } | { kind: 'blank'; number: number }

export type ParsedNoteLine =
    | { kind: 'title'; text: string }
    | { kind: 'heading'; text: string }
    | { kind: 'bullet'; segments: NoteSegment[] }
    | { kind: 'line'; segments: NoteSegment[] }

const TEMPLATE_BLANK_RE = /\{\{\s*(\d+)\s*\}\}/g
const FALLBACK_BLANK_RE = /(?:\[|\]|_)*_{2,}(?:\[|\]|_)*/g

export function splitNoteSegments(rawLine: string): NoteSegment[] {
    const segments: NoteSegment[] = []
    let lastIndex = 0
    TEMPLATE_BLANK_RE.lastIndex = 0

    let match: RegExpExecArray | null = TEMPLATE_BLANK_RE.exec(rawLine)
    while (match !== null) {
        if (match.index > lastIndex) {
            segments.push({
                kind: 'text',
                value: rawLine.slice(lastIndex, match.index),
            })
        }
        const qNum = Number.parseInt(match[1], 10)
        if (!Number.isNaN(qNum)) {
            segments.push({ kind: 'blank', number: qNum })
        }
        lastIndex = match.index + match[0].length
        match = TEMPLATE_BLANK_RE.exec(rawLine)
    }

    if (lastIndex < rawLine.length) {
        segments.push({
            kind: 'text',
            value: rawLine.slice(lastIndex),
        })
    }

    return segments
}

export function parseNoteTemplateLines(template: string): ParsedNoteLine[] {
    const rawLines = template.split(/\r?\n/)
    const parsed: ParsedNoteLine[] = []

    for (const rawLine of rawLines) {
        const trimmed = rawLine.trim()
        if (!trimmed) continue

        if (trimmed.startsWith('# ')) {
            parsed.push({
                kind: 'title',
                text: trimmed.slice(2).trim(),
            })
            continue
        }

        if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
            parsed.push({
                kind: 'heading',
                text: trimmed.replace(/^#{2,3}\s+/, '').trim(),
            })
            continue
        }

        if (/^[-*•]\s+/.test(trimmed)) {
            parsed.push({
                kind: 'bullet',
                segments: splitNoteSegments(trimmed.replace(/^[-*•]\s+/, '')),
            })
            continue
        }

        parsed.push({
            kind: 'line',
            segments: splitNoteSegments(trimmed),
        })
    }

    return parsed
}

export function splitFallbackQuestionText(
    questionText: string | null | undefined,
    questionNum: number
): NoteSegment[] {
    const text = (questionText || '').trim()
    if (!text) {
        return [{ kind: 'blank', number: questionNum }]
    }

    const segments: NoteSegment[] = []
    let lastIndex = 0
    let hasBlank = false
    FALLBACK_BLANK_RE.lastIndex = 0

    let match: RegExpExecArray | null = FALLBACK_BLANK_RE.exec(text)
    while (match !== null) {
        hasBlank = true
        if (match.index > lastIndex) {
            segments.push({
                kind: 'text',
                value: text.slice(lastIndex, match.index),
            })
        }
        segments.push({ kind: 'blank', number: questionNum })
        lastIndex = match.index + match[0].length
        match = FALLBACK_BLANK_RE.exec(text)
    }

    if (lastIndex < text.length) {
        segments.push({
            kind: 'text',
            value: text.slice(lastIndex),
        })
    }

    if (!hasBlank) {
        segments.push({ kind: 'text', value: ' ' })
        segments.push({ kind: 'blank', number: questionNum })
    }

    return segments
}

const HEADING_PREFIX_RE =
    /^\s*[‘'“"]?([^‘'“":–—-][^:–—]{1,58}?)[’'”"]?\s*(?::|\s+[-–—]\s+)\s*(.+)$/

function extractSubheadingPrefix(
    questionText: string | null | undefined
): { heading: string; key: string; body: string } | null {
    const raw = (questionText || '').trim()
    if (!raw) return null
    const m = raw.match(HEADING_PREFIX_RE)
    if (!m) return null
    const heading = m[1].replace(/^[‘'“"]+|[’'”"]+$/g, '').trim()
    const body = m[2].trim()
    if (!heading || !body || heading.length > 52) return null
    // Ignore blank tokens appearing before separator
    if (/_{2,}|\{\{/.test(heading)) return null
    return {
        heading,
        key: heading.toLowerCase().replace(/\s+/g, ' '),
        body,
    }
}

export function parseFallbackNoteLines(
    questions: Array<{
        questionText?: string | null
        globalNumber?: number
        orderNumber?: number
    }>
): ParsedNoteLine[] {
    const lines: ParsedNoteLine[] = []
    let i = 0

    while (i < questions.length) {
        const currentPref = extractSubheadingPrefix(questions[i]?.questionText)
        if (currentPref) {
            let j = i + 1
            while (j < questions.length) {
                const nextPref = extractSubheadingPrefix(
                    questions[j]?.questionText
                )
                if (!nextPref || nextPref.key !== currentPref.key) break
                j += 1
            }

            if (j - i >= 2) {
                lines.push({ kind: 'heading', text: currentPref.heading })
                for (let k = i; k < j; k += 1) {
                    const q = questions[k]
                    const num = q.globalNumber ?? q.orderNumber ?? k + 1
                    const pref = extractSubheadingPrefix(q.questionText)
                    lines.push({
                        kind: 'bullet',
                        segments: splitFallbackQuestionText(
                            pref ? pref.body : q.questionText,
                            num
                        ),
                    })
                }
                i = j
                continue
            }
        }

        const q = questions[i]
        const num = q.globalNumber ?? q.orderNumber ?? i + 1
        lines.push({
            kind: 'bullet',
            segments: splitFallbackQuestionText(q.questionText, num),
        })
        i += 1
    }

    return lines
}
