import { useState, useEffect, useCallback, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { testApi } from '@/lib/test'
import {
    AttemptStatus,
    type BackendAttemptDetailResponse,
    type BackendQuestionResultDetail,
    type RubricScoresMap,
} from '@/types/test.types'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import ErrorState from '@/components/common/state/ErrorState'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import GradingQuestionCard, {
    type GradeEntryValue,
} from '@/components/feature/exams/grading/GradingQuestionCard'
import GradingSummaryPanel from '@/components/feature/exams/grading/GradingSummaryPanel'
import InputField from '@/components/common/input/InputField'
import s from './GradeAttemptPage.module.css'

type GradeData = Record<string, GradeEntryValue>

interface LocalGradingDraft {
    gradeData?: GradeData
    reviewedIds?: Record<string, boolean>
    overallFeedback?: string
    savedAt?: string
}

function toSafeNum(val: unknown): number {
    const num = Number(val)
    return Number.isNaN(num) ? 0 : num
}

function isSubjectiveQuestionType(qType: string): boolean {
    return (
        qType === 'writing_task_1' ||
        qType === 'writing_task_2' ||
        qType.startsWith('speaking_part_')
    )
}

export default function GradeAttemptPage() {
    const { attemptId } = useParams<{
        testId: string
        attemptId: string
    }>()
    const navigate = useNavigate()
    const { alert, confirm } = useDialog()
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [attempt, setAttempt] = useState<BackendAttemptDetailResponse | null>(
        null
    )
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [retryingAi, setRetryingAi] = useState(false)
    const [editingGraded, setEditingGraded] = useState(false)
    const [gradeData, setGradeData] = useState<GradeData>({})
    const [reviewedIds, setReviewedIds] = useState<Record<string, boolean>>({})
    const [overallFeedback, setOverallFeedback] = useState('')
    const [activeQuestionNum, setActiveQuestionNum] = useState<number>(1)
    const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)
    const draftKey = attemptId ? `grading_draft_${attemptId}` : ''

    const loadAttempt = useCallback(
        async (preserveTeacherEdits = false) => {
            if (!attemptId) return

            if (!preserveTeacherEdits) setLoading(true)
            try {
                const data = await testApi.getAttemptDetailForTeacher(attemptId)
                setAttempt(data)

                if (preserveTeacherEdits) return

                const isAlreadyGraded = data.status === AttemptStatus.GRADED
                const initialGrades: GradeData = {}
                const initialReviewed: Record<string, boolean> = {}
                ;(data.details || []).forEach(
                    (detail: BackendQuestionResultDetail) => {
                        const hasTeacherScore =
                            detail.teacher_points_earned !== null &&
                            detail.teacher_points_earned !== undefined
                        const initialRubric: RubricScoresMap | undefined =
                            detail.teacher_rubric_scores ??
                            detail.ai_rubric_scores ??
                            undefined
                        initialGrades[detail.question_id] = {
                            teacher_points_earned: toSafeNum(
                                detail.teacher_points_earned ??
                                    detail.ai_points_earned ??
                                    0
                            ),
                            teacher_band_score:
                                detail.teacher_band_score ??
                                detail.ai_band_score ??
                                null,
                            teacher_rubric_scores: initialRubric
                                ? { ...initialRubric }
                                : undefined,
                            teacher_feedback: detail.teacher_feedback || '',
                        }
                        if (
                            isAlreadyGraded ||
                            hasTeacherScore ||
                            detail.auto_graded
                        ) {
                            initialReviewed[detail.question_id] = true
                        }
                    }
                )
                setGradeData(initialGrades)
                setReviewedIds(initialReviewed)
                setOverallFeedback(data.teacher_feedback || '')

                if (!isAlreadyGraded && draftKey) {
                    try {
                        const rawDraft = localStorage.getItem(draftKey)
                        if (rawDraft) {
                            const parsed = JSON.parse(
                                rawDraft
                            ) as LocalGradingDraft
                            if (parsed?.gradeData) {
                                setGradeData((prev) => ({
                                    ...prev,
                                    ...parsed.gradeData,
                                }))
                            }
                            if (parsed?.reviewedIds) {
                                setReviewedIds((prev) => ({
                                    ...prev,
                                    ...parsed.reviewedIds,
                                }))
                            }
                            if (typeof parsed?.overallFeedback === 'string') {
                                setOverallFeedback(parsed.overallFeedback)
                            }
                            if (typeof parsed?.savedAt === 'string') {
                                setDraftSavedAt(parsed.savedAt)
                            }
                        }
                    } catch {
                        // Ignore malformed draft
                    }
                }
            } catch (err: unknown) {
                const msg =
                    err instanceof Error ? err.message : 'Không thể tải bài làm'
                await alert(msg)
                navigate('/teacher/grading')
            } finally {
                if (!preserveTeacherEdits) setLoading(false)
            }
        },
        [attemptId, alert, navigate, draftKey]
    )

    useEffect(() => {
        void loadAttempt(false)
    }, [attemptId, loadAttempt])

    // Poll async AI grading status while queued/grading without wiping teacher edits
    useEffect(() => {
        if (!attemptId || !attempt) return
        const st = attempt.ai_grading_status
        if (st !== 'queued' && st !== 'grading') return

        let cancelled = false
        const timer = window.setInterval(async () => {
            try {
                const statusRes =
                    await testApi.getAttemptGradingStatus(attemptId)
                if (cancelled) return
                setAttempt((prev) =>
                    prev
                        ? {
                              ...prev,
                              ai_grading_status: statusRes.ai_grading_status,
                              ai_grading_error: statusRes.ai_grading_error,
                              ai_grading_progress:
                                  statusRes.ai_grading_progress,
                          }
                        : prev
                )
                if (
                    statusRes.ai_grading_status === 'completed' ||
                    statusRes.ai_grading_status === 'partial' ||
                    statusRes.ai_grading_status === 'failed'
                ) {
                    window.clearInterval(timer)
                    await loadAttempt(true)
                }
            } catch {
                // Keep polling silently
            }
        }, 3000)

        return () => {
            cancelled = true
            window.clearInterval(timer)
        }
    }, [attemptId, attempt?.ai_grading_status, loadAttempt])

    const handleRetryAiGrading = async (force = false) => {
        if (!attemptId || retryingAi) return
        setRetryingAi(true)
        try {
            const statusRes = await testApi.retryAttemptAiGrading(
                attemptId,
                force
            )
            setAttempt((prev) =>
                prev
                    ? {
                          ...prev,
                          ai_grading_status: statusRes.ai_grading_status,
                          ai_grading_error: statusRes.ai_grading_error,
                          ai_grading_progress: statusRes.ai_grading_progress,
                      }
                    : prev
            )
        } catch (err: unknown) {
            await alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể kích hoạt chấm lại bằng AI.'
            )
        } finally {
            setRetryingAi(false)
        }
    }

    const updateQuestionGrade = (
        questionId: string,
        updates: Partial<GradeEntryValue>
    ) => {
        setGradeData((prev) => ({
            ...prev,
            [questionId]: {
                ...prev[questionId],
                ...updates,
            },
        }))
        setReviewedIds((prev) => ({
            ...prev,
            [questionId]: true,
        }))
    }

    const handleJumpToQuestion = useCallback((questionNumber: number) => {
        setActiveQuestionNum(questionNumber)
        const el = document.getElementById(`grading-q-${questionNumber}`)
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
    }, [])

    // Auto-save grading draft to localStorage
    useEffect(() => {
        if (
            !draftKey ||
            loading ||
            !attempt ||
            (attempt.status === AttemptStatus.GRADED && !editingGraded)
        ) {
            return
        }
        const timer = window.setTimeout(() => {
            const nowStr = new Date().toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
            })
            try {
                localStorage.setItem(
                    draftKey,
                    JSON.stringify({
                        gradeData,
                        reviewedIds,
                        overallFeedback,
                        savedAt: nowStr,
                    })
                )
                setDraftSavedAt(nowStr)
            } catch {
                // Ignore storage quota errors
            }
        }, 600)
        return () => window.clearTimeout(timer)
    }, [
        draftKey,
        loading,
        attempt,
        editingGraded,
        gradeData,
        reviewedIds,
        overallFeedback,
    ])

    // Keyboard shortcuts J / K to move between questions
    useEffect(() => {
        const count = Array.isArray(attempt?.details)
            ? attempt.details.length
            : 0
        if (count === 0) return
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null
            const tag = target?.tagName?.toLowerCase()
            if (
                tag === 'input' ||
                tag === 'textarea' ||
                tag === 'select' ||
                target?.isContentEditable
            ) {
                return
            }
            if (e.key.toLowerCase() === 'j') {
                e.preventDefault()
                handleJumpToQuestion(Math.min(count, activeQuestionNum + 1))
            } else if (e.key.toLowerCase() === 'k') {
                e.preventDefault()
                handleJumpToQuestion(Math.max(1, activeQuestionNum - 1))
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [attempt?.details, activeQuestionNum, handleJumpToQuestion])

    const handleApplyAllAiScores = async () => {
        const list = attempt?.details ?? []
        const aiItems = list.filter(
            (d) =>
                d.ai_points_earned !== null && d.ai_points_earned !== undefined
        )
        if (aiItems.length === 0) return

        const ok = await confirm(
            `Áp dụng điểm gợi ý từ AI cho ${aiItems.length} câu hỏi? Bạn vẫn có thể chỉnh lại từng tiêu chí trước khi chốt điểm.`
        )
        if (!ok) return

        setGradeData((prev) => {
            const next = { ...prev }
            aiItems.forEach((d) => {
                next[d.question_id] = {
                    ...next[d.question_id],
                    teacher_points_earned: toSafeNum(d.ai_points_earned),
                    teacher_band_score:
                        d.ai_band_score !== null &&
                        d.ai_band_score !== undefined
                            ? toSafeNum(d.ai_band_score)
                            : next[d.question_id]?.teacher_band_score,
                    teacher_rubric_scores: d.ai_rubric_scores
                        ? { ...d.ai_rubric_scores }
                        : next[d.question_id]?.teacher_rubric_scores,
                }
            })
            return next
        })
        setReviewedIds((prev) => {
            const next = { ...prev }
            aiItems.forEach((d) => {
                next[d.question_id] = true
            })
            return next
        })
    }

    const handleSubmitGrading = async () => {
        const list = attempt?.details ?? []
        const allGraded = list.every((d) => {
            const grade = gradeData[d.question_id]
            return grade && grade.teacher_points_earned !== undefined
        })

        if (!allGraded) {
            await alert('Vui lòng chấm điểm tất cả các câu hỏi')
            return
        }

        const confirmed = await confirm(
            editingGraded
                ? 'Xác nhận cập nhật lại điểm số đã chấm?'
                : 'Xác nhận hoàn tất chấm điểm? Điểm sẽ được gửi đến học sinh.'
        )
        if (!confirmed) return

        setSubmitting(true)
        try {
            const payload = {
                questions: list.map((d) => ({
                    question_id: d.question_id,
                    ...gradeData[d.question_id],
                })),
                overall_feedback: overallFeedback,
            }

            await testApi.gradeAttempt(attemptId!, payload)
            if (draftKey) {
                try {
                    localStorage.removeItem(draftKey)
                } catch {
                    // ignore
                }
            }
            setEditingGraded(false)
            await alert('Đã chấm điểm thành công!')
            navigate('/teacher/grading')
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Vui lòng thử lại'
            await alert('Chấm điểm thất bại: ' + msg)
        } finally {
            setSubmitting(false)
        }
    }

    const details = useMemo<BackendQuestionResultDetail[]>(
        () => (Array.isArray(attempt?.details) ? attempt.details : []),
        [attempt?.details]
    )

    const summaryQuestions = useMemo(
        () =>
            details.map((d, index) => ({
                questionId: d.question_id,
                number: index + 1,
                reviewed: Boolean(reviewedIds[d.question_id]),
            })),
        [details, reviewedIds]
    )

    const { aiBandAvg, teacherBandAvg, hasSubjectiveQuestions } =
        useMemo(() => {
            const subj = details.filter((d) =>
                isSubjectiveQuestionType(String(d.question_type || ''))
            )
            const aiBands = subj
                .map((d) => d.ai_band_score)
                .filter((b): b is number => b !== null && b !== undefined)
            const tBands = subj
                .map((d) => gradeData[d.question_id]?.teacher_band_score)
                .filter((b): b is number => b !== null && b !== undefined)
            return {
                hasSubjectiveQuestions: subj.length > 0,
                aiBandAvg:
                    aiBands.length > 0
                        ? Math.round(
                              (aiBands.reduce((a, b) => a + b, 0) /
                                  aiBands.length) *
                                  2
                          ) / 2
                        : null,
                teacherBandAvg:
                    tBands.length > 0
                        ? Math.round(
                              (tBands.reduce((a, b) => a + b, 0) /
                                  tBands.length) *
                                  2
                          ) / 2
                        : null,
            }
        }, [details, gradeData])

    if (loading) {
        return (
            <div className={s.container}>
                <div className={s.ambientBackdrop} aria-hidden="true">
                    <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                    <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                </div>
                <div className={s.loadingBox}>
                    <div className={s.spinner} />
                    <p>Đang tải bài làm...</p>
                </div>
            </div>
        )
    }

    if (!attempt) {
        return (
            <div className={s.container}>
                <div className={s.ambientBackdrop} aria-hidden="true">
                    <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                    <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                </div>
                <ErrorState
                    status={404}
                    title="Không tìm thấy bài làm"
                    message="Bài làm có thể đã bị xóa hoặc bạn không có quyền truy cập."
                    primaryAction={{
                        label: 'Về hàng đợi chấm bài',
                        onClick: () => navigate('/teacher/grading'),
                    }}
                />
            </div>
        )
    }

    const isAlreadyGraded = attempt.status === AttemptStatus.GRADED
    const isReadOnly = isAlreadyGraded && !editingGraded
    const totalPoints = details.reduce(
        (sum, d) => sum + toSafeNum(d.max_points),
        0
    )
    const currentTotal = Object.values(gradeData).reduce(
        (sum, g) => sum + toSafeNum(g.teacher_points_earned),
        0
    )
    const reviewedCount = details.filter(
        (d) => reviewedIds[d.question_id]
    ).length
    const submittedText = attempt.submitted_at
        ? new Date(attempt.submitted_at).toLocaleString('vi-VN')
        : '—'
    const aiRunning =
        attempt.ai_grading_status === 'queued' ||
        attempt.ai_grading_status === 'grading'

    return (
        <div className={s.container}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
            </div>

            <div className={s.layout}>
                {/* Main Content */}
                <div className={s.mainContent}>
                    {/* Header */}
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.glassCard}
                    >
                        <div className={s.header}>
                            <div className={s.headerInfo}>
                                <div className={s.titleRow}>
                                    <h1 className={s.title}>
                                        {isReadOnly
                                            ? 'Kết quả chấm điểm'
                                            : isAlreadyGraded
                                              ? 'Chỉnh sửa điểm đã chấm'
                                              : 'Chấm điểm bài thi'}
                                    </h1>
                                    <span
                                        className={`${s.statusBadge} ${
                                            isAlreadyGraded
                                                ? s.badgeGraded
                                                : s.badgePending
                                        }`}
                                    >
                                        {isAlreadyGraded
                                            ? 'Đã chấm'
                                            : 'Chờ chấm'}
                                    </span>
                                </div>
                                {attempt.test_title && (
                                    <p className={s.testName}>
                                        {attempt.test_title}
                                    </p>
                                )}
                                <p className={s.subtitle}>
                                    Học sinh:{' '}
                                    <strong>
                                        {attempt.student_name || 'N/A'}
                                    </strong>
                                </p>
                                <p className={s.meta}>
                                    Thời gian nộp: {submittedText}
                                </p>
                            </div>
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    flexWrap: 'wrap',
                                }}
                            >
                                {hasSubjectiveQuestions && (
                                    <ButtonGhost
                                        size="sm"
                                        loading={retryingAi || aiRunning}
                                        loadingText="AI đang chấm..."
                                        onClick={() =>
                                            void handleRetryAiGrading(true)
                                        }
                                    >
                                        Chấm lại bằng AI
                                    </ButtonGhost>
                                )}
                                {isAlreadyGraded && (
                                    <ButtonGhost
                                        size="sm"
                                        onClick={() =>
                                            setEditingGraded((prev) => !prev)
                                        }
                                    >
                                        {editingGraded
                                            ? 'Hủy chỉnh sửa'
                                            : 'Chỉnh sửa điểm'}
                                    </ButtonGhost>
                                )}
                                <ButtonGhost
                                    size="sm"
                                    leftIcon={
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
                                            <path d="M19 12H5" />
                                            <path d="m12 19-7-7 7-7" />
                                        </svg>
                                    }
                                    onClick={() => navigate('/teacher/grading')}
                                >
                                    Về hàng đợi chấm bài
                                </ButtonGhost>
                            </div>
                        </div>
                    </Card>

                    {/* Questions */}
                    <div className={s.questionsList}>
                        {details.map((detail, index) => (
                            <GradingQuestionCard
                                key={detail.question_id}
                                id={`grading-q-${index + 1}`}
                                questionNumber={index + 1}
                                detail={detail}
                                grade={
                                    gradeData[detail.question_id] ?? {
                                        teacher_points_earned: 0,
                                    }
                                }
                                onUpdate={(updates) =>
                                    updateQuestionGrade(
                                        detail.question_id,
                                        updates
                                    )
                                }
                                readOnly={isReadOnly}
                                isReviewed={Boolean(
                                    reviewedIds[detail.question_id]
                                )}
                                mode={cardMode}
                            />
                        ))}
                    </div>

                    {/* Overall Feedback */}
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.glassCard}
                    >
                        <h2 className={s.feedbackHeading}>Nhận xét chung</h2>
                        <InputField
                            multiline
                            value={overallFeedback}
                            onChange={(e) => setOverallFeedback(e.target.value)}
                            placeholder="Nhập nhận xét chung về bài làm của học sinh..."
                            rows={5}
                            disabled={isReadOnly}
                        />
                    </Card>

                    {/* Actions */}
                    {!isReadOnly && (
                        <div className={s.actions}>
                            <ButtonGhost
                                onClick={() => navigate('/teacher/grading')}
                            >
                                Hủy
                            </ButtonGhost>
                            <ButtonPrimary
                                onClick={handleSubmitGrading}
                                loading={submitting}
                                size="md"
                                variant="solid"
                            >
                                {isAlreadyGraded
                                    ? 'Lưu cập nhật điểm'
                                    : 'Hoàn tất chấm điểm'}
                            </ButtonPrimary>
                        </div>
                    )}
                </div>

                {/* Sidebar Summary */}
                <GradingSummaryPanel
                    currentTotal={currentTotal}
                    maxTotal={totalPoints}
                    questionsCount={details.length}
                    gradedCount={reviewedCount}
                    questions={summaryQuestions}
                    activeQuestionNumber={activeQuestionNum}
                    hasAiSuggestions={details.some(
                        (d) =>
                            d.ai_points_earned !== null &&
                            d.ai_points_earned !== undefined
                    )}
                    aiBandAvg={aiBandAvg}
                    teacherBandAvg={teacherBandAvg}
                    draftSavedAt={draftSavedAt}
                    mode={cardMode}
                    readOnly={isReadOnly}
                    submitting={submitting}
                    onJumpToQuestion={handleJumpToQuestion}
                    onApplyAllAi={() => void handleApplyAllAiScores()}
                    onSubmit={handleSubmitGrading}
                />
            </div>
        </div>
    )
}
