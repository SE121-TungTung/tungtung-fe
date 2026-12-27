import { API, api, getAccessToken } from '@/lib/api'

export interface SkillMistakeBreakdown {
    skill: string
    total: number
    unresolved: number
}

export interface TopMistakeItem {
    skill: string
    question_text: string
    occurrences: number
    affected_students: number
}

export interface WeakPhonemeItem {
    phoneme: string
    avg_score: number | null
    total_attempts: number
    affected_students: number
}

export interface StudentAcademicSnapshot {
    student_id: string
    student_name: string
    skill_scores: Record<string, number | null>
    unresolved_mistakes: number
    total_mistakes: number
    avg_pronunciation_score: number | null
    tests_completed: number
}

export interface ClassAcademicInsightsResponse {
    class_id: string
    total_students: number
    skill_averages: Record<string, number | null>
    mistakes_by_skill: SkillMistakeBreakdown[]
    top_mistakes: TopMistakeItem[]
    pronunciation_summary: {
        average_score: number | null
        weak_phonemes: WeakPhonemeItem[]
    }
    students: StudentAcademicSnapshot[]
}

export interface CenterOverviewResponse {
    days: number
    generated_at: string
    kpi: {
        active_students: number
        active_classes: number
        avg_attendance_rate: number
        avg_streak: number
        wau_count: number
        participation_rate: number
        at_risk_students_count: number
        certificates_issued: number
    }
    enrollment_funnel: { stage: string; count: number }[]
    streak_distribution: { bucket: string; count: number }[]
    activity_summary: {
        tests_submitted: number
        flashcard_reviews: number
        pronunciation_practices: number
        substitutions_count: number
    }
}

export interface ClassComparisonItem {
    class_id: string
    class_name: string
    course_name: string
    teacher_name: string
    status: string
    current_students: number
    max_students: number
    fill_rate: number
    avg_attendance_rate: number
    avg_streak: number
    avg_grade: number | null
    at_risk_count: number
}

export async function getClassAcademicInsights(
    classId: string
): Promise<ClassAcademicInsightsResponse> {
    return api<ClassAcademicInsightsResponse>(
        `/api/v1/analytics/classes/${classId}/academic-insights`,
        { method: 'GET' }
    )
}

export async function getCenterOverview(
    days = 30
): Promise<CenterOverviewResponse> {
    return api<CenterOverviewResponse>(
        `/api/v1/analytics/center/overview?days=${days}`,
        { method: 'GET' }
    )
}

export async function getCenterClassesComparison(): Promise<
    ClassComparisonItem[]
> {
    return api<ClassComparisonItem[]>(
        '/api/v1/analytics/center/classes-comparison',
        { method: 'GET' }
    )
}

async function downloadReportFile(
    path: string,
    fallbackFilename: string
): Promise<void> {
    const token = getAccessToken()
    const response = await fetch(`${API}${path}`, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    if (!response.ok) {
        throw new Error(`Xuất báo cáo thất bại (HTTP ${response.status}).`)
    }

    const disposition = response.headers.get('Content-Disposition') ?? ''
    const match = disposition.match(/filename="?([^";]+)"?/i)
    const filename = match?.[1] || fallbackFilename

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
}

export async function downloadCenterAnalyticsExcel(days = 30): Promise<void> {
    const today = new Date().toISOString().slice(0, 10)
    await downloadReportFile(
        `/api/v1/analytics/center/export-xlsx?days=${days}`,
        `tungtung-center-analytics-${today}.xlsx`
    )
}

export async function downloadClassAnalyticsExcel(
    classId: string
): Promise<void> {
    const today = new Date().toISOString().slice(0, 10)
    await downloadReportFile(
        `/api/v1/analytics/classes/${classId}/export-xlsx`,
        `tungtung-class-report-${today}.xlsx`
    )
}

export async function downloadCenterAnalyticsCsv(days = 30): Promise<void> {
    const today = new Date().toISOString().slice(0, 10)
    await downloadReportFile(
        `/api/v1/analytics/center/export-csv?days=${days}`,
        `tungtung-center-analytics-${today}.csv`
    )
}

export async function downloadClassAnalyticsCsv(
    classId: string
): Promise<void> {
    const today = new Date().toISOString().slice(0, 10)
    await downloadReportFile(
        `/api/v1/analytics/classes/${classId}/export-csv`,
        `tungtung-class-report-${today}.csv`
    )
}
