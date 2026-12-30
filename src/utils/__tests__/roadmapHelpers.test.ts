import { describe, expect, it } from 'vitest'
import {
    formatEventTimeVi,
    formatSixSignalsCards,
    groupUnitsByStage,
} from '../roadmapHelpers'
import type { RoadmapUnit } from '@/lib/roadmap'

const sampleUnits: RoadmapUnit[] = [
    {
        id: 'u2',
        stage_number: 2,
        stage_title: 'Chặng 2',
        unit_order: 2,
        title: 'Unit 2',
        description: null,
        skill: 'reading',
        activity_type: 'practice_test',
        estimated_minutes: 25,
        action_url: '/student/tests',
        resource_ref_id: null,
        is_checkpoint: true,
        status: 'locked',
        completed_at: null,
    },
    {
        id: 'u1',
        stage_number: 1,
        stage_title: 'Chặng 1',
        unit_order: 1,
        title: 'Unit 1',
        description: null,
        skill: 'vocabulary',
        activity_type: 'flashcard',
        estimated_minutes: 15,
        action_url: '/student/flashcards',
        resource_ref_id: null,
        is_checkpoint: false,
        status: 'completed',
        completed_at: '2026-12-28T10:00:00Z',
    },
]

describe('roadmapHelpers', () => {
    it('groups and sorts units by stage number', () => {
        const stages = groupUnitsByStage(sampleUnits)
        expect(stages).toHaveLength(2)
        expect(stages[0].stageNumber).toBe(1)
        expect(stages[0].completedCount).toBe(1)
        expect(stages[0].isUnlocked).toBe(true)
        expect(stages[1].stageNumber).toBe(2)
        expect(stages[1].isUnlocked).toBe(false)
    })

    it('always formats all 6 explainability signals cleanly', () => {
        const cards = formatSixSignalsCards({
            exam_scores: {
                latest_band: 5.5,
                attempt_count: 2,
                weakest_skill: 'writing',
            },
            pronunciation: {
                avg_score: 78,
                practice_count: 4,
                weak_phoneme: '/θ/',
            },
            flashcards: { due_today: 7, requeue_count: 2, avg_stability: 6.1 },
            adaptive_quiz: {
                estimated_band: 6.0,
                theta: 0.45,
                skill_area: 'mixed',
            },
            attendance: { attendance_rate: 92, current_streak: 5 },
            mistakes: { unresolved_count: 4, top_skill: 'reading' },
        })
        expect(cards).toHaveLength(6)
        expect(cards.every((c) => c.active)).toBe(true)
        expect(cards[0].value).toBe('Band 5.5')
        expect(cards[2].value).toBe('7 thẻ đến hạn')
        expect(cards[4].value).toBe('5 ngày liên tiếp')
    })

    it('handles empty signals and invalid timestamps safely', () => {
        const cards = formatSixSignalsCards(null)
        expect(cards).toHaveLength(6)
        expect(formatEventTimeVi(null)).toBe('')
        expect(formatEventTimeVi('invalid')).toBe('')
    })
})
