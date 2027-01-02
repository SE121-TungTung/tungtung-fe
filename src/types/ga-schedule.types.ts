// ============================================================================
// GA Schedule Optimizer — TypeScript Types
// Maps 1:1 to backend schemas/ga_schedule.py + ai_schedule.py
// ============================================================================

// --- Status Enum ---
export type GARunStatus =
    'pending' | 'running' | 'completed' | 'failed' | 'applied' | 'no_feasible'

// --- Class Preference (maps to GAClassPreference on BE) ---
export interface GAClassPreference {
    class_id: string
    preferred_time_period: 'morning' | 'afternoon' | 'evening'
}

export interface GAClassUnavailability {
    class_id: string
    day: string
    slots?: number[] | null
    start_time?: string | null
    end_time?: string | null
}

// --- Request ---

export interface GAScheduleRequest {
    start_date: string // "YYYY-MM-DD"
    end_date: string // "YYYY-MM-DD"
    class_ids?: string[] | null // null = all active classes
    algorithm_type?: 'GA' | 'CP_SAT' | 'HYBRID' | 'HYBRID_SEQ' | 'HYBRID_SEL' // Default 'CP_SAT'
    time_limit_seconds?: number
    scheduling_mode?: 'fixed_slot' | 'flexible'
    w_consec?: number
    w_compact?: number
    w_pref?: number
    w_cap?: number
    w_stab?: number
    w_load?: number

    // Reproducibility & ablation controls
    solver_seed?: number
    num_search_workers?: number
    hint_direction?: 'cpsat_to_population' | 'record_only'
    enable_repair?: boolean
    enable_adaptive_mutation?: boolean

    // GA Hyperparameters
    population_size?: number // 10–500, default 100
    generations?: number // 10–2000, default 300
    crossover_rate?: number // 0–1, default 0.70
    mutation_rate?: number // 0–1, default 0.15

    // Soft constraint penalties (maps to penalty_* on BE)
    penalty_consecutive_limit?: number // default 5.0
    penalty_paired_classes?: number // default 10.0
    penalty_time_preference?: number // default 1.0
    penalty_room_utilization?: number // default 2.0
    penalty_preserve_existing?: number // default 3.0

    // Optional: paired classes
    paired_class_ids?: string[][] | null // [[classA, classB], ...]

    // Optional: per-class time preference
    class_preferences?: GAClassPreference[] | null

    // Optional: per-class day/slot unavailabilities
    class_unavailabilities?: GAClassUnavailability[] | null
}

// --- Extended CSOP Telemetry ---

export interface RoomMetrics {
    a_room: number
    u_room: number
    f_room: number
}

export interface ConvergenceTracePoint {
    t: number
    z: number
    hard: number
    source?: string
    [key: string]: number | string | boolean | null | undefined
}

export interface SolverTelemetry {
    ga_stop_reason?: string | null
    hint_used?: boolean | null
    unused_time_s?: number | null
    rho_free_mean?: number | null
    rho_free_min?: number | null
    rho_free_max?: number | null
    model_build_s?: number | null
    n_bool_vars?: number | null
    n_intervals?: number | null
    z_ga_init?: number | null
    z_cpsat?: number | null
    ortools_version?: string | null
    num_search_workers?: number | null
    sel_calls?: Array<Record<string, unknown>>
    hard_violation_details?: Array<Record<string, unknown>>
}

export interface StaleInputDiff {
    changed_classes?: string[]
    changed_rooms?: string[]
    teacher_unavailability_changed?: boolean
    schedule_config_changed?: boolean
    [key: string]: unknown
}

// --- Run Responses ---

export interface ScheduleOverlapInfo {
    has_overlap: boolean
    reason?: string | null
    conflicting_run_id?: string | null
    existing_session_count?: number
    conflicting_classes?: string[]
}

export interface GARunsSummaryResponse {
    total: number
    running: number
    ready: number
    applied: number
    failed: number
    superseded: number
}

export interface GARunResponse {
    run_id: string
    status: GARunStatus
    review_status?: string | null
    algorithm_type?: string | null
    runtime?: number | null
    solver_status?: string | null
    penalty_breakdown?: Record<string, number> | null
    room_metrics?: RoomMetrics | null
    runtime_ga?: number | null
    runtime_cpsat?: number | null
    time_to_first_feasible?: number | null
    optimality_gap?: number | null
    cpsat_call_count?: number | null
    best_fitness: number | null
    hard_violations: number | null
    soft_score: number | null
    total_sessions: number | null
    conflict_count: number | null
    generations_run: number | null
    start_date: string
    end_date: string
    started_at: string | null
    completed_at: string | null
    created_at: string
    error_message?: string | null
    overlap_conflict?: ScheduleOverlapInfo | null
}

export interface GASessionProposal {
    id: string
    class_id: string
    class_name: string
    teacher_id: string
    teacher_name: string
    room_id: string | null
    room_name: string | null
    session_date: string // "YYYY-MM-DD"
    time_slots: number[]
    start_time: string // "HH:mm:ss"
    end_time: string // "HH:mm:ss"
    lesson_topic: string | null
    is_conflict: boolean
    conflict_details: Record<string, unknown> | null
}

export interface GAConflictInfo {
    conflict_type: string
    entity_id: string | null
    entity_name: string | null
    session_date: string
    time_slots: number[]
    reason: string
}

export interface GARunDetailResponse extends GARunResponse {
    class_ids?: string[] | null
    sessions: GASessionProposal[]
    conflicts: GAConflictInfo[]
    statistics: Record<string, unknown>
    config: Record<string, unknown>
    convergence_trace?: ConvergenceTracePoint[] | null
    solver_telemetry?: SolverTelemetry | null
}

// --- Pre-flight & Manual Proposal Edit ---

export interface SchedulePreflightRequest {
    start_date: string
    end_date: string
    class_ids?: string[] | null
    scheduling_mode?: 'fixed_slot' | 'flexible'
    class_unavailabilities?: GAClassUnavailability[] | null
}

export type PreflightActionType =
    | 'edit_class'
    | 'view_schedule'
    | 'schedule_config'
    | 'switch_flexible'

export interface PreflightIssue {
    severity: 'error' | 'warning'
    code: string
    message: string
    class_id?: string | null
    class_name?: string | null
    action_type?: PreflightActionType | null
}

export interface SchedulePreflightResponse {
    valid: boolean
    hc9_errors: string[]
    weak_quota_class_ids: string[]
    class_count: number
    room_count: number
    teacher_count: number
    total_sessions: number
    model_size: Record<string, number | string | boolean | null>
    warnings: string[]
    issues?: PreflightIssue[]
}

export interface ProposalPatchRequest {
    session_date?: string
    time_slots?: number[]
    start_time?: string
    end_time?: string
    room_id?: string
    teacher_id?: string
}

export interface ProposalPatchResponse {
    proposal: GASessionProposal
    hard_violations: number
    soft_score: number | null
    penalty_breakdown: Record<string, number> | null
    room_metrics: RoomMetrics | null
    conflict_count: number
}

export interface GAApplyResponse {
    success: boolean
    created_count: number
    skipped_count?: number
    message: string
    applied_run_id: string
}

// --- Teacher Unavailability ---

export interface TeacherUnavailabilityCreate {
    teacher_id: string
    unavailable_date?: string | null // required when is_recurring=false
    time_slots?: number[] | null // null = whole day or free-form range
    start_time?: string | null // "HH:MM:SS"
    end_time?: string | null // "HH:MM:SS"
    reason?: string
    is_recurring?: boolean // default false
    day_of_week?: number | null // 0=Mon..6=Sun, required when is_recurring=true
}

export interface TeacherUnavailabilityResponse {
    id: string
    teacher_id: string
    unavailable_date: string | null
    time_slots: number[] | null
    start_time?: string | null
    end_time?: string | null
    reason: string | null
    is_recurring: boolean
    day_of_week: number | null
    created_at: string
    error_message?: string | null
}

// --- AI Analyze Constraints (maps to ai_schedule.py) ---

export interface AIAnalyzeRequest {
    natural_language_text: string
    current_class_preferences?: GAClassPreference[] | null
    current_class_unavailabilities?: GAClassUnavailability[] | null
}

export interface AIAnalyzeResponse {
    paired_class_ids?: string[][] | null
    class_preferences?: GAClassPreference[] | null
    class_unavailabilities?: GAClassUnavailability[] | null
    remove_class_preferences?: string[] | null
    remove_class_unavailabilities?: GAClassUnavailability[] | null
    penalties_override?: Record<string, number> | null
    scheduling_mode?: 'fixed_slot' | 'flexible' | null
    w_stab?: number | null
    w_load?: number | null
    ai_explanation?: string | null
    warnings?: string[] | null
    raw_response?: Record<string, unknown> | null
}

// --- Pagination wrapper (matches BE PaginationResponse) ---
export interface GAPaginationResponse<T> {
    data: T[]
    meta: {
        page: number
        limit: number
        total: number
        total_pages: number
    }
}
