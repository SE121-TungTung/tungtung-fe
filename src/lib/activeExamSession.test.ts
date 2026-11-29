import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    clearGuestActiveAttempt,
    dismissEntryPrompt,
    evaluateAttemptActiveWindow,
    formatRemainingMinutesLabel,
    getGuestActiveAttempt,
    isEntryPromptDismissed,
    resumeExamSession,
    saveGuestActiveAttempt,
    sortActiveExamSessions,
    type ActiveExamSession,
} from './activeExamSession'

describe('activeExamSession helpers', () => {
    beforeEach(() => {
        localStorage.clear()
        sessionStorage.clear()
        vi.restoreAllMocks()
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('evaluates active window accurately for timed and untimed attempts', () => {
        const now = Date.UTC(2026, 10, 25, 12, 0, 0)
        const tenMinsAgo = new Date(now - 10 * 60 * 1000).toISOString()
        const fiftyNineMinsAndFiftySecsAgo = new Date(
            now - (59 * 60 + 50) * 1000
        ).toISOString()
        const twoDaysAgo = new Date(now - 48 * 60 * 60 * 1000).toISOString()

        const activeTimed = evaluateAttemptActiveWindow(tenMinsAgo, 60, now)
        expect(activeTimed.isActive).toBe(true)
        expect(activeTimed.remainingSeconds).toBe(50 * 60)
        expect(formatRemainingMinutesLabel(activeTimed.remainingSeconds)).toBe(
            'Còn khoảng 50 phút'
        )

        const almostExpired = evaluateAttemptActiveWindow(
            fiftyNineMinsAndFiftySecsAgo,
            60,
            now
        )
        expect(almostExpired.isActive).toBe(false)
        expect(almostExpired.remainingSeconds).toBe(10)

        expect(evaluateAttemptActiveWindow(tenMinsAgo, null, now)).toEqual({
            isActive: true,
            remainingSeconds: null,
        })
        expect(evaluateAttemptActiveWindow(twoDaysAgo, null, now)).toEqual({
            isActive: false,
            remainingSeconds: null,
        })
    })

    it('manages guest active attempt persistence, expiration cleanup, and resume navigation', () => {
        const now = Date.now()
        saveGuestActiveAttempt({
            attemptId: 'att-g1',
            testId: 'test-1',
            title: 'IELTS Reading Mock 1',
            startedAt: new Date(now - 5 * 60 * 1000).toISOString(),
            timeLimitMinutes: 60,
        })

        const active = getGuestActiveAttempt(now)
        expect(active).not.toBeNull()
        expect(active?.kind).toBe('guest_test')
        expect(active?.resumePath).toBe('/public/tests/test-1/take/att-g1')

        const navSpy = vi.fn()
        resumeExamSession(active!, navSpy)
        expect(navSpy).toHaveBeenCalledWith('/public/tests/test-1/take/att-g1')
        expect(localStorage.getItem('guest_attempt_att-g1')).not.toBeNull()

        clearGuestActiveAttempt('att-g1')
        expect(getGuestActiveAttempt(now)).toBeNull()
    })

    it('tracks entry prompt dismissals per session and sorts active sessions newest first', () => {
        expect(isEntryPromptDismissed('s-1')).toBe(false)
        dismissEntryPrompt('s-1')
        expect(isEntryPromptDismissed('s-1')).toBe(true)

        const older: ActiveExamSession = {
            kind: 'ielts_test',
            id: 'old',
            title: 'Older Test',
            progressLabel: 'Còn khoảng 20 phút',
            startedAt: '2026-11-25T08:00:00Z',
            remainingSeconds: 1200,
            resumePath: '/student/tests/t1/take/old',
        }
        const newer: ActiveExamSession = {
            kind: 'adaptive_quiz',
            id: 'new',
            title: 'Adaptive Reading',
            progressLabel: 'Đã hoàn thành 4/20 câu',
            startedAt: '2026-11-25T10:00:00Z',
            remainingSeconds: null,
            resumePath: '/student/adaptive-quiz/new',
        }
        const sorted = sortActiveExamSessions([older, newer])
        expect(sorted.map((s) => s.id)).toEqual(['new', 'old'])
    })
})
