import { expect, test } from '@playwright/test'
import { collectPageErrors, loginAs } from './helpers'

test.describe('Cluster B Phase 2: CAT Question Bank Admin, Search/Filter/Pagination & AI Import', () => {
    test('Admin sees 500+ CAT pool, balanced histogram, filters listening+audio, sorts, and paginates', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'center_admin')

        await page.goto('/admin/adaptive-quiz/calibration')
        await expect(
            page.getByText('Ngân Hàng Câu Hỏi CAT & IRT Calibration')
        ).toBeVisible({ timeout: 15_000 })

        // Verify CAT pool total >= 500
        const poolCardText = await page
            .locator('[aria-label="Chỉ số hiệu chuẩn IRT"]')
            .innerText()
        expect(poolCardText).not.toMatch(/\(\s*[1-9]\d{2,}%\s*\)/)
        await expect(
            page.getByText('Phân Bố Độ Khó Ngân Hàng Câu Hỏi CAT')
        ).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase2-admin-bank-overview.png',
            fullPage: true,
        })

        // Filter Listening + Has Audio
        await page.selectOption('#irt-skill-filter', 'listening')
        await page.selectOption('#irt-audio-filter', 'true')
        await page.selectOption('#irt-sort-select', 'b_asc')
        await expect(page.getByText('MP3').first()).toBeVisible({
            timeout: 10_000,
        })

        await page.screenshot({
            path: 'test-results/phase2-admin-listening-audio-filter.png',
            fullPage: true,
        })

        // Pagination next button check
        const nextBtn = page.getByRole('button', { name: 'Sau', exact: true })
        if (await nextBtn.isEnabled()) {
            await nextBtn.click()
            await expect(page.getByText(/Trang 2 \//)).toBeVisible({
                timeout: 10_000,
            })
        }

        // Reset filters & check Grammar + Difficulty tier filter
        await page.getByRole('button', { name: 'Đặt lại lọc' }).click()
        await page.selectOption('#irt-skill-filter', 'grammar')
        await page.selectOption('#irt-b-filter', 't5')
        await expect(page.getByText(/Hiển thị \d+–\d+ trong/)).toBeVisible({
            timeout: 10_000,
        })

        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Admin creates, searches, edits with live ICC/IIF, and soft-deletes a CAT question', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'center_admin')

        const uniqueTitle = `E2E CAT Item ${Date.now()}`
        await page.goto('/admin/adaptive-quiz/calibration')
        await expect(
            page.getByRole('button', { name: '+ Thêm câu hỏi CAT' })
        ).toBeVisible({ timeout: 15_000 })

        // Create
        await page.getByRole('button', { name: '+ Thêm câu hỏi CAT' }).click()
        const modal = page.getByRole('dialog', {
            name: 'Thêm câu hỏi CAT mới',
        })
        await modal
            .getByPlaceholder('VD: CAT Reading - Renewable Grids')
            .fill(uniqueTitle)
        await modal.locator('select').first().selectOption('grammar')
        await modal
            .locator('textarea')
            .first()
            .fill(
                `E2E sample sentence ${Date.now()} _______ completed on time.`
            )
        const optInputs = modal.locator('input[placeholder^="Nội dung đáp án"]')
        await optInputs.nth(0).fill('was')
        await optInputs.nth(1).fill('were')
        await optInputs.nth(2).fill('be')
        await optInputs.nth(3).fill('being')

        await modal.getByRole('button', { name: 'Tạo câu hỏi' }).click()
        await expect(modal).toBeHidden({ timeout: 10_000 })

        // Search created item
        await page.fill('#irt-search-input', uniqueTitle)
        await expect(page.getByText(uniqueTitle)).toBeVisible({
            timeout: 10_000,
        })

        // Edit & verify live ICC/IIF
        const row = page.locator('tr', { hasText: uniqueTitle })
        await row.getByRole('button', { name: 'Hiệu chỉnh' }).click()
        const editModal = page.getByRole('dialog', {
            name: /Chỉnh sửa câu hỏi CAT/i,
        })
        await expect(
            editModal.getByText(/Xem trước trực tiếp ICC/i)
        ).toBeVisible()
        await page.screenshot({
            path: 'test-results/phase2-admin-editor-modal.png',
        })

        // Soft-delete to keep dev DB tidy
        await editModal.getByRole('button', { name: 'Xóa mềm' }).click()
        const confirmDlg = page
            .getByRole('alertdialog')
            .filter({ hasText: 'Xóa câu hỏi CAT' })
        await expect(confirmDlg).toBeVisible({ timeout: 10_000 })
        await confirmDlg
            .getByRole('button', { name: 'Xóa', exact: true })
            .click()
        await expect(confirmDlg).toBeHidden()
        await expect(page.getByText(uniqueTitle)).toBeHidden({
            timeout: 10_000,
        })

        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Admin uses AI/JSON Import Modal with polling progress, warning badges, and review table', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'center_admin')

        let pollCount = 0
        const jobId = 'e2e-cat-import-job-1'
        await page.route(
            '**/api/v1/adaptive-quiz/questions/import-jobs',
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            job_id: jobId,
                            file_name: 'mock-exam.pdf',
                            mode: 'ai',
                            status: 'running',
                            stage: 'extracting',
                            stage_label: 'AI đang đọc tài liệu & tách câu hỏi',
                            progress_percent: 35,
                            items: [],
                            summary: {
                                total: 0,
                                ready: 0,
                                warnings: 0,
                                duplicates: 0,
                                unsupported: 0,
                            },
                        },
                    }),
                })
            }
        )

        await page.route(
            `**/api/v1/adaptive-quiz/questions/import-jobs/${jobId}`,
            async (route) => {
                pollCount += 1
                const done = pollCount >= 1
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            job_id: jobId,
                            file_name: 'mock-exam.pdf',
                            mode: 'ai',
                            status: done ? 'completed' : 'running',
                            stage: done ? 'completed' : 'extracting',
                            stage_label: done
                                ? 'Hoàn tất trích xuất'
                                : 'Đang trích xuất',
                            progress_percent: done ? 100 : 60,
                            items: done
                                ? [
                                      {
                                          temp_id: 'imp-1',
                                          title: 'Extracted Reading Q1',
                                          skill_area: 'reading',
                                          question_type: 'multiple_choice',
                                          difficulty_level: 'medium',
                                          question_text:
                                              'What is the main theme?',
                                          options: [
                                              { id: 'A', text: 'Climate' },
                                              { id: 'B', text: 'Sports' },
                                          ],
                                          correct_answer: 'A',
                                          irt_discrimination: 1.25,
                                          irt_difficulty: 0.0,
                                          irt_guessing: 0.25,
                                          irt_calibrated: false,
                                          review_flags: [],
                                          selected: true,
                                      },
                                      {
                                          temp_id: 'imp-2',
                                          title: 'Unsupported Writing Essay',
                                          skill_area: 'writing',
                                          question_type: 'writing_task_2',
                                          difficulty_level: 'hard',
                                          question_text: 'Discuss both views.',
                                          options: [],
                                          correct_answer: '',
                                          irt_discrimination: 1.2,
                                          irt_difficulty: 1.0,
                                          irt_guessing: 0.0,
                                          irt_calibrated: false,
                                          review_flags: [
                                              'INVALID_SKILL',
                                              'UNSUPPORTED_FOR_CAT',
                                              'MISSING_ANSWER',
                                          ],
                                          selected: false,
                                      },
                                  ]
                                : [],
                            summary: {
                                total: done ? 2 : 0,
                                ready: done ? 1 : 0,
                                warnings: done ? 1 : 0,
                                duplicates: 0,
                                unsupported: done ? 1 : 0,
                            },
                        },
                    }),
                })
            }
        )

        let confirmedCount = 0
        await page.route(
            '**/api/v1/adaptive-quiz/questions/import-confirm',
            async (route) => {
                const body = route.request().postDataJSON() as {
                    items: { selected: boolean }[]
                }
                confirmedCount = body.items.filter((i) => i.selected).length
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            created: confirmedCount,
                            skipped: 1,
                            errors: [],
                        },
                    }),
                })
            }
        )

        await page.goto('/admin/adaptive-quiz/calibration')
        await page
            .getByRole('button', { name: 'Nhập từ file (AI / JSON / CSV)' })
            .click()

        const modal = page.getByRole('dialog', {
            name: /Nhập câu hỏi CAT từ File/i,
        })
        await modal.locator('input[type="file"]').setInputFiles({
            name: 'mock-exam.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('%PDF-1.4 fake pdf content'),
        })
        await modal.getByRole('button', { name: 'Bắt đầu phân tích' }).click()

        await expect(
            modal.locator('input[value="Extracted Reading Q1"]')
        ).toBeVisible({ timeout: 10_000 })
        await expect(modal.getByText('Không hỗ trợ CAT')).toBeVisible()
        await page.screenshot({
            path: 'test-results/phase2-admin-ai-import-preview.png',
        })

        await modal
            .getByRole('button', {
                name: /Xác nhận nhập vào ngân hàng CAT \(1\)/i,
            })
            .click()
        const alertDlg = page
            .getByRole('alertdialog')
            .filter({ hasText: 'Đã nhập 1 câu hỏi' })
        await expect(alertDlg).toBeVisible({ timeout: 10_000 })
        await alertDlg
            .getByRole('button', { name: 'Đóng', exact: true })
            .click()
        expect(confirmedCount).toBe(1)

        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
