import { describe, expect, it } from 'vitest'
import {
    countSelectedImportItems,
    getDifficultyPresetBounds,
    hasBlockingImportFlag,
    parseSortOption,
} from '@/utils/catBank'

describe('catBank helpers', () => {
    it('resolves difficulty preset bounds correctly', () => {
        expect(getDifficultyPresetBounds('')).toEqual({})
        expect(getDifficultyPresetBounds('t1')).toEqual({
            bMin: -2.5,
            bMax: -1.5001,
        })
        expect(getDifficultyPresetBounds('t5')).toEqual({
            bMin: 1.5,
            bMax: 2.5,
        })
    })

    it('parses sort selector values', () => {
        expect(parseSortOption('b_asc')).toEqual({
            sortBy: 'irt_difficulty',
            sortDir: 'asc',
        })
        expect(parseSortOption('a_desc')).toEqual({
            sortBy: 'irt_discrimination',
            sortDir: 'desc',
        })
        expect(parseSortOption('unknown')).toEqual({
            sortBy: 'created_at',
            sortDir: 'desc',
        })
    })

    it('distinguishes blocking vs soft import flags', () => {
        expect(hasBlockingImportFlag(['MISSING_ANSWER'])).toBe(true)
        expect(hasBlockingImportFlag(['DUPLICATE_IN_DB'])).toBe(true)
        expect(hasBlockingImportFlag(['MISSING_AUDIO'])).toBe(false)
        expect(hasBlockingImportFlag([])).toBe(false)
    })

    it('counts selected, warning, and error preview items', () => {
        const res = countSelectedImportItems([
            { selected: true, review_flags: [] },
            { selected: true, review_flags: ['MISSING_AUDIO'] },
            { selected: false, review_flags: ['MISSING_ANSWER'] },
        ])
        expect(res).toEqual({ selected: 2, warnings: 2, errors: 1 })
    })
})
