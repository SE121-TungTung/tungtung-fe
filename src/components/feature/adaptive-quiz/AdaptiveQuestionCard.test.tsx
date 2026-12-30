import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AdaptiveQuestionCard } from './AdaptiveQuestionCard'
import type { NextQuestion } from '@/types/adaptive-quiz'

function makeQuestion(overrides: Partial<NextQuestion> = {}): NextQuestion {
    return {
        question_id: 'q-cat-1',
        item_position: 1,
        skill_area: 'grammar',
        question_type: 'sentence_completion',
        title: 'Collective Noun Subject Verb Agreement',
        question_text:
            "The committee _______ their individual reports during yesterday's session. (present)",
        options: null,
        audio_url: null,
        image_url: null,
        passage_title: null,
        passage_text: null,
        instructions: null,
        current_theta: 0,
        current_se: 1,
        items_administered: 0,
        max_items: 20,
        ...overrides,
    }
}

describe('AdaptiveQuestionCard', () => {
    it('renders text input for completion questions without options and shows correct skill/type labels', async () => {
        const onSubmit = vi.fn().mockResolvedValue(undefined)
        render(
            <AdaptiveQuestionCard
                question={makeQuestion()}
                onSubmit={onSubmit}
                isSubmitting={false}
            />
        )

        expect(screen.getByText('Grammar')).toBeInTheDocument()
        expect(screen.getByText('Hoàn thành câu')).toBeInTheDocument()
        expect(screen.queryByText('Listening')).not.toBeInTheDocument()

        const input = screen.getByRole('textbox', { name: 'Nhập câu trả lời' })
        const submitBtn = screen.getByRole('button', {
            name: /Xác nhận câu trả lời/i,
        })
        expect(submitBtn).toBeDisabled()

        fireEvent.change(input, { target: { value: '  presented  ' } })
        expect(submitBtn).not.toBeDisabled()

        fireEvent.click(submitBtn)
        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith('presented')
        })
    })

    it('renders Vocabulary skill pill and note completion label properly', () => {
        render(
            <AdaptiveQuestionCard
                question={makeQuestion({
                    skill_area: 'vocabulary',
                    question_type: 'note_completion',
                })}
                onSubmit={vi.fn()}
                isSubmitting={false}
            />
        )

        expect(screen.getByText('Vocabulary')).toBeInTheDocument()
        expect(screen.getByText('Hoàn thành ghi chú')).toBeInTheDocument()
    })

    it('keeps multiple choice rendering and selection intact', async () => {
        const onSubmit = vi.fn().mockResolvedValue(undefined)
        render(
            <AdaptiveQuestionCard
                question={makeQuestion({
                    skill_area: 'reading',
                    question_type: 'multiple_choice',
                    options: [
                        { id: 'A', text: 'First option' },
                        { id: 'B', text: 'Second option' },
                    ],
                })}
                onSubmit={onSubmit}
                isSubmitting={false}
            />
        )

        expect(screen.getByText('Reading')).toBeInTheDocument()
        expect(screen.getByText('Trắc nghiệm lựa chọn')).toBeInTheDocument()
        expect(
            screen.queryByRole('textbox', { name: 'Nhập câu trả lời' })
        ).not.toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: /Second option/i }))
        fireEvent.click(
            screen.getByRole('button', { name: /Xác nhận câu trả lời/i })
        )

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith('B')
        })
    })

    it('highlights __target__, **bold**, and *italic* words without raw markdown markers', () => {
        const { container } = render(
            <AdaptiveQuestionCard
                question={makeQuestion({
                    skill_area: 'vocabulary',
                    question_type: 'multiple_choice',
                    question_text:
                        "Choose the most appropriate academic synonym to replace the target word in the following sentence: 'The critic attempted to __validate__ the claim, **corroborate** the thesis, and *demonstrate* rigor.'",
                    options: [
                        { id: 'A', text: 'corroborate' },
                        { id: 'B', text: 'undermine' },
                    ],
                })}
                onSubmit={vi.fn()}
                isSubmitting={false}
            />
        )

        const marks = Array.from(container.querySelectorAll('mark')).map(
            (el) => el.textContent
        )
        expect(marks).toEqual(['validate', 'corroborate', 'demonstrate'])
        expect(container.textContent).not.toContain('__validate__')
        expect(container.textContent).not.toContain('**corroborate**')
        expect(container.textContent).not.toContain('*demonstrate*')
        expect(screen.getByText(/Hướng dẫn:/i)).toBeInTheDocument()
        expect(
            screen.getByText(
                /Choose the most appropriate academic synonym to replace the target word in the following sentence/i
            )
        ).toBeInTheDocument()
    })

    it('renders styled inline blank slot, trailing hint chip, and fallback instruction when missing', () => {
        render(
            <AdaptiveQuestionCard
                question={makeQuestion({
                    skill_area: 'grammar',
                    question_type: 'sentence_completion',
                    question_text:
                        'The administration postponed _______ a final decision. (make)',
                    instructions: null,
                })}
                onSubmit={vi.fn()}
                isSubmitting={false}
            />
        )

        expect(screen.getByLabelText('chỗ trống')).toBeInTheDocument()
        expect(screen.getByText('(make)')).toBeInTheDocument()
        expect(
            screen.getByText(/Điền dạng đúng của từ trong ngoặc vào chỗ trống/i)
        ).toBeInTheDocument()
    })
})
