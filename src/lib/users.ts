import { api } from './api'
import type {
    User,
    BackendUser,
    CreateUserPayload,
    UpdateUserPayload,
    UpdateMePayload,
    ChangePasswordPayload,
    ListUsersParams,
    ListUsersResponse,
    MyClass,
    AttendanceRecord,
    StudentCheckInResponse,
} from '@/types/user.types'

export * from '@/types/user.types'

// --- HELPER ---
const safeParse = (data: any) => {
    if (typeof data === 'string') {
        try {
            return JSON.parse(data)
        } catch {
            return null
        }
    }
    return data
}

export const mapUser = (u: BackendUser): User => ({
    id: u.id,
    email: u.email,
    firstName: u.first_name,
    lastName: u.last_name,
    fullName: `${u.first_name} ${u.last_name}`.trim(),
    phone: u.phone ?? '',
    dateOfBirth: u.date_of_birth ?? '',
    address: u.address ?? '',
    role: u.role,
    status: u.status as User['status'],
    authProvider: u.auth_provider ?? null,
    hasPassword: u.has_password ?? true,
    googleLinked: u.google_linked ?? false,
    avatarUrl: u.avatar_url ?? '',
    lastLogin: u.last_login ?? '',
    createdAt: u.created_at,
    updatedAt: u.updated_at,
    isFirstLogin: !!u.is_first_login,
    emergencyContact: safeParse(u.emergency_contact),
    preferences: safeParse(u.preferences),
    teacherType: u.teacher_type ?? null,
    contractType: u.contract_type ?? null,
    schedulingProfile: safeParse(u.scheduling_profile),
})

// --- API FUNCTIONS ---

// 1. Get Me (deduplicate simultaneous bootstrap / guard calls)
let inFlightGetMe: Promise<User> | null = null

export async function getMe(): Promise<User> {
    if (inFlightGetMe) {
        return inFlightGetMe
    }
    inFlightGetMe = (async () => {
        const data = await api<BackendUser | null>('/api/v1/users/me', {
            method: 'GET',
        })
        if (!data) {
            throw new Error(
                'User not found in the database. Please try another account or check backend data.'
            )
        }
        return mapUser(data)
    })().finally(() => {
        inFlightGetMe = null
    })
    return inFlightGetMe
}

// 2. List Users
export async function listUsers(params: ListUsersParams = {}) {
    const qs = new URLSearchParams()
    if (params.role) qs.set('role', params.role)
    if (params.search) qs.set('search', params.search)
    if (params.page != null) {
        qs.set('page', String(params.page))
    } else if (params.skip != null && params.limit != null) {
        qs.set('page', String(Math.floor(params.skip / params.limit) + 1))
    }
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.sortBy) qs.set('sort_by', params.sortBy)
    if (params.sortOrder) qs.set('sort_order', params.sortOrder)
    if (typeof params.include_deleted === 'boolean') {
        qs.set('include_deleted', String(params.include_deleted))
    }

    const path = `/api/v1/users/?${qs.toString()}`
    const res = await api<ListUsersResponse>(path, { method: 'GET' })

    // Handle both paginated object and direct array (just in case)
    const backendData = Array.isArray(res) ? res : res.data || []
    const meta = !Array.isArray(res) ? res.meta : null

    const raw =
        params.include_deleted === true
            ? backendData
            : backendData.filter((u) => !u.deleted_at)

    const mappedUsers = raw.map(mapUser)
    if (params.sortBy) {
        const fieldMap: Record<string, keyof User> = {
            created_at: 'createdAt',
            createdAt: 'createdAt',
            first_name: 'firstName',
            firstName: 'firstName',
            email: 'email',
            role: 'role',
            status: 'status',
        }
        const field = fieldMap[params.sortBy] ?? 'createdAt'
        const dir = params.sortOrder === 'asc' ? 1 : -1
        mappedUsers.sort((a, b) => {
            const valA = String(a[field] ?? '')
            const valB = String(b[field] ?? '')
            return valA.localeCompare(valB, 'vi') * dir
        })
    }

    return {
        users: mappedUsers,
        total: meta?.total ?? backendData.length,
        page: meta?.page ?? 1,
        pages: meta?.total_pages ?? 1,
    }
}

export interface TeacherDirectoryEntry {
    id: string
    firstName: string
    lastName: string
    fullName: string
    email: string
    avatarUrl: string
}

interface BackendTeacherDirectoryItem {
    id: string
    first_name: string | null
    last_name: string | null
    email: string
    avatar_url: string | null
}

// 2b. Minimal Teacher Directory (for teachers/TAs/admins in substitution flows)
export async function listTeacherDirectory(params?: {
    search?: string
    limit?: number
}): Promise<TeacherDirectoryEntry[]> {
    const qs = new URLSearchParams()
    if (params?.search?.trim()) qs.set('search', params.search.trim())
    if (params?.limit != null) qs.set('limit', String(params.limit))
    const queryStr = qs.toString()
    const path = queryStr
        ? `/api/v1/users/teachers?${queryStr}`
        : '/api/v1/users/teachers'
    const res = await api<BackendTeacherDirectoryItem[]>(path, {
        method: 'GET',
    })
    const rows = Array.isArray(res) ? res : []
    return rows.map((u) => {
        const firstName = u.first_name ?? ''
        const lastName = u.last_name ?? ''
        const fullName =
            [firstName, lastName].filter(Boolean).join(' ').trim() || u.email
        return {
            id: u.id,
            firstName,
            lastName,
            fullName,
            email: u.email,
            avatarUrl: u.avatar_url ?? '',
        }
    })
}

// 3. Create User
export async function createUser(
    body: CreateUserPayload,
    opts?: { defaultClassId?: string | null }
): Promise<User> {
    const qs = new URLSearchParams()
    if (opts?.defaultClassId) qs.set('default_class_id', opts.defaultClassId)

    const path = `/api/v1/users/?${qs.toString()}`
    const res = await api<BackendUser>(path, {
        method: 'POST',
        body: JSON.stringify(body),
    })
    return mapUser(res)
}

// 4. Update User (Admin updating others)
export async function updateUser(
    userId: string,
    body: UpdateUserPayload,
    avatarFile?: File | null
): Promise<User> {
    const formData = new FormData()

    if (body.first_name) formData.append('first_name', body.first_name)
    if (body.last_name) formData.append('last_name', body.last_name)
    if (body.phone) formData.append('phone', body.phone)
    if (body.address) formData.append('address', body.address)

    if (body.emergency_contact) {
        formData.append(
            'emergency_contact',
            JSON.stringify(body.emergency_contact)
        )
    }
    if (body.preferences) {
        formData.append('preferences', JSON.stringify(body.preferences))
    }
    if (body.teacher_type) {
        formData.append('teacher_type', body.teacher_type)
    }
    if (body.contract_type) {
        formData.append('contract_type', body.contract_type)
    }
    if (body.scheduling_profile) {
        formData.append(
            'scheduling_profile',
            JSON.stringify(body.scheduling_profile)
        )
    }

    if (avatarFile) {
        formData.append('avatar_file', avatarFile)
    }

    const res = await api<BackendUser>(`/api/v1/users/${userId}`, {
        method: 'PUT',
        body: formData,
    })

    return mapUser(res)
}

// 5. Delete User
export async function deleteUser(userId: string) {
    return api<string>(`/api/v1/users/${userId}`, { method: 'DELETE' })
}

// 6. Update Me (User updating themselves)
export async function updateMe(body: UpdateMePayload) {
    const fd = new FormData()

    if (body.first_name !== undefined)
        fd.append('first_name', body.first_name || '')
    if (body.last_name !== undefined)
        fd.append('last_name', body.last_name || '')
    if (body.phone !== undefined) fd.append('phone', body.phone || '')
    if (body.address !== undefined) fd.append('address', body.address || '')

    if (body.emergency_contact !== undefined) {
        fd.append('emergency_contact', JSON.stringify(body.emergency_contact))
    }
    if (body.preferences !== undefined) {
        fd.append('preferences', JSON.stringify(body.preferences))
    }

    if (body.avatar_file !== undefined) {
        if (body.avatar_file) {
            fd.append('avatar_file', body.avatar_file)
        } else {
            // Trường hợp muốn xóa avatar hoặc gửi empty
            fd.append('avatar_file', new Blob([]), '')
        }
    }

    const res = await api<BackendUser>(`/api/v1/users/me`, {
        method: 'PUT',
        body: fd,
    })
    return mapUser(res)
}

// 7. Change Password
export async function changePassword(body: ChangePasswordPayload) {
    return api<string>(`/api/v1/users/me/change-password`, {
        method: 'POST',
        body: JSON.stringify(body),
    })
}

export async function requestPasswordSetupOtp() {
    return api<{ sent: boolean; expires_in_seconds: number }>(
        `/api/v1/users/me/password-setup/request-otp`,
        { method: 'POST' }
    )
}

export async function confirmPasswordSetup(body: {
    otp_code: string
    new_password: string
}): Promise<User> {
    const res = await api<BackendUser>(`/api/v1/users/me/password-setup`, {
        method: 'POST',
        body: JSON.stringify(body),
    })
    return mapUser(res)
}

export async function linkGoogleAccount(
    supabaseAccessToken: string
): Promise<User> {
    const res = await api<BackendUser>(`/api/v1/users/me/oauth/google/link`, {
        method: 'POST',
        body: JSON.stringify({ supabase_access_token: supabaseAccessToken }),
    })
    return mapUser(res)
}

export async function unlinkGoogleAccount(): Promise<User> {
    const res = await api<BackendUser>(`/api/v1/users/me/oauth/google/link`, {
        method: 'DELETE',
    })
    return mapUser(res)
}

// 8. Get Overview
export async function getUserOverview<T = any>(): Promise<T> {
    return api<T>('/api/v1/users/overview', {
        method: 'GET',
    })
}

// 9. Get My Classes
export async function getMyClasses(): Promise<MyClass[]> {
    const data = await api<MyClass[] | { classes: MyClass[] }>(
        '/api/v1/users/me/classes',
        { method: 'GET' }
    )
    return Array.isArray(data) ? data : data.classes || []
}

// 10. Attendance
export async function getSessionAttendance(sessionId: string) {
    return api<AttendanceRecord[]>(
        `/api/v1/sessions/${sessionId}/attendance/`,
        { method: 'GET' }
    )
}

export async function selfCheckIn(sessionId: string) {
    return api<StudentCheckInResponse>(
        `/api/v1/sessions/${sessionId}/attendance/self-check-in`,
        {
            method: 'POST',
            body: JSON.stringify({ session_id: sessionId }),
        }
    )
}

// 11. Update Target Band
export async function updateTargetBand(targetBand: number): Promise<User> {
    const res = await api<BackendUser>(`/api/v1/users/me/target-band`, {
        method: 'PUT',
        body: JSON.stringify({ target_band: targetBand }),
    })
    return mapUser(res)
}

export interface UserQuotaMetric {
    used: number
    limit: number | null
    remaining: number | null
    reset_in_seconds?: number | null
    unlimited: boolean
}

export interface UserQuotasResponse {
    role: string
    is_freemium: boolean
    chatbot: UserQuotaMetric
    ai_grader?: UserQuotaMetric
    pronunciation: UserQuotaMetric
    flashcard_ai_generate?: UserQuotaMetric
    flashcard_ai_quiz?: UserQuotaMetric
    flashcard_ai_insight?: UserQuotaMetric
    flashcard_reviews?: UserQuotaMetric
    flashcard_decks?: UserQuotaMetric
    adaptive_quiz?: UserQuotaMetric
}

// 12. Get My Quotas
export async function getMyQuotas(): Promise<UserQuotasResponse> {
    return api<UserQuotasResponse>('/api/v1/users/me/quotas', {
        method: 'GET',
    })
}
