import type { Question } from '@/types/test.types'

export type SummarySegment =
    { kind: 'text'; value: string } | { kind: 'gap'; questionIndex: number }

export interface ParsedSummaryTemplate {
    hasInlineGaps: boolean
    segments: SummarySegment[]
}

const GAP_TOKEN_RE = /\{\{gap_[^}]+?_(\d+)\}\}|\{\{(\d+)\}\}/g

export function parseSummaryGapTemplate<T extends Question>(
    questions: (T & { globalNumber?: number })[]
): ParsedSummaryTemplate {
    if (!questions.length) {
        return { hasInlineGaps: false, segments: [] }
    }

    const templateQuestion = questions.find((q) => {
        const text = q.questionText ?? ''
        GAP_TOKEN_RE.lastIndex = 0
        return GAP_TOKEN_RE.test(text)
    })

    if (!templateQuestion?.questionText) {
        return { hasInlineGaps: false, segments: [] }
    }

    const rawText = templateQuestion.questionText
    const numericTokens = new Set<number>()
    GAP_TOKEN_RE.lastIndex = 0
    let preMatch: RegExpExecArray | null = GAP_TOKEN_RE.exec(rawText)
    while (preMatch !== null) {
        if (preMatch[2] !== undefined) {
            const num = Number.parseInt(preMatch[2], 10)
            if (!Number.isNaN(num)) numericTokens.add(num)
        }
        preMatch = GAP_TOKEN_RE.exec(rawText)
    }
    const sortedDistinctNums = Array.from(numericTokens).sort((a, b) => a - b)

    const directIndexByNum = new Map<number, number>()
    questions.forEach((q, idx) => {
        if (typeof q.globalNumber === 'number') {
            directIndexByNum.set(q.globalNumber, idx)
        }
        if (
            typeof q.orderNumber === 'number' &&
            !directIndexByNum.has(q.orderNumber)
        ) {
            directIndexByNum.set(q.orderNumber, idx)
        }
    })
    const allDirectMatched =
        sortedDistinctNums.length > 0 &&
        sortedDistinctNums.every((n) => directIndexByNum.has(n))

    const segments: SummarySegment[] = []
    let lastIndex = 0
    let foundGap = false

    GAP_TOKEN_RE.lastIndex = 0
    let match: RegExpExecArray | null = GAP_TOKEN_RE.exec(rawText)

    while (match !== null) {
        if (match.index > lastIndex) {
            segments.push({
                kind: 'text',
                value: rawText.slice(lastIndex, match.index),
            })
        }

        let resolvedIndex = -1
        if (match[1] !== undefined) {
            const parsedIdx = Number.parseInt(match[1], 10)
            if (
                !Number.isNaN(parsedIdx) &&
                parsedIdx >= 0 &&
                parsedIdx < questions.length
            ) {
                resolvedIndex = parsedIdx
            }
        } else if (match[2] !== undefined) {
            const num = Number.parseInt(match[2], 10)
            if (allDirectMatched) {
                resolvedIndex = directIndexByNum.get(num) ?? -1
            } else {
                const pos = sortedDistinctNums.indexOf(num)
                if (pos >= 0 && pos < questions.length) {
                    resolvedIndex = pos
                }
            }
        }

        if (resolvedIndex >= 0) {
            foundGap = true
            segments.push({ kind: 'gap', questionIndex: resolvedIndex })
        } else {
            segments.push({ kind: 'text', value: match[0] })
        }

        lastIndex = match.index + match[0].length
        match = GAP_TOKEN_RE.exec(rawText)
    }

    if (lastIndex < rawText.length) {
        segments.push({ kind: 'text', value: rawText.slice(lastIndex) })
    }

    if (!foundGap) {
        return { hasInlineGaps: false, segments: [] }
    }

    return { hasInlineGaps: true, segments }
}
