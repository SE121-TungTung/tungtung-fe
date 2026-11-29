import { describe, expect, it } from 'vitest'
import { normalizeOptions } from '../test'

describe('normalizeOptions', () => {
    it('parses raw formatted option strings from seed/AI JSON cleanly', () => {
        const res = normalizeOptions([
            'A. To accommodate more international long-haul flights.',
            'B) To handle the increase in domestic budget airline traffic.',
            'C: To replace the aging facilities of Terminal 1.',
        ])

        expect(res).toEqual([
            {
                key: 'A',
                text: 'To accommodate more international long-haul flights.',
                isCorrect: false,
            },
            {
                key: 'B',
                text: 'To handle the increase in domestic budget airline traffic.',
                isCorrect: false,
            },
            {
                key: 'C',
                text: 'To replace the aging facilities of Terminal 1.',
                isCorrect: false,
            },
        ])
    })

    it('falls back to sequential alphabet keys for plain unprefixed strings', () => {
        expect(normalizeOptions(['Yes', 'No', 'Not Given'])).toEqual([
            { key: 'A', text: 'Yes', isCorrect: false },
            { key: 'B', text: 'No', isCorrect: false },
            { key: 'C', text: 'Not Given', isCorrect: false },
        ])
    })

    it('supports legacy id/label/value/content object shapes and dicts', () => {
        expect(
            normalizeOptions([
                { id: 'D', content: 'Custom text', is_correct: true },
                { label: 'E', value: 'Another text' },
            ])
        ).toEqual([
            { key: 'D', text: 'Custom text', isCorrect: true },
            { key: 'E', text: 'Another text', isCorrect: false },
        ])

        expect(normalizeOptions({ A: 'Option A', B: 'Option B' })).toEqual([
            { key: 'A', text: 'Option A', isCorrect: false },
            { key: 'B', text: 'Option B', isCorrect: false },
        ])
    })

    it('returns null for null or undefined inputs', () => {
        expect(normalizeOptions(null)).toBeNull()
        expect(normalizeOptions(undefined)).toBeNull()
    })
})
