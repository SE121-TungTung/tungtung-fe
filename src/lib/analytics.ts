import { api } from '@/lib/api'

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

export async function getClassAcademicInsights(
    classId: string
): Promise<ClassAcademicInsightsResponse> {
    return api<ClassAcademicInsightsResponse>(
        `/api/v1/analytics/classes/${classId}/academic-insights`,
        { method: 'GET' }
    )
}
