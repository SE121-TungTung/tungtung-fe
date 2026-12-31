import { api } from '@/lib/api'

const ENROLLMENTS_API_URL = '/api/v1/classenrollments'

export type EnrollmentStatus =
    | 'pending_approval'
    | 'active'
    | 'completed'
    | 'dropped'
    | 'suspended'
    | 'transferred'
    | 'rejected'

export type ClassEnrollment = {
    id: string
    class_id: string
    student_id: string
    enrollment_date: string
    fee_paid: number
    payment_status: 'pending' | 'paid' | 'partial' | 'refunded' | 'overdue'
    status: EnrollmentStatus
    completion_date?: string | null
    final_grade?: number | null
    attendance_rate: number
    notes?: string | null
    created_at: string
    updated_at: string
    student_name?: string
    student_email?: string | null
    class_name?: string
}

export type EnrollmentResponse = ClassEnrollment

export interface ListEnrollmentsParams {
    class_id?: string
    student_id?: string
    status?: EnrollmentStatus | ''
    page?: number
    limit?: number
}

type PaginatedResponse<T> = {
    success: boolean
    data: T[]
    meta: {
        total: number
        page: number
        limit: number
        total_pages: number
    }
    message?: string
}

export const getEnrollments = async (
    params: ListEnrollmentsParams = {}
): Promise<PaginatedResponse<ClassEnrollment>> => {
    const queryParams = new URLSearchParams()

    if (params.page) queryParams.append('page', params.page.toString())
    if (params.limit) queryParams.append('limit', params.limit.toString())
    if (params.class_id) queryParams.append('class_id', params.class_id)
    if (params.student_id) queryParams.append('student_id', params.student_id)
    if (params.status) queryParams.append('status', params.status)

    const url = `${ENROLLMENTS_API_URL}?${queryParams.toString()}`
    // The backend returns the paginated response object directly
    return await api<PaginatedResponse<ClassEnrollment>>(url, { method: 'GET' })
}

export type CreateEnrollmentDto = {
    class_id: string
    student_id: string
    fee_paid?: number
    payment_status?: string
    status?: string
    notes?: string
}

export const createEnrollment = async (
    body: CreateEnrollmentDto
): Promise<ClassEnrollment> => {
    // Note: the generic CRUD router returns { success, data, message } or similar.
    // api() wrapper extracts `data` if it exists, or returns the whole json.
    const res = await api<any>(`${ENROLLMENTS_API_URL}/`, {
        method: 'POST',
        body: JSON.stringify(body),
    })
    return res.data || res
}

export type UpdateEnrollmentDto = Partial<CreateEnrollmentDto> & {
    completion_date?: string | null
    final_grade?: number | null
    attendance_rate?: number
}

export const updateEnrollment = async (
    id: string,
    body: UpdateEnrollmentDto
): Promise<ClassEnrollment> => {
    const res = await api<any>(`${ENROLLMENTS_API_URL}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    })
    return res.data || res
}

export interface SelfEnrollmentPayload {
    class_id: string
    notes?: string
}

export interface SelfEnrollmentResponse {
    enrollment: ClassEnrollment
    invoice_id?: string | null
    final_amount: number
    due_date?: string | null
    status?: EnrollmentStatus
    payment_status: string
}

export interface ApproveEnrollmentResponse {
    enrollment: ClassEnrollment
    invoice_id: string
    final_amount: number
    due_date?: string | null
}

export const getMyEnrollments = async (): Promise<ClassEnrollment[]> => {
    const res = await api<ClassEnrollment[] | { data?: ClassEnrollment[] }>(
        `${ENROLLMENTS_API_URL}/me`,
        { method: 'GET' }
    )
    if (Array.isArray(res)) return res
    return Array.isArray(res?.data) ? res.data : []
}

export const selfEnrollClass = async (
    payload: SelfEnrollmentPayload
): Promise<SelfEnrollmentResponse> => {
    return await api<SelfEnrollmentResponse>(
        `${ENROLLMENTS_API_URL}/self-enroll`,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        }
    )
}

export const approveEnrollment = async (
    enrollmentId: string,
    payload: { discount_amount?: number; notes?: string } = {}
): Promise<ApproveEnrollmentResponse> => {
    return await api<ApproveEnrollmentResponse>(
        `${ENROLLMENTS_API_URL}/${enrollmentId}/approve`,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        }
    )
}

export const rejectEnrollment = async (
    enrollmentId: string,
    payload: { reason?: string } = {}
): Promise<ClassEnrollment> => {
    return await api<ClassEnrollment>(
        `${ENROLLMENTS_API_URL}/${enrollmentId}/reject`,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        }
    )
}
