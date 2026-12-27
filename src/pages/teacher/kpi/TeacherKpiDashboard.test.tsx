import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import TeacherKpiDashboard from './TeacherKpiDashboard'

globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
} as unknown as typeof ResizeObserver

vi.mock('@/stores/session.store', () => ({
    useSession: (sel: (s: { user: { id: string; role: string } }) => unknown) =>
        sel({ user: { id: 't-1', role: 'teacher' } }),
}))

vi.mock('@/hooks/useDialog', () => ({
    useDialog: () => ({ alert: vi.fn(), confirm: vi.fn() }),
}))

vi.mock('@/lib/substitutions', () => ({
    getSubstitutionRequests: vi.fn().mockResolvedValue([]),
    acceptSubstitution: vi.fn(),
    declineSubstitution: vi.fn(),
}))

vi.mock('@/components/common/input/KpiPeriodSelector', () => ({
    KpiPeriodSelector: ({ onChange }: { onChange: (v: string) => void }) => (
        <button type="button" onClick={() => onChange('p-1')}>
            Select P1
        </button>
    ),
}))

const mockUseMyKpiRecord = vi.fn()
const mockUseKpiBenchmark = vi.fn()
const mockUseMyKpiLivePreview = vi.fn()

vi.mock('@/hooks/domain/useKpi', () => ({
    useMyKpiRecord: (...args: unknown[]) => mockUseMyKpiRecord(...args),
    useKpiBenchmark: (...args: unknown[]) => mockUseKpiBenchmark(...args),
    useMyKpiLivePreview: (...args: unknown[]) =>
        mockUseMyKpiLivePreview(...args),
    useCreateKpiDispute: () => ({ mutate: vi.fn(), isPending: false }),
    useMyKpiDisputes: () => ({ data: { data: [] } }),
    useStaffKpiHistory: () => ({ data: [], isLoading: false, error: null }),
}))

function renderDashboard() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return render(
        <MemoryRouter>
            <QueryClientProvider client={qc}>
                <TeacherKpiDashboard />
            </QueryClientProvider>
        </MemoryRouter>
    )
}

describe('TeacherKpiDashboard', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('renders live KPI preview, anonymous benchmark, and dispute countdown', async () => {
        mockUseMyKpiLivePreview.mockReturnValue({
            data: {
                period_id: 'p-1',
                period_name: 'Kỳ 12/2026',
                teaching_hours: 12,
                regular_hours: 10,
                substitute_hours: 2,
                estimated_total_score: 0.85,
                estimated_bonus_amount: 8500000,
                pending_grading_count: 3,
                urgent_grading_count: 1,
                avg_attendance_rate: 91.5,
                metrics: [],
                nudges: [
                    {
                        severity: 'urgent',
                        title: 'Có 1 bài chấm sắp/đã quá hạn SLA 48h',
                        detail: 'Hoàn tất ngay.',
                        action_url: '/teacher/grading',
                    },
                ],
            },
        })
        mockUseKpiBenchmark.mockReturnValue({
            data: {
                period_id: 'p-1',
                period_name: 'Kỳ 12/2026',
                sample_size: 5,
                center_avg_score: 0.78,
                center_median_score: 0.8,
                my_score: 0.85,
                my_percentile: 80,
                metric_benchmarks: [],
            },
        })
        mockUseMyKpiRecord.mockReturnValue({
            isLoading: false,
            data: {
                id: 'rec-1',
                staff_id: 't-1',
                period: {
                    id: 'p-1',
                    name: 'Kỳ 12/2026',
                    period_type: 'MONTHLY',
                    start_date: '2026-12-01',
                    end_date: '2026-12-31',
                    is_active: true,
                },
                template: {
                    id: 'tpl-1',
                    name: 'KPI GV',
                    contract_type: 'FULL_TIME',
                    max_bonus_amount: 10000000,
                    bonus_type: 'FIXED_PER_PERIOD',
                    version: 2,
                    is_active: true,
                },
                total_score: 0.85,
                bonus_amount: 8500000,
                teaching_hours: 12,
                approval_status: 'APPROVED',
                approved_at: new Date(
                    Date.now() - 2 * 60 * 60 * 1000
                ).toISOString(),
                metrics: [],
            },
        })

        renderDashboard()

        await waitFor(() => {
            expect(screen.getAllByText('12h').length).toBeGreaterThanOrEqual(1)
            expect(screen.getByText('91.5%')).toBeInTheDocument()
            expect(
                screen.getByText('Có 1 bài chấm sắp/đã quá hạn SLA 48h')
            ).toBeInTheDocument()
            expect(
                screen.getByText('So sánh với Trung bình Trung tâm (Ẩn danh)')
            ).toBeInTheDocument()
            expect(screen.getByText('78.0%')).toBeInTheDocument()
            expect(
                screen.getByRole('button', { name: 'Gửi khiếu nại điểm KPI' })
            ).not.toBeDisabled()
        })
    })
})
