import React, { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
    GraduationCapIcon,
    ClockIcon,
    ShieldAlertIcon,
    CheckCircleIcon,
    ArrowRightIcon,
    LoaderIcon,
    CalendarIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdaptiveHelpButton } from '@/components/feature/adaptive-quiz/AdaptiveExplanationModal'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import {
    fetchActiveStudentExamSessions,
    resumeExamSession,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import type { AdaptiveSession } from '@/types/adaptive-quiz'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import styles from './PlacementTestPage.module.css'

export const PlacementTestPage: React.FC = () => {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const targetCourseName = searchParams.get('courseName')?.trim() || ''
    const targetLevel = searchParams.get('level')?.trim() || ''
    const [recentPlacement, setRecentPlacement] =
        useState<AdaptiveSession | null>(null)
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isStarting, setIsStarting] = useState<boolean>(false)
    const [serverError, setServerError] = useState<string | null>(null)
    const [activeConflict, setActiveConflict] =
        useState<ActiveExamSession | null>(null)

    useEffect(() => {
        const loadRecent = async () => {
            try {
                const res = await adaptiveQuizApi.listSessions(undefined, 1, 20)
                const placement = (res.data || []).find(
                    (s) => s.purpose === 'placement' && s.status === 'completed'
                )
                if (placement) {
                    setRecentPlacement(placement)
                }
            } catch (err) {
                console.error('Failed to load placement history', err)
            } finally {
                setIsLoading(false)
            }
        }
        loadRecent()
    }, [])

    const proceedStartPlacement = async () => {
        setIsStarting(true)
        setServerError(null)
        try {
            const session = await adaptiveQuizApi.startSession(
                'mixed',
                20,
                'placement'
            )
            if (session && session.id) {
                setActiveConflict(null)
                navigate(`/student/adaptive-quiz/${session.id}`)
            }
        } catch (err: unknown) {
            setActiveConflict(null)
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể bắt đầu bài kiểm tra xếp lớp lúc này.'
            setServerError(msg)
        } finally {
            setIsStarting(false)
        }
    }

    const handleStartPlacement = async () => {
        try {
            const activeSessions = await fetchActiveStudentExamSessions()
            if (activeSessions.length > 0) {
                setActiveConflict(activeSessions[0])
                return
            }
        } catch {
            // Fall back to direct start
        }

        await proceedStartPlacement()
    }

    if (isLoading) {
        return (
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minHeight: '400px',
                }}
            >
                <LoaderIcon size={32} />
            </div>
        )
    }

    return (
        <div className={styles.container}>
            {/* Hero Header */}
            <div className={styles.hero}>
                <div className={styles.badge}>
                    <GraduationCapIcon size={16} />
                    Bài Kiểm Tra Đầu Vào Đa Kỹ Năng
                </div>
                <h1
                    className={styles.title}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.625rem',
                        flexWrap: 'wrap',
                    }}
                >
                    <span>Kiểm Tra Xếp Lớp Đầu Vào</span>
                    <AdaptiveHelpButton />
                </h1>
                <p className={styles.subtitle}>
                    Bài thi thích ứng tổng hợp Reading (30%), Listening (30%),
                    Grammar (20%) và Vocabulary (20%) tự động điều chỉnh độ khó
                    để xác định chính xác Band IELTS hiện tại và đề xuất khóa
                    học phù hợp.
                </p>
                {(targetCourseName || targetLevel) && (
                    <div
                        className={styles.badge}
                        style={{ marginTop: '0.75rem' }}
                    >
                        <span>
                            Khóa học đang quan tâm:{' '}
                            <strong>{targetCourseName || targetLevel}</strong>
                            {targetCourseName && targetLevel
                                ? ` (${targetLevel})`
                                : ''}
                        </span>
                    </div>
                )}
            </div>

            {/* Content Card */}
            <div className={styles.card}>
                {serverError && (
                    <div
                        className={styles.limitAlert}
                        role="alert"
                        style={{ marginBottom: '1.25rem' }}
                    >
                        <ShieldAlertIcon size={24} style={{ flexShrink: 0 }} />
                        <div>
                            <div className={styles.limitTitle}>
                                Không đủ điều kiện bắt đầu bài kiểm tra xếp lớp
                            </div>
                            <p className={styles.limitText}>{serverError}</p>
                        </div>
                    </div>
                )}

                <div className={styles.rulesSection}>
                    <div className={styles.ruleBox}>
                        <div className={styles.ruleHeader}>
                            <ClockIcon size={18} />
                            15–20 Phút
                        </div>
                        <p className={styles.ruleText}>
                            Tự động dừng sớm ngay khi sai số chuẩn đạt độ tin
                            cậy tối ưu (SE &lt; 0.30).
                        </p>
                    </div>

                    <div className={styles.ruleBox}>
                        <div className={styles.ruleHeader}>
                            <CheckCircleIcon size={18} />
                            Tổng Hợp 4 Kỹ Năng
                        </div>
                        <p className={styles.ruleText}>
                            Phân bổ theo blueprint: Reading 30%, Listening 30%,
                            Grammar 20%, Vocabulary 20% để đề xuất khóa học và
                            lộ trình.
                        </p>
                    </div>

                    <div className={styles.ruleBox}>
                        <div className={styles.ruleHeader}>
                            <CalendarIcon size={18} />
                            Kiểm Tra Điều Kiện Tự Động
                        </div>
                        <p className={styles.ruleText}>
                            Dành cho học viên mới chưa có lớp hoặc được Quản trị
                            viên chỉ định kiểm tra lại. Chu kỳ làm lại là 30
                            ngày.
                        </p>
                    </div>
                </div>

                <div className={styles.actionRow}>
                    <button
                        type="button"
                        className={styles.startBtn}
                        onClick={handleStartPlacement}
                        disabled={isStarting}
                    >
                        {isStarting ? (
                            <>
                                <LoaderIcon size={18} />
                                Đang kiểm tra điều kiện &amp; mở đề thi...
                            </>
                        ) : (
                            <>
                                Bắt đầu làm bài kiểm tra xếp lớp
                                <ArrowRightIcon size={18} />
                            </>
                        )}
                    </button>

                    {recentPlacement && (
                        <button
                            type="button"
                            className={styles.startBtn}
                            style={{
                                background: 'transparent',
                                color: 'var(--color-brand-primary, #175676)',
                                border: '1px solid var(--color-brand-primary, #175676)',
                            }}
                            onClick={() =>
                                navigate(
                                    `/student/adaptive-quiz/${recentPlacement.id}/result`
                                )
                            }
                        >
                            Xem báo cáo xếp lớp gần nhất
                        </button>
                    )}
                </div>

                <div className={styles.contactAdvisorBox}>
                    Cần hỗ trợ tư vấn lộ trình học hoặc xếp lớp đặc biệt? Vui
                    lòng liên hệ Văn phòng ghi danh (Office Admin) qua Hotline:
                    1900 8888 hoặc phòng học vụ tại cơ sở.
                </div>
            </div>

            <ExamSessionModal
                isOpen={activeConflict !== null}
                tone="brand"
                badgeText="Phiên làm bài đang diễn ra"
                title={
                    activeConflict?.kind === 'adaptive_quiz'
                        ? 'Tiếp tục phiên đánh giá đang dở?'
                        : 'Bạn đang có bài kiểm tra chưa hoàn thành'
                }
                primaryLabel="Làm tiếp bài đang dở"
                onPrimary={() => {
                    if (!activeConflict) return
                    const target = activeConflict
                    setActiveConflict(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel={
                    activeConflict?.kind === 'adaptive_quiz'
                        ? 'Đóng'
                        : 'Bắt đầu bài xếp lớp'
                }
                secondaryDisabled={isStarting}
                onSecondary={() => {
                    if (!activeConflict) return
                    if (activeConflict.kind === 'adaptive_quiz') {
                        setActiveConflict(null)
                    } else {
                        void proceedStartPlacement()
                    }
                }}
                tertiaryLabel={
                    activeConflict?.kind !== 'adaptive_quiz' ? 'Hủy' : undefined
                }
                onTertiary={() => setActiveConflict(null)}
                onDismiss={() => setActiveConflict(null)}
            >
                {activeConflict && (
                    <p>
                        Bạn đang có phiên{' '}
                        <strong>{activeConflict.title}</strong> (
                        {activeConflict.progressLabel}). Bạn có muốn quay lại
                        hoàn thành bài trước đó không?
                    </p>
                )}
            </ExamSessionModal>
        </div>
    )
}

export default PlacementTestPage
