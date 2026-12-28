import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import TeacherSchedulePage from './TeacherSchedulePage'

const mockGetWeekly = vi.fn()
const mockGetSubRequests = vi.fn()
const mockCancelSub = vi.fn()

vi.mock('@/stores/session.store', () => ({
    useSession: (sel: (s: { user: { id: string; role: string } }) => unknown) =>
        sel({ user: { id: 'teacher-1', role: 'teacher' } }),
}))

vi.mock('@/hooks/useDialog', () => ({
    useDialog: () => ({ alert: vi.fn(), confirm: vi.fn() }),
}))

vi.mock('@/lib/schedule', () => ({
    scheduleApi: {
        getWeekly: (...args: unknown[]) => mockGetWeekly(...args),
    },
}))

vi.mock('@/lib/substitutions', () => ({
    getSubstitutionRequests: (...args: unknown[]) =>
        mockGetSubRequests(...args),
    acceptSubstitution: vi.fn(),
    declineSubstitution: vi.fn(),
    cancelSubstitution: (...args: unknown[]) => mockCancelSub(...args),
}))

vi.mock('@/lib/attendance', () => ({
    generateQrToken: vi.fn(),
    startSession: vi.fn(),
    completeSession: vi.fn(),
    getSessionAttendance: vi.fn().mockResolvedValue([]),
    getAttendanceConfig: vi.fn().mockResolvedValue({
        min_rate_percent: 80,
        grace_period_min: 5,
        early_checkin_min: 15,
        alert_absence_count: 3,
    }),
    getAbsenceRequests: vi.fn().mockResolvedValue([]),
    reviewAbsenceRequest: vi.fn(),
    updateSessionJournal: vi.fn(),
    createMakeupSession: vi.fn(),
    getSessionFeedbackSummary: vi.fn().mockResolvedValue(null),
}))

vi.mock('@/lib/classes', () => ({
    getClass: vi.fn().mockResolvedValue({ students: [] }),
}))

vi.mock('@/lib/users', () => ({
    listTeacherDirectory: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/pages/admin/schedule/tabs/TeacherUnavailabilityTab', () => ({
    default: () => <div>Unavailability</div>,
}))

vi.mock('@/components/feature/schedule/views/TimeGridView', () => ({
    default: ({
        sessions,
        onSessionClick,
    }: {
        sessions: Array<{ session_id: string; class_name: string }>
        onSessionClick: (s: unknown) => void
    }) => (
        <div>
            {sessions.map((s) => (
                <button
                    key={s.session_id}
                    type="button"
                    onClick={() => onSessionClick(s)}
                >
                    {s.class_name}
                </button>
            ))}
        </div>
    ),
}))

function renderPage() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return render(
        <MemoryRouter>
            <QueryClientProvider client={qc}>
                <TeacherSchedulePage />
            </QueryClientProvider>
        </MemoryRouter>
    )
}

describe('TeacherSchedulePage', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('opens Session Action Modal with QR, attendance, start, complete, and sub actions', async () => {
        const startedAt = new Date(Date.now() - 20 * 60_000)
        const endsAt = new Date(Date.now() + 70 * 60_000)
        const fmtDate = (d: Date) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        const fmtTime = (d: Date) =>
            `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`

        mockGetWeekly.mockResolvedValue({
            schedule: [
                {
                    session_id: 's-1',
                    class_id: 'c-1',
                    class_name: 'IELTS-ALPHA',
                    teacher_name: 'GV 1',
                    room_name: 'R101',
                    session_date: fmtDate(startedAt),
                    day_of_week: 'Saturday',
                    start_time: fmtTime(startedAt),
                    end_time: fmtTime(endsAt),
                    topic: 'Listening',
                    status: 'scheduled',
                    attendance_taken: false,
                },
            ],
        })
        mockGetSubRequests.mockResolvedValue([])

        renderPage()

        await userEvent.click(
            await screen.findByRole('button', { name: 'IELTS-ALPHA' })
        )

        expect(
            screen.getByRole('button', { name: 'Bật / Xem mã QR điểm danh' })
        ).toBeEnabled()
        expect(
            screen.getByRole('button', { name: 'Điểm danh thủ công' })
        ).toBeEnabled()
        expect(
            screen.getByRole('button', { name: 'Bắt đầu buổi học' })
        ).toBeEnabled()
        expect(
            screen.getByRole('button', { name: 'Hoàn thành buổi học' })
        ).toBeEnabled()
        expect(
            screen.getByRole('button', { name: 'Gửi yêu cầu dạy thay' })
        ).toBeEnabled()
    })

    it('disables QR, attendance, start, and complete for a future session with buffer notice', async () => {
        const futureStart = new Date(Date.now() + 3 * 60 * 60_000)
        const futureEnd = new Date(futureStart.getTime() + 90 * 60_000)
        const fmtDate = (d: Date) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        const fmtTime = (d: Date) =>
            `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`

        mockGetWeekly.mockResolvedValue({
            schedule: [
                {
                    session_id: 's-future',
                    class_id: 'c-1',
                    class_name: 'TOEIC-FUTURE',
                    teacher_name: 'GV 1',
                    room_name: 'R102',
                    session_date: fmtDate(futureStart),
                    day_of_week: 'Sunday',
                    start_time: fmtTime(futureStart),
                    end_time: fmtTime(futureEnd),
                    topic: 'Reading',
                    status: 'scheduled',
                    attendance_taken: false,
                },
            ],
        })
        mockGetSubRequests.mockResolvedValue([])

        renderPage()

        await userEvent.click(
            await screen.findByRole('button', { name: 'TOEIC-FUTURE' })
        )

        expect(screen.getByText(/Chưa đến giờ mở lớp/i)).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Bật / Xem mã QR điểm danh' })
        ).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'Điểm danh thủ công' })
        ).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'Bắt đầu buổi học' })
        ).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'Hoàn thành buổi học' })
        ).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'Gửi yêu cầu dạy thay' })
        ).toBeEnabled()
    })

    it('shows open & ADMIN_ASSIGNED requests and allows cancelling own sent request', async () => {
        mockGetWeekly.mockResolvedValue({ schedule: [] })
        mockCancelSub.mockResolvedValue({})
        mockGetSubRequests.mockResolvedValue([
            {
                id: 'sub-open',
                class_session_id: 'cs-1',
                requesting_teacher_id: 'teacher-2',
                target_substitute_id: null,
                reason: 'Open sub',
                status: 'PENDING',
                class_session: {
                    class_name: 'OPEN-CLASS',
                    session_date: '2026-12-27',
                    start_time: '08:00:00',
                    end_time: '09:30:00',
                },
            },
            {
                id: 'sub-assigned',
                class_session_id: 'cs-2',
                requesting_teacher_id: 'teacher-3',
                target_substitute_id: 'teacher-1',
                reason: 'Assigned sub',
                status: 'ADMIN_ASSIGNED',
                class_session: {
                    class_name: 'ASSIGNED-CLASS',
                    session_date: '2026-12-28',
                    start_time: '13:00:00',
                    end_time: '14:30:00',
                },
            },
            {
                id: 'sub-mine',
                class_session_id: 'cs-3',
                requesting_teacher_id: 'teacher-1',
                target_substitute_id: null,
                reason: 'My request',
                status: 'PENDING',
                class_session: {
                    class_name: 'MY-CLASS',
                    session_date: '2026-12-29',
                    start_time: '18:00:00',
                    end_time: '19:30:00',
                },
            },
        ])

        renderPage()

        await waitFor(() => {
            expect(screen.getByText('Lớp: OPEN-CLASS')).toBeInTheDocument()
            expect(screen.getByText('Lớp: ASSIGNED-CLASS')).toBeInTheDocument()
            expect(screen.getByText('MY-CLASS')).toBeInTheDocument()
            expect(screen.getByText('Yêu cầu mở')).toBeInTheDocument()
            expect(screen.getByText('Admin chỉ định')).toBeInTheDocument()
        })

        await userEvent.click(
            screen.getByRole('button', { name: 'Hủy yêu cầu' })
        )
        await waitFor(() => {
            expect(mockCancelSub).toHaveBeenCalledWith('sub-mine')
        })
    })
})
