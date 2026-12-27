import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import StudentAttendanceCard from './StudentAttendanceCard'

vi.mock('@/lib/attendance', () => ({
    getMyClassAttendanceSummary: vi.fn().mockResolvedValue({
        class_id: 'cls-1',
        class_name: 'TOEIC 700',
        total_sessions: 20,
        marked_sessions: 10,
        present_count: 7,
        late_count: 1,
        absent_count: 1,
        excused_count: 1,
        attendance_rate: 88.9,
        min_required_rate: 80,
        alert_absence_count: 3,
        remaining_allowed_absences: 3,
        certificate_eligible: true,
    }),
    getAbsenceRequests: vi.fn().mockResolvedValue([
        {
            id: 'req-1',
            student_id: 'stu-1',
            session_id: 'ses-2',
            session_date: '2026-12-30',
            class_id: 'cls-1',
            reason: 'Bị ốm',
            status: 'pending',
        },
    ]),
    createAbsenceRequest: vi.fn(),
    submitSessionFeedback: vi.fn(),
}))

vi.mock('@/hooks/useDialog', () => ({
    useDialog: () => ({ alert: vi.fn() }),
}))

describe('StudentAttendanceCard', () => {
    it('renders personal attendance rate, remaining absences, and action buttons', async () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        })
        render(
            <QueryClientProvider client={qc}>
                <StudentAttendanceCard
                    classId="cls-1"
                    sessions={[
                        {
                            id: 'ses-1',
                            session_date: '2026-12-20',
                            status: 'completed',
                        },
                        {
                            id: 'ses-2',
                            session_date: '2026-12-30',
                            status: 'scheduled',
                        },
                    ]}
                />
            </QueryClientProvider>
        )

        await waitFor(() => {
            expect(screen.getByText('88.9%')).toBeInTheDocument()
        })
        expect(
            screen.getByText(/Còn được nghỉ tối đa 3 buổi/i)
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Xin nghỉ phép' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Đánh giá buổi học' })
        ).toBeInTheDocument()
        expect(screen.getByText('Chờ duyệt')).toBeInTheDocument()
    })
})
