import React from 'react'
import { Modal } from '@/components/core/Modal'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import type { EnhancedSection } from '@/pages/student/exam/QuestionGroupRenderer'
import s from './ReviewOverviewModal.module.css'

interface ReviewOverviewModalProps {
    isOpen: boolean
    onClose: () => void
    sections: EnhancedSection[]
    answers: Record<string, unknown>
    reviewed: Set<number>
    onNav: (qNum: number, qId: string) => void
    onSubmit?: () => void
    isLastStep?: boolean
}

export const ReviewOverviewModal: React.FC<ReviewOverviewModalProps> = ({
    isOpen,
    onClose,
    sections,
    answers,
    reviewed,
    onNav,
    onSubmit,
    isLastStep = true,
}) => {
    const allQuestions = sections.flatMap((section) =>
        section.parts.flatMap((part) =>
            part.questionGroups.flatMap((group) =>
                group.questions.map((q) => {
                    const ans = answers[q.id]
                    const isAnswered =
                        ans !== undefined &&
                        ans !== null &&
                        String(ans).trim() !== ''
                    const isFlagged = reviewed.has(q.globalNumber)
                    return {
                        id: q.id,
                        number: q.globalNumber,
                        isAnswered,
                        isFlagged,
                        answerValue: isAnswered ? String(ans).trim() : null,
                    }
                })
            )
        )
    )

    const total = allQuestions.length
    const answeredCount = allQuestions.filter((q) => q.isAnswered).length
    const unansweredCount = total - answeredCount
    const flaggedCount = allQuestions.filter((q) => q.isFlagged).length

    const handleJumpToQuestion = (qNum: number, qId: string) => {
        onNav(qNum, qId)
        onClose()
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Test Overview & Question Review"
            footer={
                <div className={s.footerContainer}>
                    <ButtonGhost
                        type="button"
                        mode="light"
                        size="md"
                        onClick={onClose}
                        leftIcon={
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <line x1="19" y1="12" x2="5" y2="12" />
                                <polyline points="12 19 5 12 12 5" />
                            </svg>
                        }
                    >
                        Return to test
                    </ButtonGhost>
                    {onSubmit && (
                        <ButtonPrimary
                            size="md"
                            tone={isLastStep ? 'brand' : 'danger'}
                            onClick={() => {
                                onClose()
                                onSubmit()
                            }}
                            rightIcon={
                                <svg
                                    width="15"
                                    height="15"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                            }
                        >
                            {isLastStep ? 'Submit' : 'Submit early'}
                        </ButtonPrimary>
                    )}
                </div>
            }
        >
            <div className={s.container}>
                {/* Stats Summary Bar */}
                <div className={s.statsBar}>
                    <div className={s.statItem}>
                        <span className={s.statLabel}>Total:</span>
                        <span className={s.statValue}>{total}</span>
                    </div>
                    <div className={`${s.statItem} ${s.answered}`}>
                        <span className={s.indicatorDot} />
                        <span className={s.statLabel}>Answered:</span>
                        <span className={s.statValue}>{answeredCount}</span>
                    </div>
                    <div className={`${s.statItem} ${s.unanswered}`}>
                        <span className={s.indicatorDot} />
                        <span className={s.statLabel}>Unanswered:</span>
                        <span className={s.statValue}>{unansweredCount}</span>
                    </div>
                    <div className={`${s.statItem} ${s.flagged}`}>
                        <span className={s.indicatorDot} />
                        <span className={s.statLabel}>Flagged:</span>
                        <span className={s.statValue}>{flaggedCount}</span>
                    </div>
                </div>

                <div className={s.guideText}>
                    Click any question number below to jump directly to it:
                </div>

                {/* Question Grid */}
                <div className={s.gridContainer}>
                    {allQuestions.map((q) => {
                        const ariaLabel = `Question ${q.number}: ${
                            q.isAnswered ? 'Answered' : 'Unanswered'
                        }${q.isFlagged ? ', flagged for review' : ''}`

                        const tooltipContent = (
                            <div className={s.tooltipContent}>
                                <div className={s.tooltipTop}>
                                    <span className={s.tooltipTitle}>
                                        Question {q.number}
                                    </span>
                                    <span className={s.tooltipStatus}>
                                        {q.isAnswered
                                            ? 'Answered'
                                            : 'Unanswered'}
                                        {q.isFlagged ? ' · Flagged' : ''}
                                    </span>
                                </div>
                                {q.answerValue && (
                                    <div className={s.tooltipAnswer}>
                                        Answer: <strong>{q.answerValue}</strong>
                                    </div>
                                )}
                            </div>
                        )

                        return (
                            <StyledTooltip key={q.id} content={tooltipContent}>
                                <button
                                    type="button"
                                    className={`
                                        ${s.questionCard}
                                        ${
                                            q.isAnswered
                                                ? s.isAnswered
                                                : s.isUnanswered
                                        }
                                        ${q.isFlagged ? s.isFlagged : ''}
                                    `}
                                    onClick={() =>
                                        handleJumpToQuestion(q.number, q.id)
                                    }
                                    aria-label={ariaLabel}
                                >
                                    <span className={s.qNum}>{q.number}</span>
                                    {q.isAnswered && (
                                        <span className={s.ansPreview}>
                                            {q.answerValue &&
                                            q.answerValue.length <= 4
                                                ? q.answerValue
                                                : '✓'}
                                        </span>
                                    )}
                                    {q.isFlagged && (
                                        <span
                                            className={s.flagMarker}
                                            aria-hidden="true"
                                        >
                                            <svg
                                                width="10"
                                                height="10"
                                                viewBox="0 0 24 24"
                                                fill="currentColor"
                                                stroke="none"
                                            >
                                                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                                            </svg>
                                        </span>
                                    )}
                                </button>
                            </StyledTooltip>
                        )
                    })}
                </div>
            </div>
        </Modal>
    )
}
