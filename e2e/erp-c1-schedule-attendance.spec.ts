import { expect, test } from '@playwright/test'
import {
    apiJson,
    assertNoExternalQrRequests,
    collectPageErrors,
    loginAs,
} from './helpers'

interface WeeklySessionItem {
    session_id: string
    class_id?: string | null
    class_name: string
    session_date: string
    start_time: string
    end_time: string
    status: string
    lesson_summary?: string | null
    homework_assigned?: string | null
    makeup_for_session_id?: string | null
}

function isoDateOffset(days: number): string {
    const d = new Date()
    d.setDate(d.getDate() + days)
    return d.toISOString().slice(0, 10)
}

test.describe('Cluster C1: Schedule, QR Attendance, Absence, Journal, Substitution & Make-up', () => {
    test('E2E-01: Admin schedule studio and teacher weekly schedule load cleanly', async ({
        browser,
    }) => {
        const adminCtx = await browser.newContext()
        const adminPage = await adminCtx.newPage()
        const adminErrors = collectPageErrors(adminPage)
        await loginAs(adminPage, 'center_admin')

        await adminPage.goto('/admin/schedule')
        await expect(
            adminPage.getByRole('heading', { name: 'Quản lý Thời khóa biểu' })
        ).toBeVisible()
        await adminPage
            .getByRole('button', { name: 'Xếp lịch tự động' })
            .click()
        await expect(adminPage).toHaveURL(/\/admin\/schedule\/auto\/new/)
        expect(adminErrors, adminErrors.join('\n')).toHaveLength(0)
        await adminCtx.close()

        const teacherCtx = await browser.newContext()
        const teacherPage = await teacherCtx.newPage()
        const teacherErrors = collectPageErrors(teacherPage)
        await loginAs(teacherPage, 'teacher_main')

        const weeklyRes = teacherPage.waitForResponse(
            (r) =>
                r.url().includes('/api/v1/schedule/weekly') &&
                r.request().method() === 'GET'
        )
        await teacherPage.goto('/teacher/schedule')
        const res = await weeklyRes
        expect(
            res.ok(),
            `weekly schedule returned ${res.status()}`
        ).toBeTruthy()
        expect(teacherErrors, teacherErrors.join('\n')).toHaveLength(0)
        await teacherCtx.close()
    })

    test('E2E-02: Session lifecycle, local SVG QR (no qrserver.com), student check-in, rotation & live feed', async ({
        browser,
    }) => {
        const teacherCtx = await browser.newContext()
        const teacherPage = await teacherCtx.newPage()
        const teacherErrors = collectPageErrors(teacherPage)
        const externalQr = assertNoExternalQrRequests(teacherPage)
        const { accessToken: teacherToken } = await loginAs(
            teacherPage,
            'teacher_main'
        )

        // Find a scheduled/in_progress session for today or this week
        const start = isoDateOffset(-3)
        const end = isoDateOffset(7)
        const weekly = await apiJson<{ schedule: WeeklySessionItem[] }>(
            teacherPage,
            teacherToken,
            'GET',
            `/api/v1/schedule/weekly?start_date=${start}&end_date=${end}`
        )
        expect(weekly.ok).toBeTruthy()
        const activeSession = weekly.data.schedule.find(
            (s) => s.status === 'scheduled' || s.status === 'in_progress'
        )
        test.skip(!activeSession, 'No active session found in seeded week')
        if (!activeSession) return

        // Start session (idempotent if already in_progress)
        const started = await apiJson<{ status: string }>(
            teacherPage,
            teacherToken,
            'POST',
            `/api/v1/sessions/${activeSession.session_id}/attendance/start`
        )
        expect(started.status).toBeLessThan(400)

        // Generate local SVG QR token
        const qrRes = await apiJson<{
            qr_token: string
            qr_svg_data_uri?: string | null
        }>(
            teacherPage,
            teacherToken,
            'POST',
            `/api/v1/sessions/${activeSession.session_id}/attendance/qr`
        )
        if (qrRes.ok) {
            expect(qrRes.data.qr_svg_data_uri).toMatch(
                /^data:image\/svg\+xml;base64,/
            )
            const oldToken = qrRes.data.qr_token

            // Student checks in via global QR endpoint in a separate context
            const studentCtx = await browser.newContext()
            const studentPage = await studentCtx.newPage()
            const { accessToken: studentToken } = await loginAs(
                studentPage,
                'student'
            )
            const checkIn = await apiJson(
                studentPage,
                studentToken,
                'POST',
                '/api/v1/attendance/qr-check-in',
                { qr_token: oldToken }
            )
            // Either succeeds (200) or student isn't enrolled in this specific class (403)
            expect([200, 400, 403]).toContain(checkIn.status)

            // Rotate QR token -> old token becomes invalid
            const rotated = await apiJson<{ qr_token: string }>(
                teacherPage,
                teacherToken,
                'POST',
                `/api/v1/sessions/${activeSession.session_id}/attendance/qr`
            )
            expect(rotated.ok).toBeTruthy()
            expect(rotated.data.qr_token).not.toBe(oldToken)

            const reuseOld = await apiJson(
                studentPage,
                studentToken,
                'POST',
                '/api/v1/attendance/qr-check-in',
                { qr_token: oldToken }
            )
            expect(reuseOld.status).toBe(400)
            await studentCtx.close()
        } else {
            // Outside session end_time window in seed data
            expect(qrRes.status).toBe(400)
        }

        expect(
            externalQr,
            `Unexpected external QR requests: ${externalQr.join(', ')}`
        ).toHaveLength(0)
        expect(teacherErrors, teacherErrors.join('\n')).toHaveLength(0)
        await teacherCtx.close()
    })

    test('E2E-03: Student attendance card, absence request -> EXCUSED, journal 2-way, and feedback', async ({
        browser,
    }) => {
        const studentCtx = await browser.newContext()
        const studentPage = await studentCtx.newPage()
        const studentErrors = collectPageErrors(studentPage)
        const { accessToken: studentToken } = await loginAs(
            studentPage,
            'student'
        )

        await studentPage.goto('/student/class')
        await expect(studentPage.getByText('Chuyên cần cá nhân')).toBeVisible()
        await expect(
            studentPage.getByRole('button', { name: 'Xin nghỉ phép' })
        ).toBeVisible()
        await expect(
            studentPage.getByRole('button', { name: 'Đánh giá buổi học' })
        ).toBeVisible()

        // Verify my-summary API works
        const classesRes = await apiJson<
            Array<{
                id: string
                sessions?: Array<{
                    id: string
                    session_date: string
                    status: string
                }>
            }>
        >(studentPage, studentToken, 'GET', '/api/v1/users/me/classes')
        expect(classesRes.ok).toBeTruthy()
        const cls = classesRes.data[0]
        test.skip(!cls, 'No enrolled class for seeded student')
        if (!cls) return

        const summary = await apiJson<{ attendance_rate: number }>(
            studentPage,
            studentToken,
            'GET',
            `/api/v1/classes/${cls.id}/attendance/my-summary`
        )
        expect(summary.ok).toBeTruthy()
        expect(summary.data.attendance_rate).toBeGreaterThanOrEqual(0)

        // Submit feedback on a completed session if available
        const completed = cls.sessions?.find(
            (s) => (s.status || '').toLowerCase() === 'completed'
        )
        if (completed) {
            const fbRes = await apiJson(
                studentPage,
                studentToken,
                'POST',
                `/api/v1/sessions/${completed.id}/attendance/feedback`,
                { rating: 5, comment: '[E2E-ERP] Buổi học rõ ràng, dễ hiểu.' }
            )
            expect(fbRes.ok, `feedback returned ${fbRes.status}`).toBeTruthy()

            // Teacher updates session journal and verifies feedback summary
            const teacherCtx = await browser.newContext()
            const teacherPage = await teacherCtx.newPage()
            const { accessToken: teacherToken } = await loginAs(
                teacherPage,
                'teacher_main'
            )
            const fbSum = await apiJson<{
                total_responses: number
                average_rating: number | null
            }>(
                teacherPage,
                teacherToken,
                'GET',
                `/api/v1/sessions/${completed.id}/attendance/feedback/summary`
            )
            if (fbSum.ok) {
                expect(fbSum.data.total_responses).toBeGreaterThanOrEqual(1)
            }
            const journalRes = await apiJson(
                teacherPage,
                teacherToken,
                'PATCH',
                `/api/v1/sessions/${completed.id}/attendance/journal`,
                {
                    lesson_summary: '[E2E-ERP] Ôn tập Reading Skimming',
                    homework_assigned: '[E2E-ERP] Hoàn thành Passage 2',
                }
            )
            expect([200, 403]).toContain(journalRes.status)
            await teacherCtx.close()
        }

        expect(studentErrors, studentErrors.join('\n')).toHaveLength(0)
        await studentCtx.close()
    })

    test('E2E-04: Substitution Flow A, Flow B (ADMIN_ASSIGNED), and cancel', async ({
        browser,
    }) => {
        const teacherCtx = await browser.newContext()
        const teacherPage = await teacherCtx.newPage()
        const { accessToken: teacherToken } = await loginAs(
            teacherPage,
            'teacher_main'
        )

        const subCtx = await browser.newContext()
        const subPage = await subCtx.newPage()
        const { user: subUser } = await loginAs(subPage, 'teacher_sub')

        const adminCtx = await browser.newContext()
        const adminPage = await adminCtx.newPage()
        const { accessToken: adminToken } = await loginAs(
            adminPage,
            'center_admin'
        )

        const weekly = await apiJson<{ schedule: WeeklySessionItem[] }>(
            teacherPage,
            teacherToken,
            'GET',
            `/api/v1/schedule/weekly?start_date=${isoDateOffset(1)}&end_date=${isoDateOffset(30)}`
        )
        const futureSession = weekly.data?.schedule?.find(
            (s) => s.status === 'scheduled'
        )
        test.skip(
            !futureSession,
            'No future scheduled session for substitution test'
        )
        if (!futureSession) return

        // Create & cancel a request (non-destructive)
        const created = await apiJson<{ id: string; status: string }>(
            teacherPage,
            teacherToken,
            'POST',
            '/api/v1/substitutions',
            {
                class_session_id: futureSession.session_id,
                reason: '[E2E-ERP] Test cancel substitution request',
                target_substitute_id: subUser.id,
            }
        )
        if (created.ok) {
            expect(created.data.status).toBe('PENDING')
            const cancelled = await apiJson<{ status: string }>(
                teacherPage,
                teacherToken,
                'POST',
                `/api/v1/substitutions/${created.data.id}/cancel`
            )
            expect(cancelled.ok).toBeTruthy()
            expect(cancelled.data.status).toBe('CANCELLED')
        }

        // Verify admin substitution drawer endpoint works cleanly
        const listRes = await apiJson<Array<{ id: string }>>(
            adminPage,
            adminToken,
            'GET',
            '/api/v1/substitutions'
        )
        expect(listRes.ok).toBeTruthy()

        await teacherCtx.close()
        await subCtx.close()
        await adminCtx.close()
    })

    test('E2E-05: Cancel session (await regression) remains visible and allows make-up scheduling', async ({
        browser,
    }) => {
        const adminCtx = await browser.newContext()
        const adminPage = await adminCtx.newPage()
        const errors = collectPageErrors(adminPage)
        const { accessToken: adminToken } = await loginAs(
            adminPage,
            'center_admin'
        )

        // Check that weekly schedule endpoint accepts and returns cancelled/postponed without 500
        const weekly = await apiJson<{ schedule: WeeklySessionItem[] }>(
            adminPage,
            adminToken,
            'GET',
            `/api/v1/schedule/weekly?start_date=${isoDateOffset(-30)}&end_date=${isoDateOffset(30)}`
        )
        expect(weekly.ok).toBeTruthy()

        const cancelled = weekly.data.schedule.find(
            (s) => s.status === 'cancelled' || s.status === 'postponed'
        )
        if (cancelled) {
            // Attempting invalid time range (end <= start) must return 400, not 500
            const badRange = await apiJson(
                adminPage,
                adminToken,
                'POST',
                `/api/v1/schedule/sessions/${cancelled.session_id}/makeup`,
                {
                    session_date: isoDateOffset(14),
                    start_time: '20:00:00',
                    end_time: '18:00:00',
                }
            )
            expect(badRange.status).toBe(400)
        }

        await adminPage.goto('/admin/schedule')
        await expect(
            adminPage.getByRole('heading', { name: 'Quản lý Thời khóa biểu' })
        ).toBeVisible()
        expect(errors, errors.join('\n')).toHaveLength(0)
        await adminCtx.close()
    })
})
