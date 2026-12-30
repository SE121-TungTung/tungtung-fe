import { expect, test } from '@playwright/test'
import { collectPageErrors, loginAs } from './helpers'

const SESSION_ID = '55555555-5555-5555-5555-555555555555'
const ROADMAP_ID = '33333333-3333-3333-3333-333333333333'
const DECK_ID = '22222222-2222-2222-2222-222222222222'

test.describe('Cluster B Phase 5: End-to-End Closed Adaptive Learning Loop', () => {
    test('placement -> save wrong answer -> DB roadmap -> daily step -> flip exposure -> mistakes -> CAT hub', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        // 1. Placement result w/ theta/SE charts & wrong answer -> 1-click Flashcard
        await page.route(
            `**/api/v1/adaptive-quiz/sessions/${SESSION_ID}`,
            (route) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            id: SESSION_ID,
                            user_id: '11111111-1111-1111-1111-111111111111',
                            skill_area: 'mixed',
                            purpose: 'placement',
                            theta_initial: 0.0,
                            theta_current: 0.45,
                            theta_final: 0.45,
                            se_current: 0.28,
                            se_final: 0.28,
                            items_administered: 3,
                            max_items: 20,
                            stop_reason: 'se_threshold',
                            estimated_band: 6.0,
                            status: 'completed',
                            started_at: '2026-12-29T01:00:00Z',
                            completed_at: '2026-12-29T01:12:00Z',
                            theta_history: [
                                {
                                    item_position: 1,
                                    theta: 0.2,
                                    se: 0.72,
                                    b: 0.0,
                                    is_correct: true,
                                },
                                {
                                    item_position: 2,
                                    theta: 0.1,
                                    se: 0.45,
                                    b: 0.8,
                                    is_correct: false,
                                },
                                {
                                    item_position: 3,
                                    theta: 0.45,
                                    se: 0.28,
                                    b: 0.4,
                                    is_correct: true,
                                },
                            ],
                            skill_breakdown: {
                                reading: {
                                    theta: 0.1,
                                    se: 0.45,
                                    band: 5.5,
                                    n: 1,
                                },
                                listening: {
                                    theta: 0.6,
                                    se: 0.42,
                                    band: 6.0,
                                    n: 1,
                                },
                                grammar: {
                                    theta: 0.8,
                                    se: 0.4,
                                    band: 6.5,
                                    n: 1,
                                },
                            },
                            report: {
                                suggested_course: {
                                    id: 'course-1',
                                    name: 'IELTS Fighter 6.5+',
                                    description:
                                        'Tăng tốc Reading & Listening chuẩn đầu ra.',
                                },
                            },
                        },
                    }),
                })
        )
        await page.route(
            `**/api/v1/adaptive-quiz/sessions/${SESSION_ID}/responses`,
            (route) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: [
                            {
                                id: 'r-1',
                                item_position: 1,
                                question_id: 'q-1',
                                question_title: 'Reading Main Idea',
                                question_text:
                                    'What is the author main purpose?',
                                skill_area: 'reading',
                                correct_answer: 'B',
                                student_answer: 'B',
                                explanation: 'Paragraph 1 summarizes this.',
                                irt_a_used: 1.4,
                                irt_b_used: 0.0,
                                irt_c_used: 0.25,
                                is_correct: true,
                                time_spent_seconds: 25,
                            },
                            {
                                id: 'r-2',
                                item_position: 2,
                                question_id: 'q-2',
                                question_title: 'Vocabulary in Context',
                                question_text:
                                    'Which word is closest in meaning to mitigate?',
                                skill_area: 'vocabulary',
                                correct_answer: 'alleviate',
                                student_answer: 'worsen',
                                explanation: 'Mitigate nghĩa là giảm nhẹ.',
                                mistake_id: 'm-cat-2',
                                flashcard_id: null,
                                irt_a_used: 1.3,
                                irt_b_used: 0.8,
                                irt_c_used: 0.25,
                                is_correct: false,
                                time_spent_seconds: 18,
                            },
                        ],
                    }),
                })
        )
        await page.route('**/api/v1/flashcards/from-mistake', (route) =>
            route.fulfill({
                status: 201,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        card_id: 'fc-loop-1',
                        deck_id: DECK_ID,
                        deck_title: 'Sổ tay lỗi sai ôn tập',
                        word: 'alleviate',
                        already_existed: false,
                        next_review_label_vi: 'Sẵn sàng ôn ngay hôm nay',
                        mistake_id: 'm-cat-2',
                    },
                }),
            })
        )

        const roadmapBase = {
            id: ROADMAP_ID,
            student_id: '11111111-1111-1111-1111-111111111111',
            template_id: 'tpl-1',
            current_band: 6.0,
            target_band: 6.5,
            weakest_skill: 'reading',
            expected_exam_date: '2027-03-15',
            daily_study_minutes: 45,
            estimated_weeks: 6,
            current_stage: 1,
            completion_pct: 10,
            ai_narrative:
                'Lộ trình Band 6.0 → 6.5 được cập nhật tự động sau Kiểm tra xếp lớp.',
            ai_narrative_updated_at: '2026-12-29T01:12:00Z',
            today_session_date: '2026-12-29',
            today_session_steps: [
                {
                    id: 'step-flashcard',
                    step_number: 1,
                    activity_type: 'flashcard',
                    title: 'Ôn 1 thẻ vừa lưu từ câu sai CAT',
                    reason_vi: 'Từ tín hiệu Flashcard: 1 thẻ cần ôn sớm.',
                    signal_source: 'flashcards',
                    duration_minutes: 5,
                    action_url: '/student/flashcards',
                    completed: false,
                },
            ],
            signals_snapshot: {
                exam_scores: {
                    latest_band: 6.0,
                    attempt_count: 1,
                    weakest_skill: 'reading',
                },
                pronunciation: {
                    avg_score: 80,
                    practice_count: 2,
                    weak_phoneme: null,
                },
                flashcards: {
                    due_today: 1,
                    requeue_count: 1,
                    avg_stability: 0.0,
                },
                adaptive_quiz: {
                    estimated_band: 6.0,
                    theta: 0.45,
                    skill_area: 'mixed',
                },
                attendance: { attendance_rate: 95, current_streak: 3 },
                mistakes: { unresolved_count: 1, top_skill: 'vocabulary' },
            },
            last_event_at: '2026-12-29T01:12:00Z',
            units: [
                {
                    id: 'u-1',
                    stage_number: 1,
                    stage_title: 'Chặng 1: Chuẩn hóa Kỹ thuật Điểm yếu',
                    unit_order: 1,
                    title: 'Academic Word List & Paraphrasing',
                    description: 'Ôn từ học thuật.',
                    skill: 'vocabulary',
                    activity_type: 'flashcard',
                    estimated_minutes: 20,
                    action_url: '/student/flashcards',
                    resource_ref_id: null,
                    is_checkpoint: false,
                    status: 'available',
                    completed_at: null,
                },
            ],
            events: [
                {
                    id: 'ev-placement',
                    event_type: 'placement_completed',
                    summary_vi:
                        'Cập nhật vì bạn hoàn thành Kiểm tra xếp lớp (Band 6.0).',
                    delta_band: 0.5,
                    triggered_ai: true,
                    created_at: '2026-12-29T01:12:00Z',
                },
            ],
        }

        await page.route('**/api/v1/roadmap/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ success: true, data: roadmapBase }),
            })
        )
        await page.route(
            '**/api/v1/roadmap/me/steps/step-flashcard/complete',
            (route) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: {
                            ...roadmapBase,
                            today_session_steps: [
                                {
                                    ...roadmapBase.today_session_steps[0],
                                    completed: true,
                                },
                            ],
                        },
                    }),
                })
        )

        // Step 1: Placement result -> 1-click save wrong CAT item -> navigate to roadmap
        await page.goto(`/student/adaptive-quiz/${SESSION_ID}/result`)
        await expect(page.getByText('Câu làm sai cần ôn lại')).toBeVisible()
        await page
            .getByRole('button', { name: 'Lưu thành Flashcard ôn tập' })
            .first()
            .click()
        await expect(page.getByText('Đã lưu Flashcard').first()).toBeVisible()
        await page.screenshot({
            path: 'test-results/phase5-full-loop-placement.png',
            fullPage: true,
        })

        await page.getByRole('link', { name: /Mở lộ trình cá nhân/i }).click()

        // Step 2: DB Roadmap (no manual refresh button, 6 signals, placement event, complete step 1)
        await expect(
            page.getByText('Tự động cập nhật theo tiến độ học')
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: /Làm mới lộ trình/i })
        ).toHaveCount(0)
        await expect(
            page.getByText(/Kiểm tra xếp lớp \(Band 6.0\)/i)
        ).toBeVisible()
        await expect(
            page.getByText('Điểm thi IELTS', { exact: true })
        ).toBeVisible()
        await expect(
            page.getByText('Sổ tay lỗi sai', { exact: true })
        ).toBeVisible()
        await page
            .getByRole('button', { name: 'Đánh dấu xong' })
            .first()
            .click()
        await expect(page.getByText('Đã hoàn thành').first()).toBeVisible()
        await page.screenshot({
            path: 'test-results/phase5-full-loop-roadmap.png',
            fullPage: true,
        })

        // Step 3: Assessments hub (CAT checkpoint destination)
        await page.goto('/student/assessments')
        await expect(page.getByText(/Kiểm Tra Xếp Lớp/i).first()).toBeVisible()

        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
