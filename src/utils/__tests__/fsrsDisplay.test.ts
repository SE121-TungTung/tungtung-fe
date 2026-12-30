import { describe, expect, it } from 'vitest'
import {
    buildDueMixedQuestions,
    calculateRetentionPct,
    formatMemoryStatusVi,
    formatNextReviewVi,
} from '../fsrsDisplay'
import { FSRSState, type Flashcard } from '@/types/flashcard'

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
    return {
        id: 'c1',
        deckId: 'd1',
        word: 'resilient',
        ipa: '/rɪˈzɪljənt/',
        wordType: null,
        definitionEn: 'able to recover quickly',
        definitionVi: 'kiên cường, dễ phục hồi',
        exampleSentence: 'She stayed resilient during the exam.',
        audioUrl: 'https://example.com/resilient.mp3',
        sourceVocabularyId: null,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: null,
        reviewState: FSRSState.REVIEW,
        dueDate: '2026-12-29T00:00:00Z',
        stability: 4.14,
        difficulty: 5.0,
        isStarred: false,
        ...overrides,
    }
}

describe('fsrsDisplay helpers', () => {
    it('computes retention percentage along FSRS curve', () => {
        expect(calculateRetentionPct(0, 0)).toBe(0)
        expect(calculateRetentionPct(4.14, 0)).toBe(100)
        const atStability = calculateRetentionPct(4.14, 4.14)
        expect(atStability).toBeGreaterThanOrEqual(89)
        expect(atStability).toBeLessThanOrEqual(91)
    })

    it('formats plain-Vietnamese schedule labels without jargon', () => {
        expect(formatNextReviewVi(null, 0, true)).toContain(
            'phiên ôn tiếp theo'
        )
        expect(formatNextReviewVi('2027-01-02T00:00:00Z', 4, false)).toContain(
            'sau 4 ngày'
        )
        expect(formatNextReviewVi('2026-12-29T00:00:00Z', 0, false)).toContain(
            'hôm nay'
        )
    })

    it('formats memory status labels cleanly', () => {
        expect(formatMemoryStatusVi('new', 0, false)).toBe('Từ mới')
        expect(formatMemoryStatusVi('review', 7.5, false)).toBe(
            'Từ khó với bạn'
        )
        expect(formatMemoryStatusVi('review', 4.5, false)).toBe('Đã nhớ')
        expect(formatMemoryStatusVi('review', 4.5, true)).toBe('Cần ôn lại sớm')
    })

    it('builds mixed due questions (meaning, audio, typing_cloze)', () => {
        const cards = [
            makeCard({
                id: 'c1',
                word: 'resilient',
                definitionVi: 'kiên cường',
            }),
            makeCard({ id: 'c2', word: 'mitigate', definitionVi: 'giảm nhẹ' }),
            makeCard({
                id: 'c3',
                word: 'sustain',
                definitionVi: 'duy trì',
                exampleSentence: 'We must sustain steady progress.',
            }),
            makeCard({ id: 'c4', word: 'coherent', definitionVi: 'mạch lạc' }),
        ]
        const questions = buildDueMixedQuestions(cards)
        expect(questions).toHaveLength(4)
        expect(questions[0].type).toBe('meaning_mcq')
        expect(questions[0].options.length).toBeGreaterThanOrEqual(2)
        expect(questions[1].type).toBe('audio_mcq')
        expect(questions[2].type).toBe('typing_cloze')
        expect(questions[2].prompt).toContain('_____')
    })
})
