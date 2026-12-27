import { expect, test } from '@playwright/test'
import { apiJson, collectPageErrors, loginAs } from './helpers'

test.describe('Cluster C3: Operations Hub, Deep-Links, Closed Period Lock & RBAC', () => {
    test('E2E-08a: Operations Hub renders metrics and deep-links open target drawers', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const { accessToken } = await loginAs(page, 'center_admin')

        const overview = await apiJson<{
            session_metrics: { total_sessions: number }
            pending_queues: {
                pending_substitutions: number
                pending_absence_requests: number
            }
        }>(page, accessToken, 'GET', '/api/v1/analytics/operations/overview')
        expect(overview.ok).toBeTruthy()

        await page.goto('/admin/operations')
        await expect(
            page.getByRole('heading', { name: 'Trung tâm Vận hành ERP' })
        ).toBeVisible()
        await expect(page.getByText('Tỷ lệ hoàn thành buổi học')).toBeVisible()
        await expect(
            page.getByText('Phân bổ điểm KPI toàn trung tâm')
        ).toBeVisible()

        // Deep-link -> auto-opens Substitutions drawer
        await page
            .getByRole('button', { name: /Yêu cầu dạy thay chờ duyệt/ })
            .click()
        await expect(page).toHaveURL(/\/admin\/schedule/)
        await expect(
            page.getByRole('complementary', {
                name: 'Yêu cầu dạy thay chờ duyệt',
            })
        ).toBeVisible()

        // Deep-link -> auto-opens Absence Requests drawer
        await page.goto('/admin/operations')
        await page.getByRole('button', { name: /Đơn xin nghỉ phép HV/ }).click()
        await expect(page).toHaveURL(/\/admin\/schedule/)
        await expect(
            page.getByRole('complementary', {
                name: 'Đơn xin nghỉ phép chờ duyệt',
            })
        ).toBeVisible()

        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('E2E-08b: office_admin has read-only access to KPI/Payroll/Operations with mutating buttons hidden', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const forbiddenResponses: string[] = []
        page.on('response', (res) => {
            if (res.status() === 403 && res.url().includes('/api/v1/')) {
                forbiddenResponses.push(`${res.status()} ${res.url()}`)
            }
        })

        await loginAs(page, 'office_admin')

        await page.goto('/admin/operations')
        await expect(
            page.getByRole('heading', { name: 'Trung tâm Vận hành ERP' })
        ).toBeVisible()

        await page.goto('/admin/kpi')
        await expect(
            page.getByRole('heading', { name: 'Tổng quan KPI' })
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Tạo kỳ mới' })
        ).toHaveCount(0)
        await expect(
            page.getByRole('button', { name: 'Chạy tính KPI' })
        ).toHaveCount(0)
        await expect(
            page.getByRole('button', { name: 'Đóng kỳ KPI' })
        ).toHaveCount(0)

        await page.goto('/admin/payroll')
        await expect(
            page.getByRole('heading', { name: 'Quản lý Bảng Lương' })
        ).toBeVisible()

        await page.goto('/admin/kpi/disputes')
        await expect(page.getByText('Loại / Kỳ')).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Giải quyết' })
        ).toHaveCount(0)

        expect(
            forbiddenResponses,
            `Unexpected 403 API responses for office_admin: ${forbiddenResponses.join('\n')}`
        ).toHaveLength(0)
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('E2E-08c: student is blocked from admin and teacher ERP routes', async ({
        page,
    }) => {
        await loginAs(page, 'student')

        for (const blockedPath of [
            '/admin/operations',
            '/admin/payroll',
            '/teacher/schedule',
        ]) {
            await page.goto(blockedPath)
            await expect(page).not.toHaveURL(new RegExp(`${blockedPath}$`))
        }
    })
})
