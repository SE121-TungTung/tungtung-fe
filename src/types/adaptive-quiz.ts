/**
 * TypeScript definitions for Adaptive Quiz (Computerized Adaptive Testing & Item Response Theory).
 */

export type AdaptiveSessionStatus = 'in_progress' | 'completed' | 'expired'

export type AdaptiveSessionPurpose =
    'practice' | 'placement' | 'progress_check' | 'roadmap_checkpoint'

export type AdaptiveStopReason =
    | 'se_threshold'
    | 'max_items'
    | 'timeout'
    | 'user_quit'
    | 'pool_exhausted'
    | 'no_responses'

export type AdaptiveSkillArea =
    'reading' | 'listening' | 'grammar' | 'vocabulary' | 'mixed'

export interface ThetaHistoryItem {
    item_position: number
    theta: number
    se: number
    is_correct?: boolean
    question_id?: string
    a?: number
    b?: number
    c?: number
    fisher_info?: number
    skill_area?: string
    question_type?: string
}

export interface SkillBreakdownEntry {
    theta: number
    se: number
    band: number
    n: number
}

export interface SuggestedCourseSummary {
    id: string
    name: string
    level?: string
    description?: string | null
}

export interface SessionReport {
    suggested_course?: SuggestedCourseSummary | null
    skill_breakdown?: Record<string, SkillBreakdownEntry>
    prior_theta?: number | null
    prior_band?: number | null
    delta_theta?: number | null
    delta_band?: number | null
    insufficient_data?: boolean
    reason?: string | null
}

export interface InspectorInfo {
    irt_a: number
    irt_b: number
    irt_c: number
    fisher_info: number
    selection_reason: string
    skill_area: string
    question_type: string
}

export interface AdaptiveSession {
    id: string
    user_id: string
    skill_area: AdaptiveSkillArea
    purpose?: AdaptiveSessionPurpose
    assignment_id?: string | null
    blueprint?: Record<string, number> | null
    skill_breakdown?: Record<string, SkillBreakdownEntry> | null
    report?: SessionReport | null
    theta_initial: number
    theta_current: number
    theta_final: number | null
    se_current: number
    se_final: number | null
    items_administered: number
    max_items: number
    stop_reason: string | null
    estimated_band: number | null
    status: AdaptiveSessionStatus
    started_at: string
    completed_at: string | null
    theta_history: ThetaHistoryItem[]
}

export interface QuestionOption {
    id: string
    key?: string
    text: string
    label?: string
}

export interface NextQuestion {
    question_id: string
    item_position: number
    title: string
    question_text: string
    question_type: string
    skill_area: AdaptiveSkillArea
    passage_title?: string | null
    passage_text?: string | null
    instructions?: string | null
    options?: Array<QuestionOption | Record<string, unknown> | string> | null
    audio_url?: string | null
    image_url?: string | null
    current_theta: number
    current_se: number
    items_administered: number
    max_items: number
    inspector?: InspectorInfo | null
}

export interface SubmitResponsePayload {
    question_id: string
    response_data: string | Record<string, string>
    time_spent_seconds?: number
}

export interface SubmitResponseResult {
    item_position: number
    is_correct: boolean
    correct_answer?: string | null
    explanation?: string | null
    theta_before: number
    theta_after: number
    se_before: number
    se_after: number
    is_finished: boolean
    stop_reason?: string | null
    estimated_band?: number | null
}

export interface FinishSessionResult {
    id: string
    status: string
    purpose?: AdaptiveSessionPurpose
    theta_final: number | null
    se_final: number | null
    estimated_band: number | null
    items_administered: number
    stop_reason: string
    started_at: string
    completed_at: string
    theta_history: ThetaHistoryItem[]
    skill_breakdown?: Record<string, SkillBreakdownEntry> | null
    report?: SessionReport | null
}

export interface AssignPlacementResult {
    student_id: string
    student_email: string
    student_name: string
    placement_test_assigned: boolean
    assigned_at?: string | null
    assigned_by?: string | null
    note?: string | null
}

export interface QuestionIRT {
    id: string
    title: string
    question_text: string
    question_type: string
    skill_area: AdaptiveSkillArea
    difficulty_level?: string | null
    options?: Array<QuestionOption | Record<string, unknown> | string> | null
    correct_answer?: string | null
    explanation?: string | null
    audio_url?: string | null
    passage_title?: string | null
    passage_text?: string | null
    extra_metadata?: Record<string, unknown> | null
    irt_discrimination: number
    irt_difficulty: number
    irt_guessing: number
    irt_calibrated: boolean
    irt_calibrated_at?: string | null
    is_cat_eligible: boolean
    usage_count: number
    created_at?: string | null
}

export interface CreateCATQuestionPayload {
    title: string
    question_text: string
    question_type: string
    skill_area: AdaptiveSkillArea
    difficulty_level?: string | null
    options?: QuestionOption[] | null
    correct_answer: string
    explanation?: string | null
    passage_title?: string | null
    passage_text?: string | null
    transcript?: string | null
    instructions?: string | null
    grammar_tip?: string | null
    audio_url?: string | null
    irt_discrimination?: number
    irt_difficulty?: number
    irt_guessing?: number
    irt_calibrated?: boolean
    is_cat_eligible?: boolean
}

export type UpdateCATQuestionPayload = Partial<CreateCATQuestionPayload>

export interface CatImportPreviewItem {
    temp_id: string
    title: string
    skill_area: string
    question_type: string
    difficulty_level: string
    question_text: string
    options: QuestionOption[]
    correct_answer: string
    explanation?: string | null
    passage_title?: string | null
    passage_text?: string | null
    transcript?: string | null
    audio_url?: string | null
    grammar_tip?: string | null
    irt_discrimination: number
    irt_difficulty: number
    irt_guessing: number
    irt_calibrated: boolean
    review_flags: string[]
    selected: boolean
}

export interface CatImportSummary {
    total: number
    ready: number
    warnings: number
    duplicates: number
    unsupported: number
}

export interface CatImportJobSnapshot {
    job_id: string
    file_name: string
    mode?: 'structured' | 'ai'
    status: 'queued' | 'running' | 'completed' | 'failed'
    stage: string
    stage_label: string
    progress_percent: number
    error?: string | null
    items: CatImportPreviewItem[]
    summary: CatImportSummary
}

export interface CatImportConfirmResult {
    created: number
    skipped: number
    errors: string[]
}

export interface UpdateQuestionIRTPayload {
    irt_discrimination: number
    irt_difficulty: number
    irt_guessing: number
    is_cat_eligible?: boolean
}

export interface DifficultyBin {
    range_label: string
    lower: number
    upper: number
    count: number
}

export interface SkillCalibrationCount {
    total: number
    calibrated: number
}

export interface CalibrationStats {
    total_questions: number
    calibrated_count: number
    cat_eligible_count: number
    calibration_rate: number
    reading: SkillCalibrationCount
    listening: SkillCalibrationCount
    grammar?: SkillCalibrationCount
    vocabulary?: SkillCalibrationCount
    by_skill?: Record<string, SkillCalibrationCount>
    difficulty_bins?: DifficultyBin[]
    avg_difficulty: number
    avg_discrimination: number
}

export interface PaginatedResult<T> {
    success: boolean
    data: T[]
    meta: {
        page: number
        limit: number
        total: number
        total_pages: number
    }
}

export interface SessionResponseDetail {
    id: string
    item_position: number
    question_id: string
    question_title?: string | null
    question_text?: string | null
    skill_area?: string | null
    correct_answer?: string | null
    student_answer?: string | null
    explanation?: string | null
    mistake_id?: string | null
    flashcard_id?: string | null
    irt_a_used: number
    irt_b_used: number
    irt_c_used: number
    is_correct: boolean
    time_spent_seconds?: number | null
}

// ---------------------------------------------------------------------------
// Teacher-Assigned CAT Assessment Types
// ---------------------------------------------------------------------------
export interface CreateAssignmentPayload {
    class_id: string
    title: string
    skill_area: AdaptiveSkillArea
    max_items?: number
    due_at?: string | null
    note?: string | null
}

export interface AssessmentAssignment {
    id: string
    class_id: string
    class_name?: string | null
    title: string
    skill_area: AdaptiveSkillArea
    max_items: number
    due_at?: string | null
    status: 'active' | 'closed'
    note?: string | null
    created_at?: string | null
    total_students?: number | null
    completed_count?: number | null
}

export interface MyAssignmentItem {
    id: string
    class_id: string
    class_name: string
    title: string
    skill_area: AdaptiveSkillArea
    max_items: number
    due_at?: string | null
    status: 'active' | 'closed'
    note?: string | null
    created_at?: string | null
    my_session_id?: string | null
    my_session_status: 'not_started' | 'in_progress' | 'completed' | 'expired'
    my_estimated_band?: number | null
}

export interface AssignmentBandBucket {
    band: string
    count: number
}

export interface AssignmentStudentReportRow {
    student_id: string
    name: string
    status: string
    session_id?: string | null
    band?: number | null
    theta?: number | null
    se?: number | null
    prior_band?: number | null
    delta_theta?: number | null
    skill_breakdown?: Record<string, SkillBreakdownEntry> | null
}

export interface AssignmentReport {
    assignment_id: string
    class_id: string
    title: string
    skill_area: AdaptiveSkillArea
    status: 'active' | 'closed'
    due_at?: string | null
    total_students: number
    completed_count: number
    completion_rate: number
    band_distribution: AssignmentBandBucket[]
    students: AssignmentStudentReportRow[]
}
