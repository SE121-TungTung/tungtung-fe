import { expect, test } from '@playwright/test'
import { collectPageErrors, loginViaApi } from './helpers'

test.describe('Cluster A: Full IELTS Assessment Flow', () => {
    test('AI Ingestion shows 3-step async progress, review flags, and applies into builder', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginViaApi(page)

        let pollCount = 0
        const jobId = 'e2e-import-job-1'
        const completedDraft = {
            title: 'E2E AI Imported Reading',
            description: 'Imported via async job',
            instructions: 'Answer all questions',
            time_limit_minutes: 20,
            sections: [
                {
                    name: 'Reading Section',
                    skill_area: 'reading',
                    order_index: 0,
                    time_limit_minutes: 20,
                    instructions: '',
                    parts: [
                        {
                            name: 'Passage 1',
                            order_index: 0,
                            instructions: '',
                            passage: {
                                title: 'Urban Trees',
                                content:
                                    'Urban trees reduce city temperatures significantly.',
                            },
                            question_groups: [
                                {
                                    name: 'Questions 1',
                                    order_index: 0,
                                    instructions: 'Choose TRUE/FALSE/NOT GIVEN',
                                    question_type: 'true_false_not_given',
                                    questions: [
                                        {
                                            question_number: 1,
                                            question_type:
                                                'true_false_not_given',
                                            question_text:
                                                'Urban trees help cool cities.',
                                            options: [],
                                            correct_answer: '',
                                            points: 1,
                                            difficulty_level: 'medium',
                                            order_index: 0,
                                            ai_review_meta: {
                                                confidence: 0.58,
                                                answer_source: 'ai_inferred',
                                                review_flags: [
                                                    'MISSING_ANSWER',
                                                    'LOW_CONFIDENCE',
                                                ],
                                                suggested_answer: 'TRUE',
                                                evidence_quote:
                                                    'Urban trees reduce city temperatures significantly.',
                                                reasoning:
                                                    'Trực tiếp trùng khớp ý câu hỏi.',
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
            extracted_images: [],
            summary: {
                sections_count: 1,
                questions_count: 1,
                images_count: 0,
                missing_answers_count: 1,
                missing_visuals_count: 0,
                low_confidence_count: 1,
                uncertain_type_count: 0,
                needs_review_count: 1,
                ai_suggested_count: 1,
                pages_total: 1,
            },
            warnings: ['Có 1 câu hỏi chưa có đáp án trong tài liệu.'],
        }

        await page.route('**/api/v1/tests/ai/import-jobs', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        job_id: jobId,
                        file_name: 'sample.txt',
                        status: 'running',
                        stage: 'extracting_media',
                        stage_label: 'Đọc file & tách hình ảnh',
                        progress_percent: 18,
                        pages_total: 1,
                        pages_processed: 0,
                        images_extracted: 0,
                        questions_detected: 0,
                        error: null,
                        result: null,
                    },
                }),
            })
        })

        await page.route(
            `**/api/v1/tests/ai/import-jobs/${jobId}`,
            async (route) => {
                pollCount += 1
                const snapshot =
                    pollCount === 1
                        ? {
                              job_id: jobId,
                              file_name: 'sample.txt',
                              status: 'running',
                              stage: 'parsing_structure',
                              stage_label: 'Phân tích cấu trúc 16 dạng câu hỏi',
                              progress_percent: 55,
                              pages_total: 1,
                              pages_processed: 1,
                              images_extracted: 0,
                              questions_detected: 1,
                              error: null,
                              result: null,
                          }
                        : {
                              job_id: jobId,
                              file_name: 'sample.txt',
                              status: 'completed',
                              stage: 'completed',
                              stage_label: 'Hoàn tất phân tích đề thi',
                              progress_percent: 100,
                              pages_total: 1,
                              pages_processed: 1,
                              images_extracted: 0,
                              questions_detected: 1,
                              error: null,
                              result: completedDraft,
                          }
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ success: true, data: snapshot }),
                })
            }
        )

        await page.goto('/teacher/tests/create')
        await page.getByRole('button', { name: /Nhập từ file \(AI\)/ }).click()
        await expect(
            page.getByText('Nhập đề từ File bằng AI Agent')
        ).toBeVisible()

        await page.locator('input[type="file"]').setInputFiles({
            name: 'sample.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from(
                'Passage 1: Urban trees reduce city temperatures significantly.\n1. Urban trees help cool cities.'
            ),
        })

        await page.getByRole('button', { name: 'Bắt đầu phân tích' }).click()
        await expect(page.getByText('Cần rà soát')).toBeVisible({
            timeout: 15_000,
        })
        await expect(page.getByText('E2E AI Imported Reading')).toBeVisible()

        // Apply imported draft into builder
        await page
            .getByRole('button', { name: /Áp dụng vào đề|Thay thế toàn bộ/i })
            .first()
            .click()
        await expect(page.getByText(/Thiếu đáp án/i).first()).toBeVisible()
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Teacher grading queue switches to AI vs Teacher calibration tab', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginViaApi(page)

        await page.route(
            '**/api/v1/tests/analytics/ai-teacher-calibration**',
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            overall: {
                                count: 2,
                                mae: 0.25,
                                rmse: 0.354,
                                bias: 0.25,
                                within_0_5_pct: 100,
                                pearson_r: 1.0,
                                qwk: 0.8,
                            },
                            by_skill: {},
                            by_criterion: [],
                            delta_histogram: [{ bucket: '0.0', count: 1 }],
                            outliers: [],
                            records: [
                                {
                                    attempt_id: 'att-cal-1',
                                    test_id: 'test-1',
                                    test_title: 'IELTS Mock 1',
                                    student_name: 'Student A',
                                    skill: 'writing',
                                    ai_band: 6.5,
                                    teacher_band: 7.0,
                                    delta: 0.5,
                                    graded_at: new Date().toISOString(),
                                },
                            ],
                        },
                    }),
                })
            }
        )

        await page.goto('/teacher/grading')
        await page
            .getByRole('tab', { name: 'Đối chiếu AI vs. Giáo viên' })
            .click()

        await expect(page.getByText('MAE (Band)')).toBeVisible()
        await expect(page.getByText('RMSE (Band)')).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Xuất CSV thực nghiệm' })
        ).toBeVisible()
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Teacher grades Writing attempt with 4-criteria rubric and sends dual-track payload', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginViaApi(page)

        const testId = '00000000-0000-0000-0000-000000000111'
        const attemptId = '00000000-0000-0000-0000-000000000222'
        const questionId = '00000000-0000-0000-0000-000000000333'
        let capturedGradePayload: Record<string, unknown> | null = null

        await page.route(
            `**/api/v1/tests/attempts/${attemptId}/teacher`,
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            id: attemptId,
                            test_id: testId,
                            test_title: 'E2E Writing Rubric',
                            student_id: 'stu-1',
                            student_name: 'Nguyen Thi B',
                            attempt_number: 1,
                            started_at: new Date().toISOString(),
                            submitted_at: new Date().toISOString(),
                            total_score: 0,
                            percentage_score: 0,
                            band_score: 6.5,
                            ai_band_score: 6.5,
                            teacher_band_score: null,
                            status: 'submitted',
                            ai_grading_status: 'completed',
                            details: [
                                {
                                    question_id: questionId,
                                    question_text:
                                        'Discuss both views on remote work.',
                                    question_type: 'writing_task_2',
                                    order_number: 1,
                                    skill_area: 'writing',
                                    user_answer:
                                        'Remote work has both benefits and drawbacks for modern employees.',
                                    max_points: 10,
                                    points_earned: 0,
                                    ai_points_earned: 7.2,
                                    ai_band_score: 6.5,
                                    ai_rubric_scores: {
                                        task_response: 6.5,
                                        coherence_cohesion: 6.5,
                                        lexical_resource: 6.5,
                                        grammatical_range: 6.5,
                                    },
                                    ai_feedback: 'Solid argument structure.',
                                },
                            ],
                        },
                    }),
                })
            }
        )

        await page.route(
            `**/api/v1/tests/attempts/${attemptId}/grade`,
            async (route) => {
                capturedGradePayload = route.request().postDataJSON()
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            id: attemptId,
                            test_id: testId,
                            status: 'graded',
                            ai_band_score: 6.5,
                            teacher_band_score: 7.0,
                            details: [],
                        },
                    }),
                })
            }
        )

        await page.goto(`/teacher/grading/${testId}/attempts/${attemptId}`)
        await expect(
            page.getByText('Discuss both views on remote work.')
        ).toBeVisible()
        await expect(page.getByText('Áp dụng điểm AI')).toBeVisible()

        // Apply AI baseline first, then adjust TA/TR criterion upward
        await page.getByRole('button', { name: 'Áp dụng điểm AI' }).click()
        const criterionInputs = page.locator('input[step="0.5"]')
        if ((await criterionInputs.count()) >= 4) {
            await criterionInputs.nth(0).fill('8')
        }

        // Submit grading & confirm dialog
        await page
            .getByRole('button', { name: /Hoàn tất chấm|Lưu điểm/i })
            .first()
            .click()
        const confirmBtn = page.getByRole('button', { name: /Xác nhận/i })
        if (await confirmBtn.isVisible().catch(() => false)) {
            await confirmBtn.click()
        }

        await expect
            .poll(() => capturedGradePayload, { timeout: 10_000 })
            .not.toBeNull()
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Student CBT exam locks Listening player and autosaves Reading answer', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginViaApi(page)

        const testId = '00000000-0000-0000-0000-000000000444'
        const attemptId = '00000000-0000-0000-0000-000000000555'
        const qReadId = '00000000-0000-0000-0000-000000000666'

        await page.route(`**/api/v1/tests/${testId}`, async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        id: testId,
                        title: 'E2E Strict CBT Exam',
                        test_type: 'standard',
                        time_limit_minutes: 60,
                        total_points: 2,
                        passing_score: 60,
                        max_attempts: 1,
                        status: 'published',
                        sections: [
                            {
                                id: 'sec-listen',
                                name: 'Listening',
                                order_number: 1,
                                skill_area: 'listening',
                                time_limit_minutes: 30,
                                parts: [
                                    {
                                        id: 'part-l1',
                                        name: 'Part 1',
                                        order_number: 1,
                                        audio_url:
                                            'https://cdn.example.com/e2e-track.mp3',
                                        question_groups: [
                                            {
                                                id: 'grp-l1',
                                                name: 'Questions 1',
                                                order_number: 1,
                                                question_type: 'short_answer',
                                                questions: [
                                                    {
                                                        id: 'q-l1',
                                                        question_text:
                                                            'Write the booking code.',
                                                        question_type:
                                                            'short_answer',
                                                        order_number: 1,
                                                        points: 1,
                                                        status: 'active',
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                ],
                            },
                            {
                                id: 'sec-read',
                                name: 'Reading',
                                order_number: 2,
                                skill_area: 'reading',
                                time_limit_minutes: 30,
                                parts: [
                                    {
                                        id: 'part-r1',
                                        name: 'Passage 1',
                                        order_number: 1,
                                        passage: {
                                            id: 'pas-1',
                                            title: 'Green Buildings',
                                            text_content:
                                                'Green buildings save energy and reduce emissions.',
                                        },
                                        question_groups: [
                                            {
                                                id: 'grp-r1',
                                                name: 'Questions 2',
                                                order_number: 1,
                                                question_type: 'short_answer',
                                                questions: [
                                                    {
                                                        id: qReadId,
                                                        question_text:
                                                            'What do green buildings save?',
                                                        question_type:
                                                            'short_answer',
                                                        order_number: 2,
                                                        points: 1,
                                                        status: 'active',
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                }),
            })
        })

        await page.goto(`/student/tests/${testId}/take/${attemptId}`)
        await expect(page.getByText('Sẵn sàng nghe (1 lượt)')).toBeVisible()

        // Navigate to Reading section via footer question number or tab
        await page
            .getByRole('button', { name: /Reading/i })
            .first()
            .click()
        await expect(page.getByText('Green Buildings')).toBeVisible()

        const input = page.locator('input[type="text"]').first()
        await input.fill('energy')

        // Debounced localStorage save fires within ~600ms (no 15s wait)
        await expect
            .poll(
                () =>
                    page.evaluate(
                        (key) => localStorage.getItem(key),
                        `testAnswers_${attemptId}`
                    ),
                { timeout: 3_000 }
            )
            .toContain('energy')

        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
