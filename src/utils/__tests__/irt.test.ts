import { describe, expect, it } from 'vitest'
import {
    IRT_D,
    buildIccIifSeries,
    fisherInfo,
    pCorrect,
    thetaToBand,
    transformAbilityHistory,
} from '@/utils/irt'

describe('IRT 3PL utilities', () => {
    it('uses standard D = 1.702 and matches midpoint probability', () => {
        expect(IRT_D).toBeCloseTo(1.702, 5)
        expect(pCorrect(0, 1.2, 0, 0.25)).toBeCloseTo(0.625, 6)
        expect(pCorrect(-100, 1.2, 0, 0.2)).toBeCloseTo(0.2, 6)
        expect(pCorrect(100, 1.2, 0, 0.2)).toBeCloseTo(1, 6)
    })

    it('computes non-negative Fisher info peaking near difficulty b', () => {
        expect(fisherInfo(0, 1.2, 0, 1)).toBe(0)
        const nearB = fisherInfo(0.5, 1.4, 0.5, 0.25)
        const farB = fisherInfo(3.5, 1.4, 0.5, 0.25)
        expect(nearB).toBeGreaterThan(farB)
        expect(nearB).toBeGreaterThan(0)
    })

    it('maps theta brackets to IELTS bands matching backend', () => {
        expect(thetaToBand(-3)).toBe(3.5)
        expect(thetaToBand(-2)).toBe(4.5)
        expect(thetaToBand(-1)).toBe(5.5)
        expect(thetaToBand(0)).toBe(6.5)
        expect(thetaToBand(1)).toBe(7.5)
        expect(thetaToBand(2)).toBe(8.5)
        expect(thetaToBand(3)).toBe(9.0)
    })

    it('builds ICC and IIF curve points', () => {
        const series = buildIccIifSeries(1.2, 0, 0.25, -4, 4, 0.5)
        expect(series.length).toBeGreaterThan(10)
        expect(series[0].theta).toBe(-4)
        expect(series[series.length - 1].theta).toBe(4)
        series.forEach((pt) => {
            expect(pt.probability).toBeGreaterThanOrEqual(0.25)
            expect(pt.probability).toBeLessThanOrEqual(1)
            expect(pt.info).toBeGreaterThanOrEqual(0)
        })
    })

    it('transforms ability history with split correct/wrong difficulty scatter', () => {
        const out = transformAbilityHistory([
            {
                item_sequence: 1,
                theta_after: 0.4,
                se_after: 0.8,
                is_correct: true,
                b: 0.1,
                skill_area: 'reading',
            },
            {
                item_sequence: 2,
                theta_after: 0.1,
                se_after: 0.5,
                is_correct: false,
                b: 0.8,
                skill_area: 'grammar',
            },
        ])
        expect(out).toHaveLength(2)
        expect(out[0].itemBCorrect).toBe(0.1)
        expect(out[0].itemBWrong).toBeNull()
        expect(out[1].itemBWrong).toBe(0.8)
        expect(out[1].itemBCorrect).toBeNull()
        expect(out[0].thetaBand[0]).toBeLessThan(out[0].theta)
        expect(out[0].thetaBand[1]).toBeGreaterThan(out[0].theta)
    })
})
