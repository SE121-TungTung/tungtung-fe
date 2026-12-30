import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuestionType, SkillArea, type Question } from '@/types/test.types'
import type { EnhancedSection } from '@/pages/student/exam/QuestionGroupRenderer'
import SummaryCompletionGroup from '../SummaryCompletionGroup'
import NoteCompletionGroup from '../NoteCompletionGroup'
import TableCompletionGroup from '../TableCompletionGroup'
import { parseMarkdownTableInstructions } from '../tableCompletionParser'
import MatchingQuestion from '../MatchingQuestion'
import { FlagReviewButton } from '../shared/FlagReviewButton'
import { ReviewOverviewModal } from '../shared/ReviewOverviewModal'
import TrueFalseNotGivenQuestion from '../TrueFalseNotGivenQuestion'
import YesNoNotGivenQuestion from '../YesNoNotGivenQuestion'
import { TestHeader } from '../shared/TextHeader'

function makeSummaryQuestion(
    id: string,
    num: number,
    text: string
): Question & { globalNumber: number } {
    return {
        id,
        title: null,
        questionText: text,
        questionType: QuestionType.SUMMARY_COMPLETION,
        difficultyLevel: null,
        skillArea: SkillArea.READING,
        options: null,
        imageUrl: null,
        audioUrl: null,
        points: 1,
        tags: null,
        metadata: null,
        orderNumber: num,
        globalNumber: num,
    }
}

describe('Reading UI components refinement', () => {
    it('parses {{gap_<uuid>_N}} placeholders in SummaryCompletionGroup into numbered inline inputs', () => {
        const onAnswerChange = vi.fn()
        const q1Text =
            "Neurobiological research has significantly challenged the traditional concept of free will. Libet's studies revealed that brain activity, known as a {{gap_f9320d56-0d69-4024-a831-e384b7244fe0_0}}, begins milliseconds prior to a person's conscious decision to move. Wegner built upon this to describe consciousness as an {{gap_f9320d56-0d69-4024-a831-e384b7244fe0_1}}, suggesting it does not cause actions but merely observes them. More recently, Haynes used sophisticated {{gap_f9320d56-0d69-4024-a831-e384b7244fe0_2}} technology to predict decisions seconds in advance. These findings raise profound questions about moral responsibility and the foundations of our {{gap_f9320d56-0d69-4024-a831-e384b7244fe0_3}} system."

        const { container } = render(
            <SummaryCompletionGroup
                group={{
                    id: 'grp-summary',
                    name: 'Questions Group 3',
                    orderNumber: 3,
                    questionType: QuestionType.SUMMARY_COMPLETION,
                    instructions:
                        'Complete the summary below. Choose ONE WORD ONLY from the box for each answer.',
                    imageUrl: null,
                    metadata: null,
                    questions: [
                        makeSummaryQuestion('q37', 37, q1Text),
                        makeSummaryQuestion('q38', 38, 'Question 38'),
                        makeSummaryQuestion('q39', 39, 'Question 39'),
                        makeSummaryQuestion('q40', 40, 'Question 40'),
                    ],
                }}
                answers={{}}
                onAnswerChange={onAnswerChange}
                registerRef={vi.fn()}
            />
        )

        expect(container.textContent).not.toContain('{{gap_')

        const input37 = screen.getByRole('textbox', { name: 'Question 37' })
        const input38 = screen.getByRole('textbox', { name: 'Question 38' })
        const input39 = screen.getByRole('textbox', { name: 'Question 39' })
        const input40 = screen.getByRole('textbox', { name: 'Question 40' })

        expect(input37).toBeInTheDocument()
        expect(input40).toBeInTheDocument()

        fireEvent.change(input38, { target: { value: 'epiphenomenon' } })
        expect(onAnswerChange).toHaveBeenCalledWith('q38', 'epiphenomenon')

        act(() => {
            input38.focus()
            fireEvent.keyDown(input38, { key: 'Enter' })
        })
        expect(document.activeElement).toBe(input39)
    })

    it('parses Markdown table instructions into semantic HTML table with inline blank inputs for Q5-Q8', () => {
        const instructions = `Complete the table below. Choose **NO MORE THAN TWO WORDS** from the passage for each answer.

| Period / Stage | Key Figure / Group | Discovery or Historical Impact |
| --- | --- | --- |
| 1902 | Valerios Stais | Examined the crumbling artefact and noticed a small, precisely cut {{5}} embedded in the rock. |
| 1970s | Derek de Solla Price | Used early 2D X-ray imaging to count the {{6}} and proposed it was an astronomical computer. |
| 2005 | AMRP | Employed advanced microfocus {{7}} to inspect the interior fragments. |
| Later Antiquity | Mediterranean Region | The expanding {{8}} shifted cultural focus away from scientific inquiry. |`

        const parsed = parseMarkdownTableInstructions(instructions)
        expect(parsed).not.toBeNull()
        expect(parsed!.headers).toEqual([
            'Period / Stage',
            'Key Figure / Group',
            'Discovery or Historical Impact',
        ])
        expect(parsed!.rows).toHaveLength(4)

        const onAnswerChange = vi.fn()
        render(
            <TableCompletionGroup
                table={parsed!}
                group={{
                    id: 'grp-table',
                    name: 'Questions Group 2',
                    orderNumber: 2,
                    questionType: QuestionType.SENTENCE_COMPLETION,
                    instructions,
                    imageUrl: null,
                    metadata: null,
                    questions: [
                        makeSummaryQuestion('q5', 5, 'Row 1'),
                        makeSummaryQuestion('q6', 6, 'Row 2'),
                        makeSummaryQuestion('q7', 7, 'Row 3'),
                        makeSummaryQuestion('q8', 8, 'Row 4'),
                    ],
                }}
                answers={{ q5: 'gear wheel' }}
                onAnswerChange={onAnswerChange}
                registerRef={vi.fn()}
            />
        )

        expect(screen.getByRole('table')).toBeInTheDocument()
        const input5 = screen.getByRole('textbox', { name: 'Question 5' })
        const input6 = screen.getByRole('textbox', { name: 'Question 6' })
        expect(input5).toHaveValue('gear wheel')

        fireEvent.change(input6, { target: { value: 'gear teeth' } })
        expect(onAnswerChange).toHaveBeenCalledWith('q6', 'gear teeth')
    })

    it('renders icon-only FlagReviewButton with StyledTooltip and zero visible text or native title', () => {
        const onToggle = vi.fn()
        render(<FlagReviewButton isReviewed={false} onToggle={onToggle} />)

        const btn = screen.getByRole('button', { name: 'Flag for review' })
        expect(btn.textContent?.trim()).toBe('')
        expect(btn.getAttribute('title')).toBeNull()

        fireEvent.mouseEnter(btn)
        const tooltip = screen.getByRole('tooltip')
        expect(tooltip).toHaveTextContent('Flag for review')

        fireEvent.click(btn)
        expect(onToggle).toHaveBeenCalledTimes(1)
    })

    it('renders MatchingQuestion quick pills without redundant select when <= 8 options and clears selection via pill', () => {
        const onAnswerChange = vi.fn()
        render(
            <MatchingQuestion
                group={{
                    id: 'grp-match',
                    name: 'Matching',
                    orderNumber: 1,
                    questionType: QuestionType.MATCHING_INFORMATION,
                    instructions: 'Match each statement to paragraphs A-C.',
                    imageUrl: null,
                    metadata: null,
                    questions: [
                        {
                            id: 'q14',
                            title: null,
                            questionText: 'Mention of historical context',
                            questionType: QuestionType.MATCHING_INFORMATION,
                            difficultyLevel: null,
                            skillArea: SkillArea.READING,
                            options: [
                                {
                                    key: 'A',
                                    text: 'Paragraph A',
                                    isCorrect: false,
                                },
                                {
                                    key: 'B',
                                    text: 'Paragraph B',
                                    isCorrect: false,
                                },
                                {
                                    key: 'C',
                                    text: 'Paragraph C',
                                    isCorrect: false,
                                },
                            ],
                            imageUrl: null,
                            audioUrl: null,
                            points: 1,
                            tags: null,
                            metadata: null,
                            orderNumber: 14,
                            globalNumber: 14,
                        },
                    ],
                }}
                answers={{ q14: 'C' }}
                onAnswerChange={onAnswerChange}
                registerRef={vi.fn()}
            />
        )

        expect(screen.queryByRole('combobox')).toBeNull()
        expect(screen.getAllByText('Paragraph C')).toHaveLength(2)
        const clearBtn = screen.getByRole('button', {
            name: 'Clear answer for Question 14',
        })
        fireEvent.click(clearBtn)
        expect(onAnswerChange).toHaveBeenCalledWith('q14', '')
    })

    it('renders ReviewOverviewModal with StyledTooltip in English instead of native title attributes', () => {
        const sections: EnhancedSection[] = [
            {
                id: 'sec-1',
                name: 'Reading Passage 1',
                orderNumber: 1,
                skillArea: SkillArea.READING,
                timeLimitMinutes: 20,
                instructions: null,
                parts: [
                    {
                        id: 'p1',
                        name: 'Part 1',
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
                                questionType: QuestionType.SENTENCE_COMPLETION,
                                instructions: null,
                                imageUrl: null,
                                questions: [
                                    makeSummaryQuestion('q1', 1, 'Stem 1'),
                                ],
                            },
                        ],
                    },
                ],
            },
        ]

        render(
            <ReviewOverviewModal
                isOpen
                onClose={vi.fn()}
                sections={sections}
                answers={{ q1: 'readiness potential' }}
                reviewed={new Set([1])}
                onNav={vi.fn()}
            />
        )

        const qBtn = screen.getByRole('button', {
            name: /Question 1: Answered, flagged for review/i,
        })
        expect(qBtn.getAttribute('title')).toBeNull()

        fireEvent.mouseEnter(qBtn)
        const tooltip = screen.getByRole('tooltip')
        expect(tooltip).toHaveTextContent('Question 1')
        expect(tooltip).toHaveTextContent('readiness potential')
    })

    it('renders TFNG and YNNG as serious IELTS radio groups with accessible checked states', () => {
        const onTfngChange = vi.fn()
        const onYnngChange = vi.fn()

        render(
            <div>
                <TrueFalseNotGivenQuestion
                    question={{
                        ...makeSummaryQuestion(
                            'tf1',
                            1,
                            'Libet studied EEG waves.'
                        ),
                        questionType: QuestionType.TRUE_FALSE_NOT_GIVEN,
                    }}
                    selectedValue="FALSE"
                    onChange={onTfngChange}
                    registerRef={vi.fn()}
                />
                <YesNoNotGivenQuestion
                    question={{
                        ...makeSummaryQuestion('yn1', 2, 'The author agrees.'),
                        questionType: QuestionType.YES_NO_NOT_GIVEN,
                    }}
                    selectedValue="YES"
                    onChange={onYnngChange}
                    registerRef={vi.fn()}
                />
            </div>
        )

        const falseRadio = screen.getByRole('radio', { name: 'FALSE' })
        expect(falseRadio).toHaveAttribute('aria-checked', 'true')

        const notGivenRadios = screen.getAllByRole('radio', {
            name: 'NOT GIVEN',
        })
        fireEvent.click(notGivenRadios[0])
        expect(onTfngChange).toHaveBeenCalledWith('NOT GIVEN')

        const yesRadio = screen.getByRole('radio', { name: 'YES' })
        expect(yesRadio).toHaveAttribute('aria-checked', 'true')
        fireEvent.click(screen.getByRole('radio', { name: 'NO' }))
        expect(onYnngChange).toHaveBeenCalledWith('NO')
    })

    it('renders TestHeader in English with centered IELTS timer and A-/A/A+ font scale controls', () => {
        const onPause = vi.fn()
        render(
            <TestHeader
                skillName="IELTS Reading Practice"
                timeLeft={3599}
                formattedTime="59:59"
                isLowTime={false}
                onPauseExit={onPause}
            />
        )

        expect(screen.getByText('IELTS')).toBeInTheDocument()
        expect(screen.getByRole('timer')).toHaveTextContent('59:59')

        const largeBtn = screen.getByRole('button', { name: 'Large text size' })
        fireEvent.click(largeBtn)
        expect(
            document.documentElement.style.getPropertyValue('--exam-font-scale')
        ).toBe('1.12')

        const pauseBtn = screen.getByRole('button', {
            name: 'Pause test and save progress',
        })
        expect(pauseBtn.getAttribute('title')).toBeNull()
        fireEvent.click(pauseBtn)
        expect(onPause).toHaveBeenCalledTimes(1)
    })

    it('maps renumbered single-part {{31}}..{{34}} NoteCompletionGroup placeholders to questions 1..4', () => {
        const onAnswerChange = vi.fn()
        render(
            <NoteCompletionGroup
                group={{
                    id: 'grp-note-subset',
                    name: 'Questions Group 1',
                    orderNumber: 1,
                    questionType: QuestionType.NOTE_COMPLETION,
                    instructions: 'Complete the notes below.',
                    imageUrl: null,
                    metadata: {
                        template:
                            '# Lecture\n- First {{31}}\n- Second {{32}}\n- Third {{33}}\n- Fourth {{34}}',
                    },
                    questions: [1, 2, 3, 4].map((n) => ({
                        ...makeSummaryQuestion(`q-${n}`, n, `Prompt ${n}`),
                        questionType: QuestionType.NOTE_COMPLETION,
                    })),
                }}
                answers={{}}
                onAnswerChange={onAnswerChange}
                registerRef={vi.fn()}
            />
        )

        const input1 = screen.getByRole('textbox', { name: 'Question 1' })
        const input4 = screen.getByRole('textbox', { name: 'Question 4' })
        expect(input1).toBeInTheDocument()
        expect(input4).toBeInTheDocument()

        fireEvent.change(input1, { target: { value: 'containerization' } })
        expect(onAnswerChange).toHaveBeenCalledWith('q-1', 'containerization')
    })

    it('maps renumbered single-part {{14}}..{{17}} TableCompletionGroup placeholders to questions 1..4', () => {
        const instructions = `Complete the table below.

| Year | Event |
| --- | --- |
| 1990 | Started {{14}} |
| 1995 | Expanded {{15}} |
| 2000 | Added {{16}} |
| 2005 | Reached {{17}} |`
        const parsed = parseMarkdownTableInstructions(instructions)
        expect(parsed).not.toBeNull()

        const onAnswerChange = vi.fn()
        render(
            <TableCompletionGroup
                table={parsed!}
                group={{
                    id: 'grp-table-subset',
                    name: 'Questions Group 2',
                    orderNumber: 2,
                    questionType: QuestionType.SENTENCE_COMPLETION,
                    instructions,
                    imageUrl: null,
                    metadata: null,
                    questions: [1, 2, 3, 4].map((n) =>
                        makeSummaryQuestion(`tq-${n}`, n, `Row ${n}`)
                    ),
                }}
                answers={{}}
                onAnswerChange={onAnswerChange}
                registerRef={vi.fn()}
            />
        )

        const input2 = screen.getByRole('textbox', { name: 'Question 2' })
        expect(input2).toBeInTheDocument()
        fireEvent.change(input2, { target: { value: 'network' } })
        expect(onAnswerChange).toHaveBeenCalledWith('tq-2', 'network')
    })

    it('maps renumbered single-part {{17}}..{{20}} SummaryCompletionGroup placeholders to questions 1..4', () => {
        const onAnswerChange = vi.fn()
        render(
            <SummaryCompletionGroup
                group={{
                    id: 'grp-sum-subset',
                    name: 'Summary',
                    orderNumber: 1,
                    questionType: QuestionType.SUMMARY_COMPLETION,
                    instructions: 'Complete the summary.',
                    imageUrl: null,
                    metadata: null,
                    questions: [
                        makeSummaryQuestion(
                            'sq-1',
                            1,
                            'Summary has {{17}}, {{18}}, {{19}}, and {{20}}.'
                        ),
                        makeSummaryQuestion('sq-2', 2, 'Gap 2'),
                        makeSummaryQuestion('sq-3', 3, 'Gap 3'),
                        makeSummaryQuestion('sq-4', 4, 'Gap 4'),
                    ],
                }}
                answers={{}}
                onAnswerChange={onAnswerChange}
                registerRef={vi.fn()}
            />
        )

        const input3 = screen.getByRole('textbox', { name: 'Question 3' })
        expect(input3).toBeInTheDocument()
        fireEvent.change(input3, { target: { value: 'stress' } })
        expect(onAnswerChange).toHaveBeenCalledWith('sq-3', 'stress')
    })

    it('handles partial-overlap {{6}}..{{9}} with questions 4..7 without duplicate bindings', () => {
        const noteChange = vi.fn()
        render(
            <NoteCompletionGroup
                group={{
                    id: 'grp-note-overlap',
                    name: 'Notes',
                    orderNumber: 1,
                    questionType: QuestionType.NOTE_COMPLETION,
                    instructions: 'Complete notes.',
                    imageUrl: null,
                    metadata: {
                        template: '- A {{6}}\n- B {{7}}\n- C {{8}}\n- D {{9}}',
                    },
                    questions: [4, 5, 6, 7].map((n) => ({
                        ...makeSummaryQuestion(`nq-${n}`, n, `Note ${n}`),
                        questionType: QuestionType.NOTE_COMPLETION,
                    })),
                }}
                answers={{}}
                onAnswerChange={noteChange}
                registerRef={vi.fn()}
            />
        )
        const noteInputs = [4, 5, 6, 7].map((n) =>
            screen.getByRole('textbox', { name: `Question ${n}` })
        )
        noteInputs.forEach((input, idx) => {
            fireEvent.change(input, { target: { value: `nval-${idx + 4}` } })
            expect(noteChange).toHaveBeenCalledWith(
                `nq-${idx + 4}`,
                `nval-${idx + 4}`
            )
        })

        const tableInstructions = `| Item | Detail |
| --- | --- |
| A | {{6}} |
| B | {{7}} |
| C | {{8}} |
| D | {{9}} |`
        const parsedTable = parseMarkdownTableInstructions(tableInstructions)!
        const tableChange = vi.fn()
        const { unmount } = render(
            <TableCompletionGroup
                table={parsedTable}
                group={{
                    id: 'grp-table-overlap',
                    name: 'Table',
                    orderNumber: 2,
                    questionType: QuestionType.SENTENCE_COMPLETION,
                    instructions: tableInstructions,
                    imageUrl: null,
                    metadata: null,
                    questions: [4, 5, 6, 7].map((n) =>
                        makeSummaryQuestion(`tq-${n}`, n, `Row ${n}`)
                    ),
                }}
                answers={{}}
                onAnswerChange={tableChange}
                registerRef={vi.fn()}
            />
        )
        const tableInputs = [4, 5, 6, 7].map(
            (n) => screen.getAllByRole('textbox', { name: `Question ${n}` })[1]
        )
        tableInputs.forEach((input, idx) => {
            fireEvent.change(input, { target: { value: `tval-${idx + 4}` } })
            expect(tableChange).toHaveBeenCalledWith(
                `tq-${idx + 4}`,
                `tval-${idx + 4}`
            )
        })
        unmount()

        const sumChange = vi.fn()
        const { unmount: unmountSum } = render(
            <SummaryCompletionGroup
                group={{
                    id: 'grp-sum-overlap',
                    name: 'Summary',
                    orderNumber: 3,
                    questionType: QuestionType.SUMMARY_COMPLETION,
                    instructions: 'Complete summary.',
                    imageUrl: null,
                    metadata: null,
                    questions: [
                        makeSummaryQuestion(
                            'sq-4',
                            4,
                            'One {{6}}, two {{7}}, three {{8}}, four {{9}}.'
                        ),
                        makeSummaryQuestion('sq-5', 5, 'Gap 5'),
                        makeSummaryQuestion('sq-6', 6, 'Gap 6'),
                        makeSummaryQuestion('sq-7', 7, 'Gap 7'),
                    ],
                }}
                answers={{}}
                onAnswerChange={sumChange}
                registerRef={vi.fn()}
            />
        )
        const sumInputs = [4, 5, 6, 7].map(
            (n) => screen.getAllByRole('textbox', { name: `Question ${n}` })[1]
        )
        sumInputs.forEach((input, idx) => {
            fireEvent.change(input, { target: { value: `sval-${idx + 4}` } })
            expect(sumChange).toHaveBeenCalledWith(
                `sq-${idx + 4}`,
                `sval-${idx + 4}`
            )
        })
        unmountSum()
    })
})
