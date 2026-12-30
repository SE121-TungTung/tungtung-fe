import React, { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
    ResponsiveContainer,
    LineChart,
    Line,
    YAxis,
    ReferenceLine,
} from 'recharts'
import {
    LogOutIcon,
    LoaderIcon,
    InfoIcon,
    CheckCircleIcon,
    XCircleIcon,
    ActivityIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdaptiveHelpButton } from '@/components/feature/adaptive-quiz/AdaptiveExplanationModal'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import type { AdaptiveSession, NextQuestion } from '@/types/adaptive-quiz'
import { AbilityGauge } from '@/components/feature/adaptive-quiz/AbilityGauge'
import { CATProgressBar } from '@/components/feature/adaptive-quiz/CATProgressBar'
import { AdaptiveQuestionCard } from '@/components/feature/adaptive-quiz/AdaptiveQuestionCard'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import Skeleton from '@/components/effect/Skeleton'
import { useExamExitGuard } from '@/hooks/useExamExitGuard'
import styles from './AdaptiveQuizRoomPage.module.css'

const SKILL_BADGE_LABELS: Record<string, string> = {
    reading: 'IELTS Reading',
    listening: 'IELTS Listening',
    grammar: 'Grammar',
    vocabulary: 'Vocabulary',
    mixed: 'Tổng hợp 4 kỹ năng',
}

export const AdaptiveQuizRoomPage: React.FC = () => {
    const { id: sessionId } = useParams<{ id: string }>()
    const navigate = useNavigate()

    const [session, setSession] = useState<AdaptiveSession | null>(null)
    const [currentQuestion, setCurrentQuestion] = useState<NextQuestion | null>(
        null
    )
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
    const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false)
    const [isFinishing, setIsFinishing] = useState<boolean>(false)
    const [inspectorOpen, setInspectorOpen] = useState<boolean>(false)
    const [toastFeedback, setToastFeedback] = useState<{
        id: number
        isCorrect: boolean
        correctAnswer?: string | null
    } | null>(null)

    const questionStartTimeRef = useRef<number>(Date.now())

    const {
        isExitModalOpen,
        requestManualExit,
        cancelExit,
        confirmExit,
        markNavigationAllowed,
    } = useExamExitGuard({
        isActive:
            !isLoading &&
            Boolean(session) &&
            session?.status === 'in_progress' &&
            !isFinishing,
        fallbackExitPath: '/student/assessments',
        sessionKey: sessionId,
    })

    useEffect(() => {
        if (!toastFeedback) return
        const timer = window.setTimeout(() => {
            setToastFeedback(null)
        }, 2200)
        return () => window.clearTimeout(timer)
    }, [toastFeedback])

    useEffect(() => {
        if (!sessionId) return

        const initRoom = async () => {
            try {
                const s = await adaptiveQuizApi.getSession(sessionId)
                setSession(s)

                if (s.status === 'completed' || s.status === 'expired') {
                    markNavigationAllowed()
                    navigate(`/student/adaptive-quiz/${sessionId}/result`, {
                        replace: true,
                    })
                    return
                }

                const q = await adaptiveQuizApi.getNextQuestion(sessionId)
                setCurrentQuestion(q)
                questionStartTimeRef.current = Date.now()
            } catch (err: unknown) {
                console.error('Failed to init adaptive quiz room', err)
                const errorObj = err as { message?: string; detail?: string }
                if (
                    errorObj?.message?.includes('đã hoàn thành') ||
                    errorObj?.detail?.includes('đã hoàn thành')
                ) {
                    markNavigationAllowed()
                    navigate(`/student/adaptive-quiz/${sessionId}/result`, {
                        replace: true,
                    })
                }
            } finally {
                setIsLoading(false)
            }
        }

        initRoom()
    }, [sessionId, navigate, markNavigationAllowed])

    const handleSubmitAnswer = async (answer: string) => {
        if (!sessionId || !currentQuestion || isSubmitting) return

        setIsSubmitting(true)
        const timeSpent = Math.max(
            1,
            Math.round((Date.now() - questionStartTimeRef.current) / 1000)
        )

        try {
            const res = await adaptiveQuizApi.submitResponse(sessionId, {
                question_id: currentQuestion.question_id,
                response_data: answer,
                time_spent_seconds: timeSpent,
            })

            setToastFeedback({
                id: Date.now(),
                isCorrect: res.is_correct,
                correctAnswer: res.correct_answer,
            })

            setSession((prev) => {
                if (!prev) return null
                const nextHistory = [
                    ...(prev.theta_history || []),
                    {
                        item_position: res.item_position,
                        theta: res.theta_after,
                        se: res.se_after,
                        is_correct: res.is_correct,
                        b: currentQuestion.inspector?.irt_b,
                        skill_area: currentQuestion.skill_area,
                    },
                ]
                return {
                    ...prev,
                    theta_current: res.theta_after,
                    se_current: res.se_after,
                    items_administered: res.item_position,
                    estimated_band: res.estimated_band ?? prev.estimated_band,
                    status: res.is_finished ? 'completed' : prev.status,
                    theta_history: nextHistory,
                }
            })

            if (res.is_finished) {
                markNavigationAllowed()
                setTimeout(() => {
                    navigate(`/student/adaptive-quiz/${sessionId}/result`)
                }, 1200)
                return
            }

            const nextQ = await adaptiveQuizApi.getNextQuestion(sessionId)
            setCurrentQuestion(nextQ)
            questionStartTimeRef.current = Date.now()
        } catch (err) {
            console.error('Failed to submit answer', err)
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleConfirmFinishEarly = async () => {
        if (!sessionId || isFinishing) return
        setIsFinishing(true)
        try {
            await adaptiveQuizApi.finishSession(sessionId)
            markNavigationAllowed()
            navigate(`/student/adaptive-quiz/${sessionId}/result`)
        } catch (err) {
            console.error('Failed to finish session early', err)
            setIsFinishing(false)
            setShowConfirmModal(false)
        }
    }

    if (isLoading || !session) {
        return (
            <div
                className={styles.roomContainer}
                role="status"
                aria-busy="true"
                aria-label="Đang tải phòng thi thích ứng"
            >
                <span className="sr-only">Đang tải phòng thi thích ứng...</span>

                {/* Top Bar Skeleton */}
                <div className={styles.topBar}>
                    <div className={styles.skeletonRow}>
                        <Skeleton width={230} height={24} />
                        <Skeleton
                            width={110}
                            height={24}
                            className={styles.skeletonPill}
                        />
                    </div>
                    <div className={styles.skeletonRow}>
                        <Skeleton
                            width={118}
                            height={36}
                            className={styles.skeletonBtn}
                        />
                        <Skeleton
                            width={124}
                            height={36}
                            className={styles.skeletonBtn}
                        />
                    </div>
                </div>

                {/* Progress Bar Skeleton */}
                <div className={styles.skeletonGlassCard}>
                    <div className={styles.skeletonSpaceBetween}>
                        <Skeleton width={180} height={18} />
                        <Skeleton
                            width={170}
                            height={26}
                            className={styles.skeletonPill}
                        />
                    </div>
                    <Skeleton
                        width="100%"
                        height={10}
                        className={styles.skeletonPill}
                    />
                    <div className={styles.skeletonSpaceBetween}>
                        <Skeleton width={120} height={14} />
                        <Skeleton width={140} height={14} />
                    </div>
                </div>

                {/* Main Split Grid Skeleton */}
                <div className={styles.mainGrid}>
                    <div className={styles.gaugeSidebar}>
                        <div className={styles.skeletonGlassCard}>
                            <div className={styles.skeletonSpaceBetween}>
                                <Skeleton width={135} height={16} />
                                <Skeleton
                                    width={76}
                                    height={24}
                                    className={styles.skeletonPill}
                                />
                            </div>
                            <div className={styles.skeletonCenter}>
                                <Skeleton
                                    width={180}
                                    height={96}
                                    className={styles.skeletonArc}
                                />
                                <Skeleton width={90} height={30} />
                                <Skeleton width={120} height={14} />
                            </div>
                            <div className={styles.skeletonMiniGrid}>
                                <div className={styles.skeletonSubCard}>
                                    <Skeleton width="70%" height={12} />
                                    <Skeleton width="50%" height={20} />
                                    <Skeleton
                                        width="80%"
                                        height={20}
                                        className={styles.skeletonPill}
                                    />
                                </div>
                                <div className={styles.skeletonSubCard}>
                                    <Skeleton width="70%" height={12} />
                                    <Skeleton width="65%" height={20} />
                                    <Skeleton
                                        width="80%"
                                        height={20}
                                        className={styles.skeletonPill}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className={styles.hintCard}>
                            <Skeleton width="72%" height={16} />
                            <Skeleton width="100%" height={13} />
                            <Skeleton width="92%" height={13} />
                            <Skeleton width="68%" height={13} />
                        </div>
                    </div>

                    <div className={styles.skeletonQuestionCard}>
                        <div className={styles.skeletonSpaceBetween}>
                            <div className={styles.skeletonRow}>
                                <Skeleton
                                    width={92}
                                    height={26}
                                    className={styles.skeletonPill}
                                />
                                <Skeleton
                                    width={136}
                                    height={26}
                                    className={styles.skeletonPill}
                                />
                            </div>
                            <Skeleton width={210} height={18} />
                        </div>

                        <div className={styles.skeletonStack}>
                            <Skeleton width={96} height={14} />
                            <Skeleton width="96%" height={20} />
                            <Skeleton width="78%" height={20} />
                        </div>

                        <div className={styles.skeletonOptions}>
                            {[0, 1, 2, 3].map((idx) => (
                                <div
                                    key={idx}
                                    className={styles.skeletonOptionRow}
                                >
                                    <Skeleton
                                        width={34}
                                        height={34}
                                        className={styles.skeletonKey}
                                    />
                                    <Skeleton
                                        width={`${62 + idx * 7}%`}
                                        height={16}
                                    />
                                </div>
                            ))}
                        </div>

                        <div className={styles.skeletonFooter}>
                            <Skeleton width={240} height={14} />
                            <Skeleton
                                width={196}
                                height={42}
                                className={styles.skeletonBtn}
                            />
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    const sessionSkillLabel =
        SKILL_BADGE_LABELS[session.skill_area] || session.skill_area
    const currentItemSkillLabel = currentQuestion
        ? SKILL_BADGE_LABELS[currentQuestion.skill_area] ||
          currentQuestion.skill_area
        : null
    const inspector = currentQuestion?.inspector
    const sparklineData = (session.theta_history || []).map((h, idx) => ({
        i: h.item_position || idx + 1,
        theta: h.theta,
    }))

    return (
        <div className={styles.roomContainer}>
            {/* Floating Toast Notification */}
            {toastFeedback && (
                <div
                    key={toastFeedback.id}
                    role="status"
                    aria-live="polite"
                    className={`${styles.floatingToast} ${
                        toastFeedback.isCorrect
                            ? styles.floatingToastCorrect
                            : styles.floatingToastWrong
                    }`}
                >
                    {toastFeedback.isCorrect ? (
                        <>
                            <CheckCircleIcon size={18} />
                            <span>
                                Chính xác! Đã cập nhật mức năng lực ước tính.
                            </span>
                        </>
                    ) : (
                        <>
                            <XCircleIcon size={18} />
                            <span>
                                Chưa chính xác.{' '}
                                {toastFeedback.correctAnswer &&
                                    `Đáp án đúng: ${toastFeedback.correctAnswer}`}
                            </span>
                        </>
                    )}
                </div>
            )}

            {/* Top Bar */}
            <div className={styles.topBar}>
                <div className={styles.roomInfo}>
                    <h2 className={styles.roomTitle}>
                        Phòng Thi Đánh Giá Năng Lực
                    </h2>
                    <span className={styles.skillBadge}>
                        {sessionSkillLabel}
                        {session.skill_area === 'mixed' && currentItemSkillLabel
                            ? ` · ${currentItemSkillLabel}`
                            : ''}
                    </span>
                    <AdaptiveHelpButton />
                </div>

                <div className={styles.topBarActions}>
                    <button
                        className={styles.exitTempBtn}
                        onClick={requestManualExit}
                        type="button"
                    >
                        Thoát tạm thời
                    </button>

                    <button
                        className={styles.finishEarlyBtn}
                        onClick={() => setShowConfirmModal(true)}
                        type="button"
                    >
                        <LogOutIcon size={16} />
                        {session.items_administered === 0
                            ? 'Hủy phiên thi'
                            : 'Nộp bài sớm'}
                    </button>
                </div>
            </div>

            {/* Progress Convergence Bar */}
            <CATProgressBar
                currentPosition={session.items_administered + 1}
                maxItems={session.max_items}
                seCurrent={session.se_current}
                targetSE={0.3}
            />

            {/* Split Grid */}
            <div className={styles.mainGrid}>
                {/* Left Sidebar: Live Ability Gauge + Optional Algorithm Inspector */}
                <div className={styles.gaugeSidebar}>
                    <AbilityGauge
                        theta={session.theta_current}
                        se={session.se_current}
                        estimatedBand={session.estimated_band}
                        showDetails={true}
                        hasResponses={session.items_administered > 0}
                    />

                    <div className={styles.hintCard}>
                        <div className={styles.hintTitle}>
                            <InfoIcon size={16} />
                            Cơ Chế Tự Động Điều Chỉnh Độ Khó
                        </div>
                        <p className={styles.hintDesc}>
                            Câu hỏi tiếp theo được hệ thống chọn lọc tự động dựa
                            trên các câu trả lời trước đó để đánh giá sát nhất
                            mức trình độ hiện tại của bạn.
                        </p>
                    </div>

                    {inspector && (
                        <div className={styles.hintCard}>
                            <button
                                type="button"
                                onClick={() => setInspectorOpen((v) => !v)}
                                aria-expanded={inspectorOpen}
                                style={{
                                    width: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    background: 'transparent',
                                    border: 'none',
                                    padding: 0,
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                    fontSize: '0.875rem',
                                    color: 'var(--color-brand-primary, #175676)',
                                }}
                            >
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                    }}
                                >
                                    <ActivityIcon size={15} />
                                    Quan sát thuật toán
                                </span>
                                <span>{inspectorOpen ? 'Ẩn' : 'Mở'}</span>
                            </button>

                            {inspectorOpen && (
                                <div
                                    style={{
                                        marginTop: '0.75rem',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.5rem',
                                        fontSize: '0.8rem',
                                        color: '#334155',
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '1fr 1fr',
                                            gap: '0.35rem 0.75rem',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        <span>
                                            Độ khó b:{' '}
                                            <strong>
                                                {inspector.irt_b.toFixed(2)}
                                            </strong>
                                        </span>
                                        <span>
                                            Phân biệt a:{' '}
                                            <strong>
                                                {inspector.irt_a.toFixed(2)}
                                            </strong>
                                        </span>
                                        <span>
                                            Đoán mò c:{' '}
                                            <strong>
                                                {inspector.irt_c.toFixed(2)}
                                            </strong>
                                        </span>
                                        <span>
                                            I(θ̂):{' '}
                                            <strong>
                                                {inspector.fisher_info.toFixed(
                                                    3
                                                )}
                                            </strong>
                                        </span>
                                    </div>
                                    <div
                                        style={{
                                            fontSize: '0.72rem',
                                            color: '#64748b',
                                        }}
                                    >
                                        {inspector.selection_reason}
                                    </div>
                                    {sparklineData.length > 0 && (
                                        <div
                                            style={{
                                                width: '100%',
                                                height: 70,
                                                marginTop: 4,
                                            }}
                                        >
                                            <ResponsiveContainer
                                                width="100%"
                                                height="100%"
                                            >
                                                <LineChart data={sparklineData}>
                                                    <YAxis
                                                        domain={[-3, 3]}
                                                        hide
                                                    />
                                                    <ReferenceLine
                                                        y={0}
                                                        stroke="#cbd5e1"
                                                        strokeDasharray="3 3"
                                                    />
                                                    <Line
                                                        type="monotone"
                                                        dataKey="theta"
                                                        stroke="#175676"
                                                        strokeWidth={2}
                                                        dot={{ r: 2.5 }}
                                                        isAnimationActive={
                                                            false
                                                        }
                                                    />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Main: Question Card */}
                <div className={styles.questionArea}>
                    {currentQuestion ? (
                        <AdaptiveQuestionCard
                            question={currentQuestion}
                            onSubmit={handleSubmitAnswer}
                            isSubmitting={isSubmitting}
                        />
                    ) : (
                        <div className={styles.loadingWrapper}>
                            <LoaderIcon size={24} />
                            <span>Đang tối ưu hóa câu hỏi tiếp theo...</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Confirmation Modal */}
            {showConfirmModal && (
                <div
                    className={styles.modalBackdrop}
                    onClick={() => !isFinishing && setShowConfirmModal(false)}
                >
                    <div
                        className={styles.modalContent}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className={styles.modalTitle}>
                            {session.items_administered === 0
                                ? 'Xác nhận hủy phiên đánh giá'
                                : 'Xác nhận nộp bài sớm'}
                        </h3>
                        <p className={styles.modalDesc}>
                            {session.items_administered === 0
                                ? 'Bạn chưa trả lời câu hỏi nào. Nếu kết thúc ngay bây giờ, phiên đánh giá sẽ bị hủy và không ghi nhận điểm Band IELTS.'
                                : 'Bạn có chắc chắn muốn kết thúc bài thi ngay bây giờ? Hệ thống sẽ tổng kết năng lực IELTS dựa trên các câu hỏi bạn đã hoàn thành.'}
                        </p>
                        <div className={styles.modalActions}>
                            <button
                                type="button"
                                className={styles.cancelBtn}
                                onClick={() => setShowConfirmModal(false)}
                                disabled={isFinishing}
                            >
                                Tiếp tục làm bài
                            </button>
                            <button
                                type="button"
                                className={styles.confirmBtn}
                                onClick={handleConfirmFinishEarly}
                                disabled={isFinishing}
                            >
                                {isFinishing
                                    ? 'Đang kết thúc...'
                                    : session.items_administered === 0
                                      ? 'Xác nhận hủy phiên'
                                      : 'Xác nhận nộp bài'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ExamSessionModal
                isOpen={isExitModalOpen}
                tone="warning"
                badgeText="Đang trong phiên đánh giá"
                title="Bạn có thật sự muốn thoát bài kiểm tra?"
                primaryLabel="Ở lại làm tiếp"
                onPrimary={cancelExit}
                secondaryLabel="Thoát tạm thời"
                onSecondary={confirmExit}
                onDismiss={cancelExit}
            >
                <p>
                    Các câu hỏi bạn đã trả lời đã được lưu lại. Bạn có thể quay
                    lại làm tiếp bất kỳ lúc nào, tuy nhiên rời trang lúc này sẽ
                    tạm gián đoạn phiên đánh giá.
                </p>
            </ExamSessionModal>
        </div>
    )
}

export default AdaptiveQuizRoomPage
