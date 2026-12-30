/**
 * Shared 3PL Item Response Theory (IRT) utilities.
 * Mirrors backend `app/services/adaptive_quiz/cat_engine.py` with D = 1.702.
 */

export const IRT_D = 1.702

export interface AbilityPointInput {
    item_sequence: number
    theta_after: number
    se_after: number
    is_correct?: boolean
    b?: number | null
    skill_area?: string | null
}

export interface AbilityChartPoint {
    itemIndex: number
    itemLabel: string
    theta: number
    se: number
    thetaUpper: number
    thetaLower: number
    thetaBand: [number, number]
    isCorrect?: boolean
    itemB: number | null
    itemBCorrect: number | null
    itemBWrong: number | null
    skillArea: string | null
}

/**
 * 3PL probability of correct response:
 * P(theta) = c + (1 - c) / (1 + exp(-D * a * (theta - b)))
 */
export function pCorrect(
    theta: number,
    a: number,
    b: number,
    c: number
): number {
    const z = IRT_D * a * (theta - b)
    if (z < -40) return c
    if (z > 40) return 1
    return c + (1 - c) / (1 + Math.exp(-z))
}

/**
 * 3PL Fisher Information at ability theta:
 * I(theta) = (P'(theta))^2 / (P(theta) * (1 - P(theta)))
 */
export function fisherInfo(
    theta: number,
    a: number,
    b: number,
    c: number
): number {
    const p = pCorrect(theta, a, b, c)
    const q = 1 - p
    const denomC = 1 - c
    if (denomC <= 0 || p * q <= 1e-12) return 0
    const pPrime = (IRT_D * a * (p - c) * q) / denomC
    return Math.max(0, (pPrime * pPrime) / (p * q))
}

/**
 * Convert latent ability theta to estimated IELTS Band (3.5 – 9.0).
 */
export function thetaToBand(theta: number): number {
    if (theta < -2.5) return 3.5
    if (theta < -1.5) return 4.5
    if (theta < -0.5) return 5.5
    if (theta < 0.5) return 6.5
    if (theta < 1.5) return 7.5
    if (theta < 2.5) return 8.5
    return 9.0
}

/**
 * Generate evenly spaced points for live ICC and Fisher Information (IIF) curves.
 */
export function buildIccIifSeries(
    a: number,
    b: number,
    c: number,
    minTheta: number = -4,
    maxTheta: number = 4,
    step: number = 0.25
): { theta: number; probability: number; info: number }[] {
    const pts: { theta: number; probability: number; info: number }[] = []
    for (let t = minTheta; t <= maxTheta + 0.001; t += step) {
        const theta = Number(t.toFixed(2))
        pts.push({
            theta,
            probability: Number(pCorrect(theta, a, b, c).toFixed(3)),
            info: Number(fisherInfo(theta, a, b, c).toFixed(3)),
        })
    }
    return pts
}

/**
 * Normalize raw adaptive session theta_history items for convergence and SE charts.
 */
export function transformAbilityHistory(
    history: AbilityPointInput[]
): AbilityChartPoint[] {
    return history.map((h) => {
        const clampedTheta = Math.max(-3.0, Math.min(3.0, h.theta_after))
        const displaySE = Math.min(1.2, Math.max(0.05, h.se_after))
        const lower = Number(
            Math.max(-3.4, clampedTheta - displaySE).toFixed(2)
        )
        const upper = Number(Math.min(3.4, clampedTheta + displaySE).toFixed(2))
        const itemB =
            typeof h.b === 'number' && Number.isFinite(h.b)
                ? Number(Math.max(-3.0, Math.min(3.0, h.b)).toFixed(2))
                : null
        return {
            itemIndex: h.item_sequence,
            itemLabel: `Câu ${h.item_sequence}`,
            theta: Number(clampedTheta.toFixed(2)),
            se: Number(displaySE.toFixed(2)),
            thetaUpper: upper,
            thetaLower: lower,
            thetaBand: [lower, upper],
            isCorrect: h.is_correct,
            itemB,
            itemBCorrect: h.is_correct === true ? itemB : null,
            itemBWrong: h.is_correct === false ? itemB : null,
            skillArea: h.skill_area ?? null,
        }
    })
}
