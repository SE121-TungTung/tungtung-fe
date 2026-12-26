import React, { useId, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { useDialog } from '@/hooks/useDialog'
import { getQuestionTypeLabel } from '@/lib/test'
import {
    QuestionType,
    type QuestionResultDetail,
    type WritingCorrectionItem,
} from '@/types/test.types'
import s from '../TestResultPage.module.css'
import {
    countWords,
    extractRubricEntries,
    parseLegacyWritingCorrections,
} from './resultHelpers'
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    LockIcon,
    MessageSquareIcon,
    PenLineIcon,
    SparklesIcon,
    TrendingUpIcon,
} from './ResultIcons'

interface WritingResultViewProps {
    skillDetails: QuestionResultDetail[]
    activeIndex: number
    onSelectQuestion: (index: number) => void
    attemptTeacherFeedback?: string | null
    isGuestStudent: boolean
}

type WritingTabKey = 'corrections' | 'essay' | 'feedback' | 'model'

interface EssaySegment {
    text: string
    correction: WritingCorrectionItem | null
    correctionIndex: number
}

function buildEssaySegments(
    essay: string,
    corrections: WritingCorrectionItem[]
): EssaySegment[] {
    if (!essay) return []
    if (corrections.length === 0) {
        return [{ text: essay, correction: null, correctionIndex: -1 }]
    }

    const lowerEssay = essay.toLowerCase()
    const matches: Array<{
        start: number
        end: number
        correction: WritingCorrectionItem
        correctionIndex: number
    }> = []

    corrections.forEach((corr, idx) => {
        const needle = corr.original?.trim()
        if (!needle || needle.length < 2) return

        let start = essay.indexOf(needle)
        if (start === -1) {
            start = lowerEssay.indexOf(needle.toLowerCase())
        }
        if (start === -1) return

        const end = start + needle.length
        const overlaps = matches.some(
            (m) => !(end <= m.start || start >= m.end)
        )
        if (!overlaps) {
            matches.push({ start, end, correction: corr, correctionIndex: idx })
        }
    })

    if (matches.length === 0) {
        return [{ text: essay, correction: null, correctionIndex: -1 }]
    }

    matches.sort((a, b) => a.start - b.start)

    const segments: EssaySegment[] = []
    let cursor = 0
    for (const m of matches) {
        if (m.start > cursor) {
            segments.push({
                text: essay.slice(cursor, m.start),
                correction: null,
                correctionIndex: -1,
            })
        }
        segments.push({
            text: essay.slice(m.start, m.end),
            correction: m.correction,
            correctionIndex: m.correctionIndex,
        })
        cursor = m.end
    }
    if (cursor < essay.length) {
        segments.push({
            text: essay.slice(cursor),
            correction: null,
            correctionIndex: -1,
        })
    }

    return segments
}

function getCategoryLabel(category: string | undefined): string {
    switch ((category || '').toLowerCase()) {
        case 'grammar':
            return 'Ngữ pháp'
        case 'vocabulary':
            return 'Từ vựng'
        case 'spelling':
            return 'Chính tả'
        case 'coherence':
            return 'Mạch lạc'
        case 'task':
            return 'Nội dung'
        default:
            return 'Sửa lỗi'
    }
}

export const WritingResultView: React.FC<WritingResultViewProps> = ({
    skillDetails,
    activeIndex,
    onSelectQuestion,
    attemptTeacherFeedback,
    isGuestStudent,
}) => {
    const { alert: showAlert } = useDialog()
    const [activeTab, setActiveTab] = useState<WritingTabKey>('corrections')
    const [categoryFilter, setCategoryFilter] = useState<string>('all')
    const [selectedEssayCorrectionIdx, setSelectedEssayCorrectionIdx] =
        useState<number | null>(null)
    const [chartExpanded, setChartExpanded] = useState(false)
    const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})
    const baseId = useId()

    const detail = skillDetails[activeIndex] ?? null

    const corrections = useMemo<WritingCorrectionItem[]>(() => {
        if (!detail) return []
        const structured = detail.responseData?.corrections
        if (Array.isArray(structured) && structured.length > 0) {
            return structured
        }
        return parseLegacyWritingCorrections(detail.aiFeedback)
    }, [detail])

    const languageUpgrades = useMemo(() => {
        const list = detail?.responseData?.language_upgrades
        return Array.isArray(list) ? list : []
    }, [detail])

    const filteredCorrections = useMemo(() => {
        if (categoryFilter === 'all') return corrections
        return corrections.filter(
            (c) => (c.category || 'grammar').toLowerCase() === categoryFilter
        )
    }, [corrections, categoryFilter])

    const essayText = detail?.userAnswer || ''
    const essaySegments = useMemo(
        () => buildEssaySegments(essayText, corrections),
        [essayText, corrections]
    )

    if (!detail) {
        return (
            <section className={s.glassCard}>
                <p className={s.emptyDetails}>
                    Không có dữ liệu bài viết Writing cho lượt thi này.
                </p>
            </section>
        )
    }

    const rubricEntries = extractRubricEntries(detail, 'writing')
    const isTask1 = detail.questionType === QuestionType.WRITING_TASK_1
    const recommendedWords = isTask1 ? 150 : 250
    const wordCount =
        detail.responseData?.word_count ?? countWords(detail.userAnswer)
    const meetsWordCount = wordCount >= recommendedWords

    const modelEssay =
        detail.responseData?.upgraded_version ||
        detail.responseData?.better_version ||
        null
    const effectiveTeacherFeedback =
        detail.teacherFeedback || attemptTeacherFeedback || null
    const imageDescription = detail.responseData?.image_description || null

    const tabs: Array<{
        key: WritingTabKey
        label: string
        count?: number
    }> = [
        {
            key: 'corrections',
            label: 'Sửa lỗi & Nâng cấp',
            count: corrections.length + languageUpgrades.length,
        },
        { key: 'essay', label: 'Bài viết của bạn' },
        { key: 'feedback', label: 'Nhận xét chi tiết' },
        { key: 'model', label: 'Bài mẫu Band 8+' },
    ]

    const selectTab = (key: WritingTabKey) => {
        setActiveTab(key)
        tabRefs.current[key]?.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
        })
    }

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        const idx = tabs.findIndex((t) => t.key === activeTab)
        let nextIdx = -1
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length
        else if (e.key === 'ArrowLeft')
            nextIdx = (idx - 1 + tabs.length) % tabs.length
        else if (e.key === 'Home') nextIdx = 0
        else if (e.key === 'End') nextIdx = tabs.length - 1

        if (nextIdx >= 0) {
            e.preventDefault()
            const targetKey = tabs[nextIdx].key
            selectTab(targetKey)
            tabRefs.current[targetKey]?.focus()
        }
    }

    const selectedEssayCorrection =
        selectedEssayCorrectionIdx !== null
            ? (corrections[selectedEssayCorrectionIdx] ?? null)
            : null

    const categoriesAvailable = Array.from(
        new Set(corrections.map((c) => (c.category || 'grammar').toLowerCase()))
    )

    return (
        <div className={s.workspaceStack}>
            {/* Prompt + Task Stepper Card */}
            <section className={s.glassCard} aria-label="Đề bài Writing">
                <div className={s.questionTopBar}>
                    <div className={s.questionTitleGroup}>
                        <span className={s.skillBadgeWriting}>
                            <PenLineIcon size={14} />
                            <span>
                                {getQuestionTypeLabel(detail.questionType)}
                            </span>
                        </span>
                        {skillDetails.length > 1 && (
                            <span className={s.questionIndexBadge}>
                                Phần {activeIndex + 1} / {skillDetails.length}
                            </span>
                        )}
                    </div>

                    <div className={s.questionScoreGroup}>
                        <span
                            className={
                                meetsWordCount ? s.wordCountOk : s.wordCountWarn
                            }
                        >
                            {wordCount} / {recommendedWords} từ
                        </span>
                        {(detail.teacherBandScore ??
                            detail.bandScore ??
                            detail.aiBandScore) != null && (
                            <span className={s.bandPill}>
                                Band{' '}
                                {(detail.teacherBandScore ??
                                    detail.bandScore ??
                                    detail.aiBandScore)!.toFixed(1)}
                            </span>
                        )}
                    </div>
                </div>

                <div className={s.writingPromptBox}>
                    {detail.questionText || 'Đề bài Writing'}
                </div>

                {detail.imageUrl && (
                    <div className={s.chartPreviewWrap}>
                        <button
                            type="button"
                            className={s.chartToggleBtn}
                            onClick={() => setChartExpanded((p) => !p)}
                        >
                            <img
                                src={detail.imageUrl}
                                alt="Biểu đồ Writing Task 1"
                                className={
                                    chartExpanded
                                        ? s.chartImgExpanded
                                        : s.chartImgCompact
                                }
                            />
                            <span className={s.chartZoomHint}>
                                {chartExpanded
                                    ? 'Thu gọn hình'
                                    : 'Nhấn để phóng to biểu đồ'}
                            </span>
                        </button>
                    </div>
                )}

                {skillDetails.length > 1 && (
                    <div className={s.miniStepperRow}>
                        <button
                            type="button"
                            className={s.stepperBtn}
                            disabled={activeIndex <= 0}
                            onClick={() => onSelectQuestion(activeIndex - 1)}
                        >
                            <ArrowLeftIcon size={15} />
                            <span>Task trước</span>
                        </button>
                        <button
                            type="button"
                            className={`${s.stepperBtn} ${s.stepperBtnPrimary}`}
                            disabled={activeIndex >= skillDetails.length - 1}
                            onClick={() => onSelectQuestion(activeIndex + 1)}
                        >
                            <span>Task tiếp theo</span>
                            <ArrowRightIcon size={15} />
                        </button>
                    </div>
                )}
            </section>

            {/* 4-Criteria Writing Rubric Glass Grid */}
            {rubricEntries.length > 0 && (
                <section
                    className={s.glassCard}
                    aria-label="Điểm theo 4 tiêu chí Writing IELTS"
                >
                    <div className={s.sectionHeaderCompact}>
                        <h3 className={s.cardHeading}>
                            Chấm điểm 4 tiêu chí IELTS Writing
                        </h3>
                        <span className={s.sourceBadge}>
                            {detail.teacherRubricScores
                                ? 'Giảng viên thẩm định'
                                : 'Đánh giá bởi AI'}
                        </span>
                    </div>

                    {detail.aiBandScore != null &&
                        detail.teacherBandScore != null && (
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 12,
                                    flexWrap: 'wrap',
                                    marginBottom: 14,
                                    padding: '10px 14px',
                                    borderRadius: 12,
                                    border: '1px solid var(--glass-panel-border)',
                                    background: 'var(--glass-subcard-bg)',
                                    fontSize: 13,
                                }}
                            >
                                <span>
                                    AI đề xuất:{' '}
                                    <strong>
                                        {detail.aiBandScore.toFixed(1)}
                                    </strong>
                                </span>
                                <span>·</span>
                                <span>
                                    Giảng viên:{' '}
                                    <strong>
                                        {detail.teacherBandScore.toFixed(1)}
                                    </strong>
                                </span>
                                <span>·</span>
                                <span>
                                    Độ lệch:{' '}
                                    <strong>
                                        {detail.teacherBandScore -
                                            detail.aiBandScore >
                                        0
                                            ? '+'
                                            : ''}
                                        {(
                                            detail.teacherBandScore -
                                            detail.aiBandScore
                                        ).toFixed(1)}{' '}
                                        Band
                                    </strong>
                                </span>
                            </div>
                        )}

                    <div className={s.rubricGrid}>
                        {rubricEntries.map((item) => (
                            <div key={item.key} className={s.rubricCard}>
                                <div className={s.rubricCardTop}>
                                    <div>
                                        <span className={s.rubricCode}>
                                            {item.shortCode}
                                        </span>
                                        <h4 className={s.rubricName}>
                                            {item.label}
                                        </h4>
                                    </div>
                                    <span className={s.rubricScoreValue}>
                                        {item.score.toFixed(1)}
                                    </span>
                                </div>

                                <div
                                    className={s.rubricTrack}
                                    aria-hidden="true"
                                >
                                    <div
                                        className={s.rubricFill}
                                        style={{
                                            width: `${Math.min(100, (item.score / 9) * 100)}%`,
                                        }}
                                    />
                                </div>

                                {item.aiScore != null &&
                                    item.teacherScore != null && (
                                        <p
                                            className={s.rubricShortNote}
                                            style={{ fontSize: 12 }}
                                        >
                                            AI: {item.aiScore.toFixed(1)} · GV:{' '}
                                            {item.teacherScore.toFixed(1)}
                                        </p>
                                    )}

                                {item.shortFeedback && (
                                    <p className={s.rubricShortNote}>
                                        {item.shortFeedback}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Tabbed Writing Review Workspace (Moodboard 1 & 4) */}
            <section
                className={`${s.glassCard} ${isGuestStudent ? s.freemiumWrapper : ''}`}
                aria-label="Phân tích và sửa lỗi bài viết"
            >
                <div className={isGuestStudent ? s.freemiumBlur : ''}>
                    <div
                        role="tablist"
                        aria-label="Các mục xem lại bài viết"
                        className={s.tabList}
                        onKeyDown={handleTabKeyDown}
                    >
                        {tabs.map((tab) => {
                            const isSelected = activeTab === tab.key
                            const tabId = `${baseId}-tab-${tab.key}`
                            return (
                                <button
                                    key={tab.key}
                                    ref={(el) => {
                                        tabRefs.current[tab.key] = el
                                    }}
                                    id={tabId}
                                    type="button"
                                    role="tab"
                                    aria-selected={isSelected}
                                    tabIndex={isSelected ? 0 : -1}
                                    className={s.tabButton}
                                    onClick={() => selectTab(tab.key)}
                                >
                                    <span>{tab.label}</span>
                                    {typeof tab.count === 'number' &&
                                        tab.count > 0 && (
                                            <span className={s.tabBadge}>
                                                {tab.count}
                                            </span>
                                        )}
                                </button>
                            )
                        })}
                    </div>

                    {/* Panel 1: Corrections & Language Upgrades (Moodboard 1) */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-tab-corrections`}
                        hidden={activeTab !== 'corrections'}
                    >
                        <div className={s.tabPanelBody}>
                            {categoriesAvailable.length > 1 && (
                                <div
                                    className={s.filterChipRow}
                                    role="group"
                                    aria-label="Lọc theo loại lỗi"
                                >
                                    <button
                                        type="button"
                                        onClick={() => setCategoryFilter('all')}
                                        className={`${s.filterChip} ${
                                            categoryFilter === 'all'
                                                ? s.filterChipActive
                                                : ''
                                        }`}
                                        aria-pressed={categoryFilter === 'all'}
                                    >
                                        Tất cả ({corrections.length})
                                    </button>
                                    {categoriesAvailable.map((cat) => (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() =>
                                                setCategoryFilter(cat)
                                            }
                                            className={`${s.filterChip} ${
                                                categoryFilter === cat
                                                    ? s.filterChipActive
                                                    : ''
                                            }`}
                                            aria-pressed={
                                                categoryFilter === cat
                                            }
                                        >
                                            {getCategoryLabel(cat)}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {filteredCorrections.length === 0 ? (
                                <div className={s.emptyTabNote}>
                                    Chưa có danh sách lỗi trích xuất tự động cho
                                    bài viết này. Bạn có thể xem phân tích đầy
                                    đủ ở tab Nhận xét chi tiết.
                                </div>
                            ) : (
                                <div className={s.correctionsList}>
                                    {filteredCorrections.map((corr, idx) => (
                                        <article
                                            key={`${corr.original}-${idx}`}
                                            className={s.correctionCard}
                                        >
                                            <div
                                                className={s.correctionDiffRow}
                                            >
                                                <span
                                                    className={
                                                        s.correctionTagWrong
                                                    }
                                                >
                                                    Bạn viết
                                                </span>
                                                <p
                                                    className={
                                                        s.correctionSentenceOld
                                                    }
                                                >
                                                    {corr.sentence_original ? (
                                                        corr.sentence_original
                                                    ) : (
                                                        <span
                                                            className={
                                                                s.wavyError
                                                            }
                                                        >
                                                            {corr.original}
                                                        </span>
                                                    )}
                                                </p>
                                            </div>

                                            <div
                                                className={s.correctionDiffRow}
                                            >
                                                <span
                                                    className={
                                                        s.correctionTagRight
                                                    }
                                                >
                                                    Sửa lại
                                                </span>
                                                <p
                                                    className={
                                                        s.correctionSentenceNew
                                                    }
                                                >
                                                    {corr.sentence_corrected ||
                                                        corr.corrected}
                                                </p>
                                            </div>

                                            <div
                                                className={s.correctionFixMeta}
                                            >
                                                <span
                                                    className={
                                                        s.fixCategoryBadge
                                                    }
                                                >
                                                    {corr.label ||
                                                        getCategoryLabel(
                                                            corr.category
                                                        )}
                                                </span>
                                                <span
                                                    className={s.fixInlinePill}
                                                >
                                                    <del>{corr.original}</del>
                                                    <span aria-hidden="true">
                                                        →
                                                    </span>
                                                    <strong>
                                                        {corr.corrected}
                                                    </strong>
                                                </span>
                                            </div>

                                            {corr.explanation && (
                                                <p
                                                    className={
                                                        s.correctionExplanation
                                                    }
                                                >
                                                    {corr.explanation}
                                                </p>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            )}

                            {languageUpgrades.length > 0 && (
                                <div className={s.upgradesSection}>
                                    <h4 className={s.upgradesHeading}>
                                        <TrendingUpIcon size={16} />
                                        <span>
                                            Nâng cấp diễn đạt học thuật (Lexical
                                            Upgrades)
                                        </span>
                                    </h4>
                                    <div className={s.upgradesGrid}>
                                        {languageUpgrades.map((upg, idx) => (
                                            <div
                                                key={`${upg.original}-${idx}`}
                                                className={s.upgradeCard}
                                            >
                                                <div className={s.upgradePair}>
                                                    <span
                                                        className={s.upgradeOld}
                                                    >
                                                        {upg.original}
                                                    </span>
                                                    <span aria-hidden="true">
                                                        →
                                                    </span>
                                                    <strong
                                                        className={s.upgradeNew}
                                                    >
                                                        {upg.upgraded}
                                                    </strong>
                                                </div>
                                                {upg.reason && (
                                                    <p
                                                        className={
                                                            s.upgradeReason
                                                        }
                                                    >
                                                        {upg.reason}
                                                    </p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Panel 2: Interactive Annotated Essay (Moodboard 4) */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-tab-essay`}
                        hidden={activeTab !== 'essay'}
                    >
                        <div className={s.tabPanelBody}>
                            {!essayText.trim() ? (
                                <div className={s.emptyTabNote}>
                                    Học viên chưa nhập nội dung bài viết.
                                </div>
                            ) : (
                                <>
                                    {corrections.length > 0 && (
                                        <p className={s.essayLegend}>
                                            Nhấn vào các cụm từ được tô sáng bên
                                            dưới để xem gợi ý chỉnh sửa ngay tại
                                            chỗ.
                                        </p>
                                    )}
                                    <div className={s.annotatedEssayBox}>
                                        {essaySegments.map((seg, i) =>
                                            seg.correction ? (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedEssayCorrectionIdx(
                                                            seg.correctionIndex
                                                        )
                                                    }
                                                    className={`${s.essayHighlightBtn} ${
                                                        selectedEssayCorrectionIdx ===
                                                        seg.correctionIndex
                                                            ? s.essayHighlightBtnActive
                                                            : ''
                                                    }`}
                                                >
                                                    <span
                                                        className={s.wavyError}
                                                    >
                                                        {seg.text}
                                                    </span>
                                                    <span
                                                        className={
                                                            s.inlineFixChip
                                                        }
                                                    >
                                                        {
                                                            seg.correction
                                                                .corrected
                                                        }
                                                    </span>
                                                </button>
                                            ) : (
                                                <span key={i}>{seg.text}</span>
                                            )
                                        )}
                                    </div>

                                    {selectedEssayCorrection && (
                                        <div className={s.selectedFixDrawer}>
                                            <div
                                                className={s.correctionFixMeta}
                                            >
                                                <span
                                                    className={
                                                        s.fixCategoryBadge
                                                    }
                                                >
                                                    {selectedEssayCorrection.label ||
                                                        getCategoryLabel(
                                                            selectedEssayCorrection.category
                                                        )}
                                                </span>
                                                <span
                                                    className={s.fixInlinePill}
                                                >
                                                    <del>
                                                        {
                                                            selectedEssayCorrection.original
                                                        }
                                                    </del>
                                                    <span aria-hidden="true">
                                                        →
                                                    </span>
                                                    <strong>
                                                        {
                                                            selectedEssayCorrection.corrected
                                                        }
                                                    </strong>
                                                </span>
                                            </div>
                                            {selectedEssayCorrection.explanation && (
                                                <p
                                                    className={
                                                        s.correctionExplanation
                                                    }
                                                >
                                                    {
                                                        selectedEssayCorrection.explanation
                                                    }
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Panel 3: Teacher + Detailed AI Feedback */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-tab-feedback`}
                        hidden={activeTab !== 'feedback'}
                    >
                        <div className={s.tabPanelBody}>
                            {effectiveTeacherFeedback && (
                                <div className={s.teacherFeedbackCard}>
                                    <div className={s.teacherFeedbackHeader}>
                                        <MessageSquareIcon size={16} />
                                        <span>Nhận xét của giảng viên</span>
                                    </div>
                                    <p className={s.teacherFeedbackText}>
                                        {effectiveTeacherFeedback}
                                    </p>
                                </div>
                            )}

                            {imageDescription && (
                                <div className={s.visionGroundTruthBox}>
                                    <h4 className={s.visionHeading}>
                                        Dữ liệu đối chiếu biểu đồ (Vision AI)
                                    </h4>
                                    <p className={s.visionText}>
                                        {imageDescription}
                                    </p>
                                </div>
                            )}

                            {detail.aiFeedback ? (
                                <div className={s.aiDetailedCard}>
                                    <div className={s.aiDetailedHeader}>
                                        <SparklesIcon size={16} />
                                        <span>Đánh giá chi tiết từ AI</span>
                                    </div>
                                    <div className={s.markdownBody}>
                                        <ReactMarkdown>
                                            {detail.aiFeedback}
                                        </ReactMarkdown>
                                    </div>
                                </div>
                            ) : (
                                !effectiveTeacherFeedback && (
                                    <div className={s.emptyTabNote}>
                                        Bài viết đang chờ giảng viên hoặc hệ
                                        thống chấm điểm chi tiết.
                                    </div>
                                )
                            )}
                        </div>
                    </div>

                    {/* Panel 4: Band 8+ Model Essay */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-tab-model`}
                        hidden={activeTab !== 'model'}
                    >
                        <div className={s.tabPanelBody}>
                            {modelEssay ? (
                                <div className={s.modelAnswerCard}>
                                    <div className={s.modelAnswerHeader}>
                                        <TrendingUpIcon size={16} />
                                        <span>
                                            Phiên bản nâng cấp chuẩn Band 8.0+
                                        </span>
                                    </div>
                                    <div className={s.modelAnswerText}>
                                        {modelEssay}
                                    </div>
                                </div>
                            ) : (
                                <div className={s.emptyTabNote}>
                                    Phiên bản bài viết nâng cấp Band 8+ sẽ được
                                    tạo cho các bài nộp mới từ trình chấm AI
                                    nâng cao.
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {isGuestStudent && (
                    <div className={s.freemiumOverlay}>
                        <div className={s.freemiumIcon}>
                            <LockIcon size={26} />
                        </div>
                        <div className={s.freemiumText}>
                            Đăng ký thành viên để mở khóa sửa lỗi chi tiết & bài
                            mẫu Band 8+
                        </div>
                        <ButtonPrimary
                            onClick={() =>
                                showAlert(
                                    'Vui lòng liên hệ trung tâm TungTung để nâng cấp tài khoản học viên chính thức.',
                                    'Nâng cấp tài khoản'
                                )
                            }
                        >
                            Nâng cấp tài khoản
                        </ButtonPrimary>
                    </div>
                )}
            </section>
        </div>
    )
}

export default WritingResultView
