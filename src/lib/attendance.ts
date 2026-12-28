import { api } from './api'

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'
const BASE_URL = '/api/v1/sessions'

export interface AttendanceRecord {
    id?: string
    student_id: string
    student_name?: string
    student_code?: string | null
    avatar_url?: string | null
    session_id?: string
    status: AttendanceStatus
    late_minutes?: number
    notes?: string
    remarks?: string
    check_in_time?: string
}

export interface QRTokenResult {
    session_id: string
    qr_token: string
    expires_at: string
    qr_svg_data_uri?: string | null
    session_status?: string | null
}

export interface SessionLifecycleResult {
    session_id: string
    status: string
    actual_start_time?: string | null
    actual_end_time?: string | null
    attendance_taken: boolean
}

export interface StudentCheckInResponse {
    success: boolean
    status?: AttendanceStatus
    check_in_time?: string | null
    late_minutes?: number
    message: string
}

export async function getSessionAttendance(
    sessionId: string
): Promise<AttendanceRecord[]> {
    return api<AttendanceRecord[]>(`${BASE_URL}/${sessionId}/attendance`, {
        method: 'GET',
    })
}

export async function selfCheckIn(
    sessionId: string,
    qrToken?: string
): Promise<StudentCheckInResponse> {
    const res = await api<StudentCheckInResponse>(
        `${BASE_URL}/${sessionId}/attendance/self-check-in`,
        {
            method: 'POST',
            body: JSON.stringify({ session_id: sessionId, qr_token: qrToken }),
        }
    )
    if (typeof window !== 'undefined' && res?.success !== false) {
        window.dispatchEvent(new Event('streak:updated'))
    }
    return res
}

export async function qrCheckInGlobal(
    qrToken: string
): Promise<StudentCheckInResponse> {
    const res = await api<StudentCheckInResponse>(
        `/api/v1/attendance/qr-check-in`,
        {
            method: 'POST',
            body: JSON.stringify({ qr_token: qrToken }),
        }
    )
    if (typeof window !== 'undefined' && res?.success !== false) {
        window.dispatchEvent(new Event('streak:updated'))
    }
    return res
}

export async function startSession(
    sessionId: string
): Promise<SessionLifecycleResult> {
    return api<SessionLifecycleResult>(
        `${BASE_URL}/${sessionId}/attendance/start`,
        {
            method: 'POST',
        }
    )
}

export async function completeSession(
    sessionId: string
): Promise<SessionLifecycleResult> {
    return api<SessionLifecycleResult>(
        `${BASE_URL}/${sessionId}/attendance/complete`,
        {
            method: 'POST',
        }
    )
}

export async function markAttendance(
    sessionId: string,
    items: { student_id: string; status: AttendanceStatus; notes?: string }[],
    markCompleted = false
): Promise<{ success: boolean; message: string }> {
    return api<{ success: boolean; message: string }>(
        `${BASE_URL}/${sessionId}/attendance`,
        {
            method: 'PUT',
            body: JSON.stringify({ items, mark_completed: markCompleted }),
        }
    )
}

export async function updateAttendanceNotes(
    sessionId: string,
    items: { student_id: string; notes: string }[]
): Promise<{ success: boolean; message: string }> {
    return api<{ success: boolean; message: string }>(
        `${BASE_URL}/${sessionId}/attendance/notes`,
        {
            method: 'PATCH',
            body: JSON.stringify({ items }),
        }
    )
}

export async function generateQrToken(
    sessionId: string
): Promise<QRTokenResult> {
    return api<QRTokenResult>(`${BASE_URL}/${sessionId}/attendance/qr`, {
        method: 'POST',
    })
}

export interface ClassAttendanceStats {
    class_id: string
    class_name: string
    total_sessions_held: number
    average_attendance_rate: number
    students_below_threshold: number
    total_students: number
}

export interface StudentAttendanceStats {
    student_id: string
    student_name: string
    total_sessions: number
    present_count: number
    absent_count: number
    late_count: number
    excused_count: number
    attendance_rate: number
    is_certificate_eligible: boolean
}

export async function getClassAttendanceStats(
    classId: string
): Promise<ClassAttendanceStats> {
    return api<ClassAttendanceStats>(
        `/api/v1/classes/${classId}/attendance/stats`,
        {
            method: 'GET',
        }
    )
}

export async function getStudentAttendanceStats(
    classId: string
): Promise<StudentAttendanceStats[]> {
    return api<StudentAttendanceStats[]>(
        `/api/v1/classes/${classId}/attendance/students`,
        {
            method: 'GET',
        }
    )
}

export interface AttendanceConfig {
    min_rate_percent: number
    grace_period_min: number
    early_checkin_min: number
    alert_absence_count: number
}

export async function getAttendanceConfig(): Promise<AttendanceConfig> {
    return api<AttendanceConfig>(`/api/v1/attendance/config`, {
        method: 'GET',
    })
}

export async function updateAttendanceConfig(
    data: Partial<AttendanceConfig>
): Promise<AttendanceConfig> {
    return api<AttendanceConfig>(`/api/v1/attendance/config`, {
        method: 'PUT',
        body: JSON.stringify(data),
    })
}

// ============================================================
// P2: Absence Requests, Personal Summary, Feedback, Journal, Override
// ============================================================

export type AbsenceRequestStatus = 'pending' | 'approved' | 'rejected'

export interface AbsenceRequestItem {
    id: string
    student_id: string
    student_name?: string | null
    session_id: string
    session_date?: string | null
    start_time?: string | null
    end_time?: string | null
    class_id: string
    class_name?: string | null
    reason: string
    status: AbsenceRequestStatus
    reviewed_by?: string | null
    reviewed_at?: string | null
    review_note?: string | null
    created_at?: string | null
}

export interface StudentMyAttendanceSummary {
    class_id: string
    class_name: string
    total_sessions: number
    marked_sessions: number
    present_count: number
    late_count: number
    absent_count: number
    excused_count: number
    attendance_rate: number
    min_required_rate: number
    alert_absence_count: number
    remaining_allowed_absences: number
    certificate_eligible: boolean
}

export interface SessionFeedbackSummary {
    session_id: string
    average_rating?: number | null
    total_responses: number
    distribution: Record<number, number>
    my_feedback?: { id: string; rating: number; comment?: string | null } | null
    comments: Array<{
        id: string
        student_name: string
        rating: number
        comment?: string | null
        created_at?: string | null
    }>
}

export async function createAbsenceRequest(payload: {
    session_id: string
    reason: string
}): Promise<AbsenceRequestItem> {
    return api<AbsenceRequestItem>(`/api/v1/attendance/absence-requests`, {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}

export async function getAbsenceRequests(params?: {
    class_id?: string
    status?: AbsenceRequestStatus
}): Promise<AbsenceRequestItem[]> {
    const query = new URLSearchParams()
    if (params?.class_id) query.set('class_id', params.class_id)
    if (params?.status) query.set('status', params.status)
    const qs = query.toString()
    return api<AbsenceRequestItem[]>(
        `/api/v1/attendance/absence-requests${qs ? `?${qs}` : ''}`,
        { method: 'GET' }
    )
}

export async function reviewAbsenceRequest(
    requestId: string,
    payload: { action: 'approve' | 'reject'; review_note?: string }
): Promise<AbsenceRequestItem> {
    return api<AbsenceRequestItem>(
        `/api/v1/attendance/absence-requests/${requestId}/review`,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        }
    )
}

export async function getMyClassAttendanceSummary(
    classId: string
): Promise<StudentMyAttendanceSummary> {
    return api<StudentMyAttendanceSummary>(
        `/api/v1/classes/${classId}/attendance/my-summary`,
        { method: 'GET' }
    )
}

export async function submitSessionFeedback(
    sessionId: string,
    payload: { rating: number; comment?: string }
): Promise<{
    id: string
    session_id: string
    rating: number
    comment?: string | null
}> {
    return api(`/api/v1/sessions/${sessionId}/attendance/feedback`, {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}

export async function getSessionFeedbackSummary(
    sessionId: string
): Promise<SessionFeedbackSummary> {
    return api<SessionFeedbackSummary>(
        `/api/v1/sessions/${sessionId}/attendance/feedback/summary`,
        { method: 'GET' }
    )
}

export async function updateSessionJournal(
    sessionId: string,
    payload: { lesson_summary?: string; homework_assigned?: string }
): Promise<{
    session_id: string
    lesson_summary?: string | null
    homework_assigned?: string | null
}> {
    return api(`/api/v1/sessions/${sessionId}/attendance/journal`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    })
}

export async function adminOverrideAttendance(
    sessionId: string,
    payload: {
        student_id: string
        status: AttendanceStatus
        reason: string
        notes?: string
    }
): Promise<{
    session_id: string
    student_id: string
    old_status: string | null
    new_status: string
    reason: string
}> {
    return api(`/api/v1/sessions/${sessionId}/attendance/admin-override`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    })
}

export async function createMakeupSession(
    originalSessionId: string,
    payload: {
        session_date: string
        start_time: string
        end_time: string
        room_id?: string
        teacher_id?: string
        topic?: string
    }
): Promise<{
    id: string
    class_id: string
    makeup_for_session_id: string
    session_date: string
    start_time: string
    end_time: string
    topic: string
    status: string
}> {
    return api(`/api/v1/schedule/sessions/${originalSessionId}/makeup`, {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}
