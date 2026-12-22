import { expect, test } from '@playwright/test'
import { collectPageErrors, loginViaApi, loginViaUi } from './helpers'

test.describe('Auth', () => {
    test('teacher can log in with seeded account via the login form', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginViaUi(page)
        await expect(page.locator('body')).toBeVisible()
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('wrong password shows an error and stays on /login', async ({
        page,
    }) => {
        await page.goto('/login')
        await page.getByLabel('Email').fill('teacher.an@tungtung.edu.vn')
        await page.getByLabel('Mật khẩu').fill('Sai-mat-khau-123')
        await page
            .getByRole('button', { name: 'Đăng nhập', exact: true })
            .click()
        await expect(
            page.getByText('Email hoặc mật khẩu không chính xác')
        ).toBeVisible()
        await expect(page).toHaveURL(/\/login/)
    })

    test('analytics route is blocked for teacher (no analytics link in nav)', async ({
        page,
    }) => {
        await loginViaApi(page)
        await page.goto('/dashboard')
        await expect(page.getByText('Báo cáo Trung tâm')).toHaveCount(0)
    })
})
