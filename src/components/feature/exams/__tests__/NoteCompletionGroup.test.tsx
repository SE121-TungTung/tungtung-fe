import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuestionType, SkillArea, type QuestionGroup } from '@/types/test.types'
import NoteCompletionGroup from '../NoteCompletionGroup'
import {
    parseNoteTemplateLines,
    splitNoteSegments,
} from '../noteTemplateParser'

describe('NoteCompletionGroup template parsing & rendering', () => {
    it('splits inline {{N}} blanks and parses titles, headings, and bullets', () => {
        expect(splitNoteSegments('Company Name: {{1}} (priority)')).toEqual([
            { kind: 'text', value: 'Company Name: ' },
            { kind: 'blank', number: 1 },
            { kind: 'text', value: ' (priority)' },
        ])

        const lines = parseNoteTemplateLines(`
# Commercial Freight Booking Form

## Client Details
- Representative: Lisa
- Company Name: {{1}}
        `)

        expect(lines).toEqual([
            { kind: 'title', text: 'Commercial Freight Booking Form' },
            { kind: 'heading', text: 'Client Details' },
            {
                kind: 'bullet',
                segments: [{ kind: 'text', value: 'Representative: Lisa' }],
            },
            {
                kind: 'bullet',
                segments: [
                    { kind: 'text', value: 'Company Name: ' },
                    { kind: 'blank', number: 1 },
                ],
            },
        ])
    })

    it('renders structured form inputs mapped by globalNumber including Q31-Q40 offsets', () => {
        const handleChange = vi.fn()
        const group: Omit<QuestionGroup, 'questions'> & {
            questions: Array<
                QuestionGroup['questions'][number] & { globalNumber: number }
            >
        } = {
            id: 'grp-4',
            name: 'Questions 31-32',
            orderNumber: 1,
            questionType: QuestionType.NOTE_COMPLETION,
            instructions: 'Complete the notes below.',
            imageUrl: null,
            metadata: {
                template: [
                    '# Global Supply Chain Notes',
                    '## Historical Foundations',
                    '- Standard freight boxes emerged in 1956.',
                    '- The invention of {{31}} reduced port delays.',
                    '- Lean networks risk {{32}} during shocks.',
                ].join('\n'),
            },
            questions: [
                {
                    id: 'q31',
                    title: 'Q31',
                    questionText: 'The invention of [_______]',
                    questionType: QuestionType.NOTE_COMPLETION,
                    difficultyLevel: null,
                    skillArea: SkillArea.LISTENING,
                    options: null,
                    imageUrl: null,
                    audioUrl: null,
                    points: 1,
                    tags: null,
                    metadata: null,
                    orderNumber: 31,
                    globalNumber: 31,
                },
                {
                    id: 'q32',
                    title: 'Q32',
                    questionText: 'Severe [_______]',
                    questionType: QuestionType.NOTE_COMPLETION,
                    difficultyLevel: null,
                    skillArea: SkillArea.LISTENING,
                    options: null,
                    imageUrl: null,
                    audioUrl: null,
                    points: 1,
                    tags: null,
                    metadata: null,
                    orderNumber: 32,
                    globalNumber: 32,
                },
            ],
        }

        render(
            <NoteCompletionGroup
                group={group}
                answers={{ q31: 'containerisation' }}
                onAnswerChange={handleChange}
                registerRef={() => {}}
            />
        )

        expect(screen.getByText('Global Supply Chain Notes')).toBeTruthy()
        expect(screen.getByText('Historical Foundations')).toBeTruthy()
        expect(
            screen.getByText('Standard freight boxes emerged in 1956.')
        ).toBeTruthy()

        const input31 = screen.getByLabelText('Question 31') as HTMLInputElement
        const input32 = screen.getByLabelText('Question 32') as HTMLInputElement
        expect(input31.value).toBe('containerisation')
        expect(input32.placeholder).toBe('32')

        fireEvent.change(input32, { target: { value: 'vulnerability' } })
        expect(handleChange).toHaveBeenCalledWith('q32', 'vulnerability')
    })
})
