import { defineConfig, devices } from '@playwright/test'

/**
 * E2E config. Assumes FE dev server (http://localhost:3000) and BE (http://localhost:8000)
 * are already running with seeded data (see tungtung-be/seed_data.py).
 *
 * Credentials can be overridden via env:
 *   E2E_BASE_URL, E2E_API_URL, E2E_TEACHER_EMAIL, E2E_TEACHER_PASSWORD
 */
export default defineConfig({
    testDir: './e2e',
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    workers: 1,
    retries: 0,
    reporter: [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'off',
        locale: 'vi-VN',
        viewport: { width: 1440, height: 900 },
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
