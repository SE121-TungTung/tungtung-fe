import { describe, expect, it } from 'vitest'
import { DifficultyLevel } from '@/types/test.types'
import { formatTargetBandRange, getDifficultyBadgeMeta } from './examCardMeta'

describe('formatTargetBandRange', () => {
    it('formats a typical band interval', () => {
        expect(formatTargetBandRange(5.5, 6.5)).toBe('5.5–6.5')
        expect(formatTargetBandRange(4, 5)).toBe('4.0–5.0')
    })

    it('formats high open-ended range as 7.5+', () => {
        expect(formatTargetBandRange(7.5, 9.0)).toBe('7.5+')
        expect(formatTargetBandRange(7.5, 8.5)).toBe('7.5+')
    })

    it('handles single-point or one-sided bounds', () => {
        expect(formatTargetBandRange(6.5, 6.5)).toBe('6.5')
        expect(formatTargetBandRange(6.0, null)).toBe('6.0+')
        expect(formatTargetBandRange(null, 5.5)).toBe('≤5.5')
        expect(formatTargetBandRange(null, null)).toBeNull()
    })
})

describe('getDifficultyBadgeMeta', () => {
    it('maps all five difficulty levels with distinct tones and band labels', () => {
        expect(
            getDifficultyBadgeMeta(DifficultyLevel.VERY_EASY, 3.5, 4.5)
        ).toEqual({
            label: 'Cơ bản',
            bandRange: '3.5–4.5',
            fullLabel: 'Cơ bản · 3.5–4.5',
            tone: 'easy',
        })
        expect(getDifficultyBadgeMeta(DifficultyLevel.EASY, 4.5, 5.5)).toEqual({
            label: 'Cơ bản',
            bandRange: '4.5–5.5',
            fullLabel: 'Cơ bản · 4.5–5.5',
            tone: 'easy',
        })
        expect(
            getDifficultyBadgeMeta(DifficultyLevel.MEDIUM, 5.5, 6.5)
        ).toEqual({
            label: 'Trung bình',
            bandRange: '5.5–6.5',
            fullLabel: 'Trung bình · 5.5–6.5',
            tone: 'medium',
        })
        expect(getDifficultyBadgeMeta(DifficultyLevel.HARD, 6.5, 7.5)).toEqual({
            label: 'Nâng cao',
            bandRange: '6.5–7.5',
            fullLabel: 'Nâng cao · 6.5–7.5',
            tone: 'hard',
        })
        expect(
            getDifficultyBadgeMeta(DifficultyLevel.VERY_HARD, 7.5, 9.0)
        ).toEqual({
            label: 'Chuyên sâu',
            bandRange: '7.5+',
            fullLabel: 'Chuyên sâu · 7.5+',
            tone: 'expert',
        })
    })

    it('falls back gracefully when band bounds are omitted', () => {
        expect(getDifficultyBadgeMeta(DifficultyLevel.HARD)).toEqual({
            label: 'Nâng cao',
            bandRange: null,
            fullLabel: 'Nâng cao',
            tone: 'hard',
        })
        expect(getDifficultyBadgeMeta(null)).toEqual({
            label: 'Chuẩn IELTS',
            bandRange: null,
            fullLabel: 'Chuẩn IELTS',
            tone: 'neutral',
        })
    })
})
