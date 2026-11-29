export type TableCellSegment =
    { kind: 'text'; value: string } | { kind: 'blank'; number: number }

export interface ParsedTableCompletion {
    proseInstructions: string
    headers: string[]
    rows: string[][]
    hasTableBlanks: boolean
}

const SEPARATOR_ROW_RE = /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?::?-{2,}:?\s*\|?)?$/
const BLANK_TOKEN_RE = /\{\{(\d+)\}\}/g

function parsePipeRow(line: string): string[] {
    const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
    return trimmed.split('|').map((cell) => cell.trim())
}

export function splitTableCellSegments(cell: string): TableCellSegment[] {
    const segments: TableCellSegment[] = []
    let lastIndex = 0
    BLANK_TOKEN_RE.lastIndex = 0
    let match: RegExpExecArray | null = BLANK_TOKEN_RE.exec(cell)

    while (match !== null) {
        if (match.index > lastIndex) {
            segments.push({
                kind: 'text',
                value: cell.slice(lastIndex, match.index),
            })
        }
        const num = Number.parseInt(match[1], 10)
        if (!Number.isNaN(num)) {
            segments.push({ kind: 'blank', number: num })
        } else {
            segments.push({ kind: 'text', value: match[0] })
        }
        lastIndex = match.index + match[0].length
        match = BLANK_TOKEN_RE.exec(cell)
    }

    if (lastIndex < cell.length) {
        segments.push({ kind: 'text', value: cell.slice(lastIndex) })
    }

    return segments
}

export function parseMarkdownTableInstructions(
    instructions?: string | null
): ParsedTableCompletion | null {
    if (!instructions) return null

    const lines = instructions.split(/\r?\n/)
    for (let i = 0; i < lines.length - 1; i++) {
        const headerLine = lines[i]?.trim() ?? ''
        const sepLine = lines[i + 1]?.trim() ?? ''

        if (headerLine.includes('|') && SEPARATOR_ROW_RE.test(sepLine)) {
            const headers = parsePipeRow(headerLine)
            const rows: string[][] = []
            let endIdx = i + 2

            while (endIdx < lines.length) {
                const candidate = lines[endIdx]?.trim() ?? ''
                if (!candidate || !candidate.includes('|')) break
                rows.push(parsePipeRow(candidate))
                endIdx++
            }

            if (rows.length === 0) return null

            const hasTableBlanks = rows.some((row) =>
                row.some((cell) => {
                    BLANK_TOKEN_RE.lastIndex = 0
                    return BLANK_TOKEN_RE.test(cell)
                })
            )

            if (!hasTableBlanks) return null

            const proseBefore = lines.slice(0, i).join('\n').trim()
            const proseAfter = lines.slice(endIdx).join('\n').trim()
            const proseInstructions = [proseBefore, proseAfter]
                .filter(Boolean)
                .join('\n\n')

            return {
                proseInstructions,
                headers,
                rows,
                hasTableBlanks: true,
            }
        }
    }

    return null
}
