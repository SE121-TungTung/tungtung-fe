import { api } from './api'

export interface RecommendationTip {
    title: string
    description: string
}

export interface RecommendationMaterial {
    source?: string
    title: string
    relevance_score: number
    url?: string
}

export interface SuggestedTestItem {
    id: string
    title: string
    time_limit_minutes: number | null
    skill_area: string | null
}

export interface ActionPlanItem {
    id: string
    category: string
    title: string
    reason: string
    duration_minutes: number
    action_url: string
    badge: string
}

export interface LearningSignals {
    adaptive_quiz: {
        estimated_band: number | null
        theta: number | null
        skill_area: string | null
    } | null
    mistakes: {
        unresolved_count: number
        top_skill: string | null
    }
    flashcards: {
        due_today: number
        suggested_decks: {
            id: string
            title: string
            card_count: number
            level: string | null
            topic_tag: string | null
        }[]
    }
    pronunciation: {
        average_score: number | null
        weak_phonemes: {
            phoneme: string
            avg_score: number | null
        }[]
    }
    streak: {
        current_streak: number
        longest_streak: number
    }
    suggested_tests: SuggestedTestItem[]
}

export interface RecommendationData {
    title: string
    skill: string
    difficulty: string
    suggested_test_ids: string[]
    suggested_tests?: SuggestedTestItem[]
    action_plan?: ActionPlanItem[]
    signals?: LearningSignals
    tips: string[] | Record<string, string[]>
    materials: RecommendationMaterial[]
    suggested_course?: {
        id: string
        name: string
        level?: string
        required_band?: number
        target_band?: number
        description: string
    }
}

export interface Milestone {
    month: number
    target_band: number
    target_cefr: string
    focus: string
}

export interface RoadmapPhase {
    phase_number: number
    title: string
    weeks_range: string
    target_band: number
    target_cefr: string
    status: 'completed' | 'in_progress' | 'upcoming'
    focus_skill: string
    weekly_tasks: string[]
}

export interface LearningPath {
    estimated_weeks: number
    milestones: Milestone[]
    phases?: RoadmapPhase[]
    narrative: string
}

export interface NudgeMessage {
    message: string
    days_inactive: number
    urgency: string
}

export interface RecommendationResponse {
    id: string
    student_id: string
    generated_at: string
    is_read: boolean
    skill_scores: Record<string, number>
    attendance_rate: number | null
    target_band: number | null
    target_cefr: string | null
    predicted_band: number | null
    predicted_cefr: string | null
    weakest_skill: string | null
    estimated_weeks: number | null
    recommendation_type: string
    recommendation_data: RecommendationData
    learning_path: LearningPath
    nudge: NudgeMessage | null
}

export interface HistoryRecommendationLog {
    id: string
    generated_at: string | null
    recommendation_type: string
    is_read: boolean
    predicted_band: number | null
    target_band: number | null
    attendance_rate: number | null
    skill_scores: Record<string, number> | null
}

export interface UpdateStudyGoalPayload {
    target_band?: number
    expected_exam_date?: string
    daily_study_minutes?: number
}

export async function getTodayRecommendation(): Promise<RecommendationResponse> {
    return api<RecommendationResponse>('/api/v1/recommendations/today', {
        method: 'GET',
    })
}

export async function getLearningPath(): Promise<LearningPath> {
    return api<LearningPath>('/api/v1/recommendations/learning-path', {
        method: 'GET',
    })
}

export async function getRecommendationHistory(): Promise<
    HistoryRecommendationLog[]
> {
    return api<HistoryRecommendationLog[]>(
        '/api/v1/recommendations/history?page=1&size=50',
        { method: 'GET' }
    )
}

export async function refreshMyRecommendation(): Promise<RecommendationResponse> {
    return api<RecommendationResponse>('/api/v1/recommendations/me/refresh', {
        method: 'POST',
    })
}

export async function updateMyStudyGoal(
    payload: UpdateStudyGoalPayload
): Promise<RecommendationResponse> {
    return api<RecommendationResponse>('/api/v1/recommendations/me/goal', {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
}
