import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { AudioPlayer } from '@/components/feature/exams/AudioPlayer'
import { getQuestionTypeLabel } from '@/lib/test'
import { useUIStore } from '@/stores/ui.store'
import { createFlashcardFromMistake } from '@/lib/flashcard'
import type {
    DetailedQuestionExplanation,
    QuestionResultDetail,
} from '@/types/test.types'
import s from '../TestResultPage.module.css'
import QuestionTypeBreakdownTable from './QuestionTypeBreakdownTable'
import {
    buildQuestionChatbotPrompt,
    classifyObjectiveStatus,
    computeQuestionTypeStats,
    extractUserAnswerText,
    findEvidenceInPassage,
    formatAnswerWithOptions,
    getSkillDisplayLabel,
    isOptionMatchedByAnswer,
    splitPassageIntoParagraphs,
    type PassageParagraph,
    type ResultSkill,
} from './resultHelpers'
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BookOpenIcon,
    CheckCircleIcon,
    CrosshairIcon,
    FlagIcon,
    HeadphonesIcon,
    MessageSquareIcon,
    MinusCircleIcon,
    QuoteIcon,
    SparklesIcon,
    XCircleIcon,
} from './ResultIcons'
import type { NavigatorFilter } from './ResultHeroSidebar'

interface ObjectiveQuestionWorkspaceProps {
    skill: Extract<ResultSkill, 'reading' | 'listening'>
    allSkillDetails: QuestionResultDetail[]
    visibleIndices: number[]
    activeIndex: number
    onSelectQuestion: (index: number) => void
    onResetFilter: () => void
    activeFilter: NavigatorFilter
    layoutMode?: 'split' | 'full'
    canShowExplanation?: boolean
    canAskChatbot?: boolean
}

export const ObjectiveQuestionWorkspace: React.FC<
    ObjectiveQuestionWorkspaceProps
> = ({
    skill,
    allSkillDetails,
    visibleIndices,
    activeIndex,
    onSelectQuestion,
    onResetFilter,
    activeFilter,
    layoutMode = 'split',
    canShowExplanation = true,
    canAskChatbot = true,
}) => {
    const openChatWithPrompt = useUIStore((state) => state.openChatWithPrompt)

    const [passageFontSize, setPassageFontSize] = useState<'sm' | 'md' | 'lg'>(
        'md'
    )
    const [savingFlashcardQid, setSavingFlashcardQid] = useState<string | null>(
        null
    )
    const [savedFlashcardQids, setSavedFlashcardQids] = useState<
        Record<string, boolean>
    >({})
    const [saveFlashcardError, setSaveFlashcardError] = useState('')

    const handleSaveQuestionToFlashcard = async (
        item: QuestionResultDetail
    ) => {
        if (savingFlashcardQid) return
        setSavingFlashcardQid(item.questionId)
        setSaveFlashcardError('')
        try {
            await createFlashcardFromMistake({
                question_id: item.questionId,
                skill: item.skillArea ?? skill,
                word: item.correctAnswer || `Câu ${item.orderNumber ?? ''}`,
                definition_vi:
                    item.explanation ||
                    (item.correctAnswer
                        ? `Đáp án đúng: ${item.correctAnswer}`
                        : undefined),
                example_sentence: item.questionText,
            })
            setSavedFlashcardQids((prev) => ({
                ...prev,
                [item.questionId]: true,
            }))
        } catch (err) {
            setSaveFlashcardError(
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu câu hỏi thành Flashcard.'
            )
        } finally {
            setSavingFlashcardQid(null)
        }
    }
    const [isEvidencePulsing, setIsEvidencePulsing] = useState(false)

    const evidenceMarkRef = useRef<HTMLElement | null>(null)
    const pulseTimerRef = useRef<number | null>(null)

    const typeStats = useMemo(
        () => computeQuestionTypeStats(allSkillDetails),
        [allSkillDetails]
    )

    const detail = allSkillDetails[activeIndex] ?? null

    useEffect(() => {
        return () => {
            if (pulseTimerRef.current !== null) {
                window.clearTimeout(pulseTimerRef.current)
            }
        }
    }, [])

    const currentVisiblePos = visibleIndices.indexOf(activeIndex)
    const prevIndex =
        visibleIndices.length === 0
            ? null
            : currentVisiblePos > 0
              ? visibleIndices[currentVisiblePos - 1]
              : activeIndex > 0 && activeFilter === 'all'
                ? activeIndex - 1
                : null
    const nextIndex =
        visibleIndices.length === 0
            ? null
            : currentVisiblePos >= 0 &&
                currentVisiblePos < visibleIndices.length - 1
              ? visibleIndices[currentVisiblePos + 1]
              : currentVisiblePos === -1 && visibleIndices.length > 0
                ? visibleIndices[0]
                : null

    const activeAiExplanation =
        useMemo<DetailedQuestionExplanation | null>(() => {
            if (!detail) return null
            return (
                detail.structuredExplanation ??
                detail.responseData?.ai_explanation ??
                null
            )
        }, [detail])

    const correctAnswerFormattedForEvidence = useMemo(() => {
        if (!detail) return null
        return (
            formatAnswerWithOptions(detail.correctAnswer, detail.options) ??
            detail.correctAnswer ??
            null
        )
    }, [detail])

    const passageParagraphs = useMemo(
        () => splitPassageIntoParagraphs(detail?.passageContent),
        [detail?.passageContent]
    )

    const partPosition = useMemo(() => {
        if (!detail) return { order: null, total: null }
        const partKey =
            detail.passageTitle?.trim() ||
            detail.passageContent?.slice(0, 80) ||
            null
        if (!partKey) {
            return {
                order: activeIndex + 1,
                total: allSkillDetails.length,
            }
        }
        const siblings = allSkillDetails.filter(
            (q) =>
                (q.passageTitle?.trim() ||
                    q.passageContent?.slice(0, 80) ||
                    null) === partKey
        )
        const idx = siblings.findIndex(
            (q) => q.questionId === detail.questionId
        )
        return {
            order: idx >= 0 ? idx + 1 : 1,
            total: siblings.length || 1,
        }
    }, [detail, allSkillDetails, activeIndex])

    const evidenceMatch = useMemo(() => {
        if (!detail?.passageContent) return null
        return findEvidenceInPassage({
            passageContent: detail.passageContent,
            explicitQuote: activeAiExplanation?.evidence_quote,
            explanation: detail.explanation,
            questionText: detail.questionText,
            correctAnswerText: correctAnswerFormattedForEvidence,
            questionOrder: partPosition.order,
            totalQuestionsInPart: partPosition.total,
        })
    }, [
        detail,
        activeAiExplanation?.evidence_quote,
        correctAnswerFormattedForEvidence,
        partPosition.order,
        partPosition.total,
    ])

    const triggerEvidencePulse = () => {
        setIsEvidencePulsing(false)
        window.requestAnimationFrame(() => {
            setIsEvidencePulsing(true)
        })
        if (pulseTimerRef.current !== null) {
            window.clearTimeout(pulseTimerRef.current)
        }
        pulseTimerRef.current = window.setTimeout(() => {
            setIsEvidencePulsing(false)
        }, 1900)
    }

    const handleLocateEvidence = () => {
        if (!evidenceMatch) return
        evidenceMarkRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
        })
        triggerEvidencePulse()
    }

    const renderParagraphText = (rawText: string) => {
        if (skill === 'listening') {
            const speakerMatch = rawText.match(
                /^([A-Za-z][A-Za-z0-9\s.'-]{1,24}:)(\s+[\s\S]*)$/
            )
            if (speakerMatch) {
                return (
                    <>
                        <span className={s.speakerLabelPill}>
                            {speakerMatch[1]}
                        </span>
                        {speakerMatch[2]}
                    </>
                )
            }
        }
        return rawText
    }

    const renderParagraphWithEvidence = (para: PassageParagraph) => {
        const hasOverlap =
            evidenceMatch !== null &&
            evidenceMatch.startOffset < para.endOffset &&
            evidenceMatch.endOffset > para.startOffset

        if (!hasOverlap || !evidenceMatch) {
            return (
                <div key={para.index} className={s.passageParagraphRow}>
                    <span className={s.paragraphIndexTag} aria-hidden="true">
                        {para.index + 1}
                    </span>
                    <p className={s.passageParaText}>
                        {renderParagraphText(para.text)}
                    </p>
                </div>
            )
        }

        const relStart = Math.max(
            0,
            evidenceMatch.startOffset - para.startOffset
        )
        const relEnd = Math.min(
            para.text.length,
            evidenceMatch.endOffset - para.startOffset
        )
        const before = para.text.slice(0, relStart)
        const highlighted = para.text.slice(relStart, relEnd)
        const after = para.text.slice(relEnd)
        const isFirstSegmentMark =
            evidenceMatch.startOffset >= para.startOffset &&
            evidenceMatch.startOffset < para.endOffset

        return (
            <div
                key={para.index}
                className={`${s.passageParagraphRow} ${s.passageParagraphMatched}`}
            >
                <span className={s.paragraphIndexTag} aria-hidden="true">
                    {para.index + 1}
                </span>
                <p className={s.passageParaText}>
                    {renderParagraphText(before)}
                    <mark
                        ref={isFirstSegmentMark ? evidenceMarkRef : undefined}
                        className={`${s.evidenceHighlightMark} ${
                            isEvidencePulsing ? s.evidenceHighlightPulse : ''
                        }`}
                    >
                        {highlighted}
                    </mark>
                    {after}
                </p>
            </div>
        )
    }

    if (allSkillDetails.length === 0) {
        return (
            <section className={s.glassCard}>
                <p className={s.emptyDetails}>
                    Không có câu hỏi nào cho kỹ năng này.
                </p>
            </section>
        )
    }

    if (visibleIndices.length === 0 && activeFilter !== 'all') {
        return (
            <div className={s.workspaceStack}>
                <QuestionTypeBreakdownTable stats={typeStats} />
                <section className={s.glassCard}>
                    <div className={s.emptyFilterBox}>
                        <p>Không có câu hỏi nào khớp với bộ lọc hiện tại.</p>
                        <button
                            type="button"
                            onClick={onResetFilter}
                            className={s.inlineResetBtn}
                        >
                            Hiển thị tất cả câu hỏi
                        </button>
                    </div>
                </section>
            </div>
        )
    }

    if (!detail) return null

    const displayNumber = detail.orderNumber ?? activeIndex + 1
    const objectiveStatus = classifyObjectiveStatus(detail)
    const userAnswerRaw = extractUserAnswerText(detail)
    const correctAnswerRaw = detail.correctAnswer
    const userAnswerFormatted =
        formatAnswerWithOptions(userAnswerRaw, detail.options) ?? userAnswerRaw
    const correctAnswerFormatted =
        formatAnswerWithOptions(correctAnswerRaw, detail.options) ??
        correctAnswerRaw

    const listeningAudioSrc = detail.audioUrl || detail.passageAudioUrl
    const hasSplitSourcePane = Boolean(detail.passageContent)
    const breadcrumbs = [detail.sectionName, detail.partName, detail.groupName]
        .filter((part): part is string => Boolean(part && part.trim()))
        .join(' • ')

    const hasOptions = Boolean(detail.options && detail.options.length > 0)
    const evidenceLocationText =
        activeAiExplanation?.evidence_location ||
        evidenceMatch?.paragraphLabel ||
        null
    const evidenceQuoteDisplay =
        activeAiExplanation?.evidence_quote || evidenceMatch?.quote || null

    const whyCorrectText = activeAiExplanation?.why_correct?.trim() || ''
    const authorNoteText = detail.explanation?.trim() || ''
    const showAuthorNote =
        Boolean(authorNoteText) && authorNoteText !== whyCorrectText

    const handleAskChatbot = () => {
        const prompt = buildQuestionChatbotPrompt({
            skillLabel: getSkillDisplayLabel(skill),
            questionNumber: displayNumber,
            detail,
            userAnswerFormatted,
            correctAnswerFormatted: correctAnswerFormatted ?? null,
            evidenceQuote: evidenceQuoteDisplay,
            existingExplanation: whyCorrectText || authorNoteText || null,
        })
        openChatWithPrompt(prompt)
    }

    const renderSourcePanel = (
        <article
            className={`${s.passageGlassPanel} ${
                layoutMode === 'full' ? s.passagePanelFull : s.passagePanelSplit
            }`}
            aria-label={
                skill === 'listening'
                    ? 'Transcript bài nghe'
                    : 'Đoạn văn Reading'
            }
        >
            <div className={s.passageHeader}>
                <div className={s.passageTitleRow}>
                    {skill === 'listening' ? (
                        <HeadphonesIcon size={17} />
                    ) : (
                        <BookOpenIcon size={17} />
                    )}
                    <h2 className={s.passageTitle}>
                        {skill === 'listening'
                            ? `Transcript · ${detail.passageTitle || detail.partName || 'Audio Listening'}`
                            : detail.passageTitle ||
                              detail.partName ||
                              'Đoạn văn đọc hiểu'}
                    </h2>
                </div>

                <div className={s.passageControlsGroup}>
                    <span className={s.lookupScopePill}>
                        Bôi đen văn bản để tra từ
                    </span>

                    <div
                        className={s.fontSizeGroup}
                        role="group"
                        aria-label="Cỡ chữ nội dung"
                    >
                        {(
                            [
                                { key: 'sm', label: 'A-' },
                                { key: 'md', label: 'A' },
                                { key: 'lg', label: 'A+' },
                            ] as const
                        ).map((sz) => (
                            <button
                                key={sz.key}
                                type="button"
                                onClick={() => setPassageFontSize(sz.key)}
                                className={`${s.fontSizeBtn} ${
                                    passageFontSize === sz.key
                                        ? s.fontSizeBtnActive
                                        : ''
                                }`}
                                aria-pressed={passageFontSize === sz.key}
                            >
                                {sz.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {skill === 'listening' && listeningAudioSrc && (
                <div className={s.transcriptAudioTop}>
                    <AudioPlayer
                        audioUrl={listeningAudioSrc}
                        mode="practice"
                        compact
                        trackLabel={
                            detail.partName || 'Nghe lại audio phần này'
                        }
                    />
                </div>
            )}

            <div
                data-lookup-scope="true"
                className={`${s.passageContent} ${
                    layoutMode === 'full'
                        ? s.passageContentFull
                        : s.passageContentSplit
                } ${
                    passageFontSize === 'sm'
                        ? s.passageSm
                        : passageFontSize === 'lg'
                          ? s.passageLg
                          : s.passageMd
                }`}
            >
                {passageParagraphs.length > 0
                    ? passageParagraphs.map(renderParagraphWithEvidence)
                    : detail.passageContent}
            </div>
        </article>
    )

    const isSplitLayout = hasSplitSourcePane && layoutMode === 'split'
    const isFullWidthLayout = hasSplitSourcePane && layoutMode === 'full'

    return (
        <div className={s.workspaceStack}>
            {/* Collapsible Question-Type Analytics Table (Moodboard 3) */}
            <QuestionTypeBreakdownTable stats={typeStats} />

            {/* Fallback standalone Audio Player only when Listening has no Transcript pane */}
            {skill === 'listening' &&
                listeningAudioSrc &&
                !hasSplitSourcePane && (
                    <section
                        className={s.glassCard}
                        aria-label="Trình phát Audio Listening"
                    >
                        <AudioPlayer
                            audioUrl={listeningAudioSrc}
                            mode="practice"
                            compact
                            trackLabel={
                                detail.passageTitle ||
                                detail.partName ||
                                'Audio Listening'
                            }
                        />
                    </section>
                )}

            {/* Main Workspace: Full-Width Natural Height (Default) or 2-Column Split */}
            <div
                className={
                    isSplitLayout
                        ? s.readingSplitGrid
                        : isFullWidthLayout
                          ? s.fullWidthWorkspace
                          : s.singlePaneWrap
                }
            >
                {/* In split mode, source pane renders left; in full mode, focused question renders top followed by full-width source pane below */}
                {isSplitLayout && renderSourcePanel}

                {/* Primary Focused Single Question Glass Card */}
                <section
                    className={s.questionFocusCard}
                    aria-label={`Chi tiết Câu ${displayNumber}`}
                >
                    {/* Header: Number, Type, Correctness Badge, Points */}
                    <div className={s.questionTopBar}>
                        <div className={s.questionTitleGroup}>
                            <span className={s.questionIndexBadge}>
                                Câu {displayNumber} / {allSkillDetails.length}
                            </span>
                            <span className={s.questionTypePill}>
                                {getQuestionTypeLabel(detail.questionType)}
                            </span>
                            {detail.flaggedForReview && (
                                <span className={s.flaggedPill}>
                                    <FlagIcon size={12} />
                                    <span>Đã gắn cờ</span>
                                </span>
                            )}
                        </div>

                        <div className={s.questionScoreGroup}>
                            <span
                                className={
                                    objectiveStatus === 'correct'
                                        ? s.badgeCorrect
                                        : objectiveStatus === 'incorrect'
                                          ? s.badgeIncorrect
                                          : s.badgeUnanswered
                                }
                            >
                                {objectiveStatus === 'correct' && (
                                    <>
                                        <CheckCircleIcon size={14} />
                                        <span>Đúng</span>
                                    </>
                                )}
                                {objectiveStatus === 'incorrect' && (
                                    <>
                                        <XCircleIcon size={14} />
                                        <span>Chưa đúng</span>
                                    </>
                                )}
                                {objectiveStatus === 'unanswered' && (
                                    <>
                                        <MinusCircleIcon size={14} />
                                        <span>Bỏ qua</span>
                                    </>
                                )}
                            </span>

                            <span className={s.pointsPill}>
                                {detail.pointsEarned} / {detail.maxPoints} đ
                            </span>
                        </div>
                    </div>

                    {breadcrumbs && (
                        <div className={s.questionBreadcrumb}>
                            {breadcrumbs}
                        </div>
                    )}

                    {detail.groupInstructions && (
                        <div className={s.instructionsCallout}>
                            {detail.groupInstructions}
                        </div>
                    )}

                    {/* Question Stem */}
                    <div className={s.questionStem}>
                        {detail.questionText ||
                            'Nội dung câu hỏi đang cập nhật'}
                    </div>

                    {/* Optional Diagram / Map Visual */}
                    {detail.imageUrl && (
                        <div className={s.questionMediaWrap}>
                            <img
                                src={detail.imageUrl}
                                alt={`Hình minh họa Câu ${displayNumber}`}
                                className={s.questionMediaImg}
                            />
                        </div>
                    )}

                    {/* Option-by-option breakdown when options exist */}
                    {hasOptions ? (
                        <div
                            className={s.optionsReviewList}
                            aria-label="Các phương án trả lời"
                        >
                            {detail.options!.map((opt) => {
                                const isUserPick = isOptionMatchedByAnswer(
                                    opt.key,
                                    userAnswerRaw
                                )
                                const isRightKey = isOptionMatchedByAnswer(
                                    opt.key,
                                    correctAnswerRaw
                                )

                                let optionToneClass = s.optionRowNeutral
                                if (isRightKey) {
                                    optionToneClass = s.optionRowCorrect
                                } else if (isUserPick && !isRightKey) {
                                    optionToneClass = s.optionRowIncorrect
                                }

                                return (
                                    <div
                                        key={opt.key}
                                        className={`${s.optionRow} ${optionToneClass}`}
                                    >
                                        <span className={s.optionKey}>
                                            {opt.key}
                                        </span>
                                        <span className={s.optionText}>
                                            {opt.text}
                                        </span>
                                        <span className={s.optionTags}>
                                            {isUserPick && (
                                                <span className={s.userPickTag}>
                                                    Bạn chọn
                                                </span>
                                            )}
                                            {isRightKey && (
                                                <span
                                                    className={s.correctKeyTag}
                                                >
                                                    Đáp án đúng
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        /* Completion / Short Answer / TFNG comparison grid */
                        <div className={s.answerCompareGrid}>
                            <div
                                className={`${s.answerCompareBox} ${
                                    objectiveStatus === 'correct'
                                        ? s.compareBoxCorrect
                                        : objectiveStatus === 'incorrect'
                                          ? s.compareBoxIncorrect
                                          : s.compareBoxNeutral
                                }`}
                            >
                                <span className={s.compareLabel}>
                                    Câu trả lời của bạn
                                </span>
                                <div className={s.compareValue}>
                                    {userAnswerFormatted || (
                                        <em className={s.mutedEm}>
                                            Không trả lời
                                        </em>
                                    )}
                                </div>
                            </div>

                            <div
                                className={`${s.answerCompareBox} ${s.compareBoxCorrect}`}
                            >
                                <span className={s.compareLabel}>
                                    Đáp án đúng
                                </span>
                                <div className={s.compareValue}>
                                    {correctAnswerFormatted || (
                                        <em className={s.mutedEm}>
                                            Chưa hiển thị
                                        </em>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Pre-saved Explanation, Verbatim Passage Evidence & Chatbot Handoff */}
                    {canShowExplanation && (
                        <div className={s.explanationCard}>
                            <div className={s.explanationTopRow}>
                                <div className={s.explanationHeader}>
                                    <SparklesIcon size={15} />
                                    <span>
                                        Giải thích chi tiết &amp; Dẫn chứng
                                    </span>
                                    {activeAiExplanation && (
                                        <span className={s.aiExplainedBadge}>
                                            Có sẵn từ đề thi
                                        </span>
                                    )}
                                </div>

                                {canAskChatbot && (
                                    <button
                                        type="button"
                                        onClick={handleAskChatbot}
                                        className={s.askChatbotBtn}
                                    >
                                        <MessageSquareIcon size={14} />
                                        <span>Hỏi thêm AI Chatbot</span>
                                    </button>
                                )}
                            </div>

                            {/* 1. Verbatim Passage / Transcript Evidence Box */}
                            {(evidenceQuoteDisplay || evidenceMatch) && (
                                <div className={s.evidenceQuoteBox}>
                                    <div className={s.evidenceBoxHeader}>
                                        <div className={s.evidenceMetaGroup}>
                                            {evidenceLocationText && (
                                                <span
                                                    className={
                                                        s.evidenceLocationPill
                                                    }
                                                >
                                                    {evidenceLocationText}
                                                </span>
                                            )}
                                            <span
                                                className={
                                                    evidenceMatch?.confidence ===
                                                    'exact'
                                                        ? s.evidenceExactPill
                                                        : s.evidenceInferredPill
                                                }
                                            >
                                                {activeAiExplanation?.evidence_quote ||
                                                evidenceMatch?.confidence ===
                                                    'exact'
                                                    ? 'Dẫn chứng nguyên văn'
                                                    : 'Gợi ý khớp từ khóa'}
                                            </span>
                                        </div>

                                        {evidenceMatch &&
                                            detail.passageContent && (
                                                <button
                                                    type="button"
                                                    onClick={
                                                        handleLocateEvidence
                                                    }
                                                    className={
                                                        s.locateEvidenceBtn
                                                    }
                                                >
                                                    <CrosshairIcon size={14} />
                                                    <span>
                                                        {skill === 'listening'
                                                            ? 'Định vị trong Transcript'
                                                            : 'Định vị dẫn chứng trong bài'}
                                                    </span>
                                                </button>
                                            )}
                                    </div>

                                    {evidenceQuoteDisplay && (
                                        <blockquote
                                            className={s.evidenceBlockquote}
                                        >
                                            <span
                                                className={s.evidenceQuoteIcon}
                                                aria-hidden="true"
                                            >
                                                <QuoteIcon size={14} />
                                            </span>
                                            <span>{evidenceQuoteDisplay}</span>
                                        </blockquote>
                                    )}

                                    {activeAiExplanation?.evidence_translation && (
                                        <p className={s.evidenceTranslation}>
                                            <strong>Dịch nghĩa:</strong>{' '}
                                            {
                                                activeAiExplanation.evidence_translation
                                            }
                                        </p>
                                    )}

                                    {!activeAiExplanation?.evidence_quote &&
                                        evidenceMatch &&
                                        evidenceMatch.matchedKeywords.length >
                                            0 && (
                                            <div
                                                className={s.matchedKeywordRow}
                                            >
                                                <span
                                                    className={
                                                        s.matchedKeywordLabel
                                                    }
                                                >
                                                    Từ khóa trùng khớp:
                                                </span>
                                                {evidenceMatch.matchedKeywords.map(
                                                    (kw) => (
                                                        <span
                                                            key={kw}
                                                            className={
                                                                s.matchedKeywordChip
                                                            }
                                                        >
                                                            {kw}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                        )}
                                </div>
                            )}

                            {/* 2. Paraphrase Mapping */}
                            {activeAiExplanation?.paraphrase_pairs &&
                                activeAiExplanation.paraphrase_pairs.length >
                                    0 && (
                                    <div className={s.paraphraseSection}>
                                        <div className={s.subSectionLabel}>
                                            Đối chiếu Paraphrase (Câu hỏi ↔ Bài
                                            đọc)
                                        </div>
                                        <div className={s.paraphraseGrid}>
                                            {activeAiExplanation.paraphrase_pairs.map(
                                                (pair, idx) => (
                                                    <div
                                                        key={`${pair.in_question}-${idx}`}
                                                        className={
                                                            s.paraphraseRow
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                s.paraphraseQuestion
                                                            }
                                                        >
                                                            {pair.in_question}
                                                        </span>
                                                        <span
                                                            className={
                                                                s.paraphraseArrow
                                                            }
                                                            aria-hidden="true"
                                                        >
                                                            →
                                                        </span>
                                                        <span
                                                            className={
                                                                s.paraphrasePassage
                                                            }
                                                        >
                                                            {pair.in_passage}
                                                        </span>
                                                        {pair.note && (
                                                            <span
                                                                className={
                                                                    s.paraphraseNote
                                                                }
                                                            >
                                                                {pair.note}
                                                            </span>
                                                        )}
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </div>
                                )}

                            {/* 3. Reasoning / Author Note */}
                            <div className={s.reasoningBlock}>
                                {activeAiExplanation?.summary && (
                                    <p className={s.explanationSummary}>
                                        {activeAiExplanation.summary}
                                    </p>
                                )}

                                {activeAiExplanation?.why_correct && (
                                    <div className={s.reasoningItem}>
                                        <span className={s.subSectionLabel}>
                                            Vì sao đáp án đúng
                                        </span>
                                        <div className={s.markdownBody}>
                                            <ReactMarkdown>
                                                {
                                                    activeAiExplanation.why_correct
                                                }
                                            </ReactMarkdown>
                                        </div>
                                    </div>
                                )}

                                {showAuthorNote && (
                                    <div className={s.reasoningItem}>
                                        {whyCorrectText && (
                                            <span className={s.subSectionLabel}>
                                                Ghi chú đáp án
                                            </span>
                                        )}
                                        <div className={s.markdownBody}>
                                            <ReactMarkdown>
                                                {authorNoteText}
                                            </ReactMarkdown>
                                        </div>
                                    </div>
                                )}

                                {!activeAiExplanation && !authorNoteText && (
                                    <p className={s.explanationFallbackCopy}>
                                        {correctAnswerFormatted ? (
                                            <>
                                                Đáp án chính xác là{' '}
                                                <strong>
                                                    {correctAnswerFormatted}
                                                </strong>
                                                .
                                                {evidenceMatch
                                                    ? ' Hệ thống đã đánh dấu câu trùng khớp từ khóa trong bài đọc để bạn đối chiếu nhanh, hoặc bấm “Hỏi thêm AI Chatbot” nếu cần giải thích sâu hơn.'
                                                    : ' Bạn có thể bấm “Hỏi thêm AI Chatbot” để được giải thích chi tiết từng bước câu hỏi này.'}
                                            </>
                                        ) : (
                                            'Bạn có thể bấm “Hỏi thêm AI Chatbot” để trao đổi thêm về câu hỏi này.'
                                        )}
                                    </p>
                                )}
                            </div>

                            {/* 4. Distractor / Mistake Analysis */}
                            {activeAiExplanation?.why_wrong && (
                                <div className={s.distractorAlertBox}>
                                    <span className={s.subSectionLabel}>
                                        {objectiveStatus === 'incorrect'
                                            ? 'Vì sao lựa chọn của bạn chưa đúng'
                                            : 'Bẫy cần tránh ở câu này'}
                                    </span>
                                    <p className={s.distractorText}>
                                        {activeAiExplanation.why_wrong}
                                    </p>
                                </div>
                            )}

                            {/* 5. Exam Strategy Tip */}
                            {activeAiExplanation?.exam_tip && (
                                <div className={s.examTipBanner}>
                                    <strong>Mẹo làm bài:</strong>{' '}
                                    {activeAiExplanation.exam_tip}
                                </div>
                            )}

                            {/* 6. 1-Click Save Wrong Question to FSRS Flashcard */}
                            {objectiveStatus === 'incorrect' && (
                                <div style={{ marginTop: 12 }}>
                                    {savedFlashcardQids[detail.questionId] ? (
                                        <span
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                padding: '6px 12px',
                                                borderRadius: 999,
                                                fontSize: '0.82rem',
                                                fontWeight: 600,
                                                color: '#166534',
                                                background:
                                                    'rgba(22, 163, 74, 0.12)',
                                            }}
                                        >
                                            Đã lưu Flashcard
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            className={s.stepperBtn}
                                            disabled={
                                                savingFlashcardQid ===
                                                detail.questionId
                                            }
                                            onClick={() =>
                                                void handleSaveQuestionToFlashcard(
                                                    detail
                                                )
                                            }
                                        >
                                            {savingFlashcardQid ===
                                            detail.questionId
                                                ? 'Đang lưu...'
                                                : 'Lưu thành Flashcard ôn tập'}
                                        </button>
                                    )}
                                    {saveFlashcardError && (
                                        <p
                                            role="alert"
                                            style={{
                                                color: '#b91c1c',
                                                fontSize: '0.82rem',
                                                marginTop: 6,
                                            }}
                                        >
                                            {saveFlashcardError}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* One-by-One Question Stepper */}
                    <div className={s.stepperFooter}>
                        <button
                            type="button"
                            className={s.stepperBtn}
                            disabled={prevIndex === null}
                            onClick={() => {
                                if (prevIndex !== null) {
                                    onSelectQuestion(prevIndex)
                                }
                            }}
                        >
                            <ArrowLeftIcon size={16} />
                            <span>Câu trước</span>
                        </button>

                        <div className={s.stepperMeta}>
                            <span>
                                Câu {activeIndex + 1} / {allSkillDetails.length}
                            </span>
                            <span className={s.stepperHint}>
                                Phím ← / → để chuyển câu
                            </span>
                        </div>

                        <button
                            type="button"
                            className={`${s.stepperBtn} ${s.stepperBtnPrimary}`}
                            disabled={nextIndex === null}
                            onClick={() => {
                                if (nextIndex !== null) {
                                    onSelectQuestion(nextIndex)
                                }
                            }}
                        >
                            <span>Câu tiếp theo</span>
                            <ArrowRightIcon size={16} />
                        </button>
                    </div>
                </section>

                {/* In Full-Width mode (default), full passage / transcript displays naturally below without sliding */}
                {isFullWidthLayout && renderSourcePanel}
            </div>
        </div>
    )
}

export default ObjectiveQuestionWorkspace
