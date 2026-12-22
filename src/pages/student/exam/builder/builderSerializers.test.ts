import { describe, expect, it } from 'vitest'
import {
    buildCueCardMarkdown,
    buildTableMarkdown,
    extractBlankNumbersFromTemplate,
    extractParagraphLabelsFromPassage,
    generateLetterRangeOptions,
    insertBlankIntoTemplate,
    nextOptionKey,
    parseAcceptedAnswers,
    parseCueCardMarkdown,
    parseTableFromInstructions,
    romanNumeral,
    serializeAcceptedAnswers,
} from './builderSerializers'

describe('builderSerializers', () => {
    it('formats roman numerals and option keys correctly', () => {
        expect(romanNumeral(1)).toBe('i')
        expect(romanNumeral(4)).toBe('iv')
        expect(romanNumeral(9)).toBe('ix')
        expect(romanNumeral(10)).toBe('x')
        expect(nextOptionKey(0)).toBe('A')
        expect(nextOptionKey(3)).toBe('D')
        expect(generateLetterRangeOptions('A', 'C')).toEqual([
            { key: 'A', text: 'Paragraph A' },
            { key: 'B', text: 'Paragraph B' },
            { key: 'C', text: 'Paragraph C' },
        ])
    })

    it('extracts paragraph labels from passage text', () => {
        const passage = [
            '(A) First paragraph content.',
            'More detail on A.',
            '(B) Second paragraph content.',
            'Paragraph C starts here.',
        ].join('\n')

        expect(extractParagraphLabelsFromPassage(passage)).toEqual([
            { key: 'A', text: 'Paragraph A' },
            { key: 'B', text: 'Paragraph B' },
            { key: 'C', text: 'Paragraph C' },
        ])
    })

    it('parses and serializes accepted answer variants', () => {
        expect(parseAcceptedAnswers('colour / color | colours')).toEqual([
            'colour',
            'color',
            'colours',
        ])
        expect(serializeAcceptedAnswers([' colour ', '', 'color'])).toBe(
            'colour / color'
        )
    })

    it('inserts blank tokens and extracts blank numbers from template', () => {
        const res = insertBlankIntoTemplate(
            'Originally grown in Ethiopia.',
            20,
            28,
            1
        )
        expect(res.nextTemplate).toBe('Originally grown in {{1}}.')
        expect(res.selectedText).toBe('Ethiopia')
        expect(
            extractBlankNumbersFromTemplate('A {{1}} and {{2}} and {{1}}')
        ).toEqual([1, 2])
    })

    it('round-trips markdown table completion instructions', () => {
        const md = buildTableMarkdown(
            ['Year', 'Event'],
            [
                ['1901', 'Discovery of {{1}}'],
                ['1902', 'Study by {{2}}'],
            ]
        )
        const parsed = parseTableFromInstructions(
            `Complete the table.\n\n${md}`
        )
        expect(parsed).not.toBeNull()
        expect(parsed?.prose).toBe('Complete the table.')
        expect(parsed?.headers).toEqual(['Year', 'Event'])
        expect(parsed?.rows).toEqual([
            ['1901', 'Discovery of {{1}}'],
            ['1902', 'Study by {{2}}'],
        ])
    })

    it('round-trips Speaking Part 2 Cue Card markdown', () => {
        const md = buildCueCardMarkdown(
            'Describe a book you enjoyed reading.',
            ['who wrote it', 'what it was about'],
            'and explain why you liked it.'
        )
        const parsed = parseCueCardMarkdown(md)
        expect(parsed.topic).toBe('Describe a book you enjoyed reading.')
        expect(parsed.bullets).toEqual(['who wrote it', 'what it was about'])
        expect(parsed.closing).toBe('and explain why you liked it.')
    })
})
