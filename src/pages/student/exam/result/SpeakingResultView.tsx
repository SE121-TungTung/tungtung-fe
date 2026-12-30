import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { useDialog } from '@/hooks/useDialog'
import { addToPronunciationWordList } from '@/lib/pronunciation'
import { getQuestionTypeLabel } from '@/lib/test'
import type {
    PronunciationWordDetail,
    QuestionResultDetail,
} from '@/types/test.types'
import s from '../TestResultPage.module.css'
import {
    extractRubricEntries,
    extractWeakPronunciationWords,
    formatDuration,
    normalizePronunciationScore,
} from './resultHelpers'
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BookOpenIcon,
    LockIcon,
    MessageSquareIcon,
    MicIcon,
    SparklesIcon,
    TrendingUpIcon,
} from './ResultIcons'

interface SpeakingResultViewProps {
    skillDetails: QuestionResultDetail[]
    activeIndex: number
    onSelectQuestion: (index: number) => void
    attemptTeacherFeedback?: string | null
    isGuestStudent: boolean
}

type SpeakingTabKey = 'pronunciation' | 'transcript' | 'upgrade' | 'feedback'

export const SpeakingResultView: React.FC<SpeakingResultViewProps> = ({
    skillDetails,
    activeIndex,
    onSelectQuestion,
    attemptTeacherFeedback,
    isGuestStudent,
}) => {
    const navigate = useNavigate()
    const { alert: showAlert } = useDialog()
    const [activeTab, setActiveTab] = useState<SpeakingTabKey>('pronunciation')
    const [wordFilter, setWordFilter] = useState<'all' | 'needs_work'>('all')
    const [selectedWord, setSelectedWord] =
        useState<PronunciationWordDetail | null>(null)
    const [isSavingWordList, setIsSavingWordList] = useState(false)
    const [wordListFeedback, setWordListFeedback] = useState<string | null>(
        null
    )
    const [wordListError, setWordListError] = useState<string | null>(null)
    const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})
    const baseId = useId()

    const detail = skillDetails[activeIndex] ?? null
    const activeQidRef = useRef<string | null>(detail?.questionId ?? null)

    useEffect(() => {
        activeQidRef.current = detail?.questionId ?? null
        setSelectedWord(null)
        setWordListFeedback(null)
        setWordListError(null)
    }, [activeIndex, detail?.questionId])

    const breakdown = useMemo(() => {
        const raw = detail?.responseData?.pronunciation_breakdown
        return Array.isArray(raw) ? raw : []
    }, [detail])

    const weakWords = useMemo(
        () =>
            extractWeakPronunciationWords(detail ? [detail] : skillDetails, 8),
        [detail, skillDetails]
    )

    const filteredWords = useMemo(() => {
        if (wordFilter === 'all') return breakdown
        return breakdown.filter((w) => !w.is_correct)
    }, [breakdown, wordFilter])

    const handlePracticeWord = (word: string) => {
        const clean = word.trim()
        if (!clean) return
        const params = new URLSearchParams({
            text: clean,
            type: 'word',
            source: 'speaking',
        })
        if (weakWords.length > 0) {
            params.set('weakWords', weakWords.map((w) => w.word).join(','))
        }
        navigate(`/student/pronunciation?${params.toString()}`)
    }

    const handleSaveWeakWordsToList = async () => {
        if (isSavingWordList || weakWords.length === 0) return
        const targetQid = detail?.questionId ?? null
        setIsSavingWordList(true)
        setWordListFeedback(null)
        setWordListError(null)
        try {
            const results = await Promise.allSettled(
                weakWords.map((item) =>
                    addToPronunciationWordList({
                        target_text: item.word,
                        target_type: 'word',
                        ipa: item.phonemesExpected || null,
                    })
                )
            )
            if (activeQidRef.current !== targetQid) return
            const saved = results.filter((r) => r.status === 'fulfilled').length
            const failed = results.length - saved
            if (saved > 0 && failed === 0) {
                setWordListFeedback(
                    `Đã lưu ${saved} từ cần khắc phục vào danh sách luyện phát âm.`
                )
            } else if (saved > 0 && failed > 0) {
                setWordListFeedback(
                    `Đã lưu ${saved}/${results.length} từ cần khắc phục vào danh sách luyện phát âm.`
                )
                setWordListError(
                    `${failed} từ chưa thể lưu, vui lòng thử lại sau.`
                )
            } else {
                const firstErr = results.find((r) => r.status === 'rejected')
                const reason =
                    firstErr && firstErr.status === 'rejected'
                        ? firstErr.reason
                        : null
                setWordListError(
                    reason instanceof Error
                        ? reason.message
                        : 'Không thể lưu danh sách từ cá nhân.'
                )
            }
        } finally {
            setIsSavingWordList(false)
        }
    }

    if (!detail) {
        return (
            <section className={s.glassCard}>
                <p className={s.emptyDetails}>
                    Không có dữ liệu bài nói Speaking cho lượt thi này.
                </p>
            </section>
        )
    }

    const displayNum = detail.orderNumber ?? activeIndex + 1
    const rubricEntries = extractRubricEntries(detail, 'speaking')
    const speechMetrics = detail.responseData?.speech_metrics
    const refinedTranscript = detail.responseData?.refined_transcript || null
    const betterVersion = detail.responseData?.better_version || null
    const expectedIpa = detail.responseData?.expected_ipa || null
    const actualIpa = detail.responseData?.actual_ipa || null
    const effectiveTeacherFeedback =
        detail.teacherFeedback || attemptTeacherFeedback || null

    const correctWordsCount = breakdown.filter((w) => w.is_correct).length
    const pronAccuracyPct =
        breakdown.length > 0
            ? Math.round((correctWordsCount / breakdown.length) * 100)
            : null

    const tabs: Array<{
        key: SpeakingTabKey
        label: string
        count?: number
    }> = [
        {
            key: 'pronunciation',
            label: 'Phát âm IPA',
            count: breakdown.length,
        },
        { key: 'transcript', label: 'Bản chép & Sửa lỗi' },
        { key: 'upgrade', label: 'Nâng cấp Band 8+' },
        { key: 'feedback', label: 'Nhận xét chi tiết' },
    ]

    const selectTab = (key: SpeakingTabKey) => {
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

    return (
        <div className={s.workspaceStack}>
            {/* Prompt + Recording Player + Acoustic Metrics */}
            <section
                className={s.glassCard}
                aria-label="Câu hỏi và bản ghi âm Speaking"
            >
                <div className={s.questionTopBar}>
                    <div className={s.questionTitleGroup}>
                        <span className={s.skillBadgeSpeaking}>
                            <MicIcon size={14} />
                            <span>
                                {getQuestionTypeLabel(detail.questionType)}
                            </span>
                        </span>
                        <span className={s.questionIndexBadge}>
                            Câu {displayNum} / {skillDetails.length}
                        </span>
                    </div>

                    <div className={s.questionScoreGroup}>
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
                        <span className={s.pointsPill}>
                            {detail.pointsEarned} / {detail.maxPoints} đ
                        </span>
                    </div>
                </div>

                <div className={s.questionStem}>
                    {detail.questionText || 'Đề bài Speaking'}
                </div>

                {detail.audioResponseUrl ? (
                    <div className={s.speakingAudioCard}>
                        <div className={s.speakingAudioLabel}>
                            <MicIcon size={15} />
                            <span>Bản ghi âm của bạn</span>
                        </div>
                        <audio
                            controls
                            src={detail.audioResponseUrl}
                            className={s.fullAudioPlayer}
                        />
                    </div>
                ) : (
                    <div className={s.emptyTabNote}>
                        Chưa có file ghi âm cho câu hỏi này.
                    </div>
                )}

                {speechMetrics && (
                    <div className={s.speechMetricsStrip}>
                        {speechMetrics.wpm != null && (
                            <div className={s.metricPillBox}>
                                <span className={s.metricLabel}>
                                    Tốc độ nói
                                </span>
                                <strong className={s.metricValue}>
                                    {Math.round(speechMetrics.wpm)} WPM
                                </strong>
                            </div>
                        )}
                        {speechMetrics.pause_ratio != null && (
                            <div className={s.metricPillBox}>
                                <span className={s.metricLabel}>
                                    Tỷ lệ ngập ngừng
                                </span>
                                <strong className={s.metricValue}>
                                    {Math.round(
                                        speechMetrics.pause_ratio * 100
                                    )}
                                    %
                                </strong>
                            </div>
                        )}
                        {speechMetrics.duration_seconds != null && (
                            <div className={s.metricPillBox}>
                                <span className={s.metricLabel}>
                                    Thời lượng
                                </span>
                                <strong className={s.metricValue}>
                                    {formatDuration(
                                        speechMetrics.duration_seconds
                                    )}
                                </strong>
                            </div>
                        )}
                        {speechMetrics.word_count != null && (
                            <div className={s.metricPillBox}>
                                <span className={s.metricLabel}>Số từ nói</span>
                                <strong className={s.metricValue}>
                                    {speechMetrics.word_count} từ
                                </strong>
                            </div>
                        )}
                    </div>
                )}

                {skillDetails.length > 1 && (
                    <div className={s.miniStepperRow}>
                        <button
                            type="button"
                            className={s.stepperBtn}
                            disabled={activeIndex <= 0}
                            onClick={() => {
                                setSelectedWord(null)
                                onSelectQuestion(activeIndex - 1)
                            }}
                        >
                            <ArrowLeftIcon size={15} />
                            <span>Câu nói trước</span>
                        </button>
                        <button
                            type="button"
                            className={`${s.stepperBtn} ${s.stepperBtnPrimary}`}
                            disabled={activeIndex >= skillDetails.length - 1}
                            onClick={() => {
                                setSelectedWord(null)
                                onSelectQuestion(activeIndex + 1)
                            }}
                        >
                            <span>Câu nói tiếp theo</span>
                            <ArrowRightIcon size={15} />
                        </button>
                    </div>
                )}
            </section>

            {/* 4-Criteria Speaking Rubric */}
            {rubricEntries.length > 0 && (
                <section
                    className={s.glassCard}
                    aria-label="Điểm theo 4 tiêu chí Speaking IELTS"
                >
                    <div className={s.sectionHeaderCompact}>
                        <h3 className={s.cardHeading}>
                            Chấm điểm 4 tiêu chí IELTS Speaking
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

            {/* Tabbed Speaking Feedback */}
            <section
                className={`${s.glassCard} ${isGuestStudent ? s.freemiumWrapper : ''}`}
                aria-label="Phân tích chi tiết bài nói"
            >
                <div className={isGuestStudent ? s.freemiumBlur : ''}>
                    <div
                        role="tablist"
                        aria-label="Các mục đánh giá Speaking"
                        className={s.tabList}
                        onKeyDown={handleTabKeyDown}
                    >
                        {tabs.map((tab) => {
                            const isSelected = activeTab === tab.key
                            const tabId = `${baseId}-sp-tab-${tab.key}`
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

                    {/* Panel 1: IPA Word Breakdown */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-sp-tab-pronunciation`}
                        hidden={activeTab !== 'pronunciation'}
                    >
                        <div className={s.tabPanelBody}>
                            {breakdown.length === 0 ? (
                                <div className={s.emptyTabNote}>
                                    Chưa có phân tích IPA từng từ cho câu trả
                                    lời này.
                                </div>
                            ) : (
                                <>
                                    <div className={s.pronSummaryBar}>
                                        <div>
                                            <strong>
                                                {correctWordsCount}/
                                                {breakdown.length} từ
                                            </strong>{' '}
                                            phát âm chính xác ({pronAccuracyPct}
                                            %)
                                        </div>
                                        <div
                                            className={s.filterChipRow}
                                            role="group"
                                            aria-label="Lọc từ phát âm"
                                        >
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setWordFilter('all')
                                                }
                                                className={`${s.filterChip} ${
                                                    wordFilter === 'all'
                                                        ? s.filterChipActive
                                                        : ''
                                                }`}
                                                aria-pressed={
                                                    wordFilter === 'all'
                                                }
                                            >
                                                Tất cả ({breakdown.length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setWordFilter('needs_work')
                                                }
                                                className={`${s.filterChip} ${
                                                    wordFilter === 'needs_work'
                                                        ? s.filterChipActive
                                                        : ''
                                                }`}
                                                aria-pressed={
                                                    wordFilter === 'needs_work'
                                                }
                                            >
                                                Cần cải thiện (
                                                {breakdown.length -
                                                    correctWordsCount}
                                                )
                                            </button>
                                        </div>
                                    </div>

                                    <div className={s.pronWordChipList}>
                                        {filteredWords.map((w, idx) => {
                                            const normScore =
                                                normalizePronunciationScore(
                                                    w.score
                                                )
                                            const isSelected =
                                                selectedWord === w
                                            return (
                                                <button
                                                    key={`${w.word}-${idx}`}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedWord(
                                                            isSelected
                                                                ? null
                                                                : w
                                                        )
                                                    }
                                                    className={[
                                                        s.pronChipBtn,
                                                        w.is_correct
                                                            ? s.pronWordCorrect
                                                            : s.pronWordIncorrect,
                                                        isSelected
                                                            ? s.pronChipSelected
                                                            : '',
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' ')}
                                                    aria-pressed={isSelected}
                                                    title={`${w.word} (${normScore}%)`}
                                                >
                                                    <span>{w.word}</span>
                                                    <span
                                                        className={
                                                            s.pronMiniScore
                                                        }
                                                    >
                                                        {normScore}%
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>

                                    {selectedWord && (
                                        <div className={s.ipaInspectorCard}>
                                            <div className={s.ipaInspectorTop}>
                                                <div>
                                                    <span
                                                        className={
                                                            s.ipaWordTitle
                                                        }
                                                    >
                                                        {selectedWord.word}
                                                    </span>
                                                    {selectedWord.error_type && (
                                                        <span
                                                            className={
                                                                s.errorBadge
                                                            }
                                                        >
                                                            {
                                                                selectedWord.error_type
                                                            }
                                                        </span>
                                                    )}
                                                </div>
                                                <strong>
                                                    Độ chính xác:{' '}
                                                    {normalizePronunciationScore(
                                                        selectedWord.score
                                                    )}
                                                    %
                                                </strong>
                                            </div>
                                            <div className={s.ipaCompareRow}>
                                                <div className={s.ipaBox}>
                                                    <span>Chuẩn IPA</span>
                                                    <code>
                                                        /
                                                        {
                                                            selectedWord.phonemes_expected
                                                        }
                                                        /
                                                    </code>
                                                </div>
                                                <div className={s.ipaBox}>
                                                    <span>Thực tế bạn nói</span>
                                                    <code>
                                                        /
                                                        {
                                                            selectedWord.phonemes_actual
                                                        }
                                                        /
                                                    </code>
                                                </div>
                                            </div>
                                            {!isGuestStudent && (
                                                <div
                                                    className={
                                                        s.ipaInspectorActions
                                                    }
                                                >
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.bridgeActionSecondary
                                                        }
                                                        onClick={() =>
                                                            handlePracticeWord(
                                                                selectedWord.word
                                                            )
                                                        }
                                                    >
                                                        <MicIcon size={14} />
                                                        <span>
                                                            Luyện từ này ở
                                                            Pronunciation
                                                        </span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {!isGuestStudent &&
                                        weakWords.length > 0 && (
                                            <div
                                                className={s.bridgeCard}
                                                data-testid="speaking-weak-words-card"
                                            >
                                                <div
                                                    className={
                                                        s.bridgeCardHeader
                                                    }
                                                >
                                                    <div>
                                                        <h4
                                                            className={
                                                                s.bridgeCardTitle
                                                            }
                                                        >
                                                            Từ &amp; âm vị cần
                                                            khắc phục
                                                        </h4>
                                                        <p
                                                            className={
                                                                s.bridgeCardSubtitle
                                                            }
                                                        >
                                                            Các từ có điểm phát
                                                            âm thấp trong bài
                                                            nói này được đồng bộ
                                                            sang trang Luyện
                                                            phát âm.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div
                                                    className={
                                                        s.bridgeWordChipRow
                                                    }
                                                >
                                                    {weakWords.map((item) => (
                                                        <button
                                                            key={item.word}
                                                            type="button"
                                                            className={
                                                                s.bridgeWeakChip
                                                            }
                                                            onClick={() =>
                                                                handlePracticeWord(
                                                                    item.word
                                                                )
                                                            }
                                                        >
                                                            <span>
                                                                {item.word}
                                                            </span>
                                                            <span
                                                                className={
                                                                    s.pronMiniScore
                                                                }
                                                            >
                                                                {
                                                                    item.normalizedScore
                                                                }
                                                                %
                                                            </span>
                                                        </button>
                                                    ))}
                                                </div>

                                                <div
                                                    className={
                                                        s.bridgeCardActions
                                                    }
                                                >
                                                    <ButtonPrimary
                                                        onClick={() =>
                                                            handlePracticeWord(
                                                                weakWords[0]
                                                                    .word
                                                            )
                                                        }
                                                    >
                                                        Luyện phát âm ngay
                                                    </ButtonPrimary>
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.bridgeActionSecondary
                                                        }
                                                        disabled={
                                                            isSavingWordList
                                                        }
                                                        onClick={() =>
                                                            void handleSaveWeakWordsToList()
                                                        }
                                                    >
                                                        <BookOpenIcon
                                                            size={14}
                                                        />
                                                        <span>
                                                            {isSavingWordList
                                                                ? 'Đang lưu...'
                                                                : 'Lưu danh sách từ cá nhân'}
                                                        </span>
                                                    </button>
                                                </div>

                                                {wordListFeedback && (
                                                    <p
                                                        className={
                                                            s.bridgeSuccessNote
                                                        }
                                                    >
                                                        {wordListFeedback}
                                                    </p>
                                                )}
                                                {wordListError && (
                                                    <p
                                                        className={
                                                            s.bridgeErrorNote
                                                        }
                                                    >
                                                        {wordListError}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Panel 2: Transcript & Refined Comparison */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-sp-tab-transcript`}
                        hidden={activeTab !== 'transcript'}
                    >
                        <div className={s.tabPanelBody}>
                            <div className={s.transcriptCompareGrid}>
                                <div className={s.transcriptPane}>
                                    <h4 className={s.transcriptPaneTitle}>
                                        Whisper Transcript (Bạn đã nói)
                                    </h4>
                                    <div className={s.transcriptPaneText}>
                                        {detail.userAnswer || (
                                            <em className={s.mutedEm}>
                                                Chưa có bản chép âm thanh
                                            </em>
                                        )}
                                    </div>
                                    {actualIpa && (
                                        <div className={s.sentenceIpaBox}>
                                            <span>IPA thực tế:</span>{' '}
                                            <code>/{actualIpa}/</code>
                                        </div>
                                    )}
                                </div>

                                <div
                                    className={`${s.transcriptPane} ${s.transcriptPaneRefined}`}
                                >
                                    <h4 className={s.transcriptPaneTitle}>
                                        <SparklesIcon size={15} />
                                        <span>
                                            Refined Transcript (Bản sửa lỗi đề
                                            xuất)
                                        </span>
                                    </h4>
                                    <div className={s.transcriptPaneText}>
                                        {refinedTranscript || (
                                            <em className={s.mutedEm}>
                                                Chưa có bản sửa lỗi cho câu này
                                            </em>
                                        )}
                                    </div>
                                    {expectedIpa && (
                                        <div className={s.sentenceIpaBox}>
                                            <span>IPA chuẩn:</span>{' '}
                                            <code>/{expectedIpa}/</code>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Panel 3: Band 8+ Upgraded Version */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-sp-tab-upgrade`}
                        hidden={activeTab !== 'upgrade'}
                    >
                        <div className={s.tabPanelBody}>
                            {betterVersion ? (
                                <div className={s.modelAnswerCard}>
                                    <div className={s.modelAnswerHeader}>
                                        <TrendingUpIcon size={16} />
                                        <span>
                                            Câu trả lời nâng cấp Band 8.0+
                                        </span>
                                    </div>
                                    <div className={s.modelAnswerText}>
                                        {betterVersion}
                                    </div>
                                </div>
                            ) : (
                                <div className={s.emptyTabNote}>
                                    Chưa có gợi ý nâng cấp Band 8+ cho câu này.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Panel 4: Teacher + AI Feedback */}
                    <div
                        role="tabpanel"
                        aria-labelledby={`${baseId}-sp-tab-feedback`}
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
                                        Bài nói đang chờ giảng viên hoặc hệ
                                        thống chấm điểm chi tiết.
                                    </div>
                                )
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
                            Đăng ký thành viên để xem phân tích phát âm IPA &
                            nhận xét AI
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

export default SpeakingResultView
