import { expect, test, type Page } from '@playwright/test'
import { API_URL, collectPageErrors, loginAs } from './helpers'

async function dismissSessionDialogIfPresent(page: Page) {
    const laterBtn = page.getByRole('button', { name: 'Để sau' })
    const startNewBtn = page.getByRole('button', {
        name: 'Bắt đầu phiên mới này',
    })
    await page.waitForTimeout(800)
    if (await laterBtn.isVisible().catch(() => false)) {
        await laterBtn.click()
        await expect(laterBtn).toBeHidden({ timeout: 5_000 })
    }
    if (await startNewBtn.isVisible().catch(() => false)) {
        await startNewBtn.click()
    }
}

test.describe('Phase 3: Unified IELTS Content Bank & Dynamic Practice', () => {
    const createdAttempts: Array<{ attemptId: string; token: string }> = []

    test.afterEach(async ({ request }) => {
        while (createdAttempts.length > 0) {
            const entry = createdAttempts.pop()
            if (!entry) continue
            await request
                .post(
                    `${API_URL}/api/v1/tests/attempts/${entry.attemptId}/cancel`,
                    { headers: { Authorization: `Bearer ${entry.token}` } }
                )
                .catch(() => null)
        }
    })

    test('Student sees diverse difficulty & band badges and filters by difficulty', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        await page.goto('/student/tests?skill=reading')
        await expect(page.getByTestId('exam-filter-bar')).toBeVisible({
            timeout: 15_000,
        })
        await dismissSessionDialogIfPresent(page)
        await expect(
            page.getByText(/Cơ bản|Trung bình|Nâng cao|Chuyên sâu/).first()
        ).toBeVisible({ timeout: 15_000 })

        const bodyText = await page.locator('main').last().innerText()
        const distinctLabels = [
            'Cơ bản',
            'Trung bình',
            'Nâng cao',
            'Chuyên sâu',
        ].filter((lbl) => bodyText.includes(lbl))
        expect(distinctLabels.length).toBeGreaterThanOrEqual(2)

        await page.getByRole('button', { name: /Bộ lọc/ }).click()
        await expect(page.getByTestId('exam-filter-expanded')).toBeVisible()
        await page.getByRole('button', { name: /Nâng cao/ }).click()
        await page.getByRole('button', { name: 'Thu gọn' }).click()
        await expect(page.getByTestId('exam-filter-expanded')).toBeHidden()

        await expect(page).toHaveURL(/difficulty=hard/)
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Student browses Luyện Bài lẻ Reading sections and launches 1-click practice', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const { accessToken } = await loginAs(page, 'student')

        await page.goto('/student/tests?mode=section&skill=reading')
        const cards = page.getByTestId('section-bundle-card')
        await expect(cards.first()).toBeVisible({ timeout: 15_000 })
        await dismissSessionDialogIfPresent(page)

        expect(await cards.first().locator('img').count()).toBe(0)

        // Verify Grid / List view mode toggle works in Luyện Bài lẻ
        const viewSwitch = page.getByRole('tablist', {
            name: 'Chế độ hiển thị',
        })
        await expect(viewSwitch).toBeVisible()
        await viewSwitch.getByRole('tab').nth(1).click()
        await expect(page.locator('[data-view-mode="list"]')).toBeVisible()
        await viewSwitch.getByRole('tab').nth(0).click()
        await expect(page.locator('[data-view-mode="grid"]')).toBeVisible()

        const generatePromise = page.waitForResponse(
            (res) =>
                res.url().includes('/api/v1/practice/generate') &&
                res.request().method() === 'POST'
        )
        await cards
            .first()
            .getByRole('button', { name: /Luyện ngay/ })
            .click()
        await dismissSessionDialogIfPresent(page)

        const genRes = await generatePromise
        expect(genRes.ok()).toBeTruthy()
        const genJson = (await genRes.json()) as {
            data?: { test_id?: string; attempt_id?: string }
        }
        if (genJson.data?.attempt_id) {
            createdAttempts.push({
                attemptId: genJson.data.attempt_id,
                token: accessToken,
            })
        }

        await expect(page).toHaveURL(/\/student\/tests\/[^/]+\/take\/[^/]+/, {
            timeout: 20_000,
        })
        await expect(page.getByText(/IELTS reading/i)).toBeVisible({
            timeout: 15_000,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Student opens TestDetailPage dual-mode switcher and starts custom-timed subset practice', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const { accessToken } = await loginAs(page, 'student')

        const listRes = await page.request.get(
            `${API_URL}/api/v1/tests/student?limit=30`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
        )
        expect(listRes.ok()).toBeTruthy()
        const listJson = (await listRes.json()) as {
            data?: Array<{ id: string; skill: string; total_questions: number }>
        }
        const multiPartTest = (listJson.data ?? []).find(
            (t) =>
                (t.skill === 'reading' || t.skill === 'listening') &&
                t.total_questions >= 20
        )
        expect(multiPartTest, 'Need a multi-part R/L test in DB').toBeTruthy()

        await page.goto(`/student/tests/${multiPartTest!.id}`)
        await expect(page.getByTestId('student-test-detail')).toBeVisible({
            timeout: 15_000,
        })
        await dismissSessionDialogIfPresent(page)

        await page.getByText('Luyện từng phần (Tự chọn)').click()
        const partCards = page.getByTestId('selectable-part-card')
        await expect(partCards.first()).toBeVisible()
        expect(await partCards.count()).toBeGreaterThanOrEqual(2)

        await page.getByRole('button', { name: '20 phút' }).click()

        const generatePromise = page.waitForResponse(
            (res) =>
                res.url().includes('/api/v1/practice/generate') &&
                res.request().method() === 'POST'
        )
        await page.getByRole('button', { name: /Bắt đầu Luyện tập/ }).click()
        await dismissSessionDialogIfPresent(page)

        const genRes = await generatePromise
        expect(genRes.ok()).toBeTruthy()
        const genJson = (await genRes.json()) as {
            data?: { test_id?: string; attempt_id?: string }
        }
        if (genJson.data?.attempt_id) {
            createdAttempts.push({
                attemptId: genJson.data.attempt_id,
                token: accessToken,
            })
        }

        await expect(page).toHaveURL(/\/student\/tests\/[^/]+\/take\/[^/]+/, {
            timeout: 20_000,
        })
        await expect(page.getByText(/\b(19|20):\d{2}\b/).first()).toBeVisible({
            timeout: 15_000,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Student creates random Speaking Only Part 2 and runner displays Part 2 badge', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const { accessToken } = await loginAs(page, 'student')

        await page.goto('/student/tests')
        await expect(page.getByTestId('exam-filter-bar')).toBeVisible({
            timeout: 15_000,
        })
        await dismissSessionDialogIfPresent(page)

        await page.getByRole('button', { name: 'Tạo đề Random' }).click()
        const modal = page.getByTestId('custom-practice-modal')
        await expect(modal).toBeVisible()

        await modal.getByRole('button', { name: /Chỉ Part 2/ }).click()

        const generatePromise = page.waitForResponse(
            (res) =>
                res.url().includes('/api/v1/practice/generate') &&
                res.request().method() === 'POST'
        )
        await page.getByRole('button', { name: 'Tạo đề & Bắt đầu' }).click()
        await dismissSessionDialogIfPresent(page)

        const genRes = await generatePromise
        expect(genRes.ok()).toBeTruthy()
        const genJson = (await genRes.json()) as {
            data?: { test_id?: string; attempt_id?: string }
        }
        if (genJson.data?.attempt_id) {
            createdAttempts.push({
                attemptId: genJson.data.attempt_id,
                token: accessToken,
            })
        }

        await expect(page).toHaveURL(/\/student\/tests\/[^/]+\/take\/[^/]+/, {
            timeout: 20_000,
        })
        await expect(page.getByText(/Part 2/i).first()).toBeVisible({
            timeout: 15_000,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Teacher opens Bank Picker Drawer and inserts Cue Card + auto Part 3 and Reading Section Bundle', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'teacher_main')

        await page.goto('/teacher/tests/create')
        await page.getByRole('button', { name: /Chọn từ Kho đề/ }).click()

        const drawer = page.getByTestId('bank-picker-drawer')
        await expect(drawer).toBeVisible()

        const cueRow = drawer.getByTestId('bank-cue-card-row').first()
        await expect(cueRow).toBeVisible({ timeout: 15_000 })
        await cueRow.locator('input[type="checkbox"]').check()

        await page.getByRole('button', { name: /Thêm vào đề \(1\)/ }).click()
        await expect(
            page.getByText('Liên kết Kho đề (Chỉ đọc)').first()
        ).toBeVisible({ timeout: 10_000 })
        await expect(
            page.getByTestId('bank-linked-readonly-card').first()
        ).toBeVisible()

        // Re-open and insert a Reading Section Bundle and assert title appears in builder
        await page.getByRole('button', { name: /Chọn từ Kho đề/ }).click()
        await expect(drawer).toBeVisible()
        await drawer.getByText('Reading & Listening').click()
        const secRow = drawer.getByTestId('bank-section-row').first()
        await expect(secRow).toBeVisible({ timeout: 15_000 })
        const secTitle = (await secRow.locator('p').first().innerText()).trim()
        await secRow.getByRole('button', { name: 'Thêm phần này' }).click()
        await expect(drawer).toBeHidden({ timeout: 10_000 })
        await expect(page.getByText(secTitle).first()).toBeVisible({
            timeout: 10_000,
        })

        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
