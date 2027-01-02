import { api } from './api'
import type {
    GAScheduleRequest,
    GARunResponse,
    GARunDetailResponse,
    GARunsSummaryResponse,
    GAApplyResponse,
    GAPaginationResponse,
    TeacherUnavailabilityCreate,
    TeacherUnavailabilityResponse,
    AIAnalyzeRequest,
    AIAnalyzeResponse,
    SchedulePreflightRequest,
    SchedulePreflightResponse,
    ProposalPatchRequest,
    ProposalPatchResponse,
} from '@/types/ga-schedule.types'

const BASE = '/api/v1/schedule/ga'
const RUNS_BASE = '/api/v1/schedule/runs'

// ============================================================================
// Schedule Runs Endpoints (/api/v1/schedule/runs)
// ============================================================================

/** Khởi chạy xếp lịch với đa thuật toán (GA, CP_SAT, HYBRID) */
export const createScheduleRun = (
    request: GAScheduleRequest
): Promise<GARunResponse> =>
    api<GARunResponse>(`${RUNS_BASE}`, {
        method: 'POST',
        body: JSON.stringify(request),
    })

/** Lịch sử các lần chạy xếp lịch (phân trang + lọc trạng thái) */
export const getScheduleRuns = (
    page: number = 1,
    limit: number = 20,
    statusFilter?: string
): Promise<GAPaginationResponse<GARunResponse>> => {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    })
    if (statusFilter) params.set('status_filter', statusFilter)
    return api<GAPaginationResponse<GARunResponse>>(
        `${RUNS_BASE}?${params.toString()}`
    )
}

/** Thống kê tổng quan toàn bộ hàng đợi xếp lịch */
export const getScheduleRunsSummary = (): Promise<GARunsSummaryResponse> =>
    api<GARunsSummaryResponse>(`${RUNS_BASE}/summary`)

/** Chi tiết kết quả lần chạy xếp lịch (kèm proposals và metrics) */
export const getScheduleRunDetail = (
    runId: string
): Promise<GARunDetailResponse> =>
    api<GARunDetailResponse>(`${RUNS_BASE}/${runId}`)

/** Kiểm tra tính hợp lệ dữ liệu đầu vào trước khi chạy bộ giải (HC9 + model size) */
export const preflightScheduleRun = (
    request: SchedulePreflightRequest
): Promise<SchedulePreflightResponse> =>
    api<SchedulePreflightResponse>(`${RUNS_BASE}/preflight`, {
        method: 'POST',
        body: JSON.stringify(request),
    })

/** Tinh chỉnh thủ công một buổi học trong đề xuất và re-validate HC1-HC9 */
export const patchScheduleProposal = (
    runId: string,
    proposalId: string,
    patch: ProposalPatchRequest
): Promise<ProposalPatchResponse> =>
    api<ProposalPatchResponse>(
        `${RUNS_BASE}/${runId}/proposals/${proposalId}`,
        {
            method: 'PATCH',
            body: JSON.stringify(patch),
        }
    )

/** Admin xác nhận & áp dụng đề xuất xếp lịch vào class_sessions */
export const applyScheduleRun = (runId: string): Promise<GAApplyResponse> =>
    api<GAApplyResponse>(`${RUNS_BASE}/${runId}/apply`, { method: 'POST' })

/** Xóa lần chạy xếp lịch (soft delete) */
export const deleteScheduleRun = (
    runId: string
): Promise<{ success: boolean; message: string }> =>
    api<{ success: boolean; message: string }>(`${RUNS_BASE}/${runId}`, {
        method: 'DELETE',
    })

// ============================================================================
// Legacy GA Run Endpoints (Aliases)
// ============================================================================

/** Khởi chạy GA → trả run_id ngay (HTTP 202) */
export const runGA = (request: GAScheduleRequest): Promise<GARunResponse> =>
    api<GARunResponse>(`${BASE}/run`, {
        method: 'POST',
        body: JSON.stringify(request),
    })

/** Lịch sử các lần chạy GA (phân trang) */
export const getRunHistory = (
    page: number = 1,
    limit: number = 20
): Promise<GAPaginationResponse<GARunResponse>> =>
    api<GAPaginationResponse<GARunResponse>>(
        `${BASE}/runs?page=${page}&limit=${limit}`
    )

/** Chi tiết kết quả GA run (sessions + conflicts + stats) */
export const getRunDetail = (runId: string): Promise<GARunDetailResponse> =>
    api<GARunDetailResponse>(`${BASE}/runs/${runId}`)

/** Admin xác nhận & áp dụng GA proposal → tạo ClassSession thật */
export const applyProposal = (runId: string): Promise<GAApplyResponse> =>
    api<GAApplyResponse>(`${BASE}/runs/${runId}/apply`, { method: 'POST' })

/** Xóa GA run (soft delete) */
export const deleteRun = (
    runId: string
): Promise<{ success: boolean; message: string }> =>
    api<{ success: boolean; message: string }>(`${BASE}/runs/${runId}`, {
        method: 'DELETE',
    })

// ============================================================================
// AI Analyze Constraints
// ============================================================================

/** Gửi yêu cầu ngôn ngữ tự nhiên → AI phân tích ra ràng buộc GA */
export const analyzeConstraints = (
    request: AIAnalyzeRequest
): Promise<AIAnalyzeResponse> =>
    api<AIAnalyzeResponse>(`${BASE}/analyze-constraints`, {
        method: 'POST',
        body: JSON.stringify(request),
    })

// ============================================================================
// Teacher Unavailability Endpoints
// ============================================================================

/** Thêm lịch bận giáo viên */
export const createTeacherUnavailability = (
    data: TeacherUnavailabilityCreate
): Promise<TeacherUnavailabilityResponse> =>
    api<TeacherUnavailabilityResponse>(`${BASE}/teacher-unavailability`, {
        method: 'POST',
        body: JSON.stringify(data),
    })

/** Danh sách lịch bận (phân trang, lọc theo teacher) */
export const getTeacherUnavailability = (
    teacherId?: string,
    page: number = 1,
    limit: number = 50
): Promise<GAPaginationResponse<TeacherUnavailabilityResponse>> => {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    })
    if (teacherId) params.set('teacher_id', teacherId)
    return api<GAPaginationResponse<TeacherUnavailabilityResponse>>(
        `${BASE}/teacher-unavailability?${params.toString()}`
    )
}

/** Xóa lịch bận */
export const deleteTeacherUnavailability = (
    recordId: string
): Promise<{ success: boolean; message: string }> =>
    api<{ success: boolean; message: string }>(
        `${BASE}/teacher-unavailability/${recordId}`,
        { method: 'DELETE' }
    )
