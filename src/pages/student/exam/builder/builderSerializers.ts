import { parseMarkdownTableInstructions } from '@/components/feature/exams/tableCompletionParser'

export interface KeyTextOption {
    key: string
    text: string
}

export function romanNumeral(num: number): string {
    const map: [number, string][] = [
        [10, 'x'],
        [9, 'ix'],
        [5, 'v'],
        [4, 'iv'],
        [1, 'i'],
    ]
    let n = Math.max(1, Math.floor(num))
    let out = ''
    for (const [val, sym] of map) {
        while (n >= val) {
            out += sym
            n -= val
        }
    }
    return out
}

export function nextOptionKey(count: number): string {
    if (count < 26) {
        return String.fromCharCode(65 + count)
    }
    return `O${count + 1}`
}

export function generateLetterRangeOptions(
    startLetter: string,
    endLetter: string,
    prefix = 'Paragraph '
): KeyTextOption[] {
    const start = startLetter.toUpperCase().charCodeAt(0)
    const end = endLetter.toUpperCase().charCodeAt(0)
    if (end < start) return []
    const items: KeyTextOption[] = []
    for (let code = start; code <= end; code += 1) {
        const key = String.fromCharCode(code)
        items.push({ key, text: `${prefix}${key}` })
    }
    return items
}

export function extractParagraphLabelsFromPassage(
    passage: string
): KeyTextOption[] {
    if (!passage || !passage.trim()) return []
    const seen = new Set<string>()
    const result: KeyTextOption[] = []

    const lines = passage.split(/\r?\n/)
    const patterns = [
        /^\s*\(([A-Z])\)(?:\s+|$)/,
        /^\s*\[([A-Z])\](?:\s+|$)/,
        /^\s*Paragraph\s+([A-Z])\b/i,
        /^\s*Section\s+([A-Z])\b/i,
        /^\s*([A-Z])\.\s+/,
    ]

    for (const line of lines) {
        for (const re of patterns) {
            const match = line.match(re)
            if (match) {
                const key = match[1].toUpperCase()
                if (!seen.has(key)) {
                    seen.add(key)
                    result.push({ key, text: `Paragraph ${key}` })
                }
                break
            }
        }
    }

    return result
}

export function parseAcceptedAnswers(raw?: string | null): string[] {
    if (!raw || !raw.trim()) return []
    return raw
        .split(/\s*\/\s*|\s*\|\s*|\s*;\s*/)
        .map((s) => s.trim())
        .filter(Boolean)
}

export function serializeAcceptedAnswers(answers: string[]): string {
    return answers
        .map((a) => a.trim())
        .filter(Boolean)
        .join(' / ')
}

export function insertBlankIntoTemplate(
    template: string,
    selStart: number,
    selEnd: number,
    nextNumber: number
): { nextTemplate: string; selectedText: string; cursorPos: number } {
    const start = Math.max(0, Math.min(selStart, template.length))
    const end = Math.max(start, Math.min(selEnd, template.length))
    const selectedText = template.slice(start, end).trim()
    const token = `{{${nextNumber}}}`
    const nextTemplate = template.slice(0, start) + token + template.slice(end)
    return {
        nextTemplate,
        selectedText,
        cursorPos: start + token.length,
    }
}

export function extractBlankNumbersFromTemplate(template: string): number[] {
    const nums: number[] = []
    const re = /\{\{\s*(\d+)\s*\}\}/g
    let match: RegExpExecArray | null = re.exec(template)
    while (match !== null) {
        const n = Number.parseInt(match[1], 10)
        if (!Number.isNaN(n) && !nums.includes(n)) {
            nums.push(n)
        }
        match = re.exec(template)
    }
    return nums
}

export function buildTableMarkdown(
    headers: string[],
    rows: string[][]
): string {
    const colCount = Math.max(1, headers.length)
    const cleanHeaders = Array.from(
        { length: colCount },
        (_, i) =>
            (headers[i] ?? '').replace(/\|/g, '/').trim() || `Cột ${i + 1}`
    )
    const headerRow = `| ${cleanHeaders.join(' | ')} |`
    const sepRow = `| ${cleanHeaders.map(() => '---').join(' | ')} |`
    const bodyRows = rows.map((row) => {
        const cells = Array.from({ length: colCount }, (_, i) =>
            (row[i] ?? '').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim()
        )
        return `| ${cells.join(' | ')} |`
    })
    return [headerRow, sepRow, ...bodyRows].join('\n')
}

export function parseTableFromInstructions(instructions?: string | null): {
    prose: string
    headers: string[]
    rows: string[][]
} | null {
    if (!instructions) return null
    const parsed = parseMarkdownTableInstructions(instructions)
    if (parsed) {
        return {
            prose: parsed.proseInstructions,
            headers: parsed.headers,
            rows: parsed.rows,
        }
    }

    // Fallback: parse markdown table even before blanks are added
    const lines = instructions.split(/\r?\n/)
    const sepRe = /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?::?-{2,}:?\s*\|?)?$/
    for (let i = 0; i < lines.length - 1; i += 1) {
        const headerLine = lines[i]?.trim() ?? ''
        const sepLine = lines[i + 1]?.trim() ?? ''
        if (headerLine.includes('|') && sepRe.test(sepLine)) {
            const parseRow = (line: string) =>
                line
                    .trim()
                    .replace(/^\|/, '')
                    .replace(/\|$/, '')
                    .split('|')
                    .map((c) => c.trim())
            const headers = parseRow(headerLine)
            const rows: string[][] = []
            let endIdx = i + 2
            while (endIdx < lines.length) {
                const candidate = lines[endIdx]?.trim() ?? ''
                if (!candidate || !candidate.includes('|')) break
                rows.push(parseRow(candidate))
                endIdx += 1
            }
            const before = lines.slice(0, i).join('\n').trim()
            const after = lines.slice(endIdx).join('\n').trim()
            return {
                prose: [before, after].filter(Boolean).join('\n\n'),
                headers,
                rows: rows.length > 0 ? rows : [headers.map(() => '')],
            }
        }
    }
    return null
}

export function hasPartialBlankToken(text: string): boolean {
    if (!text) return false
    // Matches unclosed double brace `{{...` (e.g. `{{`, `{{2`, `{{2}`) or stray `{N}}`
    return (
        /\{\{(?!\s*\d+\s*\}\})/.test(text) ||
        /(?<!\{)\{\s*\d+\s*\}\}/.test(text)
    )
}

export function renumberBlankTokensInText(
    text: string,
    renumberMap: Map<number, number>
): string {
    if (!text || renumberMap.size === 0) return text
    return text.replace(/\{\{\s*(\d+)\s*\}\}/g, (match, rawNum) => {
        const parsed = Number.parseInt(rawNum, 10)
        if (!renumberMap.has(parsed)) return match
        return `{{${renumberMap.get(parsed)}}}`
    })
}

export function syncBlanksWithQuestions<
    T extends { title?: string; question_text: string },
>(
    presentNums: number[],
    currentQuestions: T[],
    createQuestion: (num: number) => T
): {
    nextQuestions: T[]
    renumberMap: Map<number, number>
    changed: boolean
} {
    const sortedNums = Array.from(
        new Set(presentNums.filter((n) => Number.isInteger(n) && n >= 1))
    ).sort((a, b) => a - b)

    const renumberMap = new Map<number, number>()
    let changed = sortedNums.length !== currentQuestions.length

    const nextQuestions: T[] = sortedNums.map((oldNum, idx) => {
        const newNum = idx + 1
        renumberMap.set(oldNum, newNum)
        if (oldNum !== newNum) {
            changed = true
        }
        const existing = currentQuestions[oldNum - 1]
        if (existing) {
            const nextTitle =
                existing.title && /^Câu \d+$/.test(existing.title.trim())
                    ? `Câu ${newNum}`
                    : existing.title
            const nextText = /^Điền vào ô trống số \d+$/.test(
                existing.question_text.trim()
            )
                ? `Điền vào ô trống số ${newNum}`
                : existing.question_text
            if (
                nextTitle !== existing.title ||
                nextText !== existing.question_text
            ) {
                changed = true
                return {
                    ...existing,
                    title: nextTitle,
                    question_text: nextText,
                }
            }
            return existing
        }
        changed = true
        return createQuestion(newNum)
    })

    return { nextQuestions, renumberMap, changed }
}

export function buildCueCardMarkdown(
    topic: string,
    bullets: string[],
    closing: string
): string {
    const lines: string[] = []
    if (topic.trim()) {
        lines.push(`**${topic.trim()}**`)
    }
    const validBullets = bullets.map((b) => b.trim()).filter(Boolean)
    if (validBullets.length > 0) {
        lines.push('')
        lines.push('You should say:')
        validBullets.forEach((b) => lines.push(`- ${b}`))
    }
    if (closing.trim()) {
        lines.push('')
        lines.push(closing.trim())
    }
    return lines.join('\n')
}

export function parseCueCardMarkdown(text: string): {
    topic: string
    bullets: string[]
    closing: string
} {
    if (!text || !text.trim()) {
        return { topic: '', bullets: [''], closing: '' }
    }
    const lines = text.split(/\r?\n/)
    let topic = ''
    const bullets: string[] = []
    const closingLines: string[] = []
    let inBullets = false

    for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line) continue
        if (/^you should say:?$/i.test(line)) {
            inBullets = true
            continue
        }
        if (/^[-*•]\s+/.test(line)) {
            inBullets = true
            bullets.push(line.replace(/^[-*•]\s+/, '').trim())
            continue
        }
        if (!topic && !inBullets) {
            topic = line.replace(/^\*\*(.*)\*\*$/, '$1').trim()
        } else {
            closingLines.push(line)
        }
    }

    return {
        topic,
        bullets: bullets.length > 0 ? bullets : [''],
        closing: closingLines.join(' '),
    }
}
