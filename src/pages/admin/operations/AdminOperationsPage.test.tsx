import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AdminOperationsPage from './AdminOperationsPage'

vi.mock('@/lib/operations', () => ({
    getOperationsOverview: vi.fn().mockResolvedValue({
        month: '2026-12',
        session_metrics: {
            total_sessions: 20,
            status_counts: { completed: 15, scheduled: 3, cancelled: 2 },
            completion_rate: 75,
            cancellation_rate: 10,
        },
        attendance_overview: {
            average_attendance_rate: 88.5,
            min_required_rate: 80,
            alert_absence_count: 3,
            low_attendance_students_count: 2,
            alert_classes: [
                {
                    class_id: 'c-1',
                    class_name: 'IELTS Intensive A',
                    attendance_rate: 72,
                    attended_count: 18,
                    absent_count: 7,
                    min_required_rate: 80,
                },
            ],
        },
        teacher_workload: [
            {
                teacher_id: 't-1',
                teacher_name: 'Nguyen Minh',
                regular_hours: 18,
                substitute_hours: 4,
                total_hours: 22,
                sessions_count: 11,
            },
        ],
        kpi_distribution: {
            period_id: 'p-1',
            period_name: 'Tháng 12/2026',
            total_records: 8,
            avg_score: 84.5,
            buckets: [
                { range: '< 60', count: 0 },
                { range: '60 - 74', count: 1 },
                { range: '75 - 89', count: 4 },
                { range: '90+', count: 3 },
            ],
        },
        finance_payroll_comparison: {
            month: '2026-12',
            total_payroll_cost: 50000000,
            total_tuition_revenue: 160000000,
            payroll_to_revenue_ratio: 31.3,
        },
        pending_queues: {
            pending_substitutions: 2,
            pending_kpi_disputes: 1,
            pending_kpi_approvals: 3,
            pending_absence_requests: 4,
        },
    }),
}))

describe('AdminOperationsPage', () => {
    it('renders KPI metrics, pending queues, and alert classes table', async () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        })
        render(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <AdminOperationsPage />
                </MemoryRouter>
            </QueryClientProvider>
        )

        await waitFor(() => {
            expect(screen.getByText('75%')).toBeInTheDocument()
        })
        expect(screen.getByText('88.5%')).toBeInTheDocument()
        expect(screen.getByText('84.5')).toBeInTheDocument()
        expect(screen.getByText('IELTS Intensive A')).toBeInTheDocument()
        expect(screen.getByText('Khiếu nại KPI & Lương')).toBeInTheDocument()
        expect(screen.getByText('Đơn xin nghỉ phép HV')).toBeInTheDocument()
    })
})
