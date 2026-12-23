import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { testApi } from '@/lib/test'
import type { TestAttemptSummaryResponse } from '@/types/test.types'
import { AttemptStatus } from '@/types/test.types'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import UserAvatar from '@/components/common/avatar/UserAvatar'
import Skeleton from '@/components/effect/Skeleton'
import ErrorState from '@/components/common/state/ErrorState'
import { useUIStore } from '@/stores/ui.store'
import { IconEye } from '@/pages/student/exam/builder/BuilderIcons'
import s from './TeacherGradingPage.module.css'

function IconArrowLeft() {
    return (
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
    )
}

function formatDateTime(iso?: string | null): string {
    if (!iso) return '—'
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '—'
    return format(d, 'dd/MM/yyyy HH:mm')
}

function formatDuration(
    startedAt?: string | null,
    submittedAt?: string | null
): string {
    if (!startedAt || !submittedAt) return '—'
    const start = new Date(startedAt).getTime()
    const end = new Date(submittedAt).getTime()
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—'
    const diffMinutes = Math.round((end - start) / 60000)
    if (diffMinutes < 1) return '< 1 phút'
    if (diffMinutes < 60) return `${diffMinutes} phút`
    const hours = Math.floor(diffMinutes / 60)
    const mins = diffMinutes % 60
    return mins > 0 ? `${hours}g ${mins}p` : `${hours} giờ`
}

function getAttemptStatusMeta(status: string): {
    label: string
    tone: 'pending' | 'graded' | 'progress'
} {
    switch (status) {
        case AttemptStatus.SUBMITTED:
            return { label: 'Chờ chấm', tone: 'pending' }
        case AttemptStatus.GRADED:
            return { label: 'Đã chấm', tone: 'graded' }
        case AttemptStatus.IN_PROGRESS:
            return { label: 'Đang làm', tone: 'progress' }
        default:
            return { label: status, tone: 'progress' }
    }
}

export default function TeacherGradingPage() {
    const { testId } = useParams<{ testId: string }>()
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [attempts, setAttempts] = useState<TestAttemptSummaryResponse[]>([])
    const [testTitle, setTestTitle] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [errorStatus, setErrorStatus] = useState<number | undefined>(
        undefined
    )
    const [filterStatus, setFilterStatus] = useState<
        'all' | 'pending' | 'graded'
    >('all')

    const loadAttempts = useCallback(async () => {
        if (!testId) return

        setLoading(true)
        setError(null)
        setErrorStatus(undefined)
        try {
            const data = await testApi.listTestAttemptsForTeacher(testId)
            setAttempts(data)
        } catch (err: unknown) {
            const apiErr = err as { message?: string; status?: number }
            setError(apiErr?.message || 'Không thể tải danh sách bài thi')
            setErrorStatus(apiErr?.status)
        } finally {
            setLoading(false)
        }
    }, [testId])

    useEffect(() => {
        void loadAttempts()
    }, [loadAttempts])

    useEffect(() => {
        if (!testId) return
        let cancelled = false
        testApi
            .getTestTeacher(testId)
            .then((test) => {
                if (!cancelled && test?.title) {
                    setTestTitle(test.title)
                }
            })
            .catch(() => {
                // Non-fatal: subtitle falls back to default description (e.g. 403 or missing test)
            })
        return () => {
            cancelled = true
        }
    }, [testId])

    const filteredAttempts = attempts.filter((a) => {
        if (filterStatus === 'pending')
            return a.status === AttemptStatus.SUBMITTED
        if (filterStatus === 'graded') return a.status === AttemptStatus.GRADED
        return true
    })

    const pendingCount = attempts.filter(
        (a) => a.status === AttemptStatus.SUBMITTED
    ).length
    const gradedCount = attempts.filter(
        (a) => a.status === AttemptStatus.GRADED
    ).length

    const statusTabs: {
        key: 'all' | 'pending' | 'graded'
        label: string
        count: number
    }[] = [
        { key: 'all', label: 'Tất cả', count: attempts.length },
        { key: 'pending', label: 'Chờ chấm', count: pendingCount },
        { key: 'graded', label: 'Đã chấm', count: gradedCount },
    ]

    if (error) {
        return (
            <div className={s.page}>
                <div className={s.ambientBackdrop} aria-hidden="true">
                    <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                    <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                </div>
                <div className={s.errorShell}>
                    <ErrorState
                        status={errorStatus}
                        message={error}
                        primaryAction={{
                            label: 'Về Quản lý đề thi',
                            onClick: () => navigate('/teacher/tests'),
                        }}
                        secondaryAction={
                            errorStatus === 403 && testId
                                ? {
                                      label: 'Xem đề thi',
                                      onClick: () =>
                                          navigate(
                                              `/teacher/tests/${testId}/view`
                                          ),
                                  }
                                : {
                                      label: 'Thử lại',
                                      onClick: () => void loadAttempts(),
                                  }
                        }
                    />
                </div>
            </div>
        )
    }

    return (
        <div className={s.page}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
            </div>

            <div className={s.inner}>
                {/* Header */}
                <header className={s.header}>
                    <div className={s.titleGroup}>
                        <h1 className={s.title}>Chấm điểm bài thi</h1>
                        <p className={s.subtitle}>
                            {testTitle ? (
                                <span className={s.subtitleHighlight}>
                                    {testTitle}
                                </span>
                            ) : (
                                'Xem và chấm điểm các bài làm của học viên'
                            )}
                        </p>
                    </div>

                    <div className={s.headerActions}>
                        {testId && (
                            <ButtonGhost
                                size="sm"
                                leftIcon={<IconEye size={14} />}
                                onClick={() =>
                                    navigate(`/teacher/tests/${testId}/view`)
                                }
                            >
                                Xem đề thi
                            </ButtonGhost>
                        )}
                        <ButtonGhost
                            size="sm"
                            leftIcon={<IconArrowLeft />}
                            onClick={() => navigate('/teacher/grading')}
                        >
                            Hàng đợi chấm bài
                        </ButtonGhost>
                    </div>
                </header>

                {/* KPI Grid */}
                <section className={s.kpiGrid} aria-label="Tổng hợp bài làm">
                    {loading ? (
                        [1, 2, 3].map((i) => (
                            <Card
                                key={i}
                                variant="glass"
                                mode={cardMode}
                                className={s.kpiCard}
                            >
                                <div className={s.kpiInner}>
                                    <Skeleton variant="text" width={90} />
                                    <Skeleton height={32} width={64} />
                                    <Skeleton variant="text" width={120} />
                                </div>
                            </Card>
                        ))
                    ) : (
                        <>
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.kpiCard} ${s.kpiCardInteractive}`}
                                onClick={() => setFilterStatus('all')}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>
                                        Tổng bài làm
                                    </span>
                                    <span className={s.kpiValue}>
                                        {attempts.length}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        Tất cả lượt nộp &amp; đang làm
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.kpiCard} ${s.kpiCardInteractive}`}
                                onClick={() => setFilterStatus('pending')}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>Chờ chấm</span>
                                    <span
                                        className={`${s.kpiValue} ${
                                            pendingCount > 0
                                                ? s.kpiValueDanger
                                                : ''
                                        }`}
                                    >
                                        {pendingCount}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        {pendingCount > 0
                                            ? 'Cần giáo viên rà soát điểm'
                                            : 'Không có bài tồn đọng'}
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.kpiCard} ${s.kpiCardInteractive}`}
                                onClick={() => setFilterStatus('graded')}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>Đã chấm</span>
                                    <span
                                        className={`${s.kpiValue} ${s.kpiValuePrimary}`}
                                    >
                                        {gradedCount}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        Đã trả kết quả cho học viên
                                    </span>
                                </div>
                            </Card>
                        </>
                    )}
                </section>

                {/* Main Glass Table Card */}
                <Card variant="glass" mode={cardMode} className={s.mainCard}>
                    <div className={s.toolbar}>
                        <div
                            className={s.statusTabs}
                            role="tablist"
                            aria-label="Lọc theo trạng thái chấm"
                        >
                            {statusTabs.map((tab) => {
                                const active = filterStatus === tab.key
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        className={`${s.statusTab} ${active ? s.statusTabActive : ''}`}
                                        onClick={() => setFilterStatus(tab.key)}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={s.tabCount}>
                                            {tab.count}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {loading ? (
                        <div className={s.skeletonList}>
                            {[1, 2, 3, 4].map((i) => (
                                <Skeleton key={i} height={48} />
                            ))}
                        </div>
                    ) : filteredAttempts.length === 0 ? (
                        <div className={s.emptyState}>
                            <p className={s.emptyText}>
                                {filterStatus === 'all'
                                    ? 'Chưa có bài làm nào cho đề thi này.'
                                    : filterStatus === 'pending'
                                      ? 'Không có bài làm nào đang chờ chấm.'
                                      : 'Chưa có bài làm nào đã chấm.'}
                            </p>
                            {filterStatus !== 'all' && (
                                <ButtonGhost
                                    size="sm"
                                    onClick={() => setFilterStatus('all')}
                                >
                                    Xem tất cả bài làm
                                </ButtonGhost>
                            )}
                        </div>
                    ) : (
                        <div className={s.tableWrap}>
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th>Học viên</th>
                                        <th>Trạng thái</th>
                                        <th>Điểm</th>
                                        <th>Bắt đầu</th>
                                        <th>Nộp bài</th>
                                        <th>Thời gian làm</th>
                                        <th className={s.actionsCol}>
                                            Thao tác
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAttempts.map((attempt) => {
                                        const stMeta = getAttemptStatusMeta(
                                            attempt.status
                                        )
                                        const isSubmitted =
                                            attempt.status ===
                                            AttemptStatus.SUBMITTED
                                        return (
                                            <tr key={attempt.id}>
                                                <td>
                                                    <div
                                                        className={
                                                            s.studentCell
                                                        }
                                                    >
                                                        <UserAvatar
                                                            id={
                                                                attempt.student_id
                                                            }
                                                            name={
                                                                attempt.student_name
                                                            }
                                                            size={32}
                                                            title={false}
                                                        />
                                                        <span
                                                            className={
                                                                s.studentName
                                                            }
                                                        >
                                                            {attempt.student_name ||
                                                                'Học viên'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span
                                                        className={`${s.statusBadge} ${s[`status_${stMeta.tone}`]}`}
                                                    >
                                                        {stMeta.label}
                                                    </span>
                                                </td>
                                                <td>
                                                    {attempt.score !== null &&
                                                    attempt.score !==
                                                        undefined ? (
                                                        <span
                                                            className={
                                                                s.scoreValue
                                                            }
                                                        >
                                                            {attempt.score.toFixed(
                                                                1
                                                            )}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={
                                                                s.metaText
                                                            }
                                                        >
                                                            —
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    <span
                                                        className={s.metaText}
                                                    >
                                                        {formatDateTime(
                                                            attempt.started_at
                                                        )}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span
                                                        className={s.metaText}
                                                    >
                                                        {formatDateTime(
                                                            attempt.submitted_at
                                                        )}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span
                                                        className={s.metaText}
                                                    >
                                                        {formatDuration(
                                                            attempt.started_at,
                                                            attempt.submitted_at
                                                        )}
                                                    </span>
                                                </td>
                                                <td className={s.actionsCol}>
                                                    {isSubmitted ? (
                                                        <ButtonPrimary
                                                            size="sm"
                                                            onClick={() =>
                                                                navigate(
                                                                    `/teacher/grading/${testId}/attempts/${attempt.id}`
                                                                )
                                                            }
                                                        >
                                                            Chấm bài
                                                        </ButtonPrimary>
                                                    ) : (
                                                        <ButtonGhost
                                                            size="sm"
                                                            onClick={() =>
                                                                navigate(
                                                                    `/teacher/grading/${testId}/attempts/${attempt.id}`
                                                                )
                                                            }
                                                        >
                                                            Xem chi tiết
                                                        </ButtonGhost>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    )
}
