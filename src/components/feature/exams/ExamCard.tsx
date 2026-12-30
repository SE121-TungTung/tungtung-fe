import s from './ExamCard.module.css'
import type { TestListItem, StudentTestListItem } from '@/types/test.types'
import { SkillArea } from '@/types/test.types'
import type { SkillAccent } from '@/components/common/card/SkillIllustrations'
import {
    getDifficultyBadgeMeta,
    getExamDurationMinutes,
    getSkillPillLabel,
    getStudentExamState,
    getTestTypeBadgeLabel,
    resolveSkillAccent,
    type ExamUserRole,
} from './examCardMeta'

interface ExamCardProps {
    exam: TestListItem | StudentTestListItem
    onClick: () => void
    onHistoryClick?: (examId: string) => void
    onGradingClick?: (examId: string) => void
    userRole: ExamUserRole
}

function renderSkillMiniIcon(accent: SkillAccent) {
    if (accent === SkillArea.LISTENING) {
        return (
            <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
        )
    }

    if (accent === SkillArea.WRITING) {
        return (
            <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M12 19l7-7 3 3-7 7-3-3z" />
                <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                <path d="M2 2l7.586 7.586" />
            </svg>
        )
    }

    if (accent === SkillArea.SPEAKING) {
        return (
            <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
        )
    }

    return (
        <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
    )
}

export default function ExamCard({
    exam,
    onClick,
    onHistoryClick,
    onGradingClick,
    userRole,
}: ExamCardProps) {
    const isStudentView = 'canAttempt' in exam
    const studentExam = isStudentView ? (exam as StudentTestListItem) : null
    const testExam = !isStudentView ? (exam as TestListItem) : null

    const accent = resolveSkillAccent('skill' in exam ? exam.skill : null)
    const skillLabel = getSkillPillLabel('skill' in exam ? exam.skill : null)
    const difficultyMeta = getDifficultyBadgeMeta(
        'difficulty' in exam ? exam.difficulty : null,
        exam.targetBandMin,
        exam.targetBandMax
    )
    const testTypeLabel = getTestTypeBadgeLabel(
        'testType' in exam ? exam.testType : null
    )
    const duration = getExamDurationMinutes(exam)

    const isStudentRole = userRole === 'student'
    const studentState = studentExam
        ? getStudentExamState(studentExam, isStudentRole)
        : null

    const canAttempt = studentState ? studentState.canAttempt : true
    const latestScore = studentExam?.latestAttemptScore
    const ctaLabel = studentState
        ? studentState.ctaLabel
        : isStudentRole
          ? 'Bắt đầu làm bài'
          : 'Xem chi tiết'

    const hasPendingGrading =
        userRole === 'teacher' &&
        Boolean(
            testExam?.pendingAttemptsCount && testExam.pendingAttemptsCount > 0
        )

    const hasTeacherGradingAction =
        userRole === 'teacher' &&
        Boolean(
            onGradingClick &&
            testExam?.totalAttemptsCount &&
            testExam.totalAttemptsCount > 0
        )

    const hasHistoryAction = Boolean(
        isStudentView &&
        studentExam &&
        studentExam.attemptsCount > 0 &&
        onHistoryClick
    )

    const accentClass = s[`accent_${accent}`] ?? s.accent_reading
    const difficultyClass = s[`tone_${difficultyMeta.tone}`] ?? s.tone_neutral

    return (
        <article
            className={`${s.card} ${accentClass} ${!canAttempt ? s.isExhausted : ''}`}
        >
            <div className={s.glassAura} aria-hidden="true" />
            <div className={s.glassSheen} aria-hidden="true" />

            <header className={s.cardHeader}>
                <span className={s.skillPill}>
                    {renderSkillMiniIcon(accent)}
                    <span>{skillLabel}</span>
                </span>

                <div className={s.badgeGroup}>
                    {testTypeLabel && (
                        <span className={s.testTypePill}>{testTypeLabel}</span>
                    )}
                    <span className={`${s.difficultyPill} ${difficultyClass}`}>
                        {difficultyMeta.fullLabel}
                    </span>
                </div>
            </header>

            <div className={s.bodySection}>
                <h3 className={s.title} title={exam.title}>
                    {exam.title}
                </h3>
                <p className={s.description}>
                    {exam.description?.trim() ||
                        'Đề luyện tập theo cấu trúc chuẩn học thuật IELTS.'}
                </p>
            </div>

            <div className={s.metaSection}>
                <div className={s.specsRow}>
                    <span className={s.specItem}>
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
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                        </svg>
                        <span>
                            {duration > 0 ? `${duration} phút` : 'Tự do'}
                        </span>
                    </span>

                    <span className={s.specItem}>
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
                            <path d="M9 11l3 3L22 4" />
                            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                        </svg>
                        <span>{exam.totalQuestions} câu hỏi</span>
                    </span>

                    {studentState && (
                        <span className={s.specItem}>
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
                                <polyline points="23 4 23 10 17 10" />
                                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                            </svg>
                            <span>{studentState.attemptsLabel}</span>
                        </span>
                    )}

                    {hasPendingGrading && testExam && (
                        <span className={s.pendingPill}>
                            <svg
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                            </svg>
                            <span>
                                {testExam.pendingAttemptsCount} chờ chấm
                            </span>
                        </span>
                    )}
                </div>

                {isStudentView &&
                    studentExam &&
                    studentState &&
                    (studentExam.attemptsCount > 0 ||
                        studentState.statusLabel) && (
                        <div className={s.studentProgressRow}>
                            {studentState.statusLabel && (
                                <span
                                    className={`${s.statusPill} ${
                                        s[
                                            `status_${studentState.statusTone}`
                                        ] ?? ''
                                    }`}
                                >
                                    {studentState.statusLabel}
                                </span>
                            )}
                            {latestScore !== null &&
                                latestScore !== undefined && (
                                    <span className={s.scoreMeta}>
                                        Điểm gần nhất:{' '}
                                        <strong>
                                            {Number(latestScore).toFixed(1)}
                                        </strong>
                                    </span>
                                )}
                        </div>
                    )}
            </div>

            <footer className={s.cardFooter}>
                <div className={s.secondaryActions}>
                    {hasHistoryAction && onHistoryClick && (
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={() => onHistoryClick(exam.id)}
                            aria-label={`Xem lịch sử làm bài: ${exam.title}`}
                        >
                            <svg
                                width="13"
                                height="13"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span>Lịch sử</span>
                        </button>
                    )}

                    {hasTeacherGradingAction && onGradingClick && (
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={() => onGradingClick(exam.id)}
                            aria-label={`Chấm điểm bài thi: ${exam.title}`}
                        >
                            <span>Chấm điểm</span>
                        </button>
                    )}
                </div>

                {canAttempt ? (
                    <button
                        type="button"
                        className={`${s.primaryBtn} ${s.cardStretchBtn}`}
                        onClick={onClick}
                        aria-label={`${ctaLabel}: ${exam.title}`}
                    >
                        <span>{ctaLabel}</span>
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={s.ctaArrow}
                            aria-hidden="true"
                        >
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg>
                    </button>
                ) : (
                    <span className={s.exhaustedBadge}>
                        Đã hết lượt làm bài
                    </span>
                )}
            </footer>
        </article>
    )
}
