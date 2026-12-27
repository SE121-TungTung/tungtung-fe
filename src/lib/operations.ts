import { api } from './api'

export interface OperationsOverviewResponse {
    month: string
    session_metrics: {
        total_sessions: number
        status_counts: Record<string, number>
        completion_rate: number
        cancellation_rate: number
    }
    attendance_overview: {
        average_attendance_rate: number
        min_required_rate: number
        alert_absence_count: number
        low_attendance_students_count: number
        alert_classes: Array<{
            class_id: string
            class_name: string
            attendance_rate: number
            attended_count: number
            absent_count: number
            min_required_rate: number
        }>
    }
    teacher_workload: Array<{
        teacher_id: string
        teacher_name: string
        regular_hours: number
        substitute_hours: number
        total_hours: number
        sessions_count: number
    }>
    kpi_distribution: {
        period_id: string | null
        period_name: string | null
        total_records: number
        avg_score: number | null
        buckets: Array<{ range: string; count: number }>
    }
    finance_payroll_comparison: {
        month: string
        total_payroll_cost: number
        total_tuition_revenue: number
        payroll_to_revenue_ratio: number | null
    }
    pending_queues: {
        pending_substitutions: number
        pending_kpi_disputes: number
        pending_kpi_approvals: number
        pending_absence_requests: number
    }
}

export async function getOperationsOverview(
    month?: string,
    periodId?: string
): Promise<OperationsOverviewResponse> {
    const query = new URLSearchParams()
    if (month) query.set('month', month)
    if (periodId) query.set('period_id', periodId)
    const qs = query.toString()
    return api<OperationsOverviewResponse>(
        `/api/v1/analytics/operations/overview${qs ? `?${qs}` : ''}`,
        { method: 'GET' }
    )
}
