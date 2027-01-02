export const ALL_ROLES = [
    'student',
    'teacher',
    'ta',
    'office_admin',
    'center_admin',
    'system_admin',
    'guest',
    'guest_student',
] as const
export type Role = (typeof ALL_ROLES)[number]

export const ALL_STATUSES = [
    'active',
    'suspended',
    'inactive',
    'pending_activation',
] as const
export type UserStatus = (typeof ALL_STATUSES)[number]

export interface User {
    id: string
    email: string
    role: Role
    status: UserStatus
    authProvider?: string | null
    hasPassword?: boolean
    googleLinked?: boolean
    firstName: string
    lastName: string
    phone?: string
    avatarUrl?: string
    dateOfBirth?: string
    address?: string
    lastLogin?: string
    isFirstLogin: boolean
    createdAt: string
    updatedAt: string
    preferences?: Record<string, any> | null
}

export interface LoginResponse {
    accessToken: string
    refreshToken: string
    user: {
        id: string
        email: string
        firstName: string
        lastName: string
        role: Role
        avatarUrl?: string
    }
    is_first_login?: boolean
}
