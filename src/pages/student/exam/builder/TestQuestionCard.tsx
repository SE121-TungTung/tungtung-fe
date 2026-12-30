import { useState } from 'react'
import InputField from '@/components/common/input/InputField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { testApi, type AiAnswerSuggestion } from '@/lib/test'
import {
    QuestionType,
    SkillArea,
    type DetailedQuestionExplanation,
    type QuestionCreatePayload,
    type SampleAnswerMetadata,
} from '@/types/test.types'
import { getGroupCopy } from './builderPresets'
import type { SelectedPassageSnippet, TestBuilderActions } from './types'
import type { KeyTextOption } from './builderSerializers'
import QuestionAnswerEditor from './editors/QuestionAnswerEditor'
import {
    IconArrowDown,
    IconArrowUp,
    IconClose,
    IconDuplicate,
    IconPin,
    IconPlus,
    IconSparkles,
    IconTrash,
} from './BuilderIcons'
import ed from './editors/BuilderEditors.module.css'
import s from '../CreateTestPage.module.css'

interface TestQuestionCardProps {
    sIndex: number
    pIndex: number
    gIndex: number
    qIndex: number
    totalQuestions: number
    question: QuestionCreatePayload
    actions: TestBuilderActions
    skillArea?: SkillArea
    passageTitle?: string
    passageContent?: string
    partImageUrl?: string | null
    selectedPassageSnippet?: SelectedPassageSnippet | null
    mode?: 'light' | 'dark'
    groupOptions?: KeyTextOption[]
    allowMultiple?: boolean
    diagramWordBank?: boolean
    usedAnswers?: string[]
    suggestedAnswer?: AiAnswerSuggestion | null
    onDismissSuggestion?: () => void
}

function buildEmptyStructured(
    fallbackWhyCorrect = ''
): DetailedQuestionExplanation {
    return {
        summary: '',
        evidence_quote: null,
        evidence_location: null,
        evidence_translation: null,
        paraphrase_pairs: [],
        why_correct: fallbackWhyCorrect,
        why_wrong: null,
        exam_tip: null,
    }
}

export default function TestQuestionCard({
    sIndex,
    pIndex,
    gIndex,
    qIndex,
    totalQuestions,
    question,
    actions,
    skillArea = SkillArea.READING,
    passageTitle = '',
    passageContent = '',
    partImageUrl = null,
    selectedPassageSnippet = null,
    mode = 'light',
    groupOptions = [],
    allowMultiple = false,
    diagramWordBank = false,
    usedAnswers = [],
    suggestedAnswer = null,
    onDismissSuggestion,
}: TestQuestionCardProps) {
    const existingStructured =
        question.extra_metadata?.structured_explanation ?? null

    const hasSavedAuthoring = Boolean(
        question.explanation?.trim() ||
        existingStructured?.evidence_quote?.trim() ||
        existingStructured?.why_correct?.trim() ||
        existingStructured?.exam_tip?.trim()
    )

    const [authoringOpen, setAuthoringOpen] = useState(hasSavedAuthoring)
    const [showRawCueText, setShowRawCueText] = useState(false)
    const [generatingAi, setGeneratingAi] = useState(false)
    const [aiError, setAiError] = useState<string | null>(null)
    const [generatingSample, setGeneratingSample] = useState(false)
    const [sampleError, setSampleError] = useState<string | null>(null)
    const [localSuggestion, setLocalSuggestion] =
        useState<AiAnswerSuggestion | null>(null)
    const [suggestingAnswer, setSuggestingAnswer] = useState(false)

    const aiMeta = question.extra_metadata?.ai_review_meta ?? null
    const importSuggested =
        !question.correct_answer?.trim() && aiMeta?.suggested_answer
            ? {
                  question_id: question.id || String(qIndex),
                  correct_answer: aiMeta.suggested_answer,
                  confidence: aiMeta.confidence ?? 0.65,
                  evidence_quote: aiMeta.evidence_quote ?? '',
                  reasoning: aiMeta.reasoning ?? '',
              }
            : null
    const activeSuggestion =
        localSuggestion ?? suggestedAnswer ?? importSuggested
    const isSpeakingPart2 =
        question.question_type === QuestionType.SPEAKING_PART_2
    const isSubjective =
        question.question_type === QuestionType.WRITING_TASK_1 ||
        question.question_type === QuestionType.WRITING_TASK_2 ||
        question.question_type === QuestionType.SPEAKING_PART_1 ||
        question.question_type === QuestionType.SPEAKING_PART_2 ||
        question.question_type === QuestionType.SPEAKING_PART_3
    const isSentenceCompletion =
        question.question_type === QuestionType.SENTENCE_COMPLETION
    const isMissingAnswer =
        !isSubjective && !String(question.correct_answer ?? '').trim()
    const isTypeUncertain =
        !aiMeta?.reviewed &&
        Boolean(aiMeta?.review_flags?.includes('TYPE_UNCERTAIN'))
    const showConfidencePill =
        typeof aiMeta?.confidence === 'number' && !aiMeta?.reviewed

    const handleSuggestSingleAnswer = async () => {
        if (suggestingAnswer) return
        setSuggestingAnswer(true)
        setAiError(null)
        try {
            const list = await testApi.suggestAnswers({
                passage_title: passageTitle || null,
                passage_content: passageContent || null,
                group_options: groupOptions.length > 0 ? groupOptions : null,
                questions: [
                    {
                        question_id: question.id || String(qIndex),
                        question_type: question.question_type,
                        question_text: question.question_text || '',
                        options: question.options ?? null,
                    },
                ],
            })
            if (list[0]?.correct_answer) {
                setLocalSuggestion(list[0])
            } else {
                setAiError('AI chưa suy luận được đáp án rõ ràng cho câu này.')
            }
        } catch (err) {
            setAiError(
                err instanceof Error
                    ? err.message
                    : 'Không thể gợi ý đáp án AI.'
            )
        } finally {
            setSuggestingAnswer(false)
        }
    }

    const handleApplySuggestedAnswer = () => {
        if (!activeSuggestion?.correct_answer) return
        let nextOpts = question.options
        if (
            question.question_type === QuestionType.MULTIPLE_CHOICE &&
            Array.isArray(question.options)
        ) {
            const chosen = new Set(
                activeSuggestion.correct_answer
                    .split(/[,\s/]+/)
                    .map((x) => x.trim().toUpperCase())
                    .filter(Boolean)
            )
            nextOpts = question.options.map((o) => ({
                ...o,
                is_correct: chosen.has(o.key.toUpperCase()),
            }))
        }
        actions.updateQuestion(sIndex, pIndex, gIndex, qIndex, {
            correct_answer: activeSuggestion.correct_answer,
            options: nextOpts,
            ...(aiMeta
                ? {
                      extra_metadata: {
                          ...(question.extra_metadata ?? {}),
                          ai_review_meta: {
                              ...aiMeta,
                              suggested_answer: null,
                              answer_source: 'ai_inferred',
                              review_flags: (aiMeta.review_flags ?? []).filter(
                                  (f) => f !== 'MISSING_ANSWER'
                              ),
                              reviewed: true,
                          },
                      },
                  }
                : {}),
        })
        setLocalSuggestion(null)
        onDismissSuggestion?.()
    }

    const handleMarkAiReviewed = () => {
        if (!aiMeta) return
        updateQuestion({
            extra_metadata: {
                ...(question.extra_metadata ?? {}),
                ai_review_meta: {
                    ...aiMeta,
                    reviewed: true,
                    review_flags: (aiMeta.review_flags ?? []).filter(
                        (f) => f !== 'TYPE_UNCERTAIN' && f !== 'LOW_CONFIDENCE'
                    ),
                },
            },
        })
    }

    const updateQuestion = (patch: Partial<QuestionCreatePayload>) => {
        actions.updateQuestion(sIndex, pIndex, gIndex, qIndex, patch)
    }

    const updateStructured = (
        patch: Partial<DetailedQuestionExplanation>,
        syncedExplanation?: string
    ) => {
        const base =
            question.extra_metadata?.structured_explanation ??
            buildEmptyStructured(question.explanation ?? '')
        const nextStruct: DetailedQuestionExplanation = {
            ...base,
            ...patch,
        }
        updateQuestion({
            ...(syncedExplanation !== undefined
                ? { explanation: syncedExplanation }
                : {}),
            extra_metadata: {
                ...(question.extra_metadata ?? {}),
                structured_explanation: nextStruct,
            },
        })
    }

    const handleApplyPinnedSnippet = () => {
        if (!selectedPassageSnippet) return
        setAuthoringOpen(true)
        setAiError(null)
        updateStructured({
            evidence_quote: selectedPassageSnippet.quote,
            evidence_location:
                selectedPassageSnippet.location ??
                existingStructured?.evidence_location ??
                null,
        })
    }

    const handleGenerateAiExplanation = async () => {
        if (generatingAi) return
        if (!question.question_text?.trim()) {
            setAuthoringOpen(true)
            setAiError(
                'Vui lòng nhập nội dung câu hỏi trước khi tạo giải thích.'
            )
            return
        }

        setAuthoringOpen(true)
        setGeneratingAi(true)
        setAiError(null)

        try {
            const generated = await testApi.generateQuestionExplanation({
                question_text: question.question_text,
                question_type: question.question_type,
                skill_area: question.skill_area || skillArea,
                options: question.options ?? null,
                correct_answer: question.correct_answer ?? null,
                passage_title: passageTitle || null,
                passage_content: passageContent || null,
                evidence_quote: existingStructured?.evidence_quote ?? null,
                evidence_location:
                    existingStructured?.evidence_location ?? null,
                explanation: question.explanation ?? null,
            })

            updateQuestion({
                explanation: generated.why_correct,
                extra_metadata: {
                    ...(question.extra_metadata ?? {}),
                    structured_explanation: generated,
                },
            })
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo giải thích AI lúc này.'
            setAiError(msg)
        } finally {
            setGeneratingAi(false)
        }
    }

    const handleRemoveParaphrasePair = (pairIdx: number) => {
        const nextPairs = (existingStructured?.paraphrase_pairs ?? []).filter(
            (_, idx) => idx !== pairIdx
        )
        updateStructured({ paraphrase_pairs: nextPairs })
    }

    return (
        <div className={s.questionBox}>
            <div className={s.questionHeader}>
                <span className={s.questionLabel}>Câu hỏi {qIndex + 1}</span>
                <div className={s.questionHeaderActions}>
                    {isMissingAnswer && (
                        <span
                            className={s.explainStatusEmpty}
                            style={{
                                background: 'rgba(214, 40, 57, 0.12)',
                                color: 'var(--color-brand-secondary)',
                                borderColor: 'rgba(214, 40, 57, 0.28)',
                            }}
                        >
                            Thiếu đáp án
                        </span>
                    )}
                    {isTypeUncertain && (
                        <span
                            className={s.explainStatusEmpty}
                            style={{
                                background: 'rgba(214, 40, 57, 0.1)',
                                color: 'var(--color-brand-secondary)',
                            }}
                        >
                            Loại câu chưa chắc
                        </span>
                    )}
                    {showConfidencePill && (
                        <span
                            className={
                                (aiMeta?.confidence ?? 0) >= 0.85
                                    ? s.explainStatusReady
                                    : s.explainStatusEmpty
                            }
                            title="Độ tin cậy trích xuất từ AI"
                        >
                            AI {Math.round((aiMeta?.confidence ?? 0) * 100)}%
                        </span>
                    )}
                    {(isTypeUncertain ||
                        (showConfidencePill &&
                            (aiMeta?.confidence ?? 1) < 0.7)) && (
                        <button
                            type="button"
                            className={ed.chipActionBtn}
                            onClick={handleMarkAiReviewed}
                        >
                            Đã rà soát
                        </button>
                    )}
                    {question.reuse_bank_question && (
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '3px 9px',
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 500,
                                color: 'var(--color-brand-primary)',
                                background: 'rgba(23, 86, 118, 0.1)',
                                border: '1px solid rgba(23, 86, 118, 0.22)',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            Liên kết Kho đề (Chỉ đọc)
                        </span>
                    )}
                    <span
                        className={
                            hasSavedAuthoring
                                ? s.explainStatusReady
                                : s.explainStatusEmpty
                        }
                    >
                        {hasSavedAuthoring
                            ? 'Đã có giải thích'
                            : 'Chưa có giải thích'}
                    </span>
                    {actions.handleMoveQuestion && (
                        <>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={qIndex === 0}
                                onClick={() =>
                                    actions.handleMoveQuestion?.(
                                        sIndex,
                                        pIndex,
                                        gIndex,
                                        qIndex,
                                        'up'
                                    )
                                }
                                title="Di chuyển lên"
                                aria-label="Di chuyển câu hỏi lên"
                            >
                                <IconArrowUp size={13} />
                            </button>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={qIndex === totalQuestions - 1}
                                onClick={() =>
                                    actions.handleMoveQuestion?.(
                                        sIndex,
                                        pIndex,
                                        gIndex,
                                        qIndex,
                                        'down'
                                    )
                                }
                                title="Di chuyển xuống"
                                aria-label="Di chuyển câu hỏi xuống"
                            >
                                <IconArrowDown size={13} />
                            </button>
                        </>
                    )}
                    {actions.handleDuplicateQuestion && (
                        <button
                            type="button"
                            className={s.iconActionBtn}
                            onClick={() =>
                                actions.handleDuplicateQuestion?.(
                                    sIndex,
                                    pIndex,
                                    gIndex,
                                    qIndex
                                )
                            }
                            title="Nhân bản câu hỏi"
                            aria-label="Nhân bản câu hỏi"
                        >
                            <IconDuplicate size={13} />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() =>
                            actions.handleRemoveQuestion(
                                sIndex,
                                pIndex,
                                gIndex,
                                qIndex
                            )
                        }
                        className={s.deleteBtn}
                        title="Xóa câu hỏi"
                        aria-label="Xóa câu hỏi"
                    >
                        <IconTrash size={14} />
                    </button>
                </div>
            </div>

            {question.reuse_bank_question ? (
                <div
                    style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: 'var(--glass-subcard-bg)',
                        border: '1px solid var(--glass-panel-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        fontSize: 13,
                        color: 'var(--color-text-secondary)',
                    }}
                    data-testid="bank-linked-readonly-card"
                >
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            flexWrap: 'wrap',
                        }}
                    >
                        <strong style={{ color: 'var(--color-text-primary)' }}>
                            {question.title || `Câu ${qIndex + 1}`}
                        </strong>
                        <span>{question.points ?? 1} điểm</span>
                    </div>
                    <div
                        style={{
                            whiteSpace: 'pre-wrap',
                            lineHeight: 1.5,
                            color: 'var(--color-text-primary)',
                        }}
                    >
                        {question.question_text}
                    </div>
                    <span
                        style={{
                            fontSize: 12,
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        Câu hỏi được liên kết trực tiếp với Kho đề gốc. Nội dung
                        và đáp án chỉ đọc tại đây để tránh làm thay đổi đề khác
                        đang dùng chung.
                    </span>
                </div>
            ) : (
                <>
                    <div className={s.formGrid}>
                        <InputField
                            label="Điểm"
                            type="number"
                            mode={mode}
                            value={question.points ?? 1}
                            onChange={(e) =>
                                updateQuestion({
                                    points: parseFloat(e.target.value) || 0,
                                })
                            }
                            step="0.5"
                            min="0"
                        />

                        {!isSpeakingPart2 && (
                            <InputField
                                label="Nội dung câu hỏi"
                                enableMarkdown={true}
                                mode={mode}
                                className={s.fullWidth}
                                required={true}
                                multiline={true}
                                value={question.question_text}
                                placeholder={
                                    getGroupCopy(question.question_type)
                                        .questionTextPlaceholder
                                }
                                onChange={(e) =>
                                    updateQuestion({
                                        question_text: e.target.value,
                                    })
                                }
                                markdownExtraActions={
                                    isSentenceCompletion ? (
                                        <button
                                            type="button"
                                            className={ed.chipActionBtn}
                                            onClick={() =>
                                                updateQuestion({
                                                    question_text: `${question.question_text || ''}${question.question_text ? ' ' : ''}_____`,
                                                })
                                            }
                                            title="Chèn chỗ trống _____ vào cuối câu"
                                        >
                                            <IconPlus size={12} />
                                            <span>Chèn chỗ trống</span>
                                        </button>
                                    ) : undefined
                                }
                            />
                        )}
                    </div>

                    {/* Specialized Answer / Criteria Editor for all 16 QuestionTypes */}
                    <QuestionAnswerEditor
                        question={question}
                        onUpdate={updateQuestion}
                        groupOptions={groupOptions}
                        allowMultiple={allowMultiple}
                        diagramWordBank={diagramWordBank}
                        usedAnswers={usedAnswers}
                    />
                </>
            )}

            {!isSubjective && !question.reuse_bank_question && (
                <div style={{ marginBottom: 8 }}>
                    <ButtonGhost
                        size="xs"
                        leftIcon={<IconSparkles size={13} />}
                        loading={suggestingAnswer}
                        loadingText="Đang suy luận..."
                        onClick={() => void handleSuggestSingleAnswer()}
                    >
                        AI gợi ý đáp án
                    </ButtonGhost>

                    {activeSuggestion && (
                        <div className={ed.aiSuggestBox}>
                            <div className={ed.aiSuggestTop}>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <span className={ed.aiSuggestBadge}>
                                        AI{' '}
                                        {Math.round(
                                            activeSuggestion.confidence * 100
                                        )}
                                        %
                                    </span>
                                    <span>
                                        Đề xuất:{' '}
                                        <span className={ed.aiSuggestAnswer}>
                                            {activeSuggestion.correct_answer}
                                        </span>
                                    </span>
                                </div>
                                <div className={ed.toolRow}>
                                    <button
                                        type="button"
                                        className={ed.chipActionBtn}
                                        onClick={handleApplySuggestedAnswer}
                                    >
                                        Áp dụng
                                    </button>
                                    <button
                                        type="button"
                                        className={ed.chipActionBtn}
                                        onClick={() => {
                                            setLocalSuggestion(null)
                                            onDismissSuggestion?.()
                                        }}
                                    >
                                        Bỏ qua
                                    </button>
                                </div>
                            </div>
                            {activeSuggestion.reasoning && (
                                <div>{activeSuggestion.reasoning}</div>
                            )}
                            {activeSuggestion.evidence_quote && (
                                <p className={ed.aiSuggestQuote}>
                                    Dẫn chứng: &ldquo;
                                    {activeSuggestion.evidence_quote}&rdquo;
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            {isSpeakingPart2 && !question.reuse_bank_question && (
                <div style={{ marginBottom: 8 }}>
                    <button
                        type="button"
                        className={ed.chipActionBtn}
                        onClick={() => setShowRawCueText((prev) => !prev)}
                    >
                        <span>
                            {showRawCueText
                                ? 'Ẩn văn bản Markdown Cue Card'
                                : 'Xem văn bản Markdown đã tạo'}
                        </span>
                    </button>
                    {showRawCueText && (
                        <div style={{ marginTop: 8 }}>
                            <InputField
                                label="Markdown Cue Card"
                                enableMarkdown={true}
                                multiline={true}
                                mode={mode}
                                value={question.question_text}
                                onChange={(e) =>
                                    updateQuestion({
                                        question_text: e.target.value,
                                    })
                                }
                            />
                        </div>
                    )}
                </div>
            )}

            {/* Writing / Speaking: Model Sample Answer instead of Evidence Toolbar */}
            {question.reuse_bank_question ? null : isSubjective ? (
                <div className={s.explanationAuthorBox}>
                    <div className={s.explanationAuthorHeader}>
                        <strong style={{ fontSize: 13 }}>
                            Bài mẫu tham khảo
                        </strong>
                        <ButtonPrimary
                            size="xs"
                            loading={generatingSample}
                            loadingText="Đang tạo bài mẫu..."
                            leftIcon={<IconSparkles size={13} />}
                            onClick={async () => {
                                const qText = (
                                    question.question_text ||
                                    passageContent ||
                                    ''
                                ).trim()
                                if (!qText) {
                                    setSampleError(
                                        'Vui lòng nhập đề bài trước khi tạo bài mẫu AI.'
                                    )
                                    return
                                }
                                setSampleError(null)
                                setGeneratingSample(true)
                                try {
                                    const imgUrl =
                                        question.question_type ===
                                            QuestionType.WRITING_TASK_1 &&
                                        partImageUrl &&
                                        /^https?:\/\//i.test(partImageUrl)
                                            ? partImageUrl
                                            : undefined
                                    const res =
                                        await testApi.generateSampleAnswer({
                                            question_type:
                                                question.question_type,
                                            question_text: qText,
                                            prompt_text:
                                                passageContent || undefined,
                                            image_url: imgUrl,
                                            target_band: 8.0,
                                        })
                                    const nextSample: SampleAnswerMetadata = {
                                        text: res.sample_answer,
                                        band: res.band,
                                        outline: res.outline,
                                        key_vocabulary: res.key_vocabulary,
                                        word_count: res.word_count,
                                        generated_at: new Date().toISOString(),
                                    }
                                    updateQuestion({
                                        extra_metadata: {
                                            ...(question.extra_metadata ?? {}),
                                            sample_answer: nextSample,
                                        },
                                    })
                                } catch (err) {
                                    setSampleError(
                                        err instanceof Error
                                            ? err.message
                                            : 'Không thể tạo bài mẫu AI.'
                                    )
                                } finally {
                                    setGeneratingSample(false)
                                }
                            }}
                        >
                            Tạo bài mẫu AI (Band 8)
                        </ButtonPrimary>
                    </div>
                    {sampleError && (
                        <p className={s.authorErrorText}>{sampleError}</p>
                    )}
                    {(() => {
                        const rawSample = question.extra_metadata?.sample_answer
                        const sampleObj: SampleAnswerMetadata =
                            typeof rawSample === 'string'
                                ? { text: rawSample }
                                : (rawSample ?? { text: '' })
                        return (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                    marginTop: 8,
                                }}
                            >
                                <InputField
                                    label={
                                        sampleObj.band
                                            ? `Nội dung bài mẫu (Band ${sampleObj.band.toFixed(1)}${sampleObj.word_count ? ` · ${sampleObj.word_count} từ` : ''})`
                                            : 'Nội dung bài mẫu'
                                    }
                                    multiline={true}
                                    rows={5}
                                    mode={mode}
                                    value={sampleObj.text || ''}
                                    onChange={(e) =>
                                        updateQuestion({
                                            extra_metadata: {
                                                ...(question.extra_metadata ??
                                                    {}),
                                                sample_answer: {
                                                    ...sampleObj,
                                                    text: e.target.value,
                                                    word_count:
                                                        e.target.value.trim()
                                                            ? e.target.value
                                                                  .trim()
                                                                  .split(/\s+/)
                                                                  .length
                                                            : 0,
                                                },
                                            },
                                        })
                                    }
                                    placeholder="Nhập hoặc bấm “Tạo bài mẫu AI (Band 8)” để sinh bài mẫu tham khảo..."
                                />
                                {sampleObj.outline &&
                                    sampleObj.outline.length > 0 && (
                                        <div style={{ fontSize: 12.5 }}>
                                            <strong>Dàn ý:</strong>
                                            <ul
                                                style={{
                                                    margin: '4px 0 0',
                                                    paddingLeft: 18,
                                                }}
                                            >
                                                {sampleObj.outline.map(
                                                    (item, idx) => (
                                                        <li key={idx}>
                                                            {item}
                                                        </li>
                                                    )
                                                )}
                                            </ul>
                                        </div>
                                    )}
                                {sampleObj.key_vocabulary &&
                                    sampleObj.key_vocabulary.length > 0 && (
                                        <div style={{ fontSize: 12.5 }}>
                                            <strong>Từ vựng nổi bật:</strong>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    flexWrap: 'wrap',
                                                    gap: 6,
                                                    marginTop: 4,
                                                }}
                                            >
                                                {sampleObj.key_vocabulary.map(
                                                    (v, idx) => (
                                                        <span
                                                            key={idx}
                                                            style={{
                                                                padding:
                                                                    '2px 8px',
                                                                borderRadius: 999,
                                                                fontSize: 11.5,
                                                                border: '1px solid var(--color-border-primary, #cbd5e1)',
                                                                background:
                                                                    'var(--color-surface-secondary, #f8fafc)',
                                                            }}
                                                        >
                                                            {v}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                        </div>
                                    )}
                            </div>
                        )
                    })()}
                </div>
            ) : (
                /* Pre-authored Explanation & Passage Evidence Toolbar */
                <div className={s.explanationAuthorBox}>
                    <div className={s.explanationAuthorHeader}>
                        <button
                            type="button"
                            onClick={() => setAuthoringOpen((prev) => !prev)}
                            className={s.authorToggleBtn}
                            aria-expanded={authoringOpen}
                        >
                            <span>
                                {authoringOpen
                                    ? 'Thu gọn giải thích & dẫn chứng'
                                    : 'Thiết lập giải thích & dẫn chứng bài đọc'}
                            </span>
                        </button>

                        <div className={s.explanationAuthorBtns}>
                            <ButtonGhost
                                size="xs"
                                leftIcon={<IconPin size={13} />}
                                disabled={!selectedPassageSnippet}
                                onClick={handleApplyPinnedSnippet}
                                title={
                                    selectedPassageSnippet
                                        ? `Gắn "${selectedPassageSnippet.quote.slice(0, 60)}"`
                                        : 'Hãy bôi đen đoạn liên quan trong bài đọc phía trên trước'
                                }
                            >
                                Gắn đoạn trích làm dẫn chứng
                            </ButtonGhost>

                            <ButtonPrimary
                                size="xs"
                                loading={generatingAi}
                                loadingText="Đang tạo AI..."
                                leftIcon={<IconSparkles size={13} />}
                                onClick={() =>
                                    void handleGenerateAiExplanation()
                                }
                            >
                                Tạo giải thích AI
                            </ButtonPrimary>
                        </div>
                    </div>

                    {aiError && <p className={s.authorErrorText}>{aiError}</p>}

                    {authoringOpen && (
                        <div className={s.explanationAuthorGrid}>
                            <InputField
                                label="Vị trí dẫn chứng (VD: Đoạn 2)"
                                type="text"
                                mode={mode}
                                value={
                                    existingStructured?.evidence_location || ''
                                }
                                onChange={(e) =>
                                    updateStructured({
                                        evidence_location:
                                            e.target.value || null,
                                    })
                                }
                                placeholder="VD: Đoạn 2"
                            />

                            <InputField
                                label="Mẹo làm bài (tùy chọn)"
                                type="text"
                                mode={mode}
                                value={existingStructured?.exam_tip || ''}
                                onChange={(e) =>
                                    updateStructured({
                                        exam_tip: e.target.value || null,
                                    })
                                }
                                placeholder="VD: Chú ý paraphrase động từ phủ định"
                            />

                            <InputField
                                label="Đoạn văn bản dẫn chứng liên quan"
                                className={s.fullWidth}
                                multiline={true}
                                rows={2}
                                mode={mode}
                                value={existingStructured?.evidence_quote || ''}
                                onChange={(e) =>
                                    updateStructured({
                                        evidence_quote: e.target.value || null,
                                    })
                                }
                                placeholder="Dán nguyên văn câu chứa thông tin đáp án hoặc bôi đen ở bài đọc phía trên rồi bấm “Gắn đoạn trích làm dẫn chứng”..."
                            />

                            <InputField
                                label="Dịch nghĩa đoạn dẫn chứng (tùy chọn)"
                                className={s.fullWidth}
                                type="text"
                                mode={mode}
                                value={
                                    existingStructured?.evidence_translation ||
                                    ''
                                }
                                onChange={(e) =>
                                    updateStructured({
                                        evidence_translation:
                                            e.target.value || null,
                                    })
                                }
                                placeholder="Bản dịch tiếng Việt giúp học viên hiểu nhanh dẫn chứng"
                            />

                            <InputField
                                label="Lời giải chi tiết"
                                className={s.fullWidth}
                                enableMarkdown={true}
                                multiline={true}
                                rows={3}
                                mode={mode}
                                value={
                                    question.explanation ||
                                    existingStructured?.why_correct ||
                                    ''
                                }
                                onChange={(e) => {
                                    const val = e.target.value
                                    updateStructured({ why_correct: val }, val)
                                }}
                                placeholder="Giải thích rõ vì sao đáp án đúng khớp với dẫn chứng..."
                            />

                            <InputField
                                label="Phân tích bẫy / phương án gây nhiễu (tùy chọn)"
                                className={s.fullWidth}
                                multiline={true}
                                rows={2}
                                mode={mode}
                                value={existingStructured?.why_wrong || ''}
                                onChange={(e) =>
                                    updateStructured({
                                        why_wrong: e.target.value || null,
                                    })
                                }
                                placeholder="Vì sao học viên hay chọn nhầm đáp án khác?"
                            />

                            {existingStructured?.paraphrase_pairs &&
                                existingStructured.paraphrase_pairs.length >
                                    0 && (
                                    <div
                                        className={`${s.fullWidth} ${s.authorParaphraseBox}`}
                                    >
                                        <span className={s.authorSubLabel}>
                                            Cặp Paraphrase gợi ý:
                                        </span>
                                        <div className={s.authorParaphraseList}>
                                            {existingStructured.paraphrase_pairs.map(
                                                (pair, idx) => (
                                                    <div
                                                        key={`${pair.in_question}-${idx}`}
                                                        className={
                                                            s.authorParaphraseChip
                                                        }
                                                    >
                                                        <span>
                                                            {pair.in_question} →{' '}
                                                            <strong>
                                                                {
                                                                    pair.in_passage
                                                                }
                                                            </strong>
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRemoveParaphrasePair(
                                                                    idx
                                                                )
                                                            }
                                                            className={
                                                                s.authorChipRemove
                                                            }
                                                            aria-label="Xóa cặp paraphrase"
                                                        >
                                                            <IconClose
                                                                size={12}
                                                            />
                                                        </button>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </div>
                                )}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
