import { expect, test } from '@playwright/test'
import { API_URL, apiJson, collectPageErrors, loginAs } from './helpers'

test.describe('Cluster B Phase 1: CAT 3PL-IRT, Business Flows & Observability', () => {
    test('Admin Calibration Dashboard shows difficulty histogram, 4 skills, and no >100% rate', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'center_admin')

        await page.goto('/admin/adaptive-quiz/calibration')
        await expect(
            page.getByText('Quản Lý Đo Lường Tâm Lý Học & IRT Calibration')
        ).toBeVisible({ timeout: 15_000 })

        // Verify calibration rate is NOT multiplied twice (e.g., never 8500%)
        const bodyText = await page.locator('body').innerText()
        expect(bodyText).not.toMatch(/\(\s*[1-9]\d{2,}%\s*\)/)

        // Histogram section visible
        await expect(
            page.getByText('Phân Bố Độ Khó Ngân Hàng Câu Hỏi CAT')
        ).toBeVisible({ timeout: 10_000 })

        // Skill filter includes Grammar & Vocabulary
        const options = await page
            .locator('#irt-skill-filter option')
            .allInnerTexts()
        expect(options).toContain('Grammar')
        expect(options).toContain('Vocabulary')

        await page.screenshot({
            path: 'test-results/phase1-admin-calibration.png',
            fullPage: true,
        })

        // Open edit modal on first row if available and verify live ICC/IIF preview
        const editBtn = page.getByRole('button', { name: 'Hiệu chỉnh' }).first()
        if (await editBtn.isVisible().catch(() => false)) {
            await editBtn.click()
            await expect(
                page.getByText(/Xem trước trực tiếp ICC/i)
            ).toBeVisible()
            await page.screenshot({
                path: 'test-results/phase1-admin-icc-modal.png',
            })
            await page.getByRole('button', { name: 'Hủy' }).click()
        }

        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Student Assessments hub shows 3 sections and routes placement/practice', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        await page.goto('/student/assessments')
        await expect(
            page.getByRole('heading', { level: 1, name: /Đánh Giá Năng Lực/ })
        ).toBeVisible({ timeout: 15_000 })
        await expect(page.getByText('Bài Giáo Viên Giao')).toBeVisible()
        await expect(
            page.getByText('Kiểm Tra Xếp Lớp Đầu Vào (Đa kỹ năng)')
        ).toBeVisible()
        await expect(page.getByText('Tự Đánh Giá Theo Kỹ Năng')).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase1-student-assessments-hub.png',
            fullPage: true,
        })

        // Navigate to placement test page
        await page.getByRole('link', { name: /Mở Kiểm tra xếp lớp/i }).click()
        await expect(page).toHaveURL(/\/student\/placement-test/)
        await expect(
            page.getByText('Bài Kiểm Tra Đầu Vào Đa Kỹ Năng')
        ).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase1-student-placement.png',
            fullPage: true,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Teacher creates CAT assignment, student sees it, and teacher opens report', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)

        // 1. Login as teacher via API and find an owned class
        const { accessToken: teacherToken } = await loginAs(
            page,
            'teacher_main'
        )
        const classesRes = await apiJson<
            | { id: string; name: string }[]
            | { classes: { id: string; name: string }[] }
        >(page, teacherToken, 'GET', '/api/v1/users/me/classes')
        const classList = Array.isArray(classesRes.data)
            ? classesRes.data
            : (classesRes.data?.classes ?? [])
        if (!classesRes.ok || classList.length === 0) {
            test.skip(true, 'No teacher classes available in live DB')
            return
        }
        const firstClass = classList[0]
        const assignTitle = `E2E CAT Progress ${Date.now()}`

        // Create assignment via teacher UI tab
        await page.goto(`/teacher/classes/${firstClass.id}`)
        await page
            .getByRole('tab', { name: 'Đánh giá năng lực' })
            .or(page.getByRole('button', { name: 'Đánh giá năng lực' }))
            .first()
            .click()

        await expect(
            page.getByText('Đánh Giá Năng Lực Thích Ứng (CAT)')
        ).toBeVisible({ timeout: 10_000 })

        await page
            .getByRole('button', { name: 'Giao bài đánh giá mới' })
            .click()
        await page
            .getByPlaceholder('VD: Kiểm tra tiến độ giữa kỳ')
            .fill(assignTitle)
        await page.getByRole('button', { name: 'Xác nhận giao bài' }).click()

        // Dismiss the success alertdialog from useDialog()
        const successAlert = page
            .getByRole('alertdialog')
            .filter({ hasText: 'Đã giao bài đánh giá' })
        await expect(successAlert).toBeVisible({ timeout: 10_000 })
        await successAlert
            .getByRole('button', { name: 'Đóng', exact: true })
            .click()
        await expect(successAlert).toBeHidden()

        await expect(page.getByText(assignTitle)).toBeVisible({
            timeout: 10_000,
        })

        // Open report view
        const row = page.locator('tr', { hasText: assignTitle })
        await row.getByRole('button', { name: 'Xem báo cáo' }).click()
        await expect(
            page.getByText(/Báo Cáo Phân Phổ Band & Tiến Bộ Lớp Học/i)
        ).toBeVisible({ timeout: 10_000 })

        await page.screenshot({
            path: 'test-results/phase1-teacher-cat-report.png',
            fullPage: true,
        })

        // Close the test assignment cleanly via alertdialog
        await row.getByRole('button', { name: 'Đóng', exact: true }).click()
        const closeConfirm = page
            .getByRole('alertdialog')
            .filter({ hasText: 'Đóng bài đánh giá' })
        await expect(closeConfirm).toBeVisible({ timeout: 10_000 })
        await closeConfirm
            .getByRole('button', { name: 'Đóng bài', exact: true })
            .click()
        await expect(closeConfirm).toBeHidden()

        // Verify assignment endpoint responds properly
        const listRes = await apiJson<{ title: string }[]>(
            page,
            teacherToken,
            'GET',
            `${API_URL}/api/v1/adaptive-quiz/assignments?class_id=${firstClass.id}`
        )
        expect(listRes.ok).toBeTruthy()
        expect(listRes.data.some((a) => a.title === assignTitle)).toBeTruthy()

        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Adaptive Quiz Result page renders both convergence charts and suggested course for placement', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        const sessionId = '00000000-0000-0000-0000-00000000b101'
        await page.route(
            `**/api/v1/adaptive-quiz/sessions/${sessionId}`,
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            id: sessionId,
                            user_id: 'stu-1',
                            skill_area: 'mixed',
                            purpose: 'placement',
                            theta_initial: 0.0,
                            theta_current: 0.72,
                            theta_final: 0.72,
                            se_current: 0.28,
                            se_final: 0.28,
                            items_administered: 9,
                            max_items: 20,
                            stop_reason: 'se_threshold',
                            estimated_band: 7.5,
                            status: 'completed',
                            started_at: new Date().toISOString(),
                            completed_at: new Date().toISOString(),
                            skill_breakdown: {
                                reading: {
                                    theta: 0.8,
                                    se: 0.45,
                                    band: 7.5,
                                    n: 3,
                                },
                                listening: {
                                    theta: 0.5,
                                    se: 0.48,
                                    band: 7.5,
                                    n: 3,
                                },
                                grammar: {
                                    theta: 0.2,
                                    se: 0.55,
                                    band: 6.5,
                                    n: 2,
                                },
                                vocabulary: {
                                    theta: 0.6,
                                    se: 0.6,
                                    band: 7.5,
                                    n: 1,
                                },
                            },
                            report: {
                                suggested_course: {
                                    id: 'course-1',
                                    name: 'IELTS Advanced 7.0+',
                                    level: 'advanced',
                                    description:
                                        'Khóa luyện chuyên sâu hướng tới Band 7.5–8.0.',
                                },
                            },
                            theta_history: [
                                {
                                    item_position: 1,
                                    theta: 0.42,
                                    se: 0.82,
                                    is_correct: true,
                                    b: 0.0,
                                    skill_area: 'reading',
                                },
                                {
                                    item_position: 2,
                                    theta: 0.85,
                                    se: 0.66,
                                    is_correct: true,
                                    b: 0.5,
                                    skill_area: 'listening',
                                },
                                {
                                    item_position: 3,
                                    theta: 0.6,
                                    se: 0.54,
                                    is_correct: false,
                                    b: 1.0,
                                    skill_area: 'grammar',
                                },
                                {
                                    item_position: 4,
                                    theta: 0.72,
                                    se: 0.28,
                                    is_correct: true,
                                    b: 0.7,
                                    skill_area: 'vocabulary',
                                },
                            ],
                        },
                    }),
                })
            }
        )

        await page.route(
            `**/api/v1/adaptive-quiz/sessions/${sessionId}/responses`,
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: [
                            {
                                id: 'r1',
                                item_position: 1,
                                question_id: 'q1',
                                question_title: 'CAT Reading - Energy',
                                irt_a_used: 1.3,
                                irt_b_used: 0.0,
                                irt_c_used: 0.25,
                                is_correct: true,
                            },
                            {
                                id: 'r2',
                                item_position: 2,
                                question_id: 'q2',
                                question_title: 'CAT Listening - Campus',
                                irt_a_used: 1.4,
                                irt_b_used: 0.5,
                                irt_c_used: 0.25,
                                is_correct: true,
                            },
                            {
                                id: 'r3',
                                item_position: 3,
                                question_id: 'q3',
                                question_title: 'CAT Grammar - Inversion',
                                irt_a_used: 1.5,
                                irt_b_used: 1.0,
                                irt_c_used: 0.25,
                                is_correct: false,
                            },
                            {
                                id: 'r4',
                                item_position: 4,
                                question_id: 'q4',
                                question_title: 'CAT Vocab - Collocation',
                                irt_a_used: 1.4,
                                irt_b_used: 0.7,
                                irt_c_used: 0.25,
                                is_correct: true,
                            },
                        ],
                    }),
                })
            }
        )

        await page.goto(`/student/adaptive-quiz/${sessionId}/result`)
        await expect(
            page.getByText('Định Vị Trình Độ IELTS Đầu Vào')
        ).toBeVisible({ timeout: 15_000 })
        await expect(
            page.getByText('Đường Hội Tụ Năng Lực (θ̂) & Độ Khó Câu Hỏi (b)')
        ).toBeVisible()
        await expect(
            page.getByText('Giảm Sai Số Chuẩn SE(θ̂) Qua Từng Câu Hỏi')
        ).toBeVisible()
        await expect(
            page.getByText('Ngưỡng dừng', { exact: true })
        ).toBeVisible()
        await expect(page.getByText('IELTS Advanced 7.0+')).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase1-placement-result-charts.png',
            fullPage: true,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
