import { useState, useEffect, useCallback, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { testApi } from '@/lib/test'
import { AttemptStatus } from '@/types/test.types'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import GradingQuestionCard from '@/components/feature/exams/grading/GradingQuestionCard'
import GradingSummaryPanel from '@/components/feature/exams/grading/GradingSummaryPanel'
import InputField from '@/components/common/input/InputField'
import s from './GradeAttemptPage.module.css'

interface GradeEntry {
    teacher_points_earned: number
    teacher_band_score?: number | null
    teacher_rubric_scores?: Record<string, number>
    teacher_feedback?: string
}

interface GradeData {
    [questionId: string]: GradeEntry
}

function toSafeNum(val: unknown): number {
    const num = Number(val)
    return Number.isNaN(num) ? 0 : num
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

    const [attempt, setAttempt] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [gradeData, setGradeData] = useState<GradeData>({})
    const [reviewedIds, setReviewedIds] = useState<Record<string, boolean>>({})
    const [overallFeedback, setOverallFeedback] = useState('')

    const loadAttempt = useCallback(async () => {
        if (!attemptId) return

        setLoading(true)
        try {
            const data = await testApi.getAttemptDetailForTeacher(attemptId)
            setAttempt(data)

            const isAlreadyGraded = data.status === AttemptStatus.GRADED
            const initialGrades: GradeData = {}
            const initialReviewed: Record<string, boolean> = {}
            ;(data.details || []).forEach((detail: any) => {
                const hasTeacherScore =
                    detail.teacher_points_earned !== null &&
                    detail.teacher_points_earned !== undefined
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
                    teacher_rubric_scores:
                        detail.teacher_rubric_scores || detail.ai_rubric_scores,
                    teacher_feedback: detail.teacher_feedback || '',
                }
                if (isAlreadyGraded || hasTeacherScore || detail.auto_graded) {
                    initialReviewed[detail.question_id] = true
                }
            })
            setGradeData(initialGrades)
            setReviewedIds(initialReviewed)
            setOverallFeedback(data.teacher_feedback || '')
        } catch (err: any) {
            await alert(err.message || 'Không thể tải bài làm')
            navigate('/teacher/grading')
        } finally {
            setLoading(false)
        }
    }, [attemptId, alert, navigate])

    useEffect(() => {
        void loadAttempt()
    }, [attemptId, loadAttempt])

    const updateQuestionGrade = (
        questionId: string,
        updates: Partial<GradeEntry>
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

    const handleJumpToQuestion = (questionNumber: number) => {
        const el = document.getElementById(`grading-q-${questionNumber}`)
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
    }

    const handleSubmitGrading = async () => {
        const details = attempt?.details || []
        const allGraded = details.every((d: any) => {
            const grade = gradeData[d.question_id]
            return grade && grade.teacher_points_earned !== undefined
        })

        if (!allGraded) {
            await alert('Vui lòng chấm điểm tất cả các câu hỏi')
            return
        }

        const confirmed = await confirm(
            'Xác nhận hoàn tất chấm điểm? Điểm sẽ được gửi đến học sinh.'
        )
        if (!confirmed) return

        setSubmitting(true)
        try {
            const payload = {
                questions: details.map((d: any) => ({
                    question_id: d.question_id,
                    ...gradeData[d.question_id],
                })),
                overall_feedback: overallFeedback,
            }

            await testApi.gradeAttempt(attemptId!, payload)
            await alert('Đã chấm điểm thành công!')
            navigate('/teacher/grading')
        } catch (err: any) {
            await alert(
                'Chấm điểm thất bại: ' + (err.message || 'Vui lòng thử lại')
            )
        } finally {
            setSubmitting(false)
        }
    }

    const details = useMemo(
        () => (Array.isArray(attempt?.details) ? attempt.details : []),
        [attempt?.details]
    )

    const summaryQuestions = useMemo(
        () =>
            details.map((d: any, index: number) => ({
                questionId: d.question_id,
                number: index + 1,
                reviewed: Boolean(reviewedIds[d.question_id]),
            })),
        [details, reviewedIds]
    )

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
                <div className={s.errorBox}>
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.glassCard}
                    >
                        <h2>Không tìm thấy bài làm</h2>
                        <ButtonPrimary
                            onClick={() => navigate('/teacher/grading')}
                        >
                            Về hàng đợi chấm bài
                        </ButtonPrimary>
                    </Card>
                </div>
            </div>
        )
    }

    const isReadOnly = attempt.status === AttemptStatus.GRADED
    const totalPoints = details.reduce(
        (sum: number, d: any) => sum + toSafeNum(d.max_points),
        0
    )
    const currentTotal = Object.values(gradeData).reduce(
        (sum, g) => sum + toSafeNum(g.teacher_points_earned),
        0
    )
    const reviewedCount = details.filter(
        (d: any) => reviewedIds[d.question_id]
    ).length
    const submittedText = attempt.submitted_at
        ? new Date(attempt.submitted_at).toLocaleString('vi-VN')
        : '—'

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
                                            : 'Chấm điểm bài thi'}
                                    </h1>
                                    <span
                                        className={`${s.statusBadge} ${
                                            isReadOnly
                                                ? s.badgeGraded
                                                : s.badgePending
                                        }`}
                                    >
                                        {isReadOnly ? 'Đã chấm' : 'Chờ chấm'}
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
                            <ButtonGhost
                                onClick={() => navigate('/teacher/grading')}
                            >
                                ← Về hàng đợi chấm bài
                            </ButtonGhost>
                        </div>
                    </Card>

                    {/* Questions */}
                    <div className={s.questionsList}>
                        {details.map((detail: any, index: number) => (
                            <GradingQuestionCard
                                key={detail.question_id}
                                id={`grading-q-${index + 1}`}
                                questionNumber={index + 1}
                                detail={detail}
                                grade={gradeData[detail.question_id]}
                                onUpdate={(updates: any) =>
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
                            className={s.feedbackTextarea}
                            value={overallFeedback}
                            onChange={(e) => setOverallFeedback(e.target.value)}
                            placeholder="Nhập nhận xét chung về bài làm của học sinh..."
                            rows={6}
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
                                size="lg"
                                variant="solid"
                            >
                                Hoàn tất chấm điểm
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
                    mode={cardMode}
                    readOnly={isReadOnly}
                    submitting={submitting}
                    onJumpToQuestion={handleJumpToQuestion}
                    onSubmit={handleSubmitGrading}
                />
            </div>
        </div>
    )
}
