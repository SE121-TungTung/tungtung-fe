import { expect, test } from '@playwright/test'
import { collectPageErrors, loginViaApi } from './helpers'

test.describe('Teacher test management (/teacher/tests)', () => {
    test.beforeEach(async ({ page }) => {
        await loginViaApi(page)
        await page.goto('/teacher/tests')
        await expect(
            page.getByRole('heading', { name: 'Quản lý đề thi' })
        ).toBeVisible()
    })

    test('renders KPI summary cards and data table headers without page errors', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const kpiSection = page.getByRole('region', {
            name: 'Tổng hợp đề thi',
        })
        await expect(kpiSection.getByText('Tổng đề')).toBeVisible()
        await expect(kpiSection.getByText('Tổng lượt làm')).toBeVisible()
        await expect(kpiSection.getByText('Chờ chấm')).toBeVisible()
        await expect(kpiSection.getByText('Điểm TB')).toBeVisible()

        const table = page.getByRole('table')
        await expect(
            table.getByRole('columnheader', { name: /Trạng thái/ })
        ).toBeVisible()
        await expect(
            table.getByRole('columnheader', { name: /Người tạo/ })
        ).toBeVisible()
        await expect(
            table.getByRole('columnheader', { name: /Lượt làm/ })
        ).toBeVisible()
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('filtering by Draft tab shows only Draft rows or empty state', async ({
        page,
    }) => {
        const draftTab = page
            .getByRole('tablist', { name: 'Lọc theo trạng thái' })
            .getByRole('tab', { name: /Nháp/ })
        const draftResp = page.waitForResponse(
            (r) =>
                r.url().includes('/api/v1/tests') &&
                r.url().includes('status=draft') &&
                r.request().method() === 'GET'
        )
        await draftTab.click()
        await draftResp
        await expect(draftTab).toHaveAttribute('aria-selected', 'true')

        const table = page.getByRole('table')
        const emptyText = page.getByText(
            /Không tìm thấy đề thi phù hợp|Chưa có đề thi nào/
        )
        await expect(table.or(emptyText).first()).toBeVisible()

        if (await table.isVisible()) {
            const rows = table.locator('tbody tr')
            const count = await rows.count()
            expect(count).toBeGreaterThan(0)
            for (let i = 0; i < count; i += 1) {
                await expect(rows.nth(i).locator('td').nth(1)).toContainText(
                    'Nháp'
                )
            }
        }
    })

    test('searching non-existent test shows empty state and reset button', async ({
        page,
    }) => {
        const search = page.getByLabel('Tìm theo tiêu đề đề thi')
        await search.fill('__no_such_test_xyz_999__')
        await expect(
            page.getByText('Không tìm thấy đề thi phù hợp với bộ lọc hiện tại.')
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Đặt lại bộ lọc' }).first()
        ).toBeVisible()
    })

    test('clicking Lượt làm column header toggles aria-sort', async ({
        page,
    }) => {
        const attemptsHeader = page.getByRole('columnheader', {
            name: /Lượt làm/,
        })
        await expect(attemptsHeader).toHaveAttribute('aria-sort', 'none')
        await attemptsHeader.getByRole('button').click()
        await expect(attemptsHeader).toHaveAttribute('aria-sort', 'descending')
        await attemptsHeader.getByRole('button').click()
        await expect(attemptsHeader).toHaveAttribute('aria-sort', 'ascending')
    })

    test('read-only rows in All scope hide grading and delete actions', async ({
        page,
    }) => {
        const allTab = page
            .getByRole('tablist', { name: 'Phạm vi đề thi' })
            .getByRole('tab', { name: 'Tất cả' })
        const allResp = page.waitForResponse(
            (r) =>
                r.url().includes('/api/v1/tests') &&
                r.url().includes('scope=all') &&
                r.request().method() === 'GET'
        )
        await allTab.click()
        await allResp

        const readOnlyRow = page
            .locator('tbody tr')
            .filter({ hasText: 'Chỉ xem' })
            .first()
        const count = await readOnlyRow.count()
        test.skip(
            count === 0,
            'No read-only tests owned by another teacher in DB'
        )

        await expect(
            readOnlyRow.locator('button[aria-label^="Chấm bài"]')
        ).toHaveCount(0)
        await expect(
            readOnlyRow.locator('button[aria-label^="Xóa"]')
        ).toHaveCount(0)
        await expect(
            readOnlyRow.locator('button[aria-label^="Xem"]')
        ).toBeVisible()
    })

    test('opening unauthorized grading test shows styled 403 ErrorState', async ({
        page,
    }) => {
        const targetId = 'a45dcbca-4c26-4d0f-a4de-654ece8073a1'
        const token = await page.evaluate(() =>
            localStorage.getItem('access_token')
        )
        const probe = await page.request.get(
            `${process.env.E2E_API_URL ?? 'http://localhost:8000'}/api/v1/tests/${targetId}/attempts`,
            { headers: { Authorization: `Bearer ${token}` } }
        )
        test.skip(probe.status() !== 403, `Expected 403, got ${probe.status()}`)

        await page.goto(`/teacher/grading/${targetId}`)
        await expect(
            page.getByRole('heading', { name: 'Không có quyền truy cập' })
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Về Quản lý đề thi' })
        ).toBeVisible()
    })

    test('reset all in test builder opens compact glass alertdialog', async ({
        page,
    }) => {
        await page.goto('/teacher/tests/create')
        await expect(
            page.getByRole('heading', { name: 'Tạo bài thi mới' })
        ).toBeVisible()
        await page.getByRole('button', { name: /Xóa tất cả/ }).click()
        const dialog = page.getByRole('alertdialog')
        await expect(dialog).toBeVisible()
        await expect(dialog.getByRole('button', { name: 'Hủy' })).toBeVisible()
        await dialog.getByRole('button', { name: 'Hủy' }).click()
        await expect(dialog).toHaveCount(0)
    })
})
