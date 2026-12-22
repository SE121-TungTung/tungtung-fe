import { expect, test } from '@playwright/test'
import { collectPageErrors, loginViaApi } from './helpers'

test.describe('Grading queue (/teacher/grading)', () => {
    test.beforeEach(async ({ page }) => {
        await loginViaApi(page)
    })

    test('renders KPI cards, filters, sort and pagination footer', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await page.goto('/teacher/grading')

        await expect(
            page.getByRole('heading', { name: 'Hàng đợi chấm bài tập trung' })
        ).toBeVisible()
        await expect(page.getByText('Đang chờ chấm').first()).toBeVisible()

        // Filters / sort controls exist
        await expect(page.getByLabel('Lọc theo lớp')).toBeVisible()
        await expect(page.getByLabel('Lọc theo đề thi')).toBeVisible()
        await expect(page.getByLabel('Sắp xếp')).toBeVisible()
        await expect(
            page.getByText('Hiện cả bài tự động chấm (Reading/Listening)')
        ).toBeVisible()

        // Switch to "Tất cả" and toggle auto-graded without crashing
        await page.getByRole('tab', { name: /Tất cả/ }).click()
        await page
            .getByText('Hiện cả bài tự động chấm (Reading/Listening)')
            .click()
        await page.getByLabel('Sắp xếp').selectOption('score:desc')

        // Either a table with pagination footer or an empty state is shown
        const table = page.locator('table')
        const empty = page.getByText(
            'Không có bài nộp nào phù hợp với bộ lọc hiện tại.'
        )
        await expect(table.or(empty).first()).toBeVisible()
        if (await table.isVisible()) {
            await expect(page.getByText(/bài nộp$/).first()).toBeVisible()
            await expect(page.getByText('Mỗi trang:')).toBeVisible()
        }

        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('reset filters button appears after typing a search', async ({
        page,
    }) => {
        await page.goto('/teacher/grading')
        await page
            .getByPlaceholder('Tìm theo học viên, email hoặc tên đề...')
            .fill('zzz-khong-ton-tai')
        await expect(
            page.getByRole('button', { name: 'Đặt lại bộ lọc' })
        ).toBeVisible()
        await expect(
            page.getByText('Không có bài nộp nào phù hợp với bộ lọc hiện tại.')
        ).toBeVisible()
        await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click()
        await expect(
            page.getByRole('button', { name: 'Đặt lại bộ lọc' })
        ).toHaveCount(0)
    })
})
