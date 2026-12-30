import { expect, test } from '@playwright/test'
import { collectPageErrors, loginAs } from './helpers'

const DECK_ID = '22222222-2222-2222-2222-222222222222'
const MOCK_CARDS = [
    {
        id: 'c0000000-0000-0000-0000-000000000001',
        deck_id: DECK_ID,
        word: 'resilient',
        ipa: '/rɪˈzɪljənt/',
        word_type: 'adjective',
        definition_en: 'able to recover quickly from difficulties',
        definition_vi: 'kiên cường, nhanh phục hồi',
        example_sentence: 'She stayed resilient during the IELTS exam.',
        audio_url: null,
        source_vocabulary_id: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: null,
        review_state: 'new',
        due_date: null,
        stability: null,
        difficulty: null,
        is_starred: false,
    },
    {
        id: 'c0000000-0000-0000-0000-000000000002',
        deck_id: DECK_ID,
        word: 'mitigate',
        ipa: '/ˈmɪtɪɡeɪt/',
        word_type: 'verb',
        definition_en: 'make less severe or serious',
        definition_vi: 'giảm nhẹ tác động',
        example_sentence: 'New policies help mitigate climate risks.',
        audio_url: null,
        source_vocabulary_id: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: null,
        review_state: 'review',
        due_date: '2026-12-28T00:00:00Z',
        stability: 4.14,
        difficulty: 5.0,
        is_starred: false,
    },
    {
        id: 'c0000000-0000-0000-0000-000000000003',
        deck_id: DECK_ID,
        word: 'coherent',
        ipa: '/kəʊˈhɪərənt/',
        word_type: 'adjective',
        definition_en: 'logical and consistent',
        definition_vi: 'mạch lạc, chặt chẽ',
        example_sentence: 'He wrote a coherent essay.',
        audio_url: null,
        source_vocabulary_id: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: null,
        review_state: 'new',
        due_date: null,
        stability: null,
        difficulty: null,
        is_starred: false,
    },
    {
        id: 'c0000000-0000-0000-0000-000000000004',
        deck_id: DECK_ID,
        word: 'sustain',
        ipa: '/səˈsteɪn/',
        word_type: 'verb',
        definition_en: 'maintain over time',
        definition_vi: 'duy trì lâu dài',
        example_sentence: 'They work hard to sustain steady growth.',
        audio_url: null,
        source_vocabulary_id: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: null,
        review_state: 'review',
        due_date: '2026-12-28T00:00:00Z',
        stability: 6.2,
        difficulty: 4.5,
        is_starred: false,
    },
]

test.describe('Cluster B Phase 3: FSRS without self-rating, Quick Check, Mixed Review & Mistake->Flashcard', () => {
    test('Flip study is exposure-only (no Again/Hard/Good/Easy) and ends with Quick Check + collapsible FSRS panel', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)

        await loginAs(page, 'student')
        await page.route(`**/api/v1/flashcard-decks/${DECK_ID}`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        id: DECK_ID,
                        title: 'IELTS Core Vocabulary',
                        description: 'E2E deck',
                        topic_tag: 'ielts',
                        level: 'intermediate',
                        is_public: true,
                        card_count: 4,
                        cover_image_url: null,
                        created_by: '11111111-1111-1111-1111-111111111111',
                        created_at: '2026-12-01T00:00:00Z',
                        updated_at: null,
                        due_today_count: 4,
                    },
                }),
            })
        )
        await page.route(
            `**/api/v1/flashcard-decks/${DECK_ID}/cards**`,
            (route) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: MOCK_CARDS,
                        meta: { page: 1, limit: 200, total: 4, total_pages: 1 },
                    }),
                })
        )
        await page.route(`**/api/v1/flashcards/due**`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ success: true, data: MOCK_CARDS }),
            })
        )
        await page.route('**/api/v1/flashcards/quick-check/prepare', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        deck_id: DECK_ID,
                        total_exposed: 4,
                        selected_count: 2,
                        questions: [
                            {
                                card_id: MOCK_CARDS[0].id,
                                word: 'resilient',
                                ipa: '/rɪˈzɪljənt/',
                                audio_url: null,
                                question_type: 'meaning_mcq',
                                prompt: 'Từ "resilient" có nghĩa phù hợp nhất là gì?',
                                options: [
                                    'kiên cường, nhanh phục hồi',
                                    'giảm nhẹ tác động',
                                    'mạch lạc, chặt chẽ',
                                    'duy trì lâu dài',
                                ],
                                correct_index: 0,
                            },
                            {
                                card_id: MOCK_CARDS[2].id,
                                word: 'coherent',
                                ipa: '/kəʊˈhɪərənt/',
                                audio_url: null,
                                question_type: 'meaning_mcq',
                                prompt: 'Từ "coherent" có nghĩa phù hợp nhất là gì?',
                                options: [
                                    'duy trì lâu dài',
                                    'mạch lạc, chặt chẽ',
                                    'kiên cường, nhanh phục hồi',
                                    'giảm nhẹ tác động',
                                ],
                                correct_index: 1,
                            },
                        ],
                    },
                }),
            })
        )
        await page.route('**/api/v1/flashcards/quick-check/complete', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        deck_id: DECK_ID,
                        session_offset: 0.25,
                        asked_count: 2,
                        inferred_count: 2,
                        requeued_count: 1,
                        avg_stability: 4.82,
                        next_due_days: 4,
                        asked_results: [
                            {
                                card_id: MOCK_CARDS[0].id,
                                word: 'resilient',
                                grading_source: 'quiz',
                                rating: 'good',
                                predicted_prob: null,
                                short_term_requeue: false,
                                state: 'review',
                                stability: 4.14,
                                difficulty: 5.0,
                                retrievability: 1.0,
                                interval_days: 4,
                                due_date: '2027-01-02T00:00:00Z',
                                retention_pct: 100,
                                status_label_vi: 'Đã nhớ',
                                next_review_label_vi:
                                    'Đã nhớ — sẽ nhắc ôn lại vào 02/01 (sau 4 ngày)',
                                is_difficult: false,
                            },
                            {
                                card_id: MOCK_CARDS[2].id,
                                word: 'coherent',
                                grading_source: 'quiz',
                                rating: 'again',
                                predicted_prob: null,
                                short_term_requeue: false,
                                state: 'learning',
                                stability: 0.57,
                                difficulty: 6.2,
                                retrievability: 1.0,
                                interval_days: 1,
                                due_date: '2026-12-30T00:00:00Z',
                                retention_pct: 100,
                                status_label_vi: 'Đang làm quen',
                                next_review_label_vi:
                                    'Sẽ nhắc ôn lại vào 30/12 (sau 1 ngày)',
                                is_difficult: false,
                            },
                        ],
                        inferred_results: [
                            {
                                card_id: MOCK_CARDS[1].id,
                                word: 'mitigate',
                                grading_source: 'inferred',
                                rating: 'good',
                                predicted_prob: 0.88,
                                short_term_requeue: false,
                                state: 'review',
                                stability: 9.75,
                                difficulty: 4.6,
                                retrievability: 0.92,
                                interval_days: 10,
                                due_date: '2027-01-08T00:00:00Z',
                                retention_pct: 92,
                                status_label_vi: 'Đã nhớ',
                                next_review_label_vi:
                                    'Đã nhớ — sẽ nhắc ôn lại vào 08/01 (sau 10 ngày)',
                                is_difficult: false,
                            },
                            {
                                card_id: MOCK_CARDS[3].id,
                                word: 'sustain',
                                grading_source: 'inferred',
                                rating: null,
                                predicted_prob: 0.44,
                                short_term_requeue: true,
                                state: 'review',
                                stability: 6.2,
                                difficulty: 5.5,
                                retrievability: 0.72,
                                interval_days: 0,
                                due_date: '2026-12-29T00:00:00Z',
                                retention_pct: 72,
                                status_label_vi: 'Cần ôn lại sớm',
                                next_review_label_vi:
                                    'Sẽ đưa lại vào phiên ôn tiếp theo để bạn nhớ chắc hơn',
                                is_difficult: false,
                            },
                        ],
                    },
                }),
            })
        )

        await page.goto(`/student/flashcards/${DECK_ID}/study`)
        await expect(
            page.getByRole('heading', { name: 'resilient' })
        ).toBeVisible()

        // Flip card 1 and assert NO manual self-rating buttons exist
        await page.getByRole('button', { name: 'Lật thẻ Space' }).click()
        await expect(
            page.getByRole('button', { name: /^Again$/i })
        ).toHaveCount(0)
        await expect(page.getByRole('button', { name: /^Hard$/i })).toHaveCount(
            0
        )
        await expect(page.getByRole('button', { name: /^Good$/i })).toHaveCount(
            0
        )
        await expect(page.getByRole('button', { name: /^Easy$/i })).toHaveCount(
            0
        )

        await page.screenshot({
            path: 'test-results/phase3-flip-exposure.png',
            fullPage: false,
        })

        // Walk through remaining cards to finish and launch Quick Check
        await page
            .getByRole('button', { name: /Thẻ tiếp theo/i })
            .first()
            .click()
        await page.getByRole('button', { name: 'Lật thẻ Space' }).click()
        await page
            .getByRole('button', { name: /Thẻ tiếp theo/i })
            .first()
            .click()
        await page.getByRole('button', { name: 'Lật thẻ Space' }).click()
        await page
            .getByRole('button', { name: /Thẻ tiếp theo/i })
            .first()
            .click()
        await page.getByRole('button', { name: 'Lật thẻ Space' }).click()
        await page
            .getByRole('button', { name: /Hoàn thành & Kiểm tra nhanh/i })
            .click()

        const qcDialog = page.getByRole('dialog', {
            name: /Kiểm tra nhanh cuối phiên/i,
        })
        await expect(qcDialog).toBeVisible()
        await qcDialog.getByRole('button', { name: /kiên cường/i }).click()
        await qcDialog.getByRole('button', { name: /mạch lạc/i }).click()

        await expect(
            qcDialog.getByText('Lịch ôn đã được tự động sắp xếp')
        ).toBeVisible()
        await expect(
            qcDialog.getByText(/Đã nhớ — sẽ nhắc ôn lại vào 02\/01/i)
        ).toBeVisible()
        await expect(qcDialog.getByText('Cần ôn lại sớm').first()).toBeVisible()

        // Expand collapsible algorithm analysis panel
        await qcDialog.getByText('Phân tích thuật toán (FSRS v4)').click()
        await expect(
            qcDialog.getByText('Kiểm tra trực tiếp').first()
        ).toBeVisible()
        await expect(
            qcDialog.getByText('Suy luận hành vi').first()
        ).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase3-quick-check-result.png',
            fullPage: false,
        })
        expect(errors).toEqual([])
    })

    test('Due Mixed Review calls implicit-review and DeckStats hides jargon until expanded', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        let implicitCalls = 0

        await loginAs(page, 'student')
        await page.route(`**/api/v1/flashcard-decks/${DECK_ID}`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        id: DECK_ID,
                        title: 'IELTS Core Vocabulary',
                        description: 'E2E deck',
                        topic_tag: 'ielts',
                        level: 'intermediate',
                        is_public: true,
                        card_count: 4,
                        cover_image_url: null,
                        created_by: '11111111-1111-1111-1111-111111111111',
                        created_at: '2026-12-01T00:00:00Z',
                        updated_at: null,
                        due_today_count: 2,
                    },
                }),
            })
        )
        await page.route(
            `**/api/v1/flashcard-decks/${DECK_ID}/cards**`,
            (route) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        success: true,
                        data: MOCK_CARDS,
                        meta: { page: 1, limit: 200, total: 4, total_pages: 1 },
                    }),
                })
        )
        await page.route('**/api/v1/flashcards/due**', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: MOCK_CARDS.slice(0, 2),
                }),
            })
        )
        await page.route('**/api/v1/flashcards/implicit-review', (route) => {
            implicitCalls += 1
            return route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        card_id: MOCK_CARDS[0].id,
                        state: 'review',
                        stability: 4.14,
                        difficulty: 5.0,
                        retrievability: 1.0,
                        repetition_count: 1,
                        lapses: 0,
                        interval_days: 4,
                        due_date: '2027-01-02T00:00:00Z',
                        last_rating: 'good',
                        grading_source: 'quiz',
                        short_term_requeue: false,
                        retention_pct: 100,
                        status_label_vi: 'Đã nhớ',
                        next_review_label_vi:
                            'Đã nhớ — sẽ nhắc ôn lại vào 02/01 (sau 4 ngày)',
                        is_difficult: false,
                    },
                }),
            })
        })
        await page.route('**/api/v1/flashcards/stats', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        total_reviews: 28,
                        total_mastered: 12,
                        streak_days: 5,
                        due_today: 2,
                        avg_stability: 8.4,
                        quiz_graded_count: 18,
                        inferred_count: 10,
                        requeue_count: 1,
                        heatmap: [{ date: '2026-12-28', count: 6 }],
                    },
                }),
            })
        )

        await page.goto(`/student/flashcards/${DECK_ID}/review`)
        await expect(page.getByText(/Câu 1 \/ 2/i)).toBeVisible()
        await page.getByRole('button', { name: /kiên cường/i }).click()
        await expect(
            page.getByText(/Đã nhớ — sẽ nhắc ôn lại vào 02\/01/i)
        ).toBeVisible()
        expect(implicitCalls).toBe(1)

        await page.screenshot({
            path: 'test-results/phase3-due-mixed-review.png',
            fullPage: false,
        })

        // Verify DeckStatsPage plain Vietnamese & collapsed algorithm panel
        await page.goto(`/student/flashcards/${DECK_ID}/stats`)
        await expect(page.getByText('Lịch ôn tự động giãn dần')).toBeVisible()
        await expect(page.getByText('08:00 & 20:00')).toBeVisible()
        await page.screenshot({
            path: 'test-results/phase3-stats-collapsible.png',
            fullPage: false,
        })
        expect(errors).toEqual([])
    })

    test('StudentMistakesPage 1-click converts mistake to Flashcard', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)

        await loginAs(page, 'student')
        await page.route('**/api/v1/self-study/mistakes**', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        items: [
                            {
                                id: 'm1111111-1111-1111-1111-111111111111',
                                user_id: '11111111-1111-1111-1111-111111111111',
                                question_id:
                                    'q1111111-1111-1111-1111-111111111111',
                                test_id: null,
                                attempt_id: null,
                                skill: 'reading',
                                question_text:
                                    'Which word means able to recover quickly from difficulties?',
                                passage_text: null,
                                selected_answer: 'fragile',
                                correct_answer: 'resilient',
                                explanation:
                                    'Resilient nghĩa là kiên cường, nhanh phục hồi.',
                                grammar_tip: null,
                                is_resolved: false,
                                resolved_at: null,
                                flashcard_id: null,
                                created_at: '2026-12-28T10:00:00Z',
                            },
                        ],
                        total: 1,
                        page: 1,
                        size: 20,
                        total_pages: 1,
                    },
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
                        card_id: 'fc-new-1',
                        deck_id: DECK_ID,
                        deck_title: 'Sổ tay lỗi sai ôn tập',
                        word: 'resilient',
                        already_existed: false,
                        next_review_label_vi:
                            'Sẵn sàng ôn ngay hôm nay trong Sổ tay lỗi sai',
                        mistake_id: 'm1111111-1111-1111-1111-111111111111',
                    },
                }),
            })
        )

        await page.goto('/student/mistakes')
        await expect(
            page.getByText(
                'Which word means able to recover quickly from difficulties?'
            )
        ).toBeVisible()
        await page
            .getByRole('button', { name: 'Lưu thành Flashcard ôn tập' })
            .first()
            .click()
        await expect(page.getByText('Đã lưu Flashcard').first()).toBeVisible()

        await page.screenshot({
            path: 'test-results/phase3-mistake-to-flashcard.png',
            fullPage: false,
        })
        expect(errors).toEqual([])
    })
})
