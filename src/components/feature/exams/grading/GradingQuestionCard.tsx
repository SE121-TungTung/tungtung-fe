import { useState } from 'react'
import type { QuestionType } from '@/types/test.types'
import ReactMarkdown from 'react-markdown'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { getQuestionTypeLabel } from '@/lib/test'
import s from './GradingQuestionCard.module.css'

function toNum(val: unknown): number | null {
    if (val === null || val === undefined || val === '') return null
    const num = Number(val)
    return Number.isNaN(num) ? null : num
}

interface RubricBarProps {
    label: string
    score: number
    max?: number
}

function RubricBar({ label, score, max = 9 }: RubricBarProps) {
    const safeScore = toNum(score) ?? 0
    const percentage =
        max > 0 ? Math.min(100, Math.max(0, (safeScore / max) * 100)) : 0
    return (
        <div className={s.rubricBarContainer}>
            <div className={s.rubricBarHeader}>
                <span className={s.rubricBarLabel}>{label}</span>
                <span className={s.rubricBarScore}>
                    {safeScore.toFixed(1)} / {max.toFixed(1)}
                </span>
            </div>
            <div className={s.rubricBarOuter}>
                <div
                    className={s.rubricBarInner}
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    )
}

function PronunciationWordComponent({ word }: { word: any }) {
    const [active, setActive] = useState(false)
    const isCorrect = word.is_correct
    const hasError = word.error_type

    return (
        <span
            className={`${s.pronWord} ${isCorrect ? s.pronWordCorrect : s.pronWordIncorrect}`}
            onMouseEnter={() => setActive(true)}
            onMouseLeave={() => setActive(false)}
            onClick={() => setActive(!active)}
        >
            {word.word}
            {active && (
                <span className={s.pronTooltip}>
                    <div className={s.tooltipRow}>
                        <strong>Word:</strong> {word.word}
                    </div>
                    <div className={s.tooltipRow}>
                        <strong>Score:</strong> {word.score}%
                    </div>
                    <div className={s.tooltipRow}>
                        <strong>Expected:</strong> /{word.phonemes_expected}/
                    </div>
                    <div className={s.tooltipRow}>
                        <strong>Spoken:</strong> /{word.phonemes_actual}/
                    </div>
                    {hasError && (
                        <div className={s.tooltipRow}>
                            <strong>Error:</strong>{' '}
                            <span className={s.errorBadge}>
                                {word.error_type}
                            </span>
                        </div>
                    )}
                </span>
            )}
        </span>
    )
}

function PronunciationBreakdown({ breakdown }: { breakdown: any[] }) {
    if (!breakdown || breakdown.length === 0) return null
    return (
        <div className={s.pronContainer}>
            <h5 className={s.pronTitle}>Phát âm chi tiết (IPA theo từng từ)</h5>
            <div className={s.pronList}>
                {breakdown.map((w, idx) => (
                    <PronunciationWordComponent key={idx} word={w} />
                ))}
            </div>
        </div>
    )
}

interface GradingQuestionCardProps {
    id?: string
    questionNumber: number
    detail: any
    grade: {
        teacher_points_earned: number
        teacher_band_score?: number | null
        teacher_rubric_scores?: Record<string, number>
        teacher_feedback?: string
    }
    onUpdate: (updates: any) => void
    readOnly?: boolean
    isReviewed?: boolean
    mode?: 'light' | 'dark'
}

export default function GradingQuestionCard({
    id,
    questionNumber,
    detail,
    grade,
    onUpdate,
    readOnly = false,
    isReviewed = false,
    mode = 'light',
}: GradingQuestionCardProps) {
    const [showFeedback, setShowFeedback] = useState(
        Boolean(grade?.teacher_feedback || detail?.ai_feedback)
    )

    const qType = String(detail.question_type || '')
    const isWriting = qType === 'writing_task_1' || qType === 'writing_task_2'
    const isSpeaking = qType.startsWith('speaking_part_')

    const aiPoints = toNum(detail.ai_points_earned)
    const aiBand = toNum(detail.ai_band_score)
    const maxPoints = toNum(detail.max_points) ?? 0
    const hasAIGrade = aiPoints !== null || aiBand !== null

    const getWritingRubricBars = (scores: any) => {
        if (!scores) return null
        const tr = toNum(scores.task_response ?? scores.taskResponse) ?? 0
        const cc =
            toNum(scores.coherence_cohesion ?? scores.coherenceCohesion) ?? 0
        const lr = toNum(scores.lexical_resource ?? scores.lexicalResource) ?? 0
        const gr =
            toNum(scores.grammatical_range ?? scores.grammaticalRange) ?? 0

        return (
            <div className={s.rubricGrid}>
                <RubricBar label="Task Achievement" score={tr} />
                <RubricBar label="Coherence & Cohesion" score={cc} />
                <RubricBar label="Lexical Resource" score={lr} />
                <RubricBar label="Grammatical Range" score={gr} />
            </div>
        )
    }

    const getSpeakingRubricBars = (scores: any) => {
        if (!scores) return null
        const fc =
            toNum(scores.fluency_coherence ?? scores.fluencyCoherence) ?? 0
        const lr = toNum(scores.lexical_resource ?? scores.lexicalResource) ?? 0
        const gr =
            toNum(scores.grammatical_range ?? scores.grammaticalRange) ?? 0
        const pr = toNum(scores.pronunciation) ?? 0

        return (
            <div className={s.rubricGrid}>
                <RubricBar label="Fluency & Coherence" score={fc} />
                <RubricBar label="Lexical Resource" score={lr} />
                <RubricBar label="Grammatical Range" score={gr} />
                <RubricBar label="Pronunciation" score={pr} />
            </div>
        )
    }

    return (
        <div id={id}>
            <Card variant="glass" mode={mode} className={s.questionCard}>
                {/* Header */}
                <div className={s.header}>
                    <div className={s.headerLeft}>
                        <span className={s.questionNumber}>
                            Câu {questionNumber}
                        </span>
                        <span className={s.questionType}>
                            {getQuestionTypeLabel(qType as QuestionType)}
                        </span>
                        {!readOnly && (
                            <span
                                className={
                                    isReviewed ? s.reviewedPill : s.pendingPill
                                }
                            >
                                {isReviewed ? 'Đã xác nhận' : 'Chưa chấm'}
                            </span>
                        )}
                    </div>
                    <div className={s.headerRight}>
                        <span className={s.maxPoints}>
                            Tối đa {maxPoints} điểm
                        </span>
                    </div>
                </div>

                {/* Question Text */}
                <div className={s.questionText}>{detail.question_text}</div>

                {/* Student Answer */}
                {!isSpeaking && detail.user_answer && (
                    <div className={s.answerSection}>
                        <h4 className={s.sectionTitle}>
                            Câu trả lời của học sinh
                        </h4>
                        <div className={s.answerBox}>{detail.user_answer}</div>
                    </div>
                )}

                {/* Audio Response (Speaking) */}
                {isSpeaking && detail.audio_response_url && (
                    <div className={s.answerSection}>
                        <h4 className={s.sectionTitle}>Bản ghi âm</h4>
                        <audio
                            controls
                            src={detail.audio_response_url}
                            className={s.audioPlayer}
                        />
                    </div>
                )}

                {/* Transcription (Speaking) */}
                {isSpeaking && detail.user_answer && (
                    <div className={s.answerSection}>
                        <h4 className={s.sectionTitle}>
                            Transcription (Bản chép lời)
                        </h4>
                        <div className={s.answerBox}>{detail.user_answer}</div>
                    </div>
                )}

                {/* Pronunciation breakdown */}
                {isSpeaking &&
                    detail.response_data?.pronunciation_breakdown && (
                        <PronunciationBreakdown
                            breakdown={
                                detail.response_data.pronunciation_breakdown
                            }
                        />
                    )}

                {/* AI Refined & Upgraded Suggestions */}
                {(detail.response_data?.refined_transcript ||
                    detail.response_data?.better_version) && (
                    <div className={s.suggestionsBox}>
                        {detail.response_data.refined_transcript && (
                            <div className={s.suggestionItem}>
                                <h5 className={s.suggestionTitle}>
                                    Refined Transcript (Bản sửa lỗi đề xuất)
                                </h5>
                                <div className={s.suggestionText}>
                                    {detail.response_data.refined_transcript}
                                </div>
                            </div>
                        )}
                        {detail.response_data.better_version && (
                            <div className={s.suggestionItem}>
                                <h5 className={s.suggestionTitle}>
                                    Upgraded Version (Đề xuất Band 8+)
                                </h5>
                                <div className={s.suggestionText}>
                                    {detail.response_data.better_version}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* AI Grading (if available) */}
                {hasAIGrade && (
                    <div className={s.aiSection}>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: 8,
                                marginBottom: 10,
                            }}
                        >
                            <h4
                                className={s.sectionTitle}
                                style={{ margin: 0 }}
                            >
                                Gợi ý từ AI
                            </h4>
                            {!readOnly && (
                                <button
                                    type="button"
                                    className={s.applyAiBtn}
                                    onClick={() =>
                                        onUpdate({
                                            ...(aiPoints !== null
                                                ? {
                                                      teacher_points_earned:
                                                          aiPoints,
                                                  }
                                                : {}),
                                            ...(aiBand !== null
                                                ? {
                                                      teacher_band_score:
                                                          aiBand,
                                                  }
                                                : {}),
                                            ...(detail.ai_rubric_scores
                                                ? {
                                                      teacher_rubric_scores:
                                                          detail.ai_rubric_scores,
                                                  }
                                                : {}),
                                        })
                                    }
                                >
                                    Áp dụng điểm AI
                                </button>
                            )}
                        </div>
                        <div className={s.aiGrid}>
                            {aiPoints !== null && (
                                <div className={s.aiItem}>
                                    <span className={s.aiLabel}>Điểm AI</span>
                                    <span className={s.aiValue}>
                                        {aiPoints.toFixed(1)} / {maxPoints}
                                    </span>
                                </div>
                            )}
                            {aiBand !== null && (
                                <div className={s.aiItem}>
                                    <span className={s.aiLabel}>
                                        Band Score
                                    </span>
                                    <span className={s.aiValue}>
                                        {aiBand.toFixed(1)}
                                    </span>
                                </div>
                            )}
                        </div>

                        {isWriting &&
                            detail.ai_rubric_scores &&
                            getWritingRubricBars(detail.ai_rubric_scores)}
                        {isSpeaking &&
                            detail.ai_rubric_scores &&
                            getSpeakingRubricBars(detail.ai_rubric_scores)}

                        {detail.ai_feedback && (
                            <div className={s.aiFeedback}>
                                <strong>Nhận xét AI:</strong>
                                <div className={s.markdownBody}>
                                    <ReactMarkdown>
                                        {detail.ai_feedback}
                                    </ReactMarkdown>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Teacher Grading */}
                <div className={s.gradingSection}>
                    <h4 className={s.sectionTitle}>Chấm điểm của giáo viên</h4>

                    <div className={s.gradingInputs}>
                        <InputField
                            label="Điểm"
                            type="number"
                            value={grade?.teacher_points_earned ?? 0}
                            onChange={(e) =>
                                onUpdate({
                                    teacher_points_earned:
                                        parseFloat(e.target.value) || 0,
                                })
                            }
                            min={0}
                            max={maxPoints}
                            step={0.5}
                            disabled={readOnly}
                            required
                        />

                        {(isWriting || isSpeaking) && (
                            <InputField
                                label="Band Score (0–9)"
                                type="number"
                                value={grade?.teacher_band_score ?? ''}
                                onChange={(e) =>
                                    onUpdate({
                                        teacher_band_score: e.target.value
                                            ? parseFloat(e.target.value)
                                            : null,
                                    })
                                }
                                min={0}
                                max={9}
                                step={0.5}
                                disabled={readOnly}
                                placeholder="Tùy chọn"
                            />
                        )}
                    </div>

                    <button
                        type="button"
                        className={s.feedbackToggle}
                        aria-expanded={showFeedback}
                        onClick={() => setShowFeedback(!showFeedback)}
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            className={`${s.toggleChevron} ${showFeedback ? s.toggleChevronOpen : ''}`}
                        >
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                        <span>
                            {showFeedback
                                ? 'Ẩn nhận xét chi tiết'
                                : 'Hiện / thêm nhận xét chi tiết'}
                        </span>
                    </button>

                    {showFeedback && (
                        <div className={s.feedbackFieldWrap}>
                            <InputField
                                label="Nhận xét"
                                multiline
                                value={grade?.teacher_feedback || ''}
                                onChange={(e) =>
                                    onUpdate({
                                        teacher_feedback: e.target.value,
                                    })
                                }
                                placeholder="Nhập nhận xét cho học sinh..."
                                rows={4}
                                disabled={readOnly}
                            />
                        </div>
                    )}
                </div>

                {detail.auto_graded && (
                    <div className={s.autoGradedBadge}>Đã chấm tự động</div>
                )}
            </Card>
        </div>
    )
}
