import { expect, test } from '@playwright/test'
import { collectPageErrors, loginAs } from './helpers'

const ROADMAP_ID = '33333333-3333-3333-3333-333333333333'

function buildMockRoadmap(overrides: Record<string, unknown> = {}) {
    return {
        id: ROADMAP_ID,
        student_id: '11111111-1111-1111-1111-111111111111',
        template_id: '44444444-4444-4444-4444-444444444444',
        current_band: 5.5,
        target_band: 6.5,
        weakest_skill: 'reading',
        expected_exam_date: '2027-03-15',
        daily_study_minutes: 45,
        estimated_weeks: 10,
        current_stage: 1,
        completion_pct: 20,
        ai_narrative:
            'Lộ trình từ Band 5.5 lên Band 6.5 (dự kiến 10 tuần, 45 phút/ngày). Ưu tiên số 1: Reading. Hôm nay bạn có 6 thẻ từ cần ôn và 4 câu sai chưa sửa.',
        ai_narrative_updated_at: '2026-12-29T01:00:00Z',
        today_session_date: '2026-12-29',
        today_session_steps: [
            {
                id: 'step-flashcard',
                step_number: 1,
                activity_type: 'flashcard',
                title: 'Ôn 6 thẻ từ sắp quên',
                reason_vi:
                    'Từ tín hiệu Flashcard: 6 thẻ đến hạn (2 thẻ cần ôn sớm).',
                signal_source: 'flashcards',
                duration_minutes: 10,
                action_url: '/student/flashcards',
                completed: false,
            },
            {
                id: 'step-mistake',
                step_number: 2,
                activity_type: 'mistake_drill',
                title: 'Sửa 4 lỗi sai Reading',
                reason_vi:
                    'Từ tín hiệu Lỗi sai: bạn còn 4 câu chưa sửa (nhiều nhất ở Reading).',
                signal_source: 'mistakes',
                duration_minutes: 10,
                action_url: '/student/mistakes',
                completed: false,
            },
            {
                id: 'step-unit',
                step_number: 3,
                activity_type: 'practice_test',
                title: 'Luyện Passage học thuật & Matching Headings',
                reason_vi:
                    'Từ tín hiệu CAT/Điểm thi: kỹ năng ưu tiên hiện tại là Reading (CAT Band 5.5).',
                signal_source: 'adaptive_quiz',
                duration_minutes: 20,
                action_url: '/student/tests',
                completed: false,
            },
            {
                id: 'step-pronunciation',
                step_number: 4,
                activity_type: 'pronunciation',
                title: 'Luyện phát âm AI (5 phút phản xạ)',
                reason_vi: 'Từ tín hiệu Phát âm: điểm trung bình 78/100.',
                signal_source: 'pronunciation',
                duration_minutes: 5,
                action_url: '/student/pronunciation',
                completed: false,
            },
        ],
        signals_snapshot: {
            exam_scores: {
                latest_band: 5.5,
                attempt_count: 3,
                weakest_skill: 'reading',
            },
            pronunciation: {
                avg_score: 78,
                practice_count: 5,
                weak_phoneme: '/θ/',
            },
            flashcards: { due_today: 6, requeue_count: 2, avg_stability: 6.4 },
            adaptive_quiz: {
                estimated_band: 5.5,
                theta: -0.15,
                skill_area: 'mixed',
            },
            attendance: { attendance_rate: 92, current_streak: 7 },
            mistakes: { unresolved_count: 4, top_skill: 'reading' },
        },
        last_event_at: '2026-12-29T01:00:00Z',
        units: [
            {
                id: 'u-1',
                stage_number: 1,
                stage_title: 'Chặng 1: Chuẩn hóa Kỹ thuật Điểm yếu',
                unit_order: 1,
                title: 'Academic Word List & Paraphrasing',
                description: 'Ôn từ học thuật theo ngữ cảnh thực tế.',
                skill: 'vocabulary',
                activity_type: 'flashcard',
                estimated_minutes: 20,
                action_url: '/student/flashcards',
                resource_ref_id: null,
                is_checkpoint: false,
                status: 'available',
                completed_at: null,
            },
            {
                id: 'u-2',
                stage_number: 1,
                stage_title: 'Chặng 1: Chuẩn hóa Kỹ thuật Điểm yếu',
                unit_order: 2,
                title: 'Kiểm tra giữa chặng (CAT Checkpoint)',
                description: 'Đo năng lực 3PL-IRT để mở khóa Chặng 2.',
                skill: 'mixed',
                activity_type: 'cat_checkpoint',
                estimated_minutes: 20,
                action_url: '/student/assessments',
                resource_ref_id: null,
                is_checkpoint: true,
                status: 'available',
                completed_at: null,
            },
            {
                id: 'u-3',
                stage_number: 2,
                stage_title: 'Chặng 2: Đẩy mạnh Reading & Listening 6.5+',
                unit_order: 3,
                title: 'Listening Section 3–4 tốc độ chuẩn',
                description: 'Bắt ý chính hội thoại học thuật.',
                skill: 'listening',
                activity_type: 'practice_test',
                estimated_minutes: 30,
                action_url: '/student/tests',
                resource_ref_id: null,
                is_checkpoint: false,
                status: 'locked',
                completed_at: null,
            },
        ],
        events: [
            {
                id: 'ev-1',
                event_type: 'placement_completed',
                summary_vi:
                    'Cập nhật lúc 14:32 hôm nay vì bạn hoàn thành Kiểm tra xếp lớp (Band 5.5).',
                delta_band: 0.5,
                triggered_ai: true,
                created_at: '2026-12-29T07:32:00Z',
            },
        ],
        ...overrides,
    }
}

test.describe('Cluster B Phase 4: Curriculum-Centric DB Roadmap & 6-Signal Explainability', () => {
    test('Student sees NO manual refresh button, 4-step daily session, 3-stage map, 6 signals & change log', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        await page.route('**/api/v1/roadmap/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: buildMockRoadmap(),
                }),
            })
        )

        await page.goto('/student/roadmap')
        await expect(
            page.getByText('Tự động cập nhật theo tiến độ học')
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: /Làm mới lộ trình/i })
        ).toHaveCount(0)

        await expect(
            page.getByText('Phiên học hôm nay (4 bước có hướng dẫn)')
        ).toBeVisible()
        const signalsRegion = page.getByRole('region', {
            name: 'Giải thích 6 tín hiệu đầu vào',
        })
        await expect(
            signalsRegion.getByText('Tại sao AI gợi ý bài này hôm nay?')
        ).toBeVisible()
        await expect(
            signalsRegion.getByText('Điểm thi IELTS', { exact: true })
        ).toBeVisible()
        await expect(
            signalsRegion.getByText('Phát âm AI', { exact: true })
        ).toBeVisible()
        await expect(
            signalsRegion.getByText('Flashcard FSRS', { exact: true })
        ).toBeVisible()
        await expect(
            signalsRegion.getByText('Adaptive Quiz CAT', { exact: true })
        ).toBeVisible()
        await expect(
            signalsRegion.getByText('Chuyên cần & Chuỗi ngày', { exact: true })
        ).toBeVisible()
        await expect(
            signalsRegion.getByText('Sổ tay lỗi sai', { exact: true })
        ).toBeVisible()
        await expect(page.getByText(/Nhật ký cập nhật tự động/i)).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase4-roadmap-overview.png',
            fullPage: true,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Completing step, checkpoint unit and updating goal refreshes roadmap automatically', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        const base = buildMockRoadmap()
        await page.route('**/api/v1/roadmap/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ success: true, data: base }),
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
                        data: buildMockRoadmap({
                            today_session_steps: base.today_session_steps.map(
                                (st, idx) =>
                                    idx === 0 ? { ...st, completed: true } : st
                            ),
                        }),
                    }),
                })
        )
        await page.route('**/api/v1/roadmap/me/units/u-2/complete', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: buildMockRoadmap({
                        current_stage: 2,
                        completion_pct: 66.7,
                        units: base.units.map((u) =>
                            u.id === 'u-2'
                                ? { ...u, status: 'completed' }
                                : u.id === 'u-3'
                                  ? { ...u, status: 'available' }
                                  : u
                        ),
                        events: [
                            {
                                id: 'ev-2',
                                event_type: 'unit_completed',
                                summary_vi:
                                    'Đã hoàn thành "Kiểm tra giữa chặng (CAT Checkpoint)" — mở khóa Chặng 2!',
                                delta_band: null,
                                triggered_ai: false,
                                created_at: '2026-12-29T08:00:00Z',
                            },
                            ...base.events,
                        ],
                    }),
                }),
            })
        )
        await page.route('**/api/v1/roadmap/me/goal', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: buildMockRoadmap({
                        target_band: 7.0,
                        estimated_weeks: 14,
                    }),
                }),
            })
        )

        await page.goto('/student/roadmap')
        await page
            .getByRole('button', { name: 'Đánh dấu xong' })
            .first()
            .click()
        await expect(page.getByText('Đã hoàn thành').first()).toBeVisible()

        await page
            .getByRole('button', { name: 'Đánh dấu hoàn thành' })
            .nth(1)
            .click()
        await expect(page.getByText(/mở khóa Chặng 2/i)).toBeVisible()

        await page.getByRole('button', { name: 'Chỉnh sửa mục tiêu' }).click()
        await page.locator('#goal-band').fill('7')
        await page.getByRole('button', { name: 'Lưu mục tiêu' }).click()

        await page.screenshot({
            path: 'test-results/phase4-roadmap-goal-and-progress.png',
            fullPage: true,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
