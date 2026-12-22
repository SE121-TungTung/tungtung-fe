import { expect, type Page } from '@playwright/test'

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8000'
export const TEACHER_EMAIL =
    process.env.E2E_TEACHER_EMAIL ?? 'teacher.an@tungtung.edu.vn'
export const TEACHER_PASSWORD =
    process.env.E2E_TEACHER_PASSWORD ?? 'Password123'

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
