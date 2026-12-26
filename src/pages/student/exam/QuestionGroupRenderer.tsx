import React from 'react'
import s from './do/ReadingTestPage.module.css'

// --- Question Components ---
import SentenceCompletionQuestion from '@/components/feature/exams/SentenceCompletionQuestion'
import TrueFalseNotGivenQuestion from '@/components/feature/exams/TrueFalseNotGivenQuestion'
import MultipleChoiceQuestion from '@/components/feature/exams/MultipleChoiceQuestion'
import MultiSelectChoiceGroup from '@/components/feature/exams/MultiSelectChoiceGroup'
import { SpeakingQuestion } from '@/components/feature/exams/SpeakingQuestion'
import { EssayQuestion } from '@/components/feature/exams/EssayQuestion'

// --- Types ---
import {
    type Question,
    type QuestionGroup,
    type TestSectionPart,
    type TestSection,
    QuestionType,
} from '@/types/test.types'
import SummaryCompletionGroup from '@/components/feature/exams/SummaryCompletionGroup'
import NoteCompletionGroup from '@/components/feature/exams/NoteCompletionGroup'
import MatchingQuestion from '@/components/feature/exams/MatchingQuestion'
import MatchingHeadingsQuestion from '@/components/feature/exams/MatchingHeadingsQuestion'
import YesNoNotGivenQuestion from '@/components/feature/exams/YesNoNotGivenQuestion'
import DiagramLabelingQuestion from '@/components/feature/exams/DiagramLabelingQuestion'
import TableCompletionGroup from '@/components/feature/exams/TableCompletionGroup'
import { parseMarkdownTableInstructions } from '@/components/feature/exams/tableCompletionParser'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// Enhanced Types
export interface EnhancedQuestion extends Question {
    globalNumber: number
}

export interface EnhancedQuestionGroup
    extends Omit<QuestionGroup, 'questions'> {
    questions: EnhancedQuestion[]
}

export interface EnhancedPart extends Omit<TestSectionPart, 'questionGroups'> {
    questionGroups: EnhancedQuestionGroup[]
}

export interface EnhancedSection extends Omit<TestSection, 'parts'> {
    parts: EnhancedPart[]
}

// ============================================
// UNIVERSAL QUESTION RENDERER
// ============================================
interface UniversalQuestionRendererProps {
    group: EnhancedQuestionGroup
    answers: { [key: string]: any }
    onAnswerChange: (id: string, val: any) => void
    registerRef: (id: string, el: HTMLElement | null) => void
    attemptId: string
    onUploadSpeaking?: (qid: string, blob: Blob, dur: number) => Promise<void>
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

export const UniversalQuestionRenderer =
    React.memo<UniversalQuestionRendererProps>(
        ({
            group,
            answers,
            onAnswerChange,
            registerRef,
            onUploadSpeaking,
            reviewed,
            onToggleReview,
        }) => {
            if (!group.questions.length) return null

            const groupType: QuestionType = group.questionType

            if (groupType === QuestionType.NOTE_COMPLETION) {
                return (
                    <NoteCompletionGroup
                        key={group.id}
                        group={group}
                        answers={answers}
                        onAnswerChange={onAnswerChange}
                        registerRef={registerRef}
                        reviewed={reviewed}
                        onToggleReview={onToggleReview}
                    />
                )
            }

            if (groupType === QuestionType.SUMMARY_COMPLETION) {
                if (
                    typeof group.metadata?.template === 'string' &&
                    group.metadata.template.trim()
                ) {
                    return (
                        <NoteCompletionGroup
                            key={group.id}
                            group={group}
                            answers={answers}
                            onAnswerChange={onAnswerChange}
                            registerRef={registerRef}
                            reviewed={reviewed}
                            onToggleReview={onToggleReview}
                        />
                    )
                }
                return (
                    <SummaryCompletionGroup
                        key={group.id}
                        group={group}
                        answers={answers}
                        onAnswerChange={onAnswerChange}
                        registerRef={registerRef}
                        reviewed={reviewed}
                        onToggleReview={onToggleReview}
                    />
                )
            }

            if (
                groupType === QuestionType.MATCHING_INFORMATION ||
                groupType === QuestionType.MATCHING_FEATURES
            ) {
                return (
                    <MatchingQuestion
                        key={group.id}
                        group={group}
                        answers={answers}
                        onAnswerChange={onAnswerChange}
                        registerRef={registerRef}
                        reviewed={reviewed}
                        onToggleReview={onToggleReview}
                    />
                )
            }

            if (groupType === QuestionType.MATCHING_HEADINGS) {
                return (
                    <MatchingHeadingsQuestion
                        key={group.id}
                        group={group}
                        answers={answers}
                        onAnswerChange={onAnswerChange}
                        registerRef={registerRef}
                    />
                )
            }

            if (groupType === QuestionType.DIAGRAM_LABELING) {
                return (
                    <DiagramLabelingQuestion
                        key={group.id}
                        group={group}
                        answers={answers}
                        onAnswerChange={onAnswerChange}
                        registerRef={registerRef}
                        reviewed={reviewed}
                        onToggleReview={onToggleReview}
                    />
                )
            }

            if (
                groupType === QuestionType.MULTIPLE_CHOICE &&
                group.questions.length === 2
            ) {
                const [firstQ, secondQ] = group.questions
                const opts1 = firstQ.options ?? []
                const opts2 = secondQ.options ?? []
                const hasIdenticalOptions =
                    opts1.length >= 4 &&
                    opts1.length === opts2.length &&
                    opts1.every(
                        (opt, idx) =>
                            (opt.key || String.fromCharCode(65 + idx)) ===
                            (opts2[idx]?.key || String.fromCharCode(65 + idx))
                    )
                const isChooseTwoPrompt =
                    Boolean(group.metadata?.allow_multiple) ||
                    /choose\s+two/i.test(group.instructions || '') ||
                    /\((?:first|second)\s+choice/i.test(
                        firstQ.questionText || ''
                    ) ||
                    /which\s+two/i.test(firstQ.questionText || '')

                if (hasIdenticalOptions && isChooseTwoPrompt) {
                    return (
                        <MultiSelectChoiceGroup
                            key={group.id}
                            questions={[firstQ, secondQ]}
                            answers={answers}
                            onAnswerChange={onAnswerChange}
                            registerRef={registerRef}
                            reviewed={reviewed}
                            onToggleReview={onToggleReview}
                        />
                    )
                }
            }
            return (
                <>
                    {group.questions.map((q) => {
                        const commonProps = {
                            question: { ...q, number: q.globalNumber } as any,
                            registerRef: registerRef,
                            isReviewed: reviewed?.has(q.globalNumber),
                            onToggleReview: onToggleReview
                                ? () => onToggleReview(q.globalNumber)
                                : undefined,
                        }

                        switch (q.questionType) {
                            case QuestionType.TRUE_FALSE_NOT_GIVEN:
                                return (
                                    <TrueFalseNotGivenQuestion
                                        key={q.id}
                                        {...commonProps}
                                        selectedValue={answers[q.id] || null}
                                        onChange={(v) =>
                                            onAnswerChange(q.id, v)
                                        }
                                    />
                                )

                            case QuestionType.YES_NO_NOT_GIVEN:
                                return (
                                    <YesNoNotGivenQuestion
                                        key={q.id}
                                        {...commonProps}
                                        selectedValue={answers[q.id] || null}
                                        onChange={(v) =>
                                            onAnswerChange(q.id, v)
                                        }
                                    />
                                )

                            case QuestionType.MULTIPLE_CHOICE:
                                return (
                                    <MultipleChoiceQuestion
                                        key={q.id}
                                        {...commonProps}
                                        selectedValue={
                                            answers[q.id]
                                                ? String(answers[q.id])
                                                : null
                                        }
                                        onChange={(v) =>
                                            onAnswerChange(q.id, v)
                                        }
                                    />
                                )

                            case QuestionType.SHORT_ANSWER:
                            case QuestionType.SENTENCE_COMPLETION:
                                return (
                                    <SentenceCompletionQuestion
                                        key={q.id}
                                        {...commonProps}
                                        value={answers[q.id] || ''}
                                        onChange={(v) =>
                                            onAnswerChange(q.id, v)
                                        }
                                    />
                                )

                            case QuestionType.WRITING_TASK_1:
                            case QuestionType.WRITING_TASK_2:
                                return (
                                    <EssayQuestion
                                        key={q.id}
                                        questionId={q.id}
                                        questionNumber={q.globalNumber}
                                        questionText={q.questionText || ''}
                                        value={answers[q.id] || ''}
                                        onChange={(v: any) =>
                                            onAnswerChange(q.id, v)
                                        }
                                        registerRef={registerRef}
                                    />
                                )

                            case QuestionType.SPEAKING_PART_1:
                            case QuestionType.SPEAKING_PART_2:
                            case QuestionType.SPEAKING_PART_3:
                                return (
                                    <SpeakingQuestion
                                        key={q.id}
                                        questionId={q.id}
                                        globalNumber={q.globalNumber}
                                        questionText={q.questionText || ''}
                                        registerRef={registerRef}
                                        onUpload={onUploadSpeaking}
                                    />
                                )

                            default:
                                return (
                                    <div
                                        key={q.id}
                                        className={s.unsupportedQuestion}
                                    >
                                        Type {q.questionType} not supported
                                    </div>
                                )
                        }
                    })}
                </>
            )
        }
    )

UniversalQuestionRenderer.displayName = 'UniversalQuestionRenderer'

// ============================================
// QUESTION GROUP RENDERER
// ============================================
interface QuestionGroupRendererProps {
    section: EnhancedSection
    answers: { [key: string]: any }
    onAnswerChange: (id: string, val: any) => void
    registerRef: (id: string, el: HTMLElement | null) => void
    attemptId: string
    hidePartAudio?: boolean
    partIndex?: number
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

export const QuestionGroupRenderer = React.memo<QuestionGroupRendererProps>(
    ({
        section,
        answers,
        onAnswerChange,
        registerRef,
        attemptId,
        hidePartAudio = false,
        partIndex,
        reviewed,
        onToggleReview,
    }) => {
        const partsToRender =
            partIndex !== undefined && section.parts[partIndex]
                ? [section.parts[partIndex]]
                : section.parts

        return (
            <div className={s.questionContainer}>
                <div className={s.questionScrollArea}>
                    {partsToRender.map((part) => (
                        <React.Fragment key={part.id}>
                            {/* Part Instructions */}
                            {part.instructions && (
                                <div className={s.partInstructions}>
                                    {part.instructions}
                                </div>
                            )}

                            {/* Part Audio - only show if not hidden */}
                            {!hidePartAudio && part.audioUrl && (
                                <audio
                                    src={part.audioUrl}
                                    controls
                                    className={s.partAudio}
                                />
                            )}

                            {/* Part Image */}
                            {part.imageUrl && (
                                <img
                                    src={part.imageUrl}
                                    alt="Visual"
                                    className={s.partImage}
                                />
                            )}

                            {/* Question Groups */}
                            {part.questionGroups.map((group) => {
                                const parsedTable =
                                    parseMarkdownTableInstructions(
                                        group.instructions
                                    )
                                const displayedInstructions = parsedTable
                                    ? parsedTable.proseInstructions
                                    : group.instructions

                                return (
                                    <div
                                        key={group.id}
                                        className={s.questionGroupBlock}
                                    >
                                        {/* Group Instructions */}
                                        {displayedInstructions && (
                                            <div
                                                className={
                                                    group.questionType ===
                                                        QuestionType.SUMMARY_COMPLETION ||
                                                    group.questionType ===
                                                        QuestionType.NOTE_COMPLETION
                                                        ? s.summaryInstruction
                                                        : s.questionInstruction
                                                }
                                            >
                                                <ReactMarkdown
                                                    remarkPlugins={[remarkGfm]}
                                                >
                                                    {displayedInstructions}
                                                </ReactMarkdown>
                                            </div>
                                        )}

                                        {/* Group Image (DiagramLabelingQuestion owns its zoomable split map view) */}
                                        {group.imageUrl &&
                                            group.questionType !==
                                                QuestionType.DIAGRAM_LABELING && (
                                                <img
                                                    src={group.imageUrl}
                                                    alt="Group visual"
                                                    className={s.groupImage}
                                                />
                                            )}

                                        {/* Questions */}
                                        {parsedTable ? (
                                            <TableCompletionGroup
                                                table={parsedTable}
                                                group={group}
                                                answers={answers}
                                                onAnswerChange={onAnswerChange}
                                                registerRef={registerRef}
                                                reviewed={reviewed}
                                                onToggleReview={onToggleReview}
                                            />
                                        ) : (
                                            <UniversalQuestionRenderer
                                                group={group}
                                                answers={answers}
                                                onAnswerChange={onAnswerChange}
                                                registerRef={registerRef}
                                                attemptId={attemptId}
                                                reviewed={reviewed}
                                                onToggleReview={onToggleReview}
                                            />
                                        )}
                                    </div>
                                )
                            })}
                        </React.Fragment>
                    ))}
                </div>
            </div>
        )
    }
)

QuestionGroupRenderer.displayName = 'QuestionGroupRenderer'
