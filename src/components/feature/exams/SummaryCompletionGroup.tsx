import React, { useMemo, useRef, useState } from 'react'
import type {
    Question,
    QuestionGroup,
    QuestionOption,
} from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'
import { parseSummaryGapTemplate } from './summaryGapParser'
import s from './SummaryCompletionGroup.module.css'

type AnswerMap = Record<string, string | undefined>

export type EnhancedSummaryQuestion = Question & { globalNumber: number }

interface SummaryCompletionGroupProps {
    group: Omit<QuestionGroup, 'questions'> & {
        questions: EnhancedSummaryQuestion[]
    }
    answers: AnswerMap
    onAnswerChange: (questionId: string, value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

function cleanDisplayQuestionText(text: string | null | undefined): string {
    if (!text) return ''
    return text.replace(/(?:\[|\]|_)*_{2,}(?:\[|\]|_)*/g, '______')
}

export default function SummaryCompletionGroup({
    group,
    answers,
    onAnswerChange,
    registerRef,
    reviewed,
    onToggleReview,
}: SummaryCompletionGroupProps) {
    const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map())
    const [activeQuestionId, setActiveQuestionId] = useState<string | null>(
        null
    )

    const parsedTemplate = useMemo(
        () => parseSummaryGapTemplate(group.questions),
        [group.questions]
    )

    const wordBankOptions = useMemo<QuestionOption[]>(() => {
        const metaOpts = group.metadata?.options
        if (Array.isArray(metaOpts) && metaOpts.length > 0) {
            return metaOpts.map((opt, idx) => ({
                key: String(opt?.key ?? String.fromCharCode(65 + idx)),
                text: String(opt?.text ?? ''),
                isCorrect: false,
            }))
        }
        const firstOpts = group.questions[0]?.options
        if (Array.isArray(firstOpts) && firstOpts.length > 0) {
            return firstOpts
        }
        return []
    }, [group.metadata?.options, group.questions])

    const handleWordBankPick = (word: string) => {
        const target =
            group.questions.find((q) => q.id === activeQuestionId) ??
            group.questions.find((q) => !(answers[q.id] || '').trim()) ??
            group.questions[0]
        if (!target) return

        onAnswerChange(target.id, word)
        const nextIdx = group.questions.findIndex((q) => q.id === target.id) + 1
        const nextQ = group.questions[nextIdx]
        if (nextQ) {
            setActiveQuestionId(nextQ.id)
            inputRefs.current.get(nextQ.id)?.focus()
        }
    }

    const handleInputKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        questionIndex: number
    ) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        const nextQ = group.questions[questionIndex + 1]
        if (nextQ) {
            setActiveQuestionId(nextQ.id)
            inputRefs.current.get(nextQ.id)?.focus()
        }
    }

    if (parsedTemplate.hasInlineGaps) {
        return (
            <div className={s.summaryContainer}>
                {wordBankOptions.length > 0 && (
                    <div className={s.wordBankCard}>
                        <div className={s.wordBankHeader}>
                            Word Bank — click a word to fill
                        </div>
                        <div className={s.wordBankList}>
                            {wordBankOptions.map((opt, idx) => {
                                const displayWord = opt.text || opt.key
                                return (
                                    <button
                                        key={`${opt.key}-${idx}`}
                                        type="button"
                                        className={s.wordChip}
                                        onClick={() =>
                                            handleWordBankPick(displayWord)
                                        }
                                    >
                                        {opt.key && opt.text && (
                                            <span className={s.wordChipKey}>
                                                {opt.key}
                                            </span>
                                        )}
                                        <span>{displayWord}</span>
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                )}

                <div className={s.summarySheet}>
                    <div className={s.summaryProse}>
                        {parsedTemplate.segments.map((seg, idx) => {
                            if (seg.kind === 'text') {
                                return (
                                    <span key={`txt-${idx}`}>{seg.value}</span>
                                )
                            }

                            const q = group.questions[seg.questionIndex]
                            if (!q) return null

                            const displayNum =
                                q.globalNumber ??
                                q.orderNumber ??
                                seg.questionIndex + 1
                            const val = answers[q.id] || ''
                            const isFilled = val.trim().length > 0

                            return (
                                <span
                                    key={`gap-${q.id}-${idx}`}
                                    ref={(el) => registerRef(q.id, el)}
                                    className={s.inlineGapWrap}
                                >
                                    <span className={s.inlineNumBadge}>
                                        {displayNum}
                                    </span>
                                    <input
                                        ref={(inputEl) => {
                                            if (inputEl) {
                                                inputRefs.current.set(
                                                    q.id,
                                                    inputEl
                                                )
                                            } else {
                                                inputRefs.current.delete(q.id)
                                            }
                                        }}
                                        type="text"
                                        value={val}
                                        onFocus={() =>
                                            setActiveQuestionId(q.id)
                                        }
                                        onChange={(e) =>
                                            onAnswerChange(q.id, e.target.value)
                                        }
                                        onKeyDown={(e) =>
                                            handleInputKeyDown(
                                                e,
                                                seg.questionIndex
                                            )
                                        }
                                        placeholder="Type answer..."
                                        aria-label={`Question ${displayNum}`}
                                        autoComplete="off"
                                        spellCheck={false}
                                        className={`${s.inlineGapInput} ${
                                            isFilled ? s.inlineGapFilled : ''
                                        }`}
                                    />
                                </span>
                            )
                        })}
                    </div>

                    {onToggleReview && (
                        <div className={s.flagStrip}>
                            <span className={s.flagStripLabel}>
                                Flag for review:
                            </span>
                            <div className={s.flagStripItems}>
                                {group.questions.map((q, idx) => {
                                    const displayNum =
                                        q.globalNumber ??
                                        q.orderNumber ??
                                        idx + 1
                                    return (
                                        <div
                                            key={`flag-${q.id}`}
                                            className={s.flagChipItem}
                                        >
                                            <span className={s.flagChipNum}>
                                                Q{displayNum}
                                            </span>
                                            <FlagReviewButton
                                                isReviewed={Boolean(
                                                    reviewed?.has(displayNum)
                                                )}
                                                onToggle={() =>
                                                    onToggleReview(displayNum)
                                                }
                                            />
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div className={s.summaryContainer}>
            <div className={s.answerFields}>
                {group.questions.map((q, idx) => {
                    const displayNum =
                        q.globalNumber ?? q.orderNumber ?? idx + 1
                    const stem = cleanDisplayQuestionText(q.questionText)
                    return (
                        <div
                            key={q.id}
                            className={s.answerItem}
                            ref={(el) => registerRef(q.id, el)}
                        >
                            <label
                                htmlFor={`summary-${q.id}`}
                                className={s.answerLabel}
                            >
                                <strong>{displayNum}.</strong>
                                {stem ? ` ${stem}` : ''}
                            </label>
                            <input
                                id={`summary-${q.id}`}
                                type="text"
                                className={s.inputField}
                                value={answers[q.id] || ''}
                                onChange={(e) =>
                                    onAnswerChange(q.id, e.target.value)
                                }
                                placeholder="Your answer..."
                                autoComplete="off"
                            />
                            {onToggleReview && (
                                <FlagReviewButton
                                    isReviewed={Boolean(
                                        reviewed?.has(displayNum)
                                    )}
                                    onToggle={() => onToggleReview(displayNum)}
                                />
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
