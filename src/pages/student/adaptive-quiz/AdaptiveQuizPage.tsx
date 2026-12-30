import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    SparklesIcon,
    BookOpenIcon,
    HeadphonesIcon,
    CheckCircleIcon,
    ArrowRightIcon,
    HistoryIcon,
    LoaderIcon,
    CalendarIcon,
    TargetIcon,
    GraduationCapIcon,
    ActivityIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdaptiveHelpButton } from '@/components/feature/adaptive-quiz/AdaptiveExplanationModal'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import {
    fetchActiveStudentExamSessions,
    resumeExamSession,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import { getMyClasses } from '@/lib/users'
import { useSession } from '@/stores/session.store'
import type {
    AdaptiveSession,
    AdaptiveSkillArea,
    MyAssignmentItem,
} from '@/types/adaptive-quiz'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import styles from './AdaptiveQuizPage.module.css'

const SKILL_LABELS: Record<AdaptiveSkillArea, string> = {
    reading: 'Reading',
    listening: 'Listening',
    grammar: 'Grammar',
    vocabulary: 'Vocabulary',
    mixed: 'Tổng hợp 4 kỹ năng',
}

const PURPOSE_LABELS: Record<string, string> = {
    placement: 'Xếp lớp',
    progress_check: 'Bài GV giao',
    roadmap_checkpoint: 'Cột mốc',
    practice: 'Tự đánh giá',
}

export const AdaptiveQuizPage: React.FC = () => {
    const navigate = useNavigate()
    const user = useSession((state) => state.user)
    const [history, setHistory] = useState<AdaptiveSession[]>([])
    const [assignments, setAssignments] = useState<MyAssignmentItem[]>([])
    const [canTakePlacement, setCanTakePlacement] = useState<boolean>(false)
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isStarting, setIsStarting] = useState<string | null>(null)
    const [actionError, setActionError] = useState<string | null>(null)
    const [activeConflict, setActiveConflict] = useState<{
        activeSession: ActiveExamSession
        targetSkill: AdaptiveSkillArea
    } | null>(null)

    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                const [res, myAssign, classes] = await Promise.all([
                    adaptiveQuizApi.listSessions(undefined, 1, 10),
                    adaptiveQuizApi.listMyAssignments().catch(() => []),
                    getMyClasses().catch(() => []),
                ])
                setHistory(res.data || [])
                setAssignments(Array.isArray(myAssign) ? myAssign : [])
                const isAdminAssigned = Boolean(
                    user?.preferences?.placement_test_assigned ||
                    user?.preferences?.require_placement_test
                )
                const hasNoClass =
                    !Array.isArray(classes) || classes.length === 0
                setCanTakePlacement(hasNoClass || isAdminAssigned)
            } catch (err) {
                console.error('Failed to load assessments hub', err)
            } finally {
                setIsLoading(false)
            }
        }
        fetchInitialData()
    }, [user])

    const proceedStartSession = async (skill: AdaptiveSkillArea) => {
        setIsStarting(skill)
        setActionError(null)
        try {
            const session = await adaptiveQuizApi.startSession(
                skill,
                20,
                'practice'
            )
            if (session && session.id) {
                setActiveConflict(null)
                navigate(`/student/adaptive-quiz/${session.id}`)
            }
        } catch (err: unknown) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể khởi tạo phiên đánh giá.'
            )
        } finally {
            setIsStarting(null)
        }
    }

    const handleStartSession = async (skill: AdaptiveSkillArea) => {
        try {
            const activeSessions = await fetchActiveStudentExamSessions()
            if (activeSessions.length > 0) {
                const matching =
                    activeSessions.find(
                        (sess) =>
                            sess.kind === 'adaptive_quiz' &&
                            sess.skillArea === skill
                    ) ?? activeSessions[0]
                setActiveConflict({
                    activeSession: matching,
                    targetSkill: skill,
                })
                return
            }
        } catch {
            // Fall back to direct start
        }
        await proceedStartSession(skill)
    }

    const handleStartAssignment = async (item: MyAssignmentItem) => {
        if (item.my_session_status === 'completed' && item.my_session_id) {
            navigate(`/student/adaptive-quiz/${item.my_session_id}/result`)
            return
        }
        setIsStarting(`assign-${item.id}`)
        setActionError(null)
        try {
            const sess = await adaptiveQuizApi.startAssignment(item.id)
            if (sess?.id) {
                navigate(`/student/adaptive-quiz/${sess.id}`)
            }
        } catch (err: unknown) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể bắt đầu bài đánh giá được giao.'
            )
        } finally {
            setIsStarting(null)
        }
    }

    const practiceOptions: {
        skill: AdaptiveSkillArea
        title: string
        description: string
        icon: React.ReactNode
    }[] = [
        {
            skill: 'reading',
            title: 'IELTS Reading',
            description:
                'Đọc hiểu học thuật và suy luận thông tin với độ khó tự động điều chỉnh.',
            icon: <BookOpenIcon size={22} />,
        },
        {
            skill: 'listening',
            title: 'IELTS Listening',
            description:
                'Nghe hiểu theo từng cấp độ khó, cập nhật ước lượng Band sau từng câu.',
            icon: <HeadphonesIcon size={22} />,
        },
        {
            skill: 'grammar',
            title: 'Grammar',
            description:
                'Kiểm tra cấu trúc ngữ pháp cốt lõi đến học thuật (band 3.5–9.0).',
            icon: <CheckCircleIcon size={22} />,
        },
        {
            skill: 'vocabulary',
            title: 'Vocabulary',
            description:
                'Collocation, từ vựng học thuật và nhận diện nghĩa theo ngữ cảnh.',
            icon: <TargetIcon size={22} />,
        },
        {
            skill: 'mixed',
            title: 'Tổng hợp 4 kỹ năng',
            description:
                'Kết hợp Reading, Listening, Grammar và Vocabulary theo blueprint cân bằng.',
            icon: <ActivityIcon size={22} />,
        },
    ]

    return (
        <div className={styles.container}>
            {/* Centered Hero Header */}
            <div className={styles.hero}>
                <div className={styles.heroBadge}>
                    <SparklesIcon size={14} />
                    Trung Tâm Đánh Giá Năng Lực Thích Ứng
                </div>
                <h1 className={styles.heroTitle}>
                    <span>Đánh Giá Năng Lực</span>
                    <AdaptiveHelpButton />
                </h1>
                <p className={styles.heroSubtitle}>
                    Hoàn thành bài kiểm tra xếp lớp đầu vào, các bài kiểm tra
                    tiến độ do giáo viên giao, hoặc tự đánh giá trình độ theo
                    từng kỹ năng.
                </p>
            </div>

            {actionError && (
                <div role="alert" className={styles.errorBanner}>
                    {actionError}
                </div>
            )}

            {/* Section 1: Teacher-Assigned Progress Checks */}
            <section className={styles.section}>
                <div className={styles.sectionHeader}>
                    <h2 className={styles.sectionTitle}>
                        <GraduationCapIcon size={20} />
                        Bài Giáo Viên Giao
                    </h2>
                </div>
                <div className={styles.historyTableCard}>
                    {isLoading ? (
                        <div className={styles.emptyState}>
                            <LoaderIcon size={22} />
                            <span>Đang tải danh sách bài được giao...</span>
                        </div>
                    ) : assignments.length === 0 ? (
                        <div className={styles.emptyState}>
                            <p>
                                Hiện chưa có bài kiểm tra tiến độ nào được giao.
                            </p>
                        </div>
                    ) : (
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Bài Đánh Giá</th>
                                    <th>Lớp</th>
                                    <th>Kỹ Năng</th>
                                    <th>Hạn Nộp</th>
                                    <th>Trạng Thái</th>
                                    <th>Band</th>
                                    <th>Hành Động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {assignments.map((item) => {
                                    const completed =
                                        item.my_session_status === 'completed'
                                    const inProgress =
                                        item.my_session_status === 'in_progress'
                                    const busy =
                                        isStarting === `assign-${item.id}`
                                    return (
                                        <tr key={item.id}>
                                            <td
                                                className={
                                                    styles.tableCellStrong
                                                }
                                            >
                                                {item.title}
                                            </td>
                                            <td>{item.class_name}</td>
                                            <td>
                                                {SKILL_LABELS[
                                                    item.skill_area
                                                ] || item.skill_area}
                                            </td>
                                            <td>
                                                {item.due_at
                                                    ? new Date(
                                                          item.due_at
                                                      ).toLocaleDateString(
                                                          'vi-VN'
                                                      )
                                                    : 'Không giới hạn'}
                                            </td>
                                            <td>
                                                <span
                                                    className={`${styles.statusPill} ${
                                                        completed
                                                            ? styles.statusCompleted
                                                            : styles.statusInProgress
                                                    }`}
                                                >
                                                    {completed
                                                        ? 'Đã hoàn thành'
                                                        : inProgress
                                                          ? 'Đang làm dở'
                                                          : 'Chưa làm'}
                                                </span>
                                            </td>
                                            <td>
                                                {item.my_estimated_band ? (
                                                    <span
                                                        className={
                                                            styles.bandBadge
                                                        }
                                                    >
                                                        Band{' '}
                                                        {item.my_estimated_band.toFixed(
                                                            1
                                                        )}
                                                    </span>
                                                ) : (
                                                    '--'
                                                )}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={styles.actionBtn}
                                                    disabled={
                                                        busy ||
                                                        (item.status ===
                                                            'closed' &&
                                                            !completed)
                                                    }
                                                    onClick={() =>
                                                        handleStartAssignment(
                                                            item
                                                        )
                                                    }
                                                >
                                                    {completed
                                                        ? 'Xem báo cáo'
                                                        : inProgress
                                                          ? 'Tiếp tục'
                                                          : 'Bắt đầu'}
                                                    <ArrowRightIcon size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>

            {/* Section 2: Placement Test */}
            <section className={styles.section}>
                <div className={styles.placementBanner}>
                    <div className={styles.placementInfo}>
                        <span className={styles.placementIconWrap}>
                            <GraduationCapIcon size={22} />
                        </span>
                        <div>
                            <div className={styles.placementTitle}>
                                Kiểm Tra Xếp Lớp Đầu Vào (Đa kỹ năng)
                            </div>
                            <div className={styles.placementDesc}>
                                {canTakePlacement
                                    ? 'Bạn đủ điều kiện tham gia kiểm tra đầu vào để định vị Band và gợi ý khóa học.'
                                    : 'Dành cho học viên mới chưa xếp lớp hoặc được Học vụ chỉ định kiểm tra lại.'}
                            </div>
                        </div>
                    </div>
                    <Link
                        to="/student/placement-test"
                        className={styles.actionLink}
                    >
                        Mở Kiểm tra xếp lớp
                        <ArrowRightIcon size={16} />
                    </Link>
                </div>
            </section>

            {/* Section 3: Self-Practice Skill Picker */}
            <section className={styles.section}>
                <div className={styles.sectionHeader}>
                    <h2 className={styles.sectionTitle}>
                        <TargetIcon size={20} />
                        Tự Đánh Giá Theo Kỹ Năng
                    </h2>
                </div>
                <div className={styles.practiceGrid}>
                    {practiceOptions.map((opt) => (
                        <div key={opt.skill} className={styles.skillCard}>
                            <div className={styles.cardIconHeader}>
                                {opt.icon}
                            </div>
                            <div>
                                <h3 className={styles.cardTitle}>
                                    {opt.title}
                                </h3>
                                <p className={styles.cardDescription}>
                                    {opt.description}
                                </p>
                            </div>
                            <button
                                type="button"
                                className={styles.startBtn}
                                onClick={() => handleStartSession(opt.skill)}
                                disabled={isStarting !== null}
                            >
                                {isStarting === opt.skill ? (
                                    <>
                                        <LoaderIcon size={16} />
                                        Đang khởi tạo...
                                    </>
                                ) : (
                                    <>
                                        Bắt đầu đánh giá
                                        <ArrowRightIcon size={16} />
                                    </>
                                )}
                            </button>
                        </div>
                    ))}
                </div>
            </section>

            {/* History Section */}
            <div className={styles.section}>
                <div className={styles.sectionHeader}>
                    <h2 className={styles.sectionTitle}>
                        <HistoryIcon size={20} />
                        Lịch Sử Đánh Giá Năng Lực
                    </h2>
                </div>

                <div className={styles.historyTableCard}>
                    {isLoading ? (
                        <div className={styles.emptyState}>
                            <LoaderIcon size={24} />
                            <span>Đang tải lịch sử bài thi...</span>
                        </div>
                    ) : history.length === 0 ? (
                        <div className={styles.emptyState}>
                            <TargetIcon size={32} />
                            <p>
                                Bạn chưa thực hiện bài kiểm tra thích ứng nào.
                            </p>
                        </div>
                    ) : (
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Kỹ Năng</th>
                                    <th>Loại</th>
                                    <th>Ngày Thi</th>
                                    <th>Số Câu</th>
                                    <th>Trạng Thái</th>
                                    <th>Band</th>
                                    <th>Hành Động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((s) => (
                                    <tr key={s.id}>
                                        <td className={styles.tableCellStrong}>
                                            {SKILL_LABELS[s.skill_area] ||
                                                s.skill_area}
                                        </td>
                                        <td>
                                            {PURPOSE_LABELS[
                                                s.purpose || 'practice'
                                            ] || 'Tự đánh giá'}
                                        </td>
                                        <td>
                                            <span className={styles.dateInline}>
                                                <CalendarIcon size={14} />
                                                {new Date(
                                                    s.started_at
                                                ).toLocaleDateString('vi-VN')}
                                            </span>
                                        </td>
                                        <td>
                                            {s.items_administered} /{' '}
                                            {s.max_items} câu
                                        </td>
                                        <td>
                                            <span
                                                className={`${styles.statusPill} ${
                                                    s.status === 'completed' &&
                                                    s.items_administered > 0
                                                        ? styles.statusCompleted
                                                        : s.status ===
                                                                'expired' ||
                                                            (s.status ===
                                                                'completed' &&
                                                                s.items_administered ===
                                                                    0)
                                                          ? styles.statusExpired
                                                          : styles.statusInProgress
                                                }`}
                                            >
                                                {s.status === 'completed' &&
                                                s.items_administered > 0
                                                    ? 'Hoàn thành'
                                                    : s.status === 'expired' ||
                                                        (s.status ===
                                                            'completed' &&
                                                            s.items_administered ===
                                                                0)
                                                      ? 'Đã hủy'
                                                      : 'Đang làm dở'}
                                            </span>
                                        </td>
                                        <td>
                                            {s.status === 'completed' &&
                                            s.items_administered > 0 &&
                                            s.estimated_band ? (
                                                <span
                                                    className={styles.bandBadge}
                                                >
                                                    Band{' '}
                                                    {s.estimated_band.toFixed(
                                                        1
                                                    )}
                                                </span>
                                            ) : (
                                                '--'
                                            )}
                                        </td>
                                        <td>
                                            {s.status === 'in_progress' ? (
                                                <Link
                                                    to={`/student/adaptive-quiz/${s.id}`}
                                                    className={
                                                        styles.actionLink
                                                    }
                                                >
                                                    Tiếp tục làm
                                                    <ArrowRightIcon size={14} />
                                                </Link>
                                            ) : (
                                                <Link
                                                    to={`/student/adaptive-quiz/${s.id}/result`}
                                                    className={
                                                        styles.actionLink
                                                    }
                                                >
                                                    Xem báo cáo
                                                    <ArrowRightIcon size={14} />
                                                </Link>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <ExamSessionModal
                isOpen={activeConflict !== null}
                tone="brand"
                badgeText="Phiên làm bài đang diễn ra"
                title={
                    activeConflict &&
                    activeConflict.activeSession.kind === 'adaptive_quiz' &&
                    activeConflict.activeSession.skillArea ===
                        activeConflict.targetSkill
                        ? 'Tiếp tục phiên đánh giá đang dở?'
                        : 'Bạn đang có bài kiểm tra chưa hoàn thành'
                }
                primaryLabel={
                    activeConflict &&
                    activeConflict.activeSession.kind === 'adaptive_quiz' &&
                    activeConflict.activeSession.skillArea ===
                        activeConflict.targetSkill
                        ? 'Tiếp tục làm bài'
                        : 'Làm tiếp bài đang dở'
                }
                onPrimary={() => {
                    if (!activeConflict) return
                    const target = activeConflict.activeSession
                    setActiveConflict(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel={
                    activeConflict &&
                    !(
                        activeConflict.activeSession.kind === 'adaptive_quiz' &&
                        activeConflict.activeSession.skillArea ===
                            activeConflict.targetSkill
                    )
                        ? 'Vẫn bắt đầu bài này'
                        : 'Đóng'
                }
                secondaryDisabled={isStarting !== null}
                onSecondary={() => {
                    if (!activeConflict) return
                    const isSameAdaptive =
                        activeConflict.activeSession.kind === 'adaptive_quiz' &&
                        activeConflict.activeSession.skillArea ===
                            activeConflict.targetSkill
                    if (isSameAdaptive) {
                        setActiveConflict(null)
                    } else {
                        void proceedStartSession(activeConflict.targetSkill)
                    }
                }}
                tertiaryLabel={
                    activeConflict &&
                    !(
                        activeConflict.activeSession.kind === 'adaptive_quiz' &&
                        activeConflict.activeSession.skillArea ===
                            activeConflict.targetSkill
                    )
                        ? 'Hủy'
                        : undefined
                }
                onTertiary={() => setActiveConflict(null)}
                onDismiss={() => setActiveConflict(null)}
            >
                {activeConflict && (
                    <p>
                        Bạn đang có phiên{' '}
                        <strong>{activeConflict.activeSession.title}</strong> (
                        {activeConflict.activeSession.progressLabel}). Bạn có
                        muốn tiếp tục phiên trước đó không?
                    </p>
                )}
            </ExamSessionModal>
        </div>
    )
}

export default AdaptiveQuizPage
