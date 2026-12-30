import { api } from '@/lib/api'

export interface DailySessionStep {
    id: string
    step_number: number
    activity_type: string
    title: string
    reason_vi: string
    signal_source: string
    duration_minutes: number
    action_url: string
    completed: boolean
}

export interface RoadmapUnit {
    id: string
    stage_number: number
    stage_title: string
    unit_order: number
    title: string
    description: string | null
    skill: string
    activity_type: string
    estimated_minutes: number
    action_url: string
    resource_ref_id: string | null
    is_checkpoint: boolean
    status: 'locked' | 'available' | 'in_progress' | 'completed' | string
    completed_at: string | null
}

export interface RoadmapEventItem {
    id: string
    event_type: string
    summary_vi: string
    delta_band: number | null
    triggered_ai: boolean
    created_at: string | null
}

export interface RoadmapSignalsSnapshot {
    exam_scores?: {
        latest_band: number | null
        attempt_count: number
        weakest_skill: string | null
    }
    pronunciation?: {
        avg_score: number | null
        practice_count: number
        weak_phoneme: string | null
    }
    flashcards?: {
        due_today: number
        requeue_count: number
        avg_stability: number
    }
    adaptive_quiz?: {
        estimated_band: number | null
        theta: number | null
        skill_area: string | null
    }
    attendance?: {
        attendance_rate: number | null
        current_streak: number
    }
    mistakes?: {
        unresolved_count: number
        top_skill: string | null
    }
}

export interface StudentRoadmapData {
    id: string
    student_id: string
    template_id: string | null
    current_band: number
    target_band: number
    weakest_skill: string | null
    expected_exam_date: string | null
    daily_study_minutes: number
    estimated_weeks: number
    current_stage: number
    completion_pct: number
    ai_narrative: string | null
    ai_narrative_updated_at: string | null
    today_session_date: string | null
    today_session_steps: DailySessionStep[]
    signals_snapshot: RoadmapSignalsSnapshot
    last_event_at: string | null
    units: RoadmapUnit[]
    events: RoadmapEventItem[]
}

export interface UpdateRoadmapGoalPayload {
    target_band?: number
    expected_exam_date?: string
    daily_study_minutes?: number
}

const BASE = '/api/v1/roadmap'

export async function getMyRoadmap(): Promise<StudentRoadmapData> {
    return api<StudentRoadmapData>(`${BASE}/me`, { method: 'GET' })
}

export async function completeDailyStep(
    stepId: string
): Promise<StudentRoadmapData> {
    return api<StudentRoadmapData>(
        `${BASE}/me/steps/${encodeURIComponent(stepId)}/complete`,
        { method: 'POST' }
    )
}

export async function completeRoadmapUnit(
    unitId: string
): Promise<StudentRoadmapData> {
    return api<StudentRoadmapData>(
        `${BASE}/me/units/${encodeURIComponent(unitId)}/complete`,
        { method: 'POST' }
    )
}

export async function updateRoadmapGoal(
    payload: UpdateRoadmapGoalPayload
): Promise<StudentRoadmapData> {
    return api<StudentRoadmapData>(`${BASE}/me/goal`, {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
}
