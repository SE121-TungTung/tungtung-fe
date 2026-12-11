import React, { useEffect, useId } from 'react'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import type { BatchSubmitSpeakingResponse } from '@/types/test.types'
import s from './SpeakingResultModal.module.css'

interface SpeakingResultsModalProps {
    results: BatchSubmitSpeakingResponse
    onClose: () => void
}

export const SpeakingResultsModal: React.FC<SpeakingResultsModalProps> = ({
    results,
    onClose,
}) => {
    const titleId = useId()
    const { aiOverallScores, aiTotalPoints, maxTotalPoints } = results

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose()
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [onClose])

    const percentage =
        maxTotalPoints > 0
            ? Math.round(((aiTotalPoints || 0) / maxTotalPoints) * 100)
            : 0

    const getBandToneClass = (band?: number) => {
        if (!band) return s.bandNeutral
        if (band >= 7) return s.bandHigh
        if (band >= 5.5) return s.bandMid
        return s.bandLow
    }

    return (
        <div
            className={s.modalOverlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={onClose}
        >
            <div
                className={s.modalContainer}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className={s.modalHeader}>
                    <div className={s.modalTitleGroup}>
                        <span className={s.modalTag}>AI Assessment</span>
                        <h2 id={titleId}>Speaking Test Results</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className={s.closeButton}
                        aria-label="Close results modal"
                    >
                        <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                {/* Overall Band Score */}
                <div className={s.overallSection}>
                    <div className={s.bandScoreCard}>
                        <div
                            className={`${s.bandScore} ${getBandToneClass(
                                aiOverallScores?.overallBand
                            )}`}
                        >
                            {aiOverallScores?.overallBand?.toFixed(1) || 'N/A'}
                        </div>
                        <div className={s.bandLabel}>Overall Band</div>
                    </div>

                    <div className={s.pointsCard}>
                        <div className={s.points}>
                            {aiTotalPoints?.toFixed(1) ?? '0.0'} /{' '}
                            {maxTotalPoints}
                        </div>
                        <div className={s.pointsLabel}>
                            Points ({percentage}%)
                        </div>
                    </div>
                </div>

                {/* IELTS Criteria Breakdown */}
                {aiOverallScores && (
                    <div className={s.criteriaSection}>
                        <h3>IELTS Criteria Breakdown</h3>
                        <div className={s.criteriaGrid}>
                            <CriteriaCard
                                title="Fluency & Coherence"
                                score={aiOverallScores.fluencyCoherence}
                                icon={
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                    </svg>
                                }
                            />
                            <CriteriaCard
                                title="Lexical Resource"
                                score={aiOverallScores.lexicalResource}
                                icon={
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                                    </svg>
                                }
                            />
                            <CriteriaCard
                                title="Grammatical Range"
                                score={aiOverallScores.grammaticalRange}
                                icon={
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <polyline points="4 7 4 4 20 4 20 7" />
                                        <line x1="9" y1="20" x2="15" y2="20" />
                                        <line x1="12" y1="4" x2="12" y2="20" />
                                    </svg>
                                }
                            />
                            <CriteriaCard
                                title="Pronunciation"
                                score={aiOverallScores.pronunciation}
                                icon={
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                        <line x1="12" y1="19" x2="12" y2="23" />
                                        <line x1="8" y1="23" x2="16" y2="23" />
                                    </svg>
                                }
                            />
                        </div>
                    </div>
                )}

                {/* Part Breakdown */}
                {aiOverallScores && (
                    <div className={s.partsSection}>
                        <h3>Performance by Part</h3>
                        <div className={s.partsGrid}>
                            {aiOverallScores.part1AvgBand && (
                                <PartCard
                                    part="Part 1"
                                    score={aiOverallScores.part1AvgBand}
                                    description="Introduction & Interview"
                                />
                            )}
                            {aiOverallScores.part2AvgBand && (
                                <PartCard
                                    part="Part 2"
                                    score={aiOverallScores.part2AvgBand}
                                    description="Long Turn (Cue Card)"
                                />
                            )}
                            {aiOverallScores.part3AvgBand && (
                                <PartCard
                                    part="Part 3"
                                    score={aiOverallScores.part3AvgBand}
                                    description="Discussion"
                                />
                            )}
                        </div>
                    </div>
                )}

                {/* Question Results Summary */}
                <div className={s.summarySection}>
                    <h3>Processing Summary</h3>
                    <div className={s.summaryStats}>
                        <div className={s.stat}>
                            <span className={s.statValue}>
                                {results.totalQuestions}
                            </span>
                            <span className={s.statLabel}>Total Questions</span>
                        </div>
                        <div className={s.stat}>
                            <span
                                className={`${s.statValue} ${s.statValueSuccess}`}
                            >
                                {results.processedCount}
                            </span>
                            <span className={s.statLabel}>Processed</span>
                        </div>
                        {results.failedCount > 0 && (
                            <div className={s.stat}>
                                <span
                                    className={`${s.statValue} ${s.statValueDanger}`}
                                >
                                    {results.failedCount}
                                </span>
                                <span className={s.statLabel}>Failed</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Teacher Review Notice */}
                {results.requiresTeacherReview && (
                    <div className={s.noticeBox}>
                        <span className={s.noticeIcon} aria-hidden="true">
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="16" x2="12" y2="12" />
                                <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                        </span>
                        <div>
                            <strong>AI Preliminary Assessment</strong>
                            <p>
                                These scores are AI-generated suggestions. Your
                                final scores will be determined by your teacher
                                after manual review.
                            </p>
                        </div>
                    </div>
                )}

                {/* Actions */}
                <div className={s.modalActions}>
                    <ButtonPrimary onClick={onClose} size="lg">
                        Continue
                    </ButtonPrimary>
                </div>
            </div>
        </div>
    )
}

// ============================================
// HELPER COMPONENTS
// ============================================
const CriteriaCard: React.FC<{
    title: string
    score?: number
    icon: React.ReactNode
}> = ({ title, score, icon }) => (
    <div className={s.criteriaCard}>
        <div className={s.criteriaIcon}>{icon}</div>
        <div className={s.criteriaTitle}>{title}</div>
        <div className={s.criteriaScore}>{score?.toFixed(1) || 'N/A'}</div>
    </div>
)

const PartCard: React.FC<{
    part: string
    score: number
    description: string
}> = ({ part, score, description }) => (
    <div className={s.partCard}>
        <div className={s.partName}>{part}</div>
        <div className={s.partScore}>{score.toFixed(1)}</div>
        <div className={s.partDescription}>{description}</div>
    </div>
)
