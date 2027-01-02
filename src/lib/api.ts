import { useSession } from '@/stores/session.store'
import { refreshAccessToken } from './auth'
import { globalAlert } from '@/context/DialogContext'

export const API =
    import.meta.env.VITE_API_URL ||
    'https://tungtung-be-production.up.railway.app'

export function decodeJwtExpMs(token: string): number | null {
    try {
        const parts = token.split('.')
        if (parts.length < 2 || !parts[1]) return null
        // JWT uses Base64URL (- and _, unpadded); normalize before calling atob()
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
        const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')
        const payload = JSON.parse(atob(padded)) as { exp?: unknown }
        return typeof payload.exp === 'number' ? payload.exp * 1000 : null
    } catch {
        return null
    }
}

export function isTokenExpiredOrExpiring(
    token: string,
    skewMs = 30_000
): boolean {
    const expMs = decodeJwtExpMs(token)
    if (expMs === null) return false
    return Date.now() + skewMs >= expMs
}

export const getAccessToken = (): string | null => {
    const lToken = localStorage.getItem('access_token')
    const sToken = sessionStorage.getItem('access_token')
    const candidates = [lToken, sToken].filter((t): t is string => Boolean(t))
    if (candidates.length === 0) return null

    const fresh = candidates.find((tok) => !isTokenExpiredOrExpiring(tok, 0))
    return fresh ?? candidates[0]
}

export const getRefreshToken = (): string | null =>
    localStorage.getItem('refresh_token') ||
    sessionStorage.getItem('refresh_token')

export const hasAnyAuthToken = (): boolean =>
    Boolean(getAccessToken() || getRefreshToken())

function persistRefreshedTokens(accessToken: string, refreshToken: string) {
    const useSessionStorage =
        Boolean(sessionStorage.getItem('refresh_token')) &&
        !localStorage.getItem('refresh_token')
    const target = useSessionStorage ? sessionStorage : localStorage
    const other = useSessionStorage ? localStorage : sessionStorage

    other.removeItem('access_token')
    other.removeItem('refresh_token')
    target.setItem('access_token', accessToken)
    if (refreshToken) {
        target.setItem('refresh_token', refreshToken)
    }
}

function handleFatalAuthFailure() {
    useSession.getState().clear()
    if (typeof window === 'undefined') return
    const path = window.location.pathname
    if (
        !path.includes('/login') &&
        !path.includes('/register') &&
        !path.includes('/auth/callback') &&
        !path.startsWith('/public/') &&
        path !== '/'
    ) {
        window.location.href = '/login'
    }
}

let refreshPromise: Promise<string> | null = null

export async function refreshSessionTokens(): Promise<string> {
    if (refreshPromise) {
        return refreshPromise
    }

    refreshPromise = (async () => {
        const currentRefreshToken = getRefreshToken()
        if (!currentRefreshToken) {
            handleFatalAuthFailure()
            const err = new Error('No refresh token') as Error & {
                status?: number
            }
            err.status = 401
            throw err
        }

        try {
            const data = await refreshAccessToken(currentRefreshToken)
            const nextRefresh = data.refresh_token || currentRefreshToken
            persistRefreshedTokens(data.access_token, nextRefresh)
            return data.access_token
        } catch (err: unknown) {
            const status = (err as { status?: number })?.status
            if (!getRefreshToken() || status === 401 || status === 403) {
                handleFatalAuthFailure()
            }
            throw err
        } finally {
            refreshPromise = null
        }
    })()

    return refreshPromise
}

export async function ensureValidAccessToken(
    forceRefresh = false
): Promise<string | null> {
    if (forceRefresh) {
        if (!getRefreshToken()) return null
        return refreshSessionTokens()
    }

    const current = getAccessToken()
    if (current && !isTokenExpiredOrExpiring(current, 30_000)) {
        return current
    }

    if (getRefreshToken()) {
        try {
            return await refreshSessionTokens()
        } catch {
            return current && !isTokenExpiredOrExpiring(current, 0)
                ? current
                : null
        }
    }

    return current
}

async function parseBody<T>(res: Response): Promise<T> {
    if (res.status === 204) return undefined as T
    const ct = res.headers.get('content-type') || ''
    if (ct.includes('application/json')) {
        const json = await res.json()
        if (
            json &&
            typeof json === 'object' &&
            'data' in json &&
            'success' in json
        ) {
            if ('meta' in json) return json as T
            return json.data as T
        }
        return json as T
    }
    const text = await res.text()
    try {
        const json = JSON.parse(text)
        if (
            json &&
            typeof json === 'object' &&
            'data' in json &&
            'success' in json
        ) {
            if ('meta' in json) return json as T
            return json.data as T
        }
        return json as T
    } catch {
        return text as unknown as T
    }
}

const BUSINESS_RATE_LIMIT_CODES = new Set([
    'OTP_COOLDOWN',
    'OTP_MAX_ATTEMPTS',
    'GUEST_SESSION_LIMIT_EXCEEDED',
    'ADAPTIVE_QUIZ_LIMIT_EXCEEDED',
    'PLACEMENT_COOLDOWN',
    'QUOTA_EXCEEDED',
    'RATE_LIMIT_EXCEEDED',
])

interface ErrorEnvelope {
    detail?:
        | Array<{ loc?: unknown[]; msg?: string }>
        | Record<string, unknown>
        | string
    message?: string
    code?: string
    error?: { code?: string; message?: string; details?: unknown }
}

function tryParseErrorEnvelope(rawText: string): ErrorEnvelope | null {
    if (!rawText) return null
    try {
        const parsed: unknown = JSON.parse(rawText)
        return parsed && typeof parsed === 'object'
            ? (parsed as ErrorEnvelope)
            : null
    } catch {
        return null
    }
}

async function parseError(res: Response): Promise<never> {
    let msg = 'Đã có lỗi, vui lòng thử lại'
    let code: string | undefined
    let details: unknown
    try {
        const rawText = await res.text()
        const data = tryParseErrorEnvelope(rawText)

        if (data) {
            console.error('Backend error:', data)
            if (Array.isArray(data.detail)) {
                msg = data.detail
                    .map(
                        (d) =>
                            `${Array.isArray(d.loc) ? d.loc.join('.') : ''} -> ${d.msg ?? ''}`
                    )
                    .join('\n')
                details = data.detail
            } else if (data.detail && typeof data.detail === 'object') {
                const detailObj = data.detail
                code =
                    typeof detailObj.code === 'string'
                        ? detailObj.code
                        : undefined
                msg =
                    typeof detailObj.message === 'string'
                        ? detailObj.message
                        : msg
                details = 'diff' in detailObj ? detailObj.diff : detailObj
            } else {
                msg =
                    data.error?.message ||
                    data.message ||
                    (typeof data.detail === 'string' ? data.detail : '') ||
                    msg
                code = data.error?.code || data.code
                details = data.error?.details
            }
        } else if (rawText) {
            const trimmed = rawText.trim()
            console.error('Backend error:', trimmed)
            if (
                trimmed.length <= 240 &&
                !trimmed.startsWith('<') &&
                !trimmed.startsWith('{')
            ) {
                msg = trimmed
            }
        }
    } catch {
        /* ignore */
    }

    if (
        msg === 'Not enough permissions' ||
        (res.status === 403 &&
            (msg === 'Forbidden' || msg === 'Đã có lỗi, vui lòng thử lại'))
    ) {
        msg = 'Bạn không có quyền thực hiện thao tác này.'
    }

    if (res.status === 429) {
        const isBusinessRateLimit = Boolean(
            code && BUSINESS_RATE_LIMIT_CODES.has(code)
        )
        if (!isBusinessRateLimit) {
            msg = 'Bạn thao tác quá nhanh, vui lòng thử lại sau.'
            globalAlert(msg, 'Quá tải hệ thống')
        }
    }

    const error = new Error(msg) as Error & {
        status?: number
        code?: string
        details?: unknown
    }
    error.status = res.status
    if (code) {
        error.code = code
    }
    if (details !== undefined) {
        error.details = details
    }
    throw error
}

interface ExtendedRequestInit extends RequestInit {
    _retry?: boolean
    _skipRefresh?: boolean // ← NEW: Flag to skip auto-refresh
}

// Auth endpoints that should NOT trigger auto-refresh
const AUTH_ENDPOINTS = [
    '/api/v1/auth/login',
    '/api/v1/auth/login-json',
    '/api/v1/auth/refresh',
    '/api/v1/auth/logout',
    '/api/v1/auth/guest-login',
    '/api/v1/auth/register/request-otp',
    '/api/v1/auth/register',
    '/api/v1/auth/oauth/supabase',
    '/api/v1/auth/password-reset/request',
    '/api/v1/auth/password-reset/confirm',
    '/api/v1/auth/password-reset/validate-token',
]

export async function api<T>(
    path: string,
    init: ExtendedRequestInit = {}
): Promise<T> {
    const isAuthEndpoint = AUTH_ENDPOINTS.some((endpoint) =>
        path.includes(endpoint)
    )
    const shouldSkipRefresh = init._skipRefresh || isAuthEndpoint

    const accessToken = shouldSkipRefresh
        ? getAccessToken()
        : await ensureValidAccessToken()
    const url = path.startsWith('http')
        ? path
        : `${API.replace(/\/$/, '')}${path}`

    const headers = new Headers(init.headers || {})
    if (!headers.has('Accept')) {
        headers.set('Accept', 'application/json, text/plain;q=0.9, */*;q=0.8')
    }

    if (accessToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${accessToken}`)
    }

    let body = init.body
    const isFormData = body instanceof FormData
    if (
        body &&
        !isFormData &&
        typeof body === 'object' &&
        !(body instanceof Blob) &&
        !(body instanceof ArrayBuffer) &&
        !(body instanceof URLSearchParams)
    ) {
        body = JSON.stringify(body)
    }
    if (body && !isFormData && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
    }

    const res = await fetch(url, { ...init, headers, body: body as BodyInit })

    if (res.status === 401) {
        // Don't try to refresh for auth endpoints or if explicitly skipped
        if (shouldSkipRefresh) {
            return parseError(res)
        }

        if (!init._retry) {
            const freshToken = await refreshSessionTokens()
            const newHeaders = new Headers(headers)
            newHeaders.set('Authorization', `Bearer ${freshToken}`)
            return api<T>(path, { ...init, headers: newHeaders, _retry: true })
        }
    }

    if (!res.ok) {
        return parseError(res)
    }
    return parseBody<T>(res)
}
