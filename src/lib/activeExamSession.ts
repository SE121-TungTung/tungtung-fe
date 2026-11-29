import type { NavigateFunction } from 'react-router-dom'
import { adaptiveQuizApi } from './adaptive-quiz'
import { testApi } from './test'

export type ActiveExamKind = 'ielts_test' | 'adaptive_quiz' | 'guest_test'

export interface ActiveExamSession {
    kind: ActiveExamKind
    id: string
    testId?: string
    skillArea?: string
    title: string
    progressLabel: string
    startedAt: string
    remainingSeconds: number | null
    resumePath: string
}

interface StoredGuestAttempt {
    attemptId: string
    testId: string
    title: string
    startedAt: string
    timeLimitMinutes?: number | null
}

export const GUEST_ACTIVE_ATTEMPT_KEY = 'tungtung_guest_active_attempt'
export const PROMPTED_SESSIONS_KEY = 'tungtung_prompted_sessions_v1'
export const ENTRY_PROMPT_DISMISSED_PREFIX = 'tungtung_dismissed_exam_'

const MIN_ACTIVE_REMAINING_SECONDS = 15
const UNTIMED_MAX_AGE_MS = 24 * 60 * 60 * 1000

export function evaluateAttemptActiveWindow(
    startedAt: string,
    timeLimitMinutes?: number | null,
    nowMs = Date.now()
): { isActive: boolean; remainingSeconds: number | null } {
    const startMs = new Date(startedAt).getTime()
    if (!Number.isFinite(startMs)) {
        return { isActive: false, remainingSeconds: null }
    }

    if (
        typeof timeLimitMinutes === 'number' &&
        Number.isFinite(timeLimitMinutes) &&
        timeLimitMinutes > 0
    ) {
        const limitSec = timeLimitMinutes * 60
        const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000))
        const remainingSeconds = Math.max(0, limitSec - elapsedSec)
        return {
            isActive: remainingSeconds > MIN_ACTIVE_REMAINING_SECONDS,
            remainingSeconds,
        }
    }

    const ageMs = nowMs - startMs
    return {
        isActive: ageMs >= -60_000 && ageMs <= UNTIMED_MAX_AGE_MS,
        remainingSeconds: null,
    }
}

export function formatRemainingMinutesLabel(
    remainingSeconds: number | null
): string {
    if (remainingSeconds === null) return 'Chưa giới hạn thời gian'
    if (remainingSeconds < 60) return 'Còn dưới 1 phút'
    const mins = Math.ceil(remainingSeconds / 60)
    return `Còn khoảng ${mins} phút`
}

export function sortActiveExamSessions(
    sessions: ActiveExamSession[]
): ActiveExamSession[] {
    return [...sessions].sort(
        (a, b) =>
            new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    )
}

export async function fetchActiveStudentExamSessions(): Promise<
    ActiveExamSession[]
> {
    const [historyResult, adaptiveResult] = await Promise.allSettled([
        testApi.listMyAttemptsHistory(),
        adaptiveQuizApi.listSessions(undefined, 1, 8),
    ])

    const sessions: ActiveExamSession[] = []
    const nowMs = Date.now()

    if (
        historyResult.status === 'fulfilled' &&
        Array.isArray(historyResult.value)
    ) {
        for (const item of historyResult.value) {
            if (String(item.status).toLowerCase() !== 'in_progress') continue
            const windowInfo = evaluateAttemptActiveWindow(
                item.started_at,
                item.time_limit_minutes,
                nowMs
            )
            if (!windowInfo.isActive) continue

            sessions.push({
                kind: 'ielts_test',
                id: item.id,
                testId: item.test_id,
                skillArea: item.skill ?? undefined,
                title: item.test_title || 'Bài kiểm tra IELTS',
                progressLabel: formatRemainingMinutesLabel(
                    windowInfo.remainingSeconds
                ),
                startedAt: item.started_at,
                remainingSeconds: windowInfo.remainingSeconds,
                resumePath: `/student/tests/${item.test_id}/take/${item.id}`,
            })
        }
    }

    if (
        adaptiveResult.status === 'fulfilled' &&
        Array.isArray(adaptiveResult.value?.data)
    ) {
        for (const sess of adaptiveResult.value.data) {
            if (String(sess.status).toLowerCase() !== 'in_progress') continue
            const windowInfo = evaluateAttemptActiveWindow(
                sess.started_at,
                null,
                nowMs
            )
            if (!windowInfo.isActive) continue

            const skillTitle =
                sess.skill_area === 'listening' ? 'Listening' : 'Reading'
            sessions.push({
                kind: 'adaptive_quiz',
                id: sess.id,
                skillArea: sess.skill_area,
                title: `Đánh giá năng lực thích ứng IELTS ${skillTitle}`,
                progressLabel: `Đã hoàn thành ${sess.items_administered}/${sess.max_items} câu`,
                startedAt: sess.started_at,
                remainingSeconds: null,
                resumePath: `/student/adaptive-quiz/${sess.id}`,
            })
        }
    }

    return sortActiveExamSessions(sessions)
}

export function saveGuestActiveAttempt(payload: StoredGuestAttempt): void {
    if (typeof window === 'undefined') return
    localStorage.setItem(GUEST_ACTIVE_ATTEMPT_KEY, JSON.stringify(payload))
    localStorage.setItem(
        `guest_attempt_${payload.attemptId}`,
        JSON.stringify({
            attemptId: payload.attemptId,
            testId: payload.testId,
            startedAt: payload.startedAt,
        })
    )
}

export function clearGuestActiveAttempt(attemptId?: string): void {
    if (typeof window === 'undefined') return
    if (!attemptId) {
        localStorage.removeItem(GUEST_ACTIVE_ATTEMPT_KEY)
        return
    }
    const raw = localStorage.getItem(GUEST_ACTIVE_ATTEMPT_KEY)
    if (!raw) return
    try {
        const parsed = JSON.parse(raw) as Partial<StoredGuestAttempt>
        if (!parsed.attemptId || parsed.attemptId === attemptId) {
            localStorage.removeItem(GUEST_ACTIVE_ATTEMPT_KEY)
        }
    } catch {
        localStorage.removeItem(GUEST_ACTIVE_ATTEMPT_KEY)
    }
}

export function getGuestActiveAttempt(
    nowMs = Date.now()
): ActiveExamSession | null {
    if (typeof window === 'undefined') return null
    const raw = localStorage.getItem(GUEST_ACTIVE_ATTEMPT_KEY)
    if (!raw) return null

    try {
        const parsed = JSON.parse(raw) as StoredGuestAttempt
        if (!parsed.attemptId || !parsed.testId || !parsed.startedAt) {
            localStorage.removeItem(GUEST_ACTIVE_ATTEMPT_KEY)
            return null
        }
        const windowInfo = evaluateAttemptActiveWindow(
            parsed.startedAt,
            parsed.timeLimitMinutes,
            nowMs
        )
        if (!windowInfo.isActive) {
            localStorage.removeItem(GUEST_ACTIVE_ATTEMPT_KEY)
            return null
        }

        return {
            kind: 'guest_test',
            id: parsed.attemptId,
            testId: parsed.testId,
            title: parsed.title || 'Bài kiểm tra thử IELTS',
            progressLabel: formatRemainingMinutesLabel(
                windowInfo.remainingSeconds
            ),
            startedAt: parsed.startedAt,
            remainingSeconds: windowInfo.remainingSeconds,
            resumePath: `/public/tests/${parsed.testId}/take/${parsed.attemptId}`,
        }
    } catch {
        localStorage.removeItem(GUEST_ACTIVE_ATTEMPT_KEY)
        return null
    }
}

function readPromptedSet(): Set<string> {
    if (typeof window === 'undefined') return new Set()
    try {
        const raw = sessionStorage.getItem(PROMPTED_SESSIONS_KEY)
        if (!raw) return new Set()
        const arr = JSON.parse(raw)
        return Array.isArray(arr) ? new Set(arr.map(String)) : new Set()
    } catch {
        return new Set()
    }
}

export function isEntryPromptDismissed(sessionId: string): boolean {
    if (typeof window === 'undefined' || !sessionId) return false
    if (
        sessionStorage.getItem(
            `${ENTRY_PROMPT_DISMISSED_PREFIX}${sessionId}`
        ) === '1'
    ) {
        return true
    }
    return readPromptedSet().has(sessionId)
}

export function dismissEntryPrompt(sessionId: string): void {
    if (typeof window === 'undefined' || !sessionId) return
    sessionStorage.setItem(`${ENTRY_PROMPT_DISMISSED_PREFIX}${sessionId}`, '1')
    const set = readPromptedSet()
    set.add(sessionId)
    sessionStorage.setItem(PROMPTED_SESSIONS_KEY, JSON.stringify([...set]))
}

export function clearAttemptLocalDrafts(attemptId: string): void {
    if (typeof window === 'undefined' || !attemptId) return
    localStorage.removeItem(`testAnswers_${attemptId}`)
    localStorage.removeItem(`attempt_${attemptId}`)
    localStorage.removeItem(`guest_attempt_${attemptId}`)
    localStorage.removeItem(`speakingResults_${attemptId}`)
    localStorage.removeItem(`speakingUploads_${attemptId}`)
    clearGuestActiveAttempt(attemptId)
}

export async function cancelExamSession(
    session: ActiveExamSession,
    guestSessionId?: string
): Promise<void> {
    if (session.kind === 'ielts_test') {
        await testApi.cancelAttempt(session.id)
        clearAttemptLocalDrafts(session.id)
    } else if (session.kind === 'guest_test' && guestSessionId) {
        await testApi.cancelGuestAttempt(session.id, guestSessionId)
        clearAttemptLocalDrafts(session.id)
    } else if (session.kind === 'adaptive_quiz') {
        await adaptiveQuizApi.finishSession(session.id)
    }
}

export function resumeExamSession(
    session: ActiveExamSession,
    navigate: NavigateFunction
): void {
    if (typeof window !== 'undefined' && session.testId) {
        const attemptPayload = JSON.stringify({
            attemptId: session.id,
            testId: session.testId,
            startedAt: session.startedAt,
        })
        if (session.kind === 'ielts_test') {
            localStorage.setItem(`attempt_${session.id}`, attemptPayload)
        } else if (session.kind === 'guest_test') {
            localStorage.setItem(`guest_attempt_${session.id}`, attemptPayload)
            localStorage.setItem(`attempt_${session.id}`, attemptPayload)
        }
    }

    navigate(session.resumePath)
}
