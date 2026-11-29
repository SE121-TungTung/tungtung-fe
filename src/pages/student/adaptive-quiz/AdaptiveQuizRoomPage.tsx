import React, { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
    LogOutIcon,
    LoaderIcon,
    InfoIcon,
    CheckCircleIcon,
    XCircleIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdaptiveHelpButton } from '@/components/feature/adaptive-quiz/AdaptiveExplanationModal'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import type { AdaptiveSession, NextQuestion } from '@/types/adaptive-quiz'
import { AbilityGauge } from '@/components/feature/adaptive-quiz/AbilityGauge'
import { CATProgressBar } from '@/components/feature/adaptive-quiz/CATProgressBar'
import { AdaptiveQuestionCard } from '@/components/feature/adaptive-quiz/AdaptiveQuestionCard'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import { useExamExitGuard } from '@/hooks/useExamExitGuard'
import styles from './AdaptiveQuizRoomPage.module.css'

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
        fallbackExitPath: '/student/adaptive-quiz',
        sessionKey: sessionId,
    })

    // Auto-dismiss floating feedback toast quickly (2.2s)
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

                if (s.status === 'completed') {
                    markNavigationAllowed()
                    navigate(`/student/adaptive-quiz/${sessionId}/result`, {
                        replace: true,
                    })
                    return
                }

                // Fetch next question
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

            // Trigger floating toast feedback that disappears automatically
            setToastFeedback({
                id: Date.now(),
                isCorrect: res.is_correct,
                correctAnswer: res.correct_answer,
            })

            // Update live session state
            setSession((prev) => {
                if (!prev) return null
                return {
                    ...prev,
                    theta_current: res.theta_after,
                    se_current: res.se_after,
                    items_administered: res.item_position,
                    estimated_band: res.estimated_band ?? prev.estimated_band,
                    status: res.is_finished ? 'completed' : prev.status,
                }
            })

            if (res.is_finished) {
                markNavigationAllowed()
                setTimeout(() => {
                    navigate(`/student/adaptive-quiz/${sessionId}/result`)
                }, 1200)
                return
            }

            // Load next adaptive question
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
            <div className={styles.loadingWrapper}>
                <LoaderIcon size={36} />
                <span>Đang tải phòng thi thích ứng...</span>
            </div>
        )
    }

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
                        {session.skill_area === 'reading'
                            ? 'IELTS Reading'
                            : 'IELTS Listening'}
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
                        Nộp bài sớm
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
                {/* Left Sidebar: Live Ability Gauge */}
                <div className={styles.gaugeSidebar}>
                    <AbilityGauge
                        theta={session.theta_current}
                        se={session.se_current}
                        estimatedBand={session.estimated_band}
                        showDetails={true}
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
                            Xác nhận nộp bài sớm
                        </h3>
                        <p className={styles.modalDesc}>
                            Bạn có chắc chắn muốn kết thúc bài thi ngay bây giờ?
                            Hệ thống sẽ tổng kết năng lực IELTS dựa trên các câu
                            hỏi bạn đã hoàn thành.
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
