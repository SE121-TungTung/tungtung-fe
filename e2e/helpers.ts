import { expect, type Page } from '@playwright/test'

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8000'
export const TEACHER_EMAIL =
    process.env.E2E_TEACHER_EMAIL ?? 'teacher.an@tungtung.edu.vn'
export const TEACHER_PASSWORD =
    process.env.E2E_TEACHER_PASSWORD ?? 'Password123'

export type E2ERole =
    'center_admin' | 'office_admin' | 'teacher_main' | 'teacher_sub' | 'student'

const DEFAULT_E2E_PASSWORD = process.env.E2E_DEFAULT_PASSWORD ?? 'Password123'

export const ROLE_CREDENTIALS: Record<
    E2ERole,
    { email: string; password: string }
> = {
    center_admin: {
        email: process.env.E2E_ADMIN_EMAIL ?? 'admin@tungtung.edu.vn',
        password: DEFAULT_E2E_PASSWORD,
    },
    office_admin: {
        email:
            process.env.E2E_OFFICE_ADMIN_EMAIL ?? 'vanphong1@tungtung.edu.vn',
        password: DEFAULT_E2E_PASSWORD,
    },
    teacher_main: {
        email: TEACHER_EMAIL,
        password: TEACHER_PASSWORD,
    },
    teacher_sub: {
        email:
            process.env.E2E_TEACHER_SUB_EMAIL ?? 'teacher.binh@tungtung.edu.vn',
        password: DEFAULT_E2E_PASSWORD,
    },
    student: {
        email: process.env.E2E_STUDENT_EMAIL ?? 'student.minh@gmail.com',
        password: DEFAULT_E2E_PASSWORD,
    },
}

/** Login via API for any seeded Cluster C role and seed tokens into localStorage. */
export async function loginAs(
    page: Page,
    role: E2ERole
): Promise<{
    accessToken: string
    user: { id: string; email: string; role: string }
}> {
    const creds = ROLE_CREDENTIALS[role]
    const res = await page.request.post(`${API_URL}/api/v1/auth/login-json`, {
        data: {
            email: creds.email,
            password: creds.password,
            remember_me: true,
        },
    })
    expect(
        res.ok(),
        `login-json failed for ${role} (${creds.email}): ${res.status()}`
    ).toBeTruthy()
    const json = (await res.json()) as {
        data?: {
            access_token: string
            refresh_token: string
            user: { id: string; email: string; role: string }
        }
        access_token?: string
        refresh_token?: string
        user?: { id: string; email: string; role: string }
    }
    const payload = json.data ?? json
    const accessToken = payload.access_token ?? ''
    const refreshToken = payload.refresh_token ?? ''
    const user = payload.user ?? { id: '', email: creds.email, role }

    await page.addInitScript(
        ({ access, refresh }) => {
            localStorage.setItem('access_token', access)
            localStorage.setItem('refresh_token', refresh)
        },
        { access: accessToken, refresh: refreshToken }
    )
    return { accessToken, user }
}

/** Helper to perform authenticated JSON requests against the backend API. */
export async function apiJson<T = unknown>(
    page: Page,
    token: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown
): Promise<{ status: number; ok: boolean; data: T; raw: unknown }> {
    const url = path.startsWith('http') ? path : `${API_URL}${path}`
    const res = await page.request.fetch(url, {
        method,
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
            ...(body !== undefined
                ? { 'Content-Type': 'application/json' }
                : {}),
        },
        data: body !== undefined ? body : undefined,
    })
    const raw = await res.json().catch(() => null)
    const envelope = raw as { data?: T } | null
    const data =
        envelope && typeof envelope === 'object' && 'data' in envelope
            ? (envelope.data as T)
            : (raw as T)
    return { status: res.status(), ok: res.ok(), data, raw }
}

/** Track any forbidden external QR image requests (e.g., api.qrserver.com). */
export function assertNoExternalQrRequests(page: Page): string[] {
    const blocked: string[] = []
    page.on('request', (req) => {
        if (req.url().toLowerCase().includes('qrserver.com')) {
            blocked.push(req.url())
        }
    })
    return blocked
}

/** Login through the real login form (used by the auth smoke test). */
export async function loginViaUi(page: Page) {
    await page.goto('/login')
    await page.getByLabel('Email').fill(TEACHER_EMAIL)
    await page.getByLabel('Mật khẩu').fill(TEACHER_PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 })
}

/** Fast login: obtain tokens from the API and seed them into localStorage. */
export async function loginViaApi(page: Page) {
    const res = await page.request.post(`${API_URL}/api/v1/auth/login-json`, {
        data: {
            email: TEACHER_EMAIL,
            password: TEACHER_PASSWORD,
            remember_me: true,
        },
    })
    expect(res.ok(), `login-json failed: ${res.status()}`).toBeTruthy()
    const json = await res.json()
    const data = json.data ?? json

    await page.addInitScript(
        ({ access, refresh }) => {
            localStorage.setItem('access_token', access)
            localStorage.setItem('refresh_token', refresh)
        },
        { access: data.access_token, refresh: data.refresh_token }
    )
    return data.access_token as string
}

/** Count of unexpected page errors collected during a test. */
export function collectPageErrors(page: Page): string[] {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    return errors
}
