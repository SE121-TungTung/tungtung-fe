import { expect, test, type Page } from '@playwright/test'
import { API_URL, collectPageErrors, loginAs } from './helpers'

async function dismissSessionDialogIfPresent(page: Page) {
    const laterBtn = page.getByRole('button', { name: 'Để sau' })
    const startNewBtn = page.getByRole('button', {
        name: 'Bắt đầu phiên mới này',
    })
    await page.waitForTimeout(500)
    if (await laterBtn.isVisible().catch(() => false)) {
        await laterBtn.click()
        await expect(laterBtn).toBeHidden({ timeout: 5_000 })
    }
    if (await startNewBtn.isVisible().catch(() => false)) {
        await startNewBtn.click()
    }
}

test.describe('Phase 4: 2-Way Speaking <-> Pronunciation Bridge', () => {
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

    test('Flow 1: Speaking Result shows weak words, saves to word list, and navigates to Pronunciation banner', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        await loginAs(page, 'student')

        const mockAttemptId = '00000000-0000-4000-8000-000000000404'
        const savedPayloads: Array<Record<string, unknown>> = []

        await page.route(
            `**/api/v1/tests/attempts/${mockAttemptId}`,
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        id: mockAttemptId,
                        test_id: '00000000-0000-4000-8000-000000000101',
                        test_title: 'E2E Speaking Bridge Mock',
                        student_id: '00000000-0000-4000-8000-000000000202',
                        attempt_number: 1,
                        started_at: '2026-12-30T04:00:00Z',
                        submitted_at: '2026-12-30T04:10:00Z',
                        time_taken_seconds: 600,
                        total_score: 6.5,
                        percentage_score: 72,
                        band_score: 6.5,
                        passed: true,
                        status: 'graded',
                        details: [
                            {
                                question_id:
                                    '00000000-0000-4000-8000-000000000301',
                                question_text:
                                    'Do you think technology improves education?',
                                question_type: 'speaking_part_1',
                                skill_area: 'speaking',
                                order_number: 1,
                                user_answer:
                                    'I think technology changes our environment positively.',
                                audio_response_url: null,
                                is_correct: null,
                                auto_graded: false,
                                points_earned: 6.5,
                                max_points: 9,
                                band_score: 6.5,
                                ai_band_score: 6.5,
                                ai_rubric_scores: {
                                    fluency_coherence: 6.5,
                                    lexical_resource: 6.5,
                                    grammatical_range: 6.5,
                                    pronunciation: 6.0,
                                },
                                ai_feedback:
                                    'Good structure. Focus on the dental fricative in "think".',
                                response_data: {
                                    pronunciation_breakdown: [
                                        {
                                            word: 'think',
                                            score: 45,
                                            is_correct: false,
                                            phonemes_expected: 'θɪŋk',
                                            phonemes_actual: 'tɪŋk',
                                            error_type: 'substitution',
                                        },
                                        {
                                            word: 'environment',
                                            score: 62,
                                            is_correct: false,
                                            phonemes_expected: 'ɪnˈvaɪrənmənt',
                                            phonemes_actual: 'ɪnˈvaɪmənt',
                                            error_type: 'deletion',
                                        },
                                        {
                                            word: 'education',
                                            score: 91,
                                            is_correct: true,
                                            phonemes_expected: 'ˌedʒʊˈkeɪʃən',
                                            phonemes_actual: 'ˌedʒʊˈkeɪʃən',
                                        },
                                    ],
                                },
                                flagged_for_review: false,
                            },
                        ],
                    }),
                })
            }
        )

        await page.route('**/api/v1/pronunciation/word-list', async (route) => {
            if (route.request().method() === 'POST') {
                const payload = route.request().postDataJSON() as Record<
                    string,
                    unknown
                >
                savedPayloads.push(payload)
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        id: `wl-${savedPayloads.length}`,
                        target_text: payload.target_text ?? '',
                        target_type: payload.target_type ?? 'word',
                        ipa: payload.ipa ?? null,
                        source: 'manual',
                        flashcard_id: null,
                        deck_id: null,
                        created_at: '2026-12-30T05:00:00Z',
                        practice_count: 0,
                        best_score: null,
                        last_score: null,
                        last_practiced_at: null,
                    }),
                })
                return
            }
            await route.continue()
        })

        await page.goto(`/student/tests/results/${mockAttemptId}`)
        await dismissSessionDialogIfPresent(page)
        const weakCard = page.getByTestId('speaking-weak-words-card')
        await expect(weakCard).toBeVisible({ timeout: 15_000 })
        await expect(weakCard).toContainText('think')
        await expect(weakCard).toContainText('environment')

        await weakCard
            .getByRole('button', { name: 'Lưu danh sách từ cá nhân' })
            .click()
        await expect(weakCard).toContainText('Đã lưu 2 từ cần khắc phục')
        expect(savedPayloads.map((p) => p.target_text)).toEqual([
            'think',
            'environment',
        ])
        expect(savedPayloads[0].target_type).toBe('word')
        expect(savedPayloads[0].ipa).toBe('θɪŋk')

        await weakCard
            .getByRole('button', { name: 'Luyện phát âm ngay' })
            .click()
        await expect(page).toHaveURL(/\/student\/pronunciation/)

        const banner = page.getByTestId('speaking-weak-words-banner')
        await expect(banner).toBeVisible({ timeout: 10_000 })
        await expect(banner).toContainText('Từ cần khắc phục từ bài Speaking')
        await expect(banner).toContainText('think')
        await expect(banner).toContainText('environment')

        await banner.getByRole('button', { name: 'environment' }).click()
        await expect(
            page.locator('[class*="targetTextDisplay"]')
        ).toContainText('environment')
        expect(errors, errors.join('\n')).toHaveLength(0)
    })

    test('Flow 2: Pronunciation Drill Mode launches Speaking practice with focus_weak_phonemes=true', async ({
        page,
    }) => {
        const errors = collectPageErrors(page)
        const { accessToken } = await loginAs(page, 'student')

        await page.goto('/student/pronunciation')
        await dismissSessionDialogIfPresent(page)
        await page.getByRole('tab', { name: /Tự Luyện Tập/i }).click()
        await page.getByRole('button', { name: 'Drill', exact: true }).click()

        const cta = page.getByTestId('pronunciation-drill-speaking-cta')
        await expect(cta).toBeVisible({ timeout: 10_000 })

        let sentBody: Record<string, unknown> | null = null
        const genPromise = page.waitForResponse((res) => {
            if (
                res.url().includes('/api/v1/practice/generate') &&
                res.request().method() === 'POST' &&
                res.status() === 200
            ) {
                sentBody = res.request().postDataJSON() as Record<
                    string,
                    unknown
                >
                return true
            }
            return false
        })

        await cta.click()
        const genRes = await genPromise
        expect(genRes.status()).toBe(200)
        const genData = (await genRes.json()) as {
            attempt_id: string
            redirect_url: string
        }
        createdAttempts.push({
            attemptId: genData.attempt_id,
            token: accessToken,
        })

        expect(sentBody).toMatchObject({
            skill: 'speaking',
            mode: 'part_1_2',
            focus_weak_phonemes: true,
        })
        await expect(page).toHaveURL(/\/student\/tests\/[^/]+\/take\/[^/]+/, {
            timeout: 15_000,
        })
        expect(errors, errors.join('\n')).toHaveLength(0)
    })
})
