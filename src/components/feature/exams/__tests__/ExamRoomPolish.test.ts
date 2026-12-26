import { describe, expect, it } from 'vitest'
import { parseFallbackNoteLines } from '../noteTemplateParser'
import {
    findEvidenceInPassage,
    splitPassageIntoParagraphs,
} from '@/pages/student/exam/result/resultHelpers'

describe('Exam Room Polish helpers', () => {
    it('groups repeated note prefixes into a single heading with trimmed bullets', () => {
        const lines = parseFallbackNoteLines([
            {
                globalNumber: 1,
                questionText:
                    '‘Movement and light’: painting in the style of French impressionists - a set of [_______] is essential',
            },
            {
                globalNumber: 2,
                questionText:
                    '‘Movement and light’ - The cost is $ [_______] for two terms',
            },
            {
                globalNumber: 3,
                questionText:
                    '‘Movement and light’ - A local artist called Steve [_______]',
            },
            {
                globalNumber: 4,
                questionText:
                    '‘Clay Basics’: using the pottery wheel to make several [_______]',
            },
            {
                globalNumber: 5,
                questionText:
                    '‘Clay Basics’ - an old [_______] would be a good idea',
            },
            {
                globalNumber: 10,
                questionText: 'Payment deadline: [_______]',
            },
        ])

        expect(lines.map((l) => l.kind)).toEqual([
            'heading',
            'bullet',
            'bullet',
            'bullet',
            'heading',
            'bullet',
            'bullet',
            'bullet',
        ])
        expect(lines[0]).toEqual({
            kind: 'heading',
            text: 'Movement and light',
        })
        expect(lines[4]).toEqual({
            kind: 'heading',
            text: 'Clay Basics',
        })
    })

    it('locates the exact pottery-wheel/bowls evidence sentence instead of the Clay Basics intro', () => {
        const transcript = [
            "Manager: Now, you've also got a class called 'Clay Basics'.",
            'Woman: Oh yes, what does that involve?',
            'Manager: Students will use the pottery wheel to make two or three bowls during the term.',
        ].join('\n\n')

        const match = findEvidenceInPassage({
            passageContent: transcript,
            questionText:
                '‘Clay Basics’: using the pottery wheel to make several [_______]',
            correctAnswerText: 'bowls',
            explanation:
                'Students will use the pottery wheel to make two or three bowls.',
        })

        expect(match).not.toBeNull()
        expect(match?.quote.toLowerCase()).toContain('bowls')
        expect(match?.quote.toLowerCase()).toContain('pottery wheel')
    })

    it('reflows single-newline fragmented speaker transcripts into clean speaker turns', () => {
        const raw = [
            'Manager: Bramley Community Centre.',
            'How can I help?',
            'Woman: Oh hi. I am calling about the art classes',
            'that the centre offers.',
            'Q1',
            'Manager: Which class are you interested in?',
        ].join('\n')

        const paragraphs = splitPassageIntoParagraphs(raw)
        expect(paragraphs).toHaveLength(3)
        expect(paragraphs[0].text).toBe(
            'Manager: Bramley Community Centre. How can I help?'
        )
        expect(paragraphs[1].text).toBe(
            'Woman: Oh hi. I am calling about the art classes that the centre offers.'
        )
        expect(paragraphs[2].text).toBe(
            'Manager: Which class are you interested in?'
        )
    })
})
