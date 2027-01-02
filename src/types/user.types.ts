export type Role =
    | 'student'
    | 'teacher'
    | 'ta'
    | 'office_admin'
    | 'center_admin'
    | 'system_admin'
    | 'guest'
    | 'guest_student'

export const ALL_ROLES: Role[] = [
    'student',
    'teacher',
    'ta',
    'office_admin',
    'center_admin',
    'system_admin',
    'guest',
    'guest_student',
]

export type UserStatus =
    'active' | 'inactive' | 'suspended' | 'pending_activation'

export interface UserParams {
    skip?: number
    limit?: number
    search?: string
    role?: Role | ''
    sortBy?: string
    sortOrder?: 'asc' | 'desc'
    include_deleted?: boolean
}

export interface EmergencyContact {
    name?: string
    relationship?: string
    phone?: string
}

export interface TeacherSchedulingProfile {
    max_daily_minutes?: number
    max_weekly_minutes?: number
    min_weekly_minutes?: number
    preferred_time_period?: 'morning' | 'afternoon' | 'evening' | null
    qualified_course_types?: string[]
    qualified_levels?: string[]
}

export type TeacherType = 'native' | 'local'
export type TeacherContractType = 'full_time' | 'part_time'

// --- BACKEND RAW TYPES ---
export interface BackendUser {
    id: string
    email: string
    first_name: string
    last_name: string
    role: Role
    status: string
    auth_provider?: string | null
    has_password?: boolean
    google_linked?: boolean
    phone?: string | null
    address?: string | null
    date_of_birth?: string | null
    avatar_url?: string | null
    last_login?: string | null
    created_at: string
    updated_at: string
    is_first_login?: boolean
    deleted_at?: string | null
    emergency_contact?: EmergencyContact | string | null
    preferences?: Record<string, any> | string | null
    teacher_type?: TeacherType | null
    contract_type?: TeacherContractType | null
    scheduling_profile?: TeacherSchedulingProfile | string | null
}

// --- FRONTEND MAPPED TYPES ---
export interface User {
    id: string
    email: string
    firstName: string
    lastName: string
    fullName: string
    role: Role
    status: UserStatus
    authProvider?: string | null
    hasPassword?: boolean
    googleLinked?: boolean
    phone: string
    address: string
    dateOfBirth: string
    avatarUrl: string
    lastLogin: string
    createdAt: string
    updatedAt: string
    isFirstLogin: boolean
    emergencyContact?: EmergencyContact | null
    preferences?: Record<string, any> | null
    teacherType?: TeacherType | null
    contractType?: TeacherContractType | null
    schedulingProfile?: TeacherSchedulingProfile | null
}

// --- PAYLOADS ---
export interface CreateUserPayload {
    email: string
    first_name: string
    last_name: string
    phone?: string
    date_of_birth?: string
    address?: string
    role: Role
    teacher_type?: TeacherType
    contract_type?: TeacherContractType
    scheduling_profile?: TeacherSchedulingProfile
}

export interface UpdateUserPayload {
    first_name?: string
    last_name?: string
    phone?: string
    address?: string
    emergency_contact?: EmergencyContact | null
    preferences?: Record<string, any> | null
    teacher_type?: TeacherType
    contract_type?: TeacherContractType
    scheduling_profile?: TeacherSchedulingProfile | null
}

export type UpdateMePayload = {
    first_name?: string
    last_name?: string
    phone?: string
    address?: string
    emergency_contact?: EmergencyContact | null
    preferences?: Record<string, any> | null
    avatar_file?: File | null
}

export type ChangePasswordPayload = {
    current_password: string
    new_password: string
}

export interface ListUsersParams {
    page?: number
    limit?: number
    skip?: number
    search?: string
    role?: Role
    sortBy?: string
    sortOrder?: 'asc' | 'desc'
    include_deleted?: boolean
}

export interface ListUsersResponse {
    success: boolean
    data: BackendUser[]
    meta?: {
        page: number
        limit: number
        total: number
        total_pages: number
    }
}

export interface StudentOverviewStats {
    role: 'student'
    active_courses: number
    upcoming_sessions_count: number
    tests_taken: number
    average_test_score: number
}

export interface TeacherOverviewStats {
    role: 'teacher'
    active_classes: number
    upcoming_classes?: number
    completed_classes?: number
    total_students: number
    sessions_today: number
    pending_grading_count: number
    latest_kpi_score?: number | null
    latest_kpi_status?: string | null
    latest_kpi_period?: string | null
    latest_kpi_bonus?: number | null
    latest_salary_net?: number | null
    latest_salary_status?: string | null
    latest_salary_period?: string | null
}

export interface AdminOverviewStats {
    role: 'center_admin' | 'office_admin'
    total_students: number
    total_teachers: number
    active_classes: number
    sessions_today_count: number
}

export interface SystemAdminOverviewStats {
    role: 'system_admin'
    total_users: number
    total_courses: number
    total_active_classes: number
    user_distribution: Record<string, number>
}

export type UserOverviewStats = StudentOverviewStats | TeacherOverviewStats

// --- CLASS / SESSION RELATED TYPES ---
export interface ClassSession {
    id: string
    class_id: string
    title: string | null
    session_date: string
    start_time: string
    end_time: string
    status: string
    room_id?: string | null
    attendance_taken?: boolean
    student_checked_in?: boolean | null
}

export interface MyClassUser {
    id: string
    full_name: string
    email: string
    avatar_url?: string | null
}

export interface MyClass {
    id: string
    name: string
    start_date: string
    end_date: string
    status: string
    effective_status?: string | null
    max_students: number
    current_students: number
    teacher?: MyClassUser
    students?: MyClassUser[]
    sessions?: ClassSession[]
    room_name?: string
    course_name?: string
}

export interface AttendanceRecord {
    id: string
    student_id: string
    session_id: string
    status: 'present' | 'absent' | 'late' | 'excused'
    check_in_time?: string
}

export interface StudentCheckInResponse {
    success: boolean
    message: string
    attendance: AttendanceRecord
}
