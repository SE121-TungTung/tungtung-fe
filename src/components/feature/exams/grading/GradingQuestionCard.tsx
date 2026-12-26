import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { getQuestionTypeLabel } from '@/lib/test'
import type {
    BackendQuestionResultDetail,
    PronunciationWordDetail,
    QuestionType,
    RubricScoresMap,
} from '@/types/test.types'
import s from './GradingQuestionCard.module.css'

function toNum(val: unknown): number | null {
    if (val === null || val === undefined || val === '') return null
    const num = Number(val)
    return Number.isNaN(num) ? null : num
}

function roundIeltsBand(score: number): number {
    const clamped = Math.max(0, Math.min(9, score))
    return Math.floor(clamped * 2 + 0.5) / 2
}

interface CriterionSpec {
    snake: string
    camel: string
    label: string
    shortCode: string
}

const WRITING_CRITERIA: CriterionSpec[] = [
    {
        snake: 'task_response',
        camel: 'taskResponse',
        label: 'Task Achievement / Response',
        shortCode: 'TA/TR',
    },
    {
        snake: 'coherence_cohesion',
        camel: 'coherenceCohesion',
        label: 'Coherence & Cohesion',
        shortCode: 'CC',
    },
    {
        snake: 'lexical_resource',
        camel: 'lexicalResource',
        label: 'Lexical Resource',
        shortCode: 'LR',
    },
    {
        snake: 'grammatical_range',
        camel: 'grammaticalRange',
        label: 'Grammatical Range & Accuracy',
        shortCode: 'GRA',
    },
]

const SPEAKING_CRITERIA: CriterionSpec[] = [
    {
        snake: 'fluency_coherence',
        camel: 'fluencyCoherence',
        label: 'Fluency & Coherence',
        shortCode: 'FC',
    },
    {
        snake: 'lexical_resource',
        camel: 'lexicalResource',
        label: 'Lexical Resource',
        shortCode: 'LR',
    },
    {
        snake: 'grammatical_range',
        camel: 'grammaticalRange',
        label: 'Grammatical Range & Accuracy',
        shortCode: 'GRA',
    },
    {
        snake: 'pronunciation',
        camel: 'pronunciation',
        label: 'Pronunciation',
        shortCode: 'PR',
    },
]

function readCriterionValue(
    map: RubricScoresMap | null | undefined,
    spec: CriterionSpec
): number | null {
    if (!map) return null
    const raw = map[spec.snake] ?? map[spec.camel]
    return toNum(raw)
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

function PronunciationWordComponent({
    word,
}: {
    word: PronunciationWordDetail
}) {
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

function PronunciationBreakdown({
    breakdown,
}: {
    breakdown: PronunciationWordDetail[]
}) {
    if (!breakdown || breakdown.length === 0) return null
    return (
        <div className={s.pronContainer}>
            <h5 className={s.pronTitle}>Phát âm chi tiết (IPA theo từng từ)</h5>
            <div className={s.pronList}>
                {breakdown.map((w, idx) => (
                    <PronunciationWordComponent
                        key={`${w.word}-${idx}`}
                        word={w}
                    />
                ))}
            </div>
        </div>
    )
}

export interface GradeEntryValue {
    teacher_points_earned: number
    teacher_band_score?: number | null
    teacher_rubric_scores?: RubricScoresMap
    teacher_feedback?: string
}

interface GradingQuestionCardProps {
    id?: string
    questionNumber: number
    detail: BackendQuestionResultDetail
    grade: GradeEntryValue
    onUpdate: (updates: Partial<GradeEntryValue>) => void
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
    const isSubjective = isWriting || isSpeaking

    const aiPoints = toNum(detail.ai_points_earned)
    const aiBand = toNum(detail.ai_band_score)
    const maxPoints = toNum(detail.max_points) ?? 0
    const hasAIGrade = aiPoints !== null || aiBand !== null
    const teacherBand = toNum(grade?.teacher_band_score)
    const deltaBand =
        aiBand !== null && teacherBand !== null
            ? Math.round((teacherBand - aiBand) * 10) / 10
            : null

    const criteriaSpecs = isSpeaking ? SPEAKING_CRITERIA : WRITING_CRITERIA
    const feedbackSource =
        typeof detail.response_data?.feedback_source === 'string'
            ? detail.response_data.feedback_source
            : null

    const handleCriterionChange = (spec: CriterionSpec, rawValue: string) => {
        const parsed = rawValue === '' ? null : parseFloat(rawValue)
        const nextRubric: RubricScoresMap = {
            ...(grade?.teacher_rubric_scores ?? {}),
        }

        if (parsed === null || Number.isNaN(parsed)) {
            delete nextRubric[spec.snake]
            delete nextRubric[spec.camel]
        } else {
            const clamped = roundIeltsBand(parsed)
            nextRubric[spec.snake] = clamped
            nextRubric[spec.camel] = clamped
        }

        const values = criteriaSpecs
            .map((cs) => readCriterionValue(nextRubric, cs))
            .filter((v): v is number => v !== null)

        const computedBand =
            values.length > 0
                ? roundIeltsBand(
                      values.reduce((a, b) => a + b, 0) / values.length
                  )
                : (grade?.teacher_band_score ?? null)

        const updates: Partial<GradeEntryValue> = {
            teacher_rubric_scores: nextRubric,
            teacher_band_score: computedBand,
        }
        if (computedBand !== null && maxPoints > 0) {
            updates.teacher_points_earned =
                Math.round((computedBand / 9) * maxPoints * 2) / 2
        }
        onUpdate(updates)
    }

    const renderAiRubricBars = (scores: RubricScoresMap | null) => {
        if (!scores) return null
        return (
            <div className={s.rubricGrid}>
                {criteriaSpecs.map((spec) => (
                    <RubricBar
                        key={spec.snake}
                        label={spec.label}
                        score={readCriterionValue(scores, spec) ?? 0}
                    />
                ))}
            </div>
        )
    }

    const pronBreakdown = Array.isArray(
        detail.response_data?.pronunciation_breakdown
    )
        ? detail.response_data.pronunciation_breakdown
        : []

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
                        {isSubjective && deltaBand !== null && (
                            <span
                                className={`${s.deltaPill} ${
                                    Math.abs(deltaBand) <= 0.5
                                        ? s.deltaPillOk
                                        : s.deltaPillWarn
                                }`}
                                title="Độ lệch giữa điểm Giáo viên và điểm AI (GV - AI)"
                            >
                                AI {aiBand!.toFixed(1)} · GV{' '}
                                {teacherBand!.toFixed(1)} · Δ{' '}
                                {deltaBand > 0
                                    ? `+${deltaBand.toFixed(1)}`
                                    : deltaBand.toFixed(1)}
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
                {isSpeaking && pronBreakdown.length > 0 && (
                    <PronunciationBreakdown breakdown={pronBreakdown} />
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
                        <div className={s.aiSectionHeader}>
                            <div className={s.aiHeaderLeft}>
                                <h4
                                    className={s.sectionTitle}
                                    style={{ margin: 0 }}
                                >
                                    Gợi ý từ AI
                                </h4>
                                {feedbackSource && (
                                    <span className={s.sourceTag}>
                                        {feedbackSource ===
                                        'gemini_fallback_grader'
                                            ? 'Gemini Fallback'
                                            : feedbackSource ===
                                                'gemini_enriched'
                                              ? 'RoBERTa + Gemini'
                                              : feedbackSource ===
                                                  'rule_fallback'
                                                ? 'Rule Fallback'
                                                : feedbackSource}
                                    </span>
                                )}
                            </div>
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
                                                      teacher_rubric_scores: {
                                                          ...detail.ai_rubric_scores,
                                                      },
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
                                        Band Score AI
                                    </span>
                                    <span className={s.aiValue}>
                                        {aiBand.toFixed(1)}
                                    </span>
                                </div>
                            )}
                        </div>

                        {isSubjective &&
                            renderAiRubricBars(detail.ai_rubric_scores)}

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

                    {isSubjective && (
                        <div className={s.teacherRubricEditor}>
                            <div className={s.teacherRubricHint}>
                                Nhập điểm từng tiêu chí (0–9, bước 0.5) để tự
                                động tính Band Score và đối chiếu độ lệch với
                                AI:
                            </div>
                            <div className={s.teacherRubricGrid}>
                                {criteriaSpecs.map((spec) => {
                                    const aiCrit = readCriterionValue(
                                        detail.ai_rubric_scores,
                                        spec
                                    )
                                    const tCrit = readCriterionValue(
                                        grade?.teacher_rubric_scores,
                                        spec
                                    )
                                    const critDelta =
                                        aiCrit !== null && tCrit !== null
                                            ? Math.round(
                                                  (tCrit - aiCrit) * 10
                                              ) / 10
                                            : null
                                    return (
                                        <div
                                            key={spec.snake}
                                            className={s.teacherCriterionCard}
                                        >
                                            <div className={s.criterionTop}>
                                                <span
                                                    className={s.criterionCode}
                                                >
                                                    {spec.shortCode}
                                                </span>
                                                <span
                                                    className={s.criterionName}
                                                >
                                                    {spec.label}
                                                </span>
                                            </div>
                                            <input
                                                type="number"
                                                min={0}
                                                max={9}
                                                step={0.5}
                                                disabled={readOnly}
                                                className={s.criterionInput}
                                                aria-label={`Điểm giáo viên ${spec.label}`}
                                                placeholder="0–9"
                                                value={tCrit ?? ''}
                                                onChange={(e) =>
                                                    handleCriterionChange(
                                                        spec,
                                                        e.target.value
                                                    )
                                                }
                                            />
                                            {aiCrit !== null && (
                                                <div
                                                    className={s.criterionMeta}
                                                >
                                                    <span>
                                                        AI: {aiCrit.toFixed(1)}
                                                    </span>
                                                    {critDelta !== null && (
                                                        <span
                                                            className={
                                                                Math.abs(
                                                                    critDelta
                                                                ) <= 0.5
                                                                    ? s.deltaOkText
                                                                    : s.deltaWarnText
                                                            }
                                                        >
                                                            Δ{' '}
                                                            {critDelta > 0
                                                                ? `+${critDelta.toFixed(1)}`
                                                                : critDelta.toFixed(
                                                                      1
                                                                  )}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}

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

                        {isSubjective && (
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
