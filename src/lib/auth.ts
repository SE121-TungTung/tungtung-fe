import { api } from './api'

export type LoginPayload = {
    email: string
    password: string
    remember?: boolean
    guest_session_id?: string
}
export type LoginResponse = {
    access_token: string
    refresh_token: string
    token_type: string
    is_first_login?: boolean
}

export const login = async (body: LoginPayload) => {
    const res = await api<
        { success: boolean; data: LoginResponse } | LoginResponse
    >('/api/v1/auth/login-json', {
        method: 'POST',
        body: JSON.stringify({
            email: body.email,
            password: body.password,
            remember_me: body.remember ?? false,
            ...(body.guest_session_id
                ? { guest_session_id: body.guest_session_id }
                : {}),
        }),
    })
    return ('data' in res && 'success' in res ? res.data : res) as LoginResponse
}

export const logout = () => {
    const refreshToken =
        localStorage.getItem('refresh_token') ??
        sessionStorage.getItem('refresh_token')
    return api<void>('/api/v1/auth/logout', {
        method: 'POST',
        body: refreshToken
            ? JSON.stringify({ refresh_token: refreshToken })
            : undefined,
        _skipRefresh: true,
    })
}

export type PasswordResetRequestPayload = { email: string }
export type PasswordResetRequestResponse = { message: string; detail: string }

export const requestPasswordReset = (body: PasswordResetRequestPayload) =>
    api<PasswordResetRequestResponse>('/api/v1/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify(body),
    })

export type ValidateTokenResponse = { valid: boolean; email: string }

export const validatePasswordResetOtp = (otp: string) =>
    api<ValidateTokenResponse>(
        `/api/v1/auth/password-reset/validate-token?token=${encodeURIComponent(otp)}`,
        { method: 'POST', credentials: 'omit' }
    )

export const refreshAccessToken = async (refreshToken: string) => {
    const API_URL =
        import.meta.env.VITE_API_URL ||
        'https://tungtung-be-production.up.railway.app'

    const response = await fetch(
        `${API_URL.replace(/\/$/, '')}/api/v1/auth/refresh`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ refresh_token: refreshToken }),
        }
    )

    if (!response.ok) {
        let message = 'Refresh token expired'
        try {
            const errJson = await response.json()
            message = errJson?.message || errJson?.detail || message
        } catch {
            /* ignore parse error */
        }
        const err = new Error(message) as Error & { status?: number }
        err.status = response.status
        throw err
    }

    const result = await response.json()
    return (
        'data' in result && 'success' in result ? result.data : result
    ) as LoginResponse
}

export type PasswordResetConfirmPayload = {
    token: string
    new_password: string
}

export const confirmPasswordReset = (body: PasswordResetConfirmPayload) =>
    api<PasswordResetRequestResponse>('/api/v1/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify(body),
    })

export type RegisterOtpPayload = {
    email: string
    full_name: string
}

export type RegisterOtpResponse = {
    sent: boolean
    sandbox_mode: boolean
    mode: string
    expires_in_seconds: number
}

export type RegisterPayload = {
    full_name: string
    email: string
    password: string
    phone?: string
    otp_code?: string
    guest_session_id?: string
}

function unwrapApiData<T>(res: { success: boolean; data: T } | T): T {
    if (res && typeof res === 'object' && 'data' in res && 'success' in res) {
        return (res as { success: boolean; data: T }).data
    }
    return res as T
}

export const requestRegisterOtp = async (
    body: RegisterOtpPayload
): Promise<RegisterOtpResponse> => {
    const res = await api<
        { success: boolean; data: RegisterOtpResponse } | RegisterOtpResponse
    >('/api/v1/auth/register/request-otp', {
        method: 'POST',
        body: JSON.stringify(body),
    })
    return unwrapApiData(res)
}

export const registerAccount = async (
    body: RegisterPayload
): Promise<LoginResponse> => {
    const res = await api<
        { success: boolean; data: LoginResponse } | LoginResponse
    >('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
            full_name: body.full_name,
            email: body.email,
            password: body.password,
            ...(body.phone ? { phone: body.phone } : {}),
            ...(body.otp_code ? { otp_code: body.otp_code } : {}),
            ...(body.guest_session_id
                ? { guest_session_id: body.guest_session_id }
                : {}),
        }),
    })
    return unwrapApiData(res)
}

export const exchangeSupabaseOAuth = async (
    supabaseAccessToken: string,
    guestSessionId?: string
): Promise<LoginResponse> => {
    const res = await api<
        { success: boolean; data: LoginResponse } | LoginResponse
    >('/api/v1/auth/oauth/supabase', {
        method: 'POST',
        body: JSON.stringify({
            supabase_access_token: supabaseAccessToken,
            ...(guestSessionId ? { guest_session_id: guestSessionId } : {}),
        }),
    })
    return unwrapApiData(res)
}
