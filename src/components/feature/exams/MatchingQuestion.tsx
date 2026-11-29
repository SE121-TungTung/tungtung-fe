import { useMemo } from 'react'
import type {
    Question,
    QuestionGroup,
    QuestionOption,
} from '@/types/test.types'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { FlagReviewButton } from './shared/FlagReviewButton'
import s from './MatchingQuestion.module.css'

type AnswerMap = Record<string, string | undefined>

export type EnhancedMatchingQuestion = Question & { globalNumber: number }

interface MatchingQuestionProps {
    group: Omit<QuestionGroup, 'questions'> & {
        questions: EnhancedMatchingQuestion[]
    }
    answers: AnswerMap
    onAnswerChange: (questionId: string, value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

function getOptionKey(option: QuestionOption, idx: number): string {
    return (option.key || String.fromCharCode(65 + idx)).trim()
}

export default function MatchingQuestion({
    group,
    answers,
    onAnswerChange,
    registerRef,
    reviewed,
    onToggleReview,
}: MatchingQuestionProps) {
    const optionsBank = useMemo<QuestionOption[]>(() => {
        const metaOpts = group.metadata?.options
        if (Array.isArray(metaOpts) && metaOpts.length > 0) {
            return metaOpts.map((o) => ({
                key: o.key,
                text: o.text,
                isCorrect: false,
            }))
        }

        const firstQOpts = group.questions[0]?.options
        if (Array.isArray(firstQOpts) && firstQOpts.length > 0) {
            return firstQOpts
        }

        const instr = group.instructions || ''
        const match = instr.match(/([A-Z])[\u2013\u2014-]([A-Z])/i)
        if (match) {
            const startChar = match[1].toUpperCase().charCodeAt(0)
            const endChar = match[2].toUpperCase().charCodeAt(0)
            const generated: QuestionOption[] = []
            for (let c = startChar; c <= endChar; c++) {
                const letter = String.fromCharCode(c)
                generated.push({
                    key: letter,
                    text: `Paragraph ${letter}`,
                    isCorrect: false,
                })
            }
            return generated
        }

        return []
    }, [group.instructions, group.metadata?.options, group.questions])

    const optionTextByKey = useMemo(() => {
        const map = new Map<string, string>()
        optionsBank.forEach((opt, idx) => {
            const key = getOptionKey(opt, idx).toUpperCase()
            map.set(key, opt.text)
        })
        return map
    }, [optionsBank])

    if (optionsBank.length === 0) {
        return (
            <div className={s.emptyNotice}>
                No options available for this matching question group.
            </div>
        )
    }

    const showQuickPills = optionsBank.length <= 8

    return (
        <div className={s.container}>
            {/* Shared Option Bank (displayed ONCE at top) */}
            <div className={s.optionsBankCard}>
                <h4 className={s.optionsBankTitle}>Options</h4>
                <ul className={s.optionsList}>
                    {optionsBank.map((option, idx) => {
                        const optKey = getOptionKey(option, idx)
                        return (
                            <li
                                key={optKey || `opt-${idx}`}
                                className={s.optionItem}
                            >
                                <span className={s.optionLabel}>{optKey}</span>
                                <span className={s.optionText}>
                                    {option.text}
                                </span>
                            </li>
                        )
                    })}
                </ul>
            </div>

            {/* Compact Matching Rows */}
            <div className={s.matchingList}>
                {group.questions.map((question, qIdx) => {
                    const qNum =
                        question.globalNumber ??
                        question.orderNumber ??
                        qIdx + 1
                    const selectedKey = (
                        answers[question.id] || ''
                    ).toUpperCase()
                    const selectedDesc = selectedKey
                        ? optionTextByKey.get(selectedKey)
                        : undefined
                    const isFlagged = Boolean(reviewed?.has(qNum))

                    return (
                        <div
                            key={question.id}
                            className={`${s.matchItem} ${
                                selectedKey ? s.matchItemAnswered : ''
                            }`}
                            ref={(el) => registerRef(question.id, el)}
                        >
                            <div className={s.matchRowTop}>
                                <div className={s.matchLabel}>
                                    <span className={s.qNumBadge}>{qNum}</span>
                                    <span className={s.matchStem}>
                                        {question.questionText}
                                    </span>
                                </div>

                                <div className={s.matchControls}>
                                    {showQuickPills ? (
                                        <div
                                            className={s.pillGroup}
                                            role="group"
                                            aria-label={`Select answer for Question ${qNum}`}
                                        >
                                            {optionsBank.map((option, oIdx) => {
                                                const key = getOptionKey(
                                                    option,
                                                    oIdx
                                                ).toUpperCase()
                                                const active =
                                                    selectedKey === key
                                                return (
                                                    <StyledTooltip
                                                        key={key}
                                                        content={option.text}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                onAnswerChange(
                                                                    question.id,
                                                                    active
                                                                        ? ''
                                                                        : key
                                                                )
                                                            }
                                                            className={`${s.letterPill} ${
                                                                active
                                                                    ? s.letterPillActive
                                                                    : ''
                                                            }`}
                                                            aria-label={`Select ${key}: ${option.text}`}
                                                            aria-pressed={
                                                                active
                                                            }
                                                        >
                                                            {key}
                                                        </button>
                                                    </StyledTooltip>
                                                )
                                            })}
                                        </div>
                                    ) : (
                                        <select
                                            id={`match-${question.id}`}
                                            className={s.selectAnswer}
                                            value={selectedKey}
                                            onChange={(e) =>
                                                onAnswerChange(
                                                    question.id,
                                                    e.target.value
                                                )
                                            }
                                            aria-label={`Answer for Question ${qNum}`}
                                        >
                                            <option value="">Select...</option>
                                            {optionsBank.map((option, idx) => {
                                                const optKey = getOptionKey(
                                                    option,
                                                    idx
                                                ).toUpperCase()
                                                return (
                                                    <option
                                                        key={
                                                            optKey ||
                                                            `opt-${idx}`
                                                        }
                                                        value={optKey}
                                                    >
                                                        {optKey}
                                                    </option>
                                                )
                                            })}
                                        </select>
                                    )}

                                    {onToggleReview && (
                                        <FlagReviewButton
                                            isReviewed={isFlagged}
                                            onToggle={() =>
                                                onToggleReview(qNum)
                                            }
                                        />
                                    )}
                                </div>
                            </div>

                            {selectedDesc && (
                                <div className={s.selectedPreview}>
                                    <span className={s.selectedPreviewKey}>
                                        {selectedKey}
                                    </span>
                                    <span className={s.selectedPreviewText}>
                                        {selectedDesc}
                                    </span>
                                    <StyledTooltip content="Clear selection">
                                        <button
                                            type="button"
                                            className={s.clearSelectionBtn}
                                            onClick={() =>
                                                onAnswerChange(question.id, '')
                                            }
                                            aria-label={`Clear answer for Question ${qNum}`}
                                        >
                                            <svg
                                                width="12"
                                                height="12"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden="true"
                                            >
                                                <line
                                                    x1="18"
                                                    y1="6"
                                                    x2="6"
                                                    y2="18"
                                                />
                                                <line
                                                    x1="6"
                                                    y1="6"
                                                    x2="18"
                                                    y2="18"
                                                />
                                            </svg>
                                        </button>
                                    </StyledTooltip>
                                </div>
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
