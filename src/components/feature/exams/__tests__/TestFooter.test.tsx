import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuestionType, SkillArea, type Question } from '@/types/test.types'
import type { EnhancedSection } from '@/pages/student/exam/QuestionGroupRenderer'
import { TestFooter } from '../shared/TextFooter'

function buildMockQuestion(
    id: string,
    num: number
): Question & { globalNumber: number } {
    return {
        id,
        title: `Q${num}`,
        questionText: `Question ${num}`,
        questionType: QuestionType.MULTIPLE_CHOICE,
        difficultyLevel: null,
        skillArea: SkillArea.LISTENING,
        options: [],
        imageUrl: null,
        audioUrl: null,
        points: 1,
        tags: null,
        metadata: null,
        orderNumber: num,
        globalNumber: num,
    }
}

function buildMultiPartListeningSection(): EnhancedSection[] {
    return [
        {
            id: 'sec-1',
            name: 'Listening Section',
            orderNumber: 1,
            skillArea: SkillArea.LISTENING,
            timeLimitMinutes: 40,
            instructions: null,
            parts: [
                {
                    id: 'p1',
                    name: 'Part 1: Enquiry',
                    orderNumber: 1,
                    passage: null,
                    minQuestions: 1,
                    maxQuestions: 1,
                    imageUrl: null,
                    audioUrl: null,
                    instructions: null,
                    questionGroups: [
                        {
                            id: 'g1',
                            name: 'Group 1',
                            orderNumber: 1,
                            questionType: QuestionType.NOTE_COMPLETION,
                            instructions: null,
                            imageUrl: null,
                            questions: [buildMockQuestion('q1', 1)],
                        },
                    ],
                },
                {
                    id: 'p2',
                    name: 'Part 2: Briefing',
                    orderNumber: 2,
                    passage: null,
                    minQuestions: 1,
                    maxQuestions: 1,
                    imageUrl: null,
                    audioUrl: null,
                    instructions: null,
                    questionGroups: [
                        {
                            id: 'g2',
                            name: 'Group 2',
                            orderNumber: 1,
                            questionType: QuestionType.DIAGRAM_LABELING,
                            instructions: null,
                            imageUrl: null,
                            questions: [buildMockQuestion('q2', 2)],
                        },
                    ],
                },
            ],
        },
    ]
}

describe('TestFooter bottom-right Next vs Submit actions', () => {
    it('shows Next Part (not Submit) when on an earlier part of a multi-part section', () => {
        const onPartChange = vi.fn()
        const onSubmit = vi.fn()

        render(
            <TestFooter
                sections={buildMultiPartListeningSection()}
                currentIndex={0}
                onSectionChange={vi.fn()}
                currentPartIndex={0}
                onPartChange={onPartChange}
                currentQNum={1}
                reviewed={new Set()}
                answers={{ q1: 'Ironwood Artisans' }}
                onNav={vi.fn()}
                onToggleReview={vi.fn()}
                onSubmit={onSubmit}
                isSubmitting={false}
            />
        )

        const nextBtn = screen.getByRole('button', { name: /Next Part/i })
        expect(nextBtn).toBeTruthy()
        expect(screen.queryByRole('button', { name: /^Submit$/i })).toBeNull()

        fireEvent.click(nextBtn)
        expect(onPartChange).toHaveBeenCalledWith(1)
        expect(onSubmit).not.toHaveBeenCalled()
    })

    it('shows Next Section when on final part of a non-final different-skill section', () => {
        const sections: EnhancedSection[] = [
            ...buildMultiPartListeningSection(),
            {
                id: 'sec-2',
                name: 'Reading Section',
                orderNumber: 2,
                skillArea: SkillArea.READING,
                timeLimitMinutes: 60,
                instructions: null,
                parts: [
                    {
                        id: 'rp1',
                        name: 'Passage 1',
                        orderNumber: 1,
                        passage: null,
                        minQuestions: 1,
                        maxQuestions: 1,
                        imageUrl: null,
                        audioUrl: null,
                        instructions: null,
                        questionGroups: [
                            {
                                id: 'rg1',
                                name: 'Group 1',
                                orderNumber: 1,
                                questionType: QuestionType.MULTIPLE_CHOICE,
                                instructions: null,
                                imageUrl: null,
                                questions: [buildMockQuestion('q3', 3)],
                            },
                        ],
                    },
                ],
            },
        ]
        const onSectionChange = vi.fn()

        render(
            <TestFooter
                sections={sections}
                currentIndex={0}
                onSectionChange={onSectionChange}
                currentPartIndex={1}
                onPartChange={vi.fn()}
                currentQNum={2}
                reviewed={new Set()}
                answers={{}}
                onNav={vi.fn()}
                onToggleReview={vi.fn()}
                onSubmit={vi.fn()}
                isSubmitting={false}
            />
        )

        const nextSkillBtn = screen.getByRole('button', {
            name: /Next Section/i,
        })
        fireEvent.click(nextSkillBtn)
        expect(onSectionChange).toHaveBeenCalledWith(1)
    })

    it('shows ONLY Submit (and Review) when on the final part of the final section', () => {
        const onSubmit = vi.fn()

        render(
            <TestFooter
                sections={buildMultiPartListeningSection()}
                currentIndex={0}
                onSectionChange={vi.fn()}
                currentPartIndex={1}
                onPartChange={vi.fn()}
                currentQNum={2}
                reviewed={new Set()}
                answers={{}}
                onNav={vi.fn()}
                onToggleReview={vi.fn()}
                onSubmit={onSubmit}
                isSubmitting={false}
            />
        )

        expect(screen.queryByRole('button', { name: /Next Part/i })).toBeNull()
        const submitBtn = screen.getByRole('button', { name: /Submit/i })
        expect(submitBtn).toBeTruthy()
        expect(screen.getByRole('button', { name: /Review/i })).toBeTruthy()

        fireEvent.click(submitBtn)
        expect(onSubmit).toHaveBeenCalledTimes(1)
    })
})
