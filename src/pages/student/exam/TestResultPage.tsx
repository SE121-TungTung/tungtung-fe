import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { getAttemptStatusInfo, testApi } from '@/lib/test'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import { type AttemptDetail, AttemptStatus } from '@/types/test.types'
import ObjectiveQuestionWorkspace from './result/ObjectiveQuestionWorkspace'
import TextSelectionLookupPopover from './result/TextSelectionLookupPopover'
import ResultHeroSidebar, {
    type NavigatorFilter,
} from './result/ResultHeroSidebar'
import {
    AlertCircleIcon,
    ArrowLeftIcon,
    ClockIcon,
    MessageSquareIcon,
    PenLineIcon,
} from './result/ResultIcons'
import {
    classifyObjectiveStatus,
    computeBandDisplay,
    getSkillDisplayLabel,
    groupDetailsBySkill,
    type ResultSkill,
} from './result/resultHelpers'
import SpeakingResultView from './result/SpeakingResultView'
import WritingResultView from './result/WritingResultView'
import s from './TestResultPage.module.css'

const SKILL_ORDER: ResultSkill[] = [
    'reading',
    'listening',
    'writing',
    'speaking',
]

export default function TestResultPage() {
    const { attemptId } = useParams<{ attemptId: string }>()
    const navigate = useNavigate()
    const { user } = useSession()
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const isGuestStudent = user?.role === 'guest_student'

    const [result, setResult] = useState<AttemptDetail | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [retryingAi, setRetryingAi] = useState(false)

    const [selectedSkill, setSelectedSkill] = useState<ResultSkill | null>(null)
    const [questionIndexBySkill, setQuestionIndexBySkill] = useState<
        Partial<Record<ResultSkill, number>>
    >({})
    const [objectiveFilter, setObjectiveFilter] =
        useState<NavigatorFilter>('all')
    const [passageLayoutMode, setPassageLayoutMode] = useState<
        'split' | 'full'
    >('split')

    const loadResults = useCallback(async () => {
        if (!attemptId) return
        setLoading(true)
        setError(null)
        try {
            const data = await testApi.getAttemptDetail(attemptId)
            setResult(data)
            setSelectedSkill(null)
            setQuestionIndexBySkill({})
            setObjectiveFilter('all')
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể tải kết quả bài thi'
            setError(msg)
        } finally {
            setLoading(false)
        }
    }, [attemptId])

    useEffect(() => {
        if (!attemptId) {
            setError('Thiếu mã lượt thi')
            setLoading(false)
            return
        }
        loadResults()
    }, [attemptId, loadResults])

    // Auto-poll async AI grading status every 3s while queued or grading
    useEffect(() => {
        if (!attemptId || !result) return
        const aiStatus = result.aiGradingStatus
        if (aiStatus !== 'queued' && aiStatus !== 'grading') return

        let cancelled = false
        const interval = window.setInterval(async () => {
            try {
                const statusRes =
                    await testApi.getAttemptGradingStatus(attemptId)
                if (cancelled) return
                setResult((prev) =>
                    prev
                        ? {
                              ...prev,
                              aiGradingStatus: statusRes.ai_grading_status,
                              aiGradingError: statusRes.ai_grading_error,
                              aiGradingProgress: statusRes.ai_grading_progress,
                          }
                        : prev
                )
                if (
                    statusRes.ai_grading_status === 'completed' ||
                    statusRes.ai_grading_status === 'partial' ||
                    statusRes.ai_grading_status === 'failed'
                ) {
                    window.clearInterval(interval)
                    await loadResults()
                }
            } catch {
                // Keep polling silently on transient network glitches
            }
        }, 3000)

        return () => {
            cancelled = true
            window.clearInterval(interval)
        }
    }, [attemptId, result?.aiGradingStatus, loadResults])

    const handleRetryAiGrading = useCallback(async () => {
        if (!attemptId || retryingAi) return
        setRetryingAi(true)
        try {
            const statusRes = await testApi.retryAttemptAiGrading(attemptId)
            setResult((prev) =>
                prev
                    ? {
                          ...prev,
                          aiGradingStatus: statusRes.ai_grading_status,
                          aiGradingError: statusRes.ai_grading_error,
                          aiGradingProgress: statusRes.ai_grading_progress,
                      }
                    : prev
            )
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể kích hoạt chấm lại bằng AI.'
            )
        } finally {
            setRetryingAi(false)
        }
    }, [attemptId, retryingAi])

    const groupedBySkill = useMemo(() => {
        return groupDetailsBySkill(result?.details ?? [])
    }, [result])

    const availableSkills = useMemo<ResultSkill[]>(() => {
        const nonEmpty = SKILL_ORDER.filter(
            (sk) => groupedBySkill[sk].length > 0
        )
        if (nonEmpty.length > 0) return nonEmpty
        if (
            result?.primarySkill === 'reading' ||
            result?.primarySkill === 'listening' ||
            result?.primarySkill === 'writing' ||
            result?.primarySkill === 'speaking'
        ) {
            return [result.primarySkill]
        }
        return ['reading']
    }, [groupedBySkill, result?.primarySkill])

    const activeSkill: ResultSkill =
        selectedSkill && availableSkills.includes(selectedSkill)
            ? selectedSkill
            : availableSkills[0]

    const resultPageContext = useMemo(() => {
        if (!result) {
            return {
                page_name: 'Kết quả bài thi',
                entity_type: 'attempt',
                ...(attemptId ? { entity_id: attemptId } : {}),
            }
        }
        const computedBand = computeBandDisplay(result)
        const totalCorrect = result.details.filter((d) => d.isCorrect).length
        const totalItems = result.details.length
        const activeSkillItems = groupedBySkill[activeSkill] ?? []
        const activeSkillCorrect = activeSkillItems.filter(
            (d) => d.isCorrect
        ).length
        const statusText = getAttemptStatusInfo(result.status).label
        return {
            page_name: 'Kết quả bài thi',
            entity_type: 'attempt',
            entity_id: attemptId || result.id,
            active_tab: activeSkill,
            summary: `Đề "${result.testTitle || 'Bài thi IELTS'}", kỹ năng đang xem: ${getSkillDisplayLabel(activeSkill)}. Trạng thái: ${statusText}. Tổng đúng ${totalCorrect}/${totalItems} câu.`,
            metrics: {
                'Kỹ năng': getSkillDisplayLabel(activeSkill),
                'Tổng đúng': `${totalCorrect}/${totalItems}`,
                ...(activeSkillItems.length > 0
                    ? {
                          'Đúng kỹ năng này': `${activeSkillCorrect}/${activeSkillItems.length}`,
                      }
                    : {}),
                ...(computedBand.label
                    ? { Band: String(computedBand.label) }
                    : {}),
                ...(result.aiGradingStatus
                    ? { 'Chấm AI': result.aiGradingStatus }
                    : {}),
            },
        }
    }, [result, attemptId, activeSkill, groupedBySkill])
    useRegisterPageContext(resultPageContext)

    const skillDetails = useMemo(
        () => groupedBySkill[activeSkill],
        [groupedBySkill, activeSkill]
    )
    const rawActiveIndex = questionIndexBySkill[activeSkill] ?? 0
    const activeQuestionIndex =
        skillDetails.length > 0
            ? Math.min(Math.max(0, rawActiveIndex), skillDetails.length - 1)
            : 0

    const visibleIndices = useMemo(() => {
        if (
            objectiveFilter === 'all' ||
            (activeSkill !== 'reading' && activeSkill !== 'listening')
        ) {
            return skillDetails.map((_, idx) => idx)
        }
        return skillDetails.reduce<number[]>((acc, item, idx) => {
            if (classifyObjectiveStatus(item) === objectiveFilter) {
                acc.push(idx)
            }
            return acc
        }, [])
    }, [skillDetails, objectiveFilter, activeSkill])

    const handleSelectSkill = useCallback((skill: ResultSkill) => {
        setSelectedSkill(skill)
        setObjectiveFilter('all')
    }, [])

    const handleSelectQuestion = useCallback(
        (index: number) => {
            setQuestionIndexBySkill((prev) => ({
                ...prev,
                [activeSkill]: index,
            }))
        },
        [activeSkill]
    )

    const handleFilterChange = useCallback(
        (filter: NavigatorFilter) => {
            setObjectiveFilter(filter)
            if (filter === 'all') return
            const current = skillDetails[activeQuestionIndex]
            if (current && classifyObjectiveStatus(current) === filter) {
                return
            }
            const firstMatch = skillDetails.findIndex(
                (item) => classifyObjectiveStatus(item) === filter
            )
            if (firstMatch >= 0) {
                setQuestionIndexBySkill((prev) => ({
                    ...prev,
                    [activeSkill]: firstMatch,
                }))
            }
        },
        [skillDetails, activeQuestionIndex, activeSkill]
    )

    // Keyboard ArrowLeft / ArrowRight navigation across individual questions
    useEffect(() => {
        if (!result || skillDetails.length <= 1) return

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return

            const target = e.target as HTMLElement | null
            if (target) {
                const tag = target.tagName
                if (
                    tag === 'INPUT' ||
                    tag === 'TEXTAREA' ||
                    tag === 'SELECT' ||
                    tag === 'AUDIO' ||
                    tag === 'VIDEO' ||
                    target.isContentEditable ||
                    target.closest('[role="tablist"]')
                ) {
                    return
                }
            }

            if (activeSkill === 'reading' || activeSkill === 'listening') {
                if (visibleIndices.length === 0) return
                const pos = visibleIndices.indexOf(activeQuestionIndex)
                if (e.key === 'ArrowRight') {
                    const next =
                        pos >= 0 && pos < visibleIndices.length - 1
                            ? visibleIndices[pos + 1]
                            : null
                    if (next !== null) {
                        e.preventDefault()
                        handleSelectQuestion(next)
                    }
                } else if (e.key === 'ArrowLeft') {
                    const prev = pos > 0 ? visibleIndices[pos - 1] : null
                    if (prev !== null) {
                        e.preventDefault()
                        handleSelectQuestion(prev)
                    }
                }
            } else {
                if (
                    e.key === 'ArrowRight' &&
                    activeQuestionIndex < skillDetails.length - 1
                ) {
                    e.preventDefault()
                    handleSelectQuestion(activeQuestionIndex + 1)
                } else if (e.key === 'ArrowLeft' && activeQuestionIndex > 0) {
                    e.preventDefault()
                    handleSelectQuestion(activeQuestionIndex - 1)
                }
            }
        }

        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [
        result,
        skillDetails.length,
        activeSkill,
        visibleIndices,
        activeQuestionIndex,
        handleSelectQuestion,
    ])

    // Frosted Glass Shimmer Skeleton Loading State
    if (loading) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <div
                    className={s.resultPageShell}
                    aria-busy="true"
                    aria-label="Đang tải kết quả bài thi"
                >
                    <div className={s.skeletonHeaderStrip}>
                        <div className={s.shimmerPill} />
                        <div className={s.shimmerTitle} />
                    </div>
                    <div className={s.resultGridLayout}>
                        <div className={s.skeletonSidebarCard}>
                            <div className={s.shimmerHeroBlock} />
                            <div className={s.shimmerLine} />
                            <div className={s.shimmerLineShort} />
                            <div className={s.shimmerNavGrid} />
                        </div>
                        <div className={s.workspaceStack}>
                            <div className={s.skeletonWorkspaceCard}>
                                <div className={s.shimmerLineShort} />
                                <div className={s.shimmerLine} />
                                <div className={s.shimmerPanelBlock} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    if (error) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.resultPageShell}>
                    <section className={s.glassCard}>
                        <div className={s.errorContainer}>
                            <span className={s.errorIconCircle}>
                                <AlertCircleIcon size={24} />
                            </span>
                            <p className={s.errorMessage}>{error}</p>
                            <div className={s.errorActions}>
                                <ButtonPrimary onClick={loadResults}>
                                    Thử tải lại
                                </ButtonPrimary>
                                <ButtonPrimary
                                    variant="ghost"
                                    onClick={() => navigate('/student/tests')}
                                >
                                    Quay lại danh sách bài thi
                                </ButtonPrimary>
                            </div>
                        </div>
                    </section>
                </main>
            </div>
        )
    }

    if (!result) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.resultPageShell}>
                    <section className={s.glassCard}>
                        <div className={s.errorContainer}>
                            <span className={s.errorIconCircle}>
                                <AlertCircleIcon size={24} />
                            </span>
                            <p className={s.errorMessage}>
                                Không tìm thấy dữ liệu kết quả bài thi
                            </p>
                            <ButtonPrimary
                                onClick={() => navigate('/student/tests')}
                            >
                                Quay lại danh sách bài thi
                            </ButtonPrimary>
                        </div>
                    </section>
                </main>
            </div>
        )
    }

    const statusInfo = getAttemptStatusInfo(result.status)
    const isPending = result.status === AttemptStatus.SUBMITTED
    const isInProgress = result.status === AttemptStatus.IN_PROGRESS
    const isAutoGraded =
        result.details.length > 0 && result.details.every((d) => d.autoGraded)
    const bandDisplay = computeBandDisplay(result)
    const activeDetail = skillDetails[activeQuestionIndex] ?? null
    const showViewModeControl =
        (activeSkill === 'reading' || activeSkill === 'listening') &&
        Boolean(activeDetail?.passageContent)

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <div className={s.resultPageShell}>
                {/* Editorial Frosted Header Strip */}
                <header className={s.pageHeroHeader}>
                    <div className={s.pageEyebrowRow}>
                        <button
                            type="button"
                            onClick={() => navigate('/student/tests')}
                            className={s.topBackBtn}
                        >
                            <ArrowLeftIcon size={15} />
                            <span>Quay lại danh sách đề</span>
                        </button>
                        <span className={s.skillHeaderTag}>
                            {getSkillDisplayLabel(
                                result.primarySkill || activeSkill
                            )}
                        </span>
                        <span className={s.attemptNumberTag}>
                            Lượt thi #{result.attemptNumber}
                        </span>
                        <span className={s.selectionHintBadge}>
                            Bôi đen từ / cụm từ trong bài đọc hoặc transcript để
                            tra nghĩa, nghe phát âm &amp; lưu Flashcard
                        </span>
                    </div>
                    <div className={s.resultTitleRow}>
                        <h1 className={s.resultMainTitle}>
                            {result.testTitle || 'Kết quả bài thi'}
                        </h1>

                        {showViewModeControl && (
                            <div
                                className={s.viewModeSwitchGroup}
                                role="group"
                                aria-label="Chế độ hiển thị"
                            >
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPassageLayoutMode('split')
                                    }
                                    className={`${s.viewModeSwitchBtn} ${
                                        passageLayoutMode === 'split'
                                            ? s.viewModeSwitchBtnActive
                                            : ''
                                    }`}
                                    aria-pressed={passageLayoutMode === 'split'}
                                >
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="3"
                                            y="4"
                                            width="18"
                                            height="16"
                                            rx="2"
                                        />
                                        <line x1="12" y1="4" x2="12" y2="20" />
                                    </svg>
                                    <span>2 cột</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPassageLayoutMode('full')}
                                    className={`${s.viewModeSwitchBtn} ${
                                        passageLayoutMode === 'full'
                                            ? s.viewModeSwitchBtnActive
                                            : ''
                                    }`}
                                    aria-pressed={passageLayoutMode === 'full'}
                                >
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="3"
                                            y="4"
                                            width="18"
                                            height="16"
                                            rx="2"
                                        />
                                        <line x1="3" y1="12" x2="21" y2="12" />
                                    </svg>
                                    <span>Toàn khung</span>
                                </button>
                            </div>
                        )}
                    </div>
                </header>

                {/* Status Callout Notices */}
                {isInProgress && (
                    <div className={s.inProgressGlassBanner}>
                        <div className={s.bannerIconCircle}>
                            <PenLineIcon size={18} />
                        </div>
                        <div className={s.bannerContent}>
                            <h3>Lượt thi này đang diễn ra</h3>
                            <p>
                                Bạn chưa nộp bài thi nên câu trả lời chưa được
                                chấm chính thức. Hãy tiếp tục làm bài để hoàn
                                thành.
                            </p>
                        </div>
                        <ButtonPrimary
                            onClick={() =>
                                navigate(
                                    `/student/tests/${result.testId}/take/${attemptId}`
                                )
                            }
                        >
                            Tiếp tục làm bài
                        </ButtonPrimary>
                    </div>
                )}

                {(result.aiGradingStatus === 'queued' ||
                    result.aiGradingStatus === 'grading') && (
                    <div
                        className={s.pendingGlassBanner}
                        role="status"
                        aria-live="polite"
                    >
                        <ClockIcon size={18} />
                        <div style={{ flex: 1 }}>
                            <p style={{ margin: 0, fontWeight: 500 }}>
                                AI đang chấm phân tích 4 tiêu chí &amp; nhận xét
                                chi tiết
                                {result.aiGradingProgress &&
                                result.aiGradingProgress.total > 0
                                    ? ` (${result.aiGradingProgress.completed}/${result.aiGradingProgress.total} câu đã xong)`
                                    : '...'}
                            </p>
                            <p
                                style={{
                                    margin: '4px 0 0',
                                    fontSize: 12.5,
                                    opacity: 0.85,
                                }}
                            >
                                Trang sẽ tự động cập nhật ngay khi có kết quả,
                                bạn không cần tải lại trang.
                            </p>
                        </div>
                    </div>
                )}

                {(result.aiGradingStatus === 'failed' ||
                    result.aiGradingStatus === 'partial') && (
                    <div className={s.pendingGlassBanner} role="alert">
                        <AlertCircleIcon size={18} />
                        <div style={{ flex: 1 }}>
                            <p style={{ margin: 0, fontWeight: 500 }}>
                                {result.aiGradingStatus === 'partial'
                                    ? 'Một số câu hỏi chưa hoàn tất chấm AI.'
                                    : 'Hệ thống chấm AI tạm thời gián đoạn.'}
                            </p>
                            {result.aiGradingError && (
                                <p
                                    style={{
                                        margin: '4px 0 0',
                                        fontSize: 12.5,
                                        opacity: 0.85,
                                    }}
                                >
                                    {result.aiGradingError}
                                </p>
                            )}
                        </div>
                        <ButtonPrimary
                            size="sm"
                            loading={retryingAi}
                            loadingText="Đang xếp hàng..."
                            onClick={() => void handleRetryAiGrading()}
                        >
                            Chấm lại bằng AI
                        </ButtonPrimary>
                    </div>
                )}

                {isPending &&
                    !isAutoGraded &&
                    result.aiGradingStatus !== 'queued' &&
                    result.aiGradingStatus !== 'grading' &&
                    result.aiGradingStatus !== 'failed' &&
                    result.aiGradingStatus !== 'partial' && (
                        <div className={s.pendingGlassBanner}>
                            <ClockIcon size={18} />
                            <p>
                                Bài thi của bạn đã được nộp và đang chờ giảng
                                viên thẩm định điểm chính thức. Điểm AI bên dưới
                                mang tính tham khảo sơ bộ.
                            </p>
                        </div>
                    )}

                {result.teacherFeedback &&
                    (activeSkill === 'reading' ||
                        activeSkill === 'listening') && (
                        <div className={s.teacherFeedbackCard}>
                            <div className={s.teacherFeedbackHeader}>
                                <MessageSquareIcon size={16} />
                                <span>Nhận xét chung của giảng viên</span>
                            </div>
                            <p className={s.teacherFeedbackText}>
                                {result.teacherFeedback}
                            </p>
                        </div>
                    )}

                {/* 2-Column Adaptive Glass Layout */}
                <div className={s.resultGridLayout}>
                    <ResultHeroSidebar
                        result={result}
                        bandDisplay={bandDisplay}
                        statusInfo={statusInfo}
                        availableSkills={availableSkills}
                        activeSkill={activeSkill}
                        onSelectSkill={handleSelectSkill}
                        skillDetails={skillDetails}
                        activeQuestionIndex={activeQuestionIndex}
                        onSelectQuestion={handleSelectQuestion}
                        objectiveFilter={objectiveFilter}
                        onChangeObjectiveFilter={handleFilterChange}
                        uiMode={uiMode}
                        onContinueTest={
                            isInProgress
                                ? () =>
                                      navigate(
                                          `/student/tests/${result.testId}/take/${attemptId}`
                                      )
                                : undefined
                        }
                    />

                    <TextSelectionLookupPopover
                        className={s.workspaceColumn}
                        ariaLabel={`Không gian xem lại kỹ năng ${getSkillDisplayLabel(activeSkill)}`}
                        scopeSelector='[data-lookup-scope="true"]'
                    >
                        {result.details.length === 0 ? (
                            <div className={s.glassCard}>
                                <p className={s.emptyDetails}>
                                    {isInProgress
                                        ? 'Bài thi đang trong thời gian làm bài, chưa có câu hỏi nào được nộp.'
                                        : 'Chưa có thông tin chi tiết câu hỏi cho lượt làm bài này.'}
                                </p>
                            </div>
                        ) : activeSkill === 'writing' ? (
                            <WritingResultView
                                skillDetails={skillDetails}
                                activeIndex={activeQuestionIndex}
                                onSelectQuestion={handleSelectQuestion}
                                attemptTeacherFeedback={result.teacherFeedback}
                                isGuestStudent={isGuestStudent}
                            />
                        ) : activeSkill === 'speaking' ? (
                            <SpeakingResultView
                                skillDetails={skillDetails}
                                activeIndex={activeQuestionIndex}
                                onSelectQuestion={handleSelectQuestion}
                                attemptTeacherFeedback={result.teacherFeedback}
                                isGuestStudent={isGuestStudent}
                            />
                        ) : (
                            <ObjectiveQuestionWorkspace
                                skill={activeSkill}
                                allSkillDetails={skillDetails}
                                visibleIndices={visibleIndices}
                                activeIndex={activeQuestionIndex}
                                onSelectQuestion={handleSelectQuestion}
                                activeFilter={objectiveFilter}
                                onResetFilter={() => setObjectiveFilter('all')}
                                layoutMode={passageLayoutMode}
                                canShowExplanation={!isInProgress}
                                canAskChatbot={!isInProgress}
                            />
                        )}
                    </TextSelectionLookupPopover>
                </div>
            </div>
        </div>
    )
}
