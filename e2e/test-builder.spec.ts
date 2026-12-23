import { expect, test, type Page } from '@playwright/test'
import { collectPageErrors, loginViaApi } from './helpers'

async function addReadingPart2WithGroups(page: Page) {
    // Section 1 / Part 1 exist by default. Add Part 2 and a question group in Part 1.
    await page.getByRole('button', { name: 'Thêm Part mới' }).first().click()
    await expect(page.getByText(/Part 2:/)).toBeVisible()
}

test.describe('Test builder (/teacher/tests/create)', () => {
    test.beforeEach(async ({ page }) => {
        await loginViaApi(page)
        await page.goto('/teacher/tests/create')
        await expect(
            page.getByRole('heading', { name: 'Tạo bài thi mới' })
        ).toBeVisible()
    })

    test('sticky action bar shows helpers and AI import / preview buttons', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await expect(
            page.getByRole('button', { name: /Nhập từ file \(AI\)/ })
        ).toBeVisible()
        await expect(
            page
                .getByRole('main')
                .getByRole('button', { name: 'Xem trước', exact: true })
                .first()
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: /Xóa tất cả/ })
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: /Lưu nháp/ }).first()
        ).toBeVisible()
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('draft save only requires a title (no audio / passage gating)', async ({
        page,
    }) => {
        // Publishing with empty title -> validation banner
        await page
            .getByRole('button', { name: /Tạo & Xuất bản/ })
            .first()
            .click()
        await expect(
            page.getByText('Vui lòng nhập tiêu đề bài thi').first()
        ).toBeVisible()

        // Switch first section to Listening without audio, then save draft with a title
        await page.getByLabel('Tiêu đề bài thi').fill('E2E Draft Listening')
        await page.getByLabel('Kỹ năng').first().selectOption('listening')

        const draftResponse = page.waitForResponse(
            (r) =>
                r.url().includes('/api/v1/tests') &&
                r.request().method() === 'POST' &&
                !r.url().includes('/ai/')
        )
        await page
            .getByRole('button', { name: /Lưu nháp/ })
            .first()
            .click()
        const res = await draftResponse
        expect(
            res.status(),
            'draft save must not be blocked by the Listening audio rule'
        ).toBeLessThan(400)
        // No client-side Listening audio gating banner
        await expect(page.getByText(/chưa có audio URL/)).toHaveCount(0)
    })

    test('navigator jumps to Part 2 even when its card was collapsed', async ({
        page,
    }) => {
        await addReadingPart2WithGroups(page)

        // Collapse everything, then click Part 2 in the left navigator
        const navigator = page.getByRole('complementary', {
            name: 'Cấu trúc bài thi',
        })
        // Part 2 was just added (closed) so the toggle starts as "Mở hết"; expand all first,
        // then collapse everything to prove the navigator re-opens the target card.
        await navigator.getByRole('button', { name: 'Mở hết' }).click()
        await navigator.getByRole('button', { name: 'Thu gọn' }).click()
        await expect(
            navigator.getByRole('button', { name: 'Mở hết' })
        ).toBeVisible()
        await expect(
            page.locator('#section-0-part-1').getByLabel('Tên part')
        ).toHaveCount(0)
        const navPart2 = navigator.getByRole('button', { name: /Part 2/ })
        await navPart2.click()

        const part2Card = page.locator('#section-0-part-1')
        await expect(part2Card).toBeVisible()
        await expect(part2Card.getByLabel('Tên part')).toBeVisible()
        await expect(part2Card).toBeInViewport()
    })

    test('preview modal opens and closes with Escape', async ({ page }) => {
        await page
            .getByRole('main')
            .getByRole('button', { name: 'Xem trước', exact: true })
            .first()
            .click()
        const dialog = page.getByRole('dialog', { name: 'Xem trước bài thi' })
        await expect(dialog).toBeVisible()
        await expect(
            dialog.getByText('Xem trước (không lưu bài)')
        ).toBeVisible()
        await expect(
            dialog.getByRole('checkbox', { name: 'Hiện đáp án đúng' })
        ).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
    })

    test('AI import modal wizard opens at step 1 and can be closed', async ({
        page,
    }) => {
        await page.getByRole('button', { name: /Nhập từ file \(AI\)/ }).click()
        const dialog = page.getByRole('dialog').filter({
            hasText: 'Nhập đề từ File bằng AI Agent',
        })
        await expect(
            dialog.getByText('Nhập đề từ File bằng AI Agent')
        ).toBeVisible()
        await expect(
            dialog.getByText('Kéo thả file đề thi vào đây hoặc bấm để chọn')
        ).toBeVisible()
        await expect(
            dialog.getByRole('button', { name: 'Bắt đầu phân tích' })
        ).toBeDisabled()
        await dialog.getByRole('button', { name: 'Hủy' }).click()
        await expect(dialog).toHaveCount(0)
    })

    test('rich editor formats selected text in bold visually without raw markdown', async ({
        page,
    }) => {
        const instructions = page.getByLabel('Hướng dẫn làm bài', {
            exact: true,
        })
        await instructions.click()
        await page.keyboard.type('hello')
        await page.keyboard.press('Control+a')
        const boldBtn = page.getByRole('button', { name: 'In đậm' }).first()
        await boldBtn.click()
        await expect(instructions.locator('strong')).toHaveText('hello')
        await expect(instructions).not.toContainText('**')
        await expect(boldBtn).toHaveAttribute('aria-pressed', 'true')
    })

    test('question editors adapt to question type (TFNG segmented + MCQ options)', async ({
        page,
    }) => {
        await page
            .getByRole('button', { name: 'Thêm nhóm câu hỏi' })
            .first()
            .click()
        await page
            .getByLabel('Dạng câu hỏi')
            .first()
            .selectOption('true_false_not_given')
        await page
            .getByRole('button', { name: /Thêm câu hỏi vào nhóm này/ })
            .first()
            .click()

        const radiogroup = page.getByRole('radiogroup').first()
        await expect(
            radiogroup.getByRole('radio', { name: 'TRUE' })
        ).toBeVisible()
        await radiogroup.getByRole('radio', { name: 'NOT GIVEN' }).click()
        await expect(
            radiogroup.getByRole('radio', { name: 'NOT GIVEN' })
        ).toHaveAttribute('aria-checked', 'true')

        await page
            .getByLabel('Dạng câu hỏi')
            .first()
            .selectOption('multiple_choice')
        await expect(page.getByText(/Danh sách lựa chọn/).first()).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Thêm lựa chọn' }).first()
        ).toBeVisible()
    })

    test('select options and labels filter dynamically by test type and skill', async ({
        page,
    }) => {
        await page.getByLabel('Loại bài thi').selectOption('ielts_full')
        const skillOptions = await page
            .getByLabel('Kỹ năng')
            .first()
            .locator('option:not([disabled])')
            .evaluateAll((els) =>
                els.map((el) => (el as HTMLOptionElement).value)
            )
        expect(skillOptions).toEqual([
            'reading',
            'listening',
            'writing',
            'speaking',
        ])

        await page.getByLabel('Kỹ năng').first().selectOption('writing')
        await expect(page.getByLabel('Tiêu đề đề viết').first()).toBeVisible()
        await expect(
            page.getByLabel('Đề bài viết (Writing Prompt)').first()
        ).toBeVisible()

        await page
            .getByRole('button', { name: 'Thêm nhóm câu hỏi' })
            .first()
            .click()
        const qTypeValues = await page
            .getByLabel('Dạng câu hỏi')
            .first()
            .locator('option:not([disabled])')
            .evaluateAll((els) =>
                els.map((el) => (el as HTMLOptionElement).value)
            )
        expect(qTypeValues).toEqual(['writing_task_1', 'writing_task_2'])
    })
})
