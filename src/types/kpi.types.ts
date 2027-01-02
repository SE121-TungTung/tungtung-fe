// ============================================================================
// Enums
// ============================================================================

export type ContractType = 'FULL_TIME' | 'PART_TIME' | 'NATIVE'
export type JobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
export type ActiveStatus = 'ACTIVE' | 'INACTIVE'
export type DisputeStatus = 'PENDING' | 'RESOLVED' | 'REJECTED'
export type SalaryStatus = 'DRAFT' | 'APPROVED' | 'PAID'
export type AdjustmentType = 'ALLOWANCE' | 'DEDUCTION'
export type MetricUnit = '%' | 'score' | 'count' | 'student'
export type ApprovalStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'
export type DataSource = 'MANUAL' | 'AUTO_SYNC' | 'CALCULATED'
export type PeriodType = 'SEMESTER' | 'MONTHLY' | 'QUARTERLY'
export type BonusType = 'FIXED_PER_PERIOD' | 'PER_HOUR'
export type ApprovalAction =
    'SUBMIT' | 'APPROVE' | 'REJECT' | 'REQUEST_REVISION'

// ============================================================================
// KPI Template
// ============================================================================

export interface KPITemplateMetric {
    id: string
    template_id: string
    metric_code: string
    metric_name: string
    is_group_header: boolean
    unit?: MetricUnit | null
    target_min?: number | null
    target_max?: number | null
    weight?: number | null
    group_weight?: number | null
    auto_source?: string | null
    sort_order: number
    description?: string | null
}

export interface KPITemplate {
    id: string
    name: string
    contract_type: ContractType
    max_bonus_amount: number
    bonus_type: BonusType
    version: number
    effective_from?: string | null
    is_active: boolean
    description?: string | null
    created_at?: string | null
    metrics: KPITemplateMetric[]
}

export interface KPITemplateListItem {
    id: string
    name: string
    contract_type: ContractType
    max_bonus_amount: number
    bonus_type: BonusType
    version: number
    is_active: boolean
    created_at?: string | null
}

export interface KPITemplateMetricCreate {
    metric_code: string
    metric_name: string
    is_group_header: boolean
    unit?: MetricUnit | null
    target_min?: number | null
    target_max?: number | null
    weight?: number | null
    group_weight?: number | null
    auto_source?: string | null
    sort_order: number
    description?: string | null
}

export interface KPITemplateCreate {
    name: string
    contract_type: ContractType
    max_bonus_amount: number
    bonus_type: BonusType
    effective_from?: string | null
    description?: string | null
    metrics: KPITemplateMetricCreate[]
}

export interface KPITemplateUpdate {
    name?: string
    max_bonus_amount?: number
    bonus_type?: BonusType
    effective_from?: string | null
    description?: string | null
    is_active?: boolean
    metrics?: (KPITemplateMetricCreate & { id?: string })[]
}

// ============================================================================
// KPI Period
// ============================================================================

export interface KPIPeriod {
    id: string
    name: string
    period_type: PeriodType
    start_date: string
    end_date: string
    is_active: boolean
    created_at?: string | null
}

export interface KPIPeriodDetail extends KPIPeriod {
    total_records: number
    submitted_count: number
    approved_count: number
    draft_count: number
    rejected_count: number
}

export interface KPIPeriodCreate {
    name: string
    period_type: PeriodType
    start_date: string
    end_date: string
}

// ============================================================================
// KPI Record
// ============================================================================

export interface MetricEvidence {
    source?: string
    numerator?: number
    denominator?: number
    detail?: string
    [key: string]: unknown
}

export interface MetricResultResponse {
    id: string
    metric_code: string
    metric_name: string
    is_group_header: boolean
    unit?: MetricUnit | null
    target_min?: number | null
    target_max?: number | null
    weight?: number | null
    group_weight?: number | null
    auto_source?: string | null
    actual_value?: number | null
    converted_score?: number | null
    data_source?: DataSource | null
    evidence?: MetricEvidence | null
    override_reason?: string | null
    note?: string | null
}

export interface KPIRecordListItem {
    id: string
    staff_id: string
    staff_name?: string | null
    staff_contract?: ContractType | null
    period_id: string
    period_name?: string | null
    total_score?: number | null
    bonus_amount?: number | null
    teaching_hours?: number | null
    approval_status: ApprovalStatus
    submitted_at?: string | null
    approved_at?: string | null
}

export interface KPIRecordDetail {
    id: string
    staff_id: string
    staff_name?: string | null
    staff_contract?: ContractType | null
    period: KPIPeriod
    template: KPITemplateListItem
    total_score?: number | null
    bonus_amount?: number | null
    teaching_hours?: number | null
    approval_status: ApprovalStatus
    submitted_at?: string | null
    approved_by?: string | null
    approved_at?: string | null
    rejection_note?: string | null
    metrics: MetricResultResponse[]
}

export interface MetricActualValueInput {
    metric_code: string
    actual_value: number
    override_reason?: string | null
}

export interface UpdateMetricsRequest {
    metrics: MetricActualValueInput[]
}

// ============================================================================
// Dashboard & Reports
// ============================================================================

export interface KPIDashboardSummary {
    period_id: string
    period_name: string
    total_staff: number
    total_teachers: number
    total_ta: number
    approved_count: number
    submitted_count: number
    draft_count: number
    rejected_count: number
    avg_score?: number | null
    total_bonus_amount?: number | null
    top_performers: Array<{
        staff_id: string
        staff_name: string
        total_score: number
        bonus_amount: number
    }>
    alerts: Array<{
        type: string
        staff_name: string
        message: string
        record_id: string
    }>
}

export interface KPIRankingItem {
    rank: number
    staff_id: string
    staff_name: string
    contract_type?: ContractType | null
    total_score: number
    bonus_amount: number
    approval_status: ApprovalStatus
}

export interface StaffKPIHistoryItem {
    period_id: string
    period_name: string
    total_score?: number | null
    bonus_amount?: number | null
    approval_status: ApprovalStatus
}

export interface AutoMetricCatalogItem {
    key: string
    label: string
    description: string
    unit: string
    default_min: number
    default_max: number
    supported_roles: string[]
}

export interface MetricBenchmarkItem {
    metric_code: string
    metric_name: string
    unit?: MetricUnit | null
    my_actual?: number | null
    my_score?: number | null
    center_avg_actual?: number | null
    center_avg_score?: number | null
    weight?: number | null
}

export interface KPIBenchmarkResponse {
    period_id: string
    period_name: string
    contract_group?: string | null
    sample_size: number
    center_avg_score?: number | null
    center_median_score?: number | null
    group_avg_score?: number | null
    my_score?: number | null
    my_percentile?: number | null
    metric_benchmarks: MetricBenchmarkItem[]
}

export interface KpiLiveNudge {
    severity: 'info' | 'warning' | 'urgent' | string
    title: string
    detail: string
    action_url?: string | null
}

export interface KPILivePreviewMetric {
    metric_code: string
    metric_name: string
    unit?: MetricUnit | null
    auto_source?: string | null
    actual_value?: number | null
    converted_score?: number | null
    weight?: number | null
    evidence?: MetricEvidence | null
}

export interface KPILivePreviewResponse {
    period_id?: string | null
    period_name?: string | null
    teaching_hours: number
    regular_hours: number
    substitute_hours: number
    estimated_total_score?: number | null
    estimated_bonus_amount?: number | null
    pending_grading_count: number
    urgent_grading_count: number
    avg_attendance_rate?: number | null
    metrics: KPILivePreviewMetric[]
    nudges: KpiLiveNudge[]
}

// ============================================================================
// Approval Log
// ============================================================================

export interface KPIApprovalLog {
    id: string
    kpi_record_id: string
    action: ApprovalAction
    actor_id: string
    comment?: string | null
    created_at?: string | null
}

// ============================================================================
// ============================================================================
// Dispute
// ============================================================================

export interface KpiDispute {
    id: string
    kpi_record_id?: string | null
    kpi_id?: string | null
    salary_id?: string | null
    dispute_type?: 'KPI' | 'SALARY' | string
    teacher_id: string
    reason: string
    status: DisputeStatus
    resolved_by?: string | null
    resolution_note?: string | null
    created_at: string
    resolved_at?: string | null
    teacher_name?: string | null
    period_name?: string | null
}

export interface KpiDisputeCreate {
    kpi_record_id: string
    reason: string
}

export interface KpiDisputeResolveRequest {
    status: 'RESOLVED' | 'REJECTED'
    resolution_note: string
}

// ============================================================================
// Payroll Config
// ============================================================================

export interface TeacherPayrollConfig {
    teacher_id: string
    contract_type: ContractType
    base_salary: number
    lesson_rate: number
    max_kpi_bonus: number
    fixed_allowance: number
    updated_at?: string | null
    is_custom?: boolean
    user_teacher_type?: string | null
    user_contract_type?: string | null
}

export interface TeacherPayrollConfigUpdate {
    contract_type: ContractType
    base_salary: number
    lesson_rate: number
    max_kpi_bonus: number
    fixed_allowance: number
}

// ============================================================================
// Salary
// ============================================================================

export interface Salary {
    id: string
    teacher_id: string
    teacher_name?: string
    period: string
    contract_type: ContractType
    lesson_count: number
    base_salary_calc: number
    kpi_bonus_calc: number
    fixed_allowance: number
    total_adjustments: number
    net_salary: number
    status: SalaryStatus
    approved_by?: string
    approved_at?: string
    teacher_confirmed_at?: string | null
    open_disputes_count?: number
    adjustments?: SalaryAdjustment[]
}

export interface SalaryAdjustmentCreate {
    adjustment_type: AdjustmentType
    amount: number
    reason: string
}

export interface SalaryAdjustment extends SalaryAdjustmentCreate {
    id: string
    salary_id: string
    created_at: string
}

export interface PayrollRun {
    id: string
    period: string
    status: JobStatus
    total_processed: number
    error_log?: string
    finished_at?: string
    created_at: string
}

export interface PayrollPrecheckUnapprovedItem {
    record_id: string
    staff_id: string
    staff_name: string
    staff_email: string
    staff_role: string
    approval_status: ApprovalStatus
    total_score?: number | null
}

export interface PayrollPrecheckMissingConfigUser {
    user_id: string
    first_name: string
    last_name: string
    full_name: string
    email: string
    role: string
}

export interface PayrollPrecheckDisputeItem {
    dispute_id: string
    kpi_record_id?: string | null
    teacher_id: string
    teacher_name: string
    reason: string
}

export interface SalarySummary {
    total_records: number
    draft_count: number
    approved_count: number
    paid_count: number
    open_disputes_count: number
    total_base_salary: number
    total_kpi_bonus: number
    total_allowance_and_adjustments: number
    total_net_salary: number
}

export interface SalaryListParams {
    period?: string
    status?: SalaryStatus
    contract_type?: ContractType
    search?: string
    sort_by?: string
    sort_order?: 'asc' | 'desc'
    page?: number
    limit?: number
}

export interface PayrollPrecheck {
    period: string
    kpi_period_id?: string | null
    kpi_period_name?: string | null
    approved_kpi_count: number
    unapproved_kpi_count: number
    pending_disputes_count: number
    missing_payroll_config_count: number
    custom_config_count?: number
    default_config_count?: number
    ready_to_pay_count?: number
    warnings: string[]
    unapproved_kpi_items?: PayrollPrecheckUnapprovedItem[]
    missing_payroll_config_users?: PayrollPrecheckMissingConfigUser[]
    pending_disputes?: PayrollPrecheckDisputeItem[]
    can_run: boolean
}

// ============================================================================
// Pagination wrappers
// ============================================================================

export interface PaginatedResponse<T> {
    data: T[]
    meta: {
        page: number
        limit: number
        total: number
        total_pages: number
    }
    success: boolean
    message?: string
}

export interface ApiResponse<T> {
    data: T
    success: boolean
    message?: string
}
