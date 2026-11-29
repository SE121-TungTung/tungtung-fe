import React, { useMemo, useState } from 'react'
import styles from './TextFooter.module.css'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import type {
    EnhancedQuestion,
    EnhancedSection,
} from '@/pages/student/exam/QuestionGroupRenderer'
import { ReviewOverviewModal } from './ReviewOverviewModal'

interface PartSummary {
    id: string
    name?: string
    questionGroups: { questions: EnhancedQuestion[] }[]
}

interface TestFooterProps {
    sections: EnhancedSection[]
    currentIndex: number
    onSectionChange: (index: number) => void
    currentPartIndex?: number
    onPartChange?: (index: number) => void
    currentQNum: number
    reviewed: Set<number>
    answers: Record<string, unknown>
    onNav: (qNum: number, qId?: string) => void
    onToggleReview: (qNum: number) => void
    onSubmit: () => void
    isSubmitting: boolean
    hideReviewButton?: boolean
}

function isQuestionAnswered(val: unknown): boolean {
    if (val === undefined || val === null) return false
    if (typeof val === 'string') return val.trim().length > 0
    if (Array.isArray(val)) return val.length > 0
    return Boolean(val)
}

export const TestFooter = React.memo(
    ({
        sections,
        currentIndex,
        onSectionChange,
        currentPartIndex = 0,
        onPartChange,
        currentQNum,
        reviewed,
        answers,
        onNav,
        onSubmit,
        isSubmitting,
        hideReviewButton = false,
    }: TestFooterProps) => {
        const [isReviewModalOpen, setIsReviewModalOpen] = useState(false)
        const currentSection = sections[currentIndex]
        const currentPart = currentSection?.parts[currentPartIndex]

        const currentQuestions = useMemo(() => {
            if (!currentPart) return []
            return currentPart.questionGroups.flatMap((g) => g.questions)
        }, [currentPart])

        const showPartNavigation = Boolean(
            currentSection?.parts && currentSection.parts.length > 1
        )

        const totalPartsInSection = currentSection?.parts?.length ?? 0
        const hasNextPart = Boolean(
            onPartChange && currentPartIndex < totalPartsInSection - 1
        )
        const hasNextSection = currentIndex < sections.length - 1
        const isLastStep = !hasNextPart && !hasNextSection

        const nextLabel = useMemo(() => {
            if (hasNextPart) return 'Next Part'
            if (hasNextSection) {
                const nextSec = sections[currentIndex + 1]
                const sameSkill =
                    nextSec?.skillArea &&
                    currentSection?.skillArea &&
                    nextSec.skillArea === currentSection.skillArea
                return sameSkill ? 'Next Part' : 'Next Section'
            }
            return 'Submit'
        }, [
            currentIndex,
            currentSection?.skillArea,
            hasNextPart,
            hasNextSection,
            sections,
        ])

        const handleNextStep = () => {
            if (hasNextPart && onPartChange) {
                onPartChange(currentPartIndex + 1)
                return
            }
            if (hasNextSection) {
                onSectionChange(currentIndex + 1)
            }
        }

        const getPartLabel = (part: PartSummary, index: number) => {
            const qNums =
                part.questionGroups?.flatMap(
                    (g) => g.questions?.map((q) => q.globalNumber) || []
                ) || []
            const rangeStr =
                qNums.length > 0
                    ? ` (${Math.min(...qNums)}–${Math.max(...qNums)})`
                    : ''
            const rawName = part.name || `Part ${index + 1}`
            const match = rawName.match(
                /^(Passage\s+\d+|Part\s+\d+|Section\s+\d+)/i
            )
            const baseName = match ? match[1] : rawName
            return `${baseName}${rangeStr}`
        }

        const getPartAnsweredStats = (part: PartSummary) => {
            const qs =
                part.questionGroups?.flatMap((g) => g.questions || []) || []
            const done = qs.filter((q) =>
                isQuestionAnswered(answers[q.id])
            ).length
            return { done, total: qs.length }
        }

        return (
            <footer className={styles.footer}>
                {/* Row 1: Section / Part Switcher Tabs ONLY */}
                <div className={styles.topRow}>
                    <div className={styles.passageNav}>
                        {sections.length > 1 ? (
                            sections.map(
                                (section: EnhancedSection, i: number) => (
                                    <button
                                        key={section.id}
                                        type="button"
                                        className={`${styles.passageButton} ${i === currentIndex ? styles.active : ''}`}
                                        onClick={() => onSectionChange(i)}
                                    >
                                        {section.name || `Section ${i + 1}`}
                                    </button>
                                )
                            )
                        ) : showPartNavigation && onPartChange ? (
                            <div className={styles.partNav}>
                                {currentSection.parts.map(
                                    (part: PartSummary, i: number) => {
                                        const stats = getPartAnsweredStats(part)
                                        const isActive = i === currentPartIndex
                                        return (
                                            <button
                                                key={part.id}
                                                type="button"
                                                className={`${styles.partButton} ${isActive ? styles.active : ''}`}
                                                onClick={() => onPartChange(i)}
                                            >
                                                <span>
                                                    {getPartLabel(part, i)}
                                                </span>
                                                {stats.total > 0 && (
                                                    <span
                                                        className={
                                                            styles.partCountPill
                                                        }
                                                    >
                                                        {stats.done}/
                                                        {stats.total}
                                                    </span>
                                                )}
                                            </button>
                                        )
                                    }
                                )}
                            </div>
                        ) : (
                            <span className={styles.sectionStaticLabel}>
                                {currentSection?.name || 'Section'}
                            </span>
                        )}
                    </div>

                    {sections.length > 1 &&
                        showPartNavigation &&
                        onPartChange && (
                            <div className={styles.partNavSecondary}>
                                {currentSection.parts.map(
                                    (part: PartSummary, i: number) => {
                                        const stats = getPartAnsweredStats(part)
                                        return (
                                            <button
                                                key={part.id}
                                                type="button"
                                                className={`${styles.partButton} ${i === currentPartIndex ? styles.active : ''}`}
                                                onClick={() => onPartChange(i)}
                                            >
                                                <span>
                                                    {getPartLabel(part, i)}
                                                </span>
                                                {stats.total > 0 && (
                                                    <span
                                                        className={
                                                            styles.partCountPill
                                                        }
                                                    >
                                                        {stats.done}/
                                                        {stats.total}
                                                    </span>
                                                )}
                                            </button>
                                        )
                                    }
                                )}
                            </div>
                        )}
                </div>

                {/* Row 2: Question Number Pills (left) + Bottom-Right Navigation / Submit Actions */}
                <div className={styles.bottomRow}>
                    <div className={styles.questionNav}>
                        {currentQuestions.map((q) => {
                            const answered = isQuestionAnswered(answers[q.id])
                            const isCurrent = q.globalNumber === currentQNum
                            const isFlagged = reviewed.has(q.globalNumber)
                            return (
                                <button
                                    key={q.id}
                                    type="button"
                                    className={`
                                        ${styles.navButton}
                                        ${isCurrent ? styles.current : ''}
                                        ${answered ? styles.answered : ''}
                                        ${isFlagged ? styles.reviewed : ''}
                                    `}
                                    onClick={() => onNav(q.globalNumber, q.id)}
                                    aria-label={`Question ${q.globalNumber}`}
                                >
                                    {q.globalNumber}
                                </button>
                            )
                        })}
                    </div>

                    <div className={styles.footerActions}>
                        {!hideReviewButton && (
                            <StyledTooltip content="Review answered and unanswered questions">
                                <ButtonGhost
                                    size="sm"
                                    onClick={() => setIsReviewModalOpen(true)}
                                >
                                    Review
                                </ButtonGhost>
                            </StyledTooltip>
                        )}

                        {isLastStep ? (
                            <ButtonPrimary
                                size="md"
                                tone="danger"
                                onClick={onSubmit}
                                loading={isSubmitting}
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
                                Submit
                            </ButtonPrimary>
                        ) : (
                            <ButtonPrimary
                                size="md"
                                tone="brand"
                                onClick={handleNextStep}
                                rightIcon={
                                    <svg
                                        width="15"
                                        height="15"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <line x1="5" y1="12" x2="19" y2="12" />
                                        <polyline points="12 5 19 12 12 19" />
                                    </svg>
                                }
                            >
                                {nextLabel}
                            </ButtonPrimary>
                        )}
                    </div>
                </div>

                {/* Review Overview Modal */}
                <ReviewOverviewModal
                    isOpen={isReviewModalOpen}
                    onClose={() => setIsReviewModalOpen(false)}
                    sections={sections}
                    answers={answers}
                    reviewed={reviewed}
                    onNav={onNav}
                    onSubmit={onSubmit}
                    isLastStep={isLastStep}
                />
            </footer>
        )
    }
)
