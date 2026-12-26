import React, { useState, useEffect, useMemo } from 'react'
import {
    useQuery,
    useQueries,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query'
import { getScheduleRunDetail, applyScheduleRun } from '@/lib/ga-schedule'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import InfoHint from '@/components/common/tooltip/InfoHint'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import ScheduleFullCalendar from './ScheduleFullCalendar'
import ProposalAnalyticsPanel from './ProposalAnalyticsPanel'
import ProposalEditPopover from './ProposalEditPopover'
import { formatSolverStatus } from './scheduleColors'
import type {
    GASessionProposal,
    StaleInputDiff,
} from '@/types/ga-schedule.types'
import s from './ProposalReviewModal.module.css'

export type ProposalReviewTab = 'calendar' | 'list' | 'analytics' | 'compare'

export interface ProposalReviewModalProps {
    isOpen: boolean
    onClose: () => void
    runId: string | null
    onAppliedSuccess?: () => void
    savedRunIds?: string[]
    onSelectRunId?: (runId: string) => void
    onRemoveSavedRun?: (runId: string) => void
    onClearSavedRuns?: () => void
    onBackToAlgorithmSelect?: () => void
    initialTab?: ProposalReviewTab
}

const ALGO_LABELS: Record<string, string> = {
    CP_SAT: 'Google OR-Tools CP-SAT',
    HYBRID: 'Hybrid GA–CP-SAT',
    HYBRID_SEQ: 'Hybrid Sequential',
    HYBRID_SEL: 'Hybrid Selective LNS',
    GA: 'Genetic Algorithm (CSOP)',
}

interface StructuredApiError extends Error {
    status?: number
    code?: string
    details?: unknown
}

function isRunning(status?: string): boolean {
    return status === 'pending' || status === 'running'
}

function formatRuntime(sec?: number | null): string {
    if (sec === undefined || sec === null) return '—'
    return `${Number(sec).toFixed(2)}s`
}

export const ProposalReviewModal: React.FC<ProposalReviewModalProps> = ({
    isOpen,
    onClose,
    runId,
    onAppliedSuccess,
    savedRunIds = [],
    onSelectRunId,
    onRemoveSavedRun,
    onClearSavedRuns,
    onBackToAlgorithmSelect,
    initialTab = 'calendar',
}) => {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [activeTab, setActiveTab] = useState<ProposalReviewTab>('calendar')
    const [listFilter, setListFilter] = useState<'all' | 'valid' | 'conflict'>(
        'all'
    )
    const [editingProposal, setEditingProposal] =
        useState<GASessionProposal | null>(null)
    const [staleDiff, setStaleDiff] = useState<StaleInputDiff | null>(null)
    const [noticeText, setNoticeText] = useState<string | null>(null)

    const {
        data: runDetail,
        isLoading,
        error,
    } = useQuery({
        queryKey: ['schedule-run', runId],
        queryFn: () => (runId ? getScheduleRunDetail(runId) : null),
        enabled: isOpen && !!runId,
        refetchInterval: (query) =>
            isRunning(query.state.data?.status) ? 3000 : false,
        refetchIntervalInBackground: false,
    })

    const compareQueries = useQueries({
        queries: savedRunIds.map((id) => ({
            queryKey: ['schedule-run', id],
            queryFn: () => getScheduleRunDetail(id),
            enabled: isOpen && savedRunIds.length > 0,
            refetchInterval: (query: {
                state: { data?: { status?: string } }
            }) => (isRunning(query.state.data?.status) ? 3000 : false),
            refetchIntervalInBackground: false,
        })),
    })

    const bestCompareId = useMemo(() => {
        let bestId: string | null = null
        let bestScore = Infinity
        compareQueries.forEach((q, idx) => {
            const d = q.data
            if (d && d.status === 'completed' && d.hard_violations === 0) {
                const score =
                    d.penalty_breakdown?.z_core ?? d.soft_score ?? Infinity
                if (score < bestScore) {
                    bestScore = score
                    bestId = savedRunIds[idx]
                }
            }
        })
        return bestId
    }, [compareQueries, savedRunIds])

    useEffect(() => {
        if (isOpen && runId) {
            setActiveTab(initialTab)
            setStaleDiff(null)
            setNoticeText(null)
        }
    }, [isOpen, runId, initialTab])

    const applyMutation = useMutation({
        mutationFn: (id: string) => applyScheduleRun(id),
        onSuccess: (res) => {
            setStaleDiff(null)
            alert(
                res.message ||
                    `Đã phê duyệt và lưu ${res.created_count} buổi học thành công.`,
                'Thành công'
            )
            queryClient.invalidateQueries({ queryKey: ['calendar-schedule'] })
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
            queryClient.invalidateQueries({ queryKey: ['schedule-run'] })
            queryClient.invalidateQueries({ queryKey: ['schedule-runs'] })
            onAppliedSuccess?.()
            onClose()
        },
        onError: (err: unknown) => {
            const typed = err as StructuredApiError
            if (typed?.status === 409 && typed?.code === 'STALE_INPUT') {
                const diff =
                    typed.details && typeof typed.details === 'object'
                        ? (typed.details as StaleInputDiff)
                        : {}
                setStaleDiff(diff)
                return
            }
            alert(
                err instanceof Error
                    ? err.message
                    : 'Có lỗi xảy ra khi phê duyệt đề xuất lịch.',
                'Lỗi phê duyệt'
            )
        },
    })

    const proposalById = useMemo(() => {
        const map = new Map<string, GASessionProposal>()
        for (const p of runDetail?.sessions ?? []) {
            map.set(p.id, p)
        }
        return map
    }, [runDetail?.sessions])

    const calendarSessions = useMemo(() => {
        if (!runDetail?.sessions) return []
        return runDetail.sessions.map((sess) => ({
            session_id: sess.id,
            session_date: sess.session_date,
            start_time: sess.start_time,
            end_time: sess.end_time,
            time_slots: sess.time_slots,
            class_id: sess.class_id,
            class_name: sess.class_name,
            teacher_id: sess.teacher_id,
            teacher_name: sess.teacher_name,
            room_id: sess.room_id,
            room_name: sess.room_name || 'Chưa xếp phòng',
            topic: sess.lesson_topic,
            status: 'proposal',
            is_conflict: sess.is_conflict,
        }))
    }, [runDetail?.sessions])

    const filteredList = useMemo(() => {
        const all = runDetail?.sessions ?? []
        if (listFilter === 'valid') return all.filter((x) => !x.is_conflict)
        if (listFilter === 'conflict') return all.filter((x) => x.is_conflict)
        return all
    }, [runDetail?.sessions, listFilter])

    if (!isOpen || !runId) return null

    const isApplied =
        runDetail?.review_status === 'applied' ||
        runDetail?.status === 'applied'
    const canEditProposals = runDetail?.status === 'completed' && !isApplied
    const hardViolations = runDetail?.hard_violations
    const canApply =
        Boolean(runDetail) &&
        !isApplied &&
        hardViolations === 0 &&
        runDetail?.status === 'completed'
    const isAlgoRunning = isRunning(runDetail?.status)

    const conflictCount =
        runDetail?.sessions?.filter((item) => item.is_conflict).length ?? 0

    const tabItems = [
        { label: 'Lưới lịch', value: 'calendar' },
        {
            label: `Danh sách (${runDetail?.sessions?.length ?? 0})`,
            value: 'list',
        },
        { label: 'Phân tích & Hội tụ', value: 'analytics' },
        ...(savedRunIds.length > 0
            ? [
                  {
                      label: `So sánh (${savedRunIds.length})`,
                      value: 'compare',
                  },
              ]
            : []),
    ]

    return (
        <div className={s.overlay} onClick={onClose}>
            <div
                className={s.modal}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Duyệt đề xuất lịch học"
            >
                <div className={s.header}>
                    <div className={s.titleArea}>
                        <h2 className={s.title}>Duyệt đề xuất lịch học</h2>
                        {runDetail?.algorithm_type && (
                            <span className={s.algorithmBadge}>
                                {ALGO_LABELS[runDetail.algorithm_type] ??
                                    runDetail.algorithm_type}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        className={s.closeButton}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        &times;
                    </button>
                </div>

                <div className={s.content}>
                    {isLoading ? (
                        <div className={s.emptyCenter}>
                            Đang tải kết quả đề xuất...
                        </div>
                    ) : error ? (
                        <div className={s.errorBanner} role="alert">
                            Lỗi tải chi tiết: {(error as Error).message}
                        </div>
                    ) : runDetail ? (
                        <>
                            {isAlgoRunning && (
                                <div className={s.runningBanner}>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 10,
                                        }}
                                    >
                                        <div
                                            className={s.runningSpinner}
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Đang giải bằng{' '}
                                            {ALGO_LABELS[
                                                runDetail.algorithm_type ?? ''
                                            ] ?? runDetail.algorithm_type}
                                            . Tự động cập nhật mỗi 3 giây.
                                        </span>
                                    </div>
                                </div>
                            )}

                            {(runDetail.status === 'failed' ||
                                runDetail.status === 'no_feasible') && (
                                <div className={s.errorBanner} role="alert">
                                    <span>
                                        {runDetail.error_message ||
                                            'Không tìm được lịch khả thi thỏa ràng buộc cứng HC1–HC9.'}
                                    </span>
                                </div>
                            )}

                            {staleDiff && (
                                <div className={s.staleBanner} role="alert">
                                    <div className={s.staleDetails}>
                                        <strong>
                                            Dữ liệu đầu vào đã thay đổi sau khi
                                            chạy đề xuất (STALE_INPUT)
                                        </strong>
                                        {staleDiff.changed_classes &&
                                            staleDiff.changed_classes.length >
                                                0 && (
                                                <span>
                                                    Số lớp thay đổi:{' '}
                                                    {
                                                        staleDiff
                                                            .changed_classes
                                                            .length
                                                    }
                                                </span>
                                            )}
                                        {staleDiff.changed_rooms &&
                                            staleDiff.changed_rooms.length >
                                                0 && (
                                                <span>
                                                    Số phòng thay đổi:{' '}
                                                    {
                                                        staleDiff.changed_rooms
                                                            .length
                                                    }
                                                </span>
                                            )}
                                        {staleDiff.teacher_unavailability_changed && (
                                            <span>
                                                Lịch bận giáo viên đã được cập
                                                nhật.
                                            </span>
                                        )}
                                    </div>
                                    {onBackToAlgorithmSelect && (
                                        <ButtonPrimary
                                            size="sm"
                                            onClick={() => {
                                                onClose()
                                                onBackToAlgorithmSelect()
                                            }}
                                        >
                                            Chạy lại với dữ liệu mới
                                        </ButtonPrimary>
                                    )}
                                </div>
                            )}

                            {noticeText && (
                                <div className={s.runningBanner}>
                                    <span>{noticeText}</span>
                                    <ButtonGhost
                                        onClick={() => setNoticeText(null)}
                                    >
                                        Ẩn
                                    </ButtonGhost>
                                </div>
                            )}

                            {/* Top KPI Cards */}
                            <div className={s.metricsGrid}>
                                <div className={s.metricCard}>
                                    <span className={s.metricLabelRow}>
                                        <span className={s.metricLabel}>
                                            Thời gian xử lý
                                        </span>
                                        <InfoHint text="Tổng thời gian bộ giải hoàn tất việc xếp lịch." />
                                    </span>
                                    <span className={s.metricValue}>
                                        {formatRuntime(runDetail.runtime)}
                                    </span>
                                    <span className={s.metricSubtext}>
                                        GA:{' '}
                                        {formatRuntime(runDetail.runtime_ga)} ·
                                        CP-SAT:{' '}
                                        {formatRuntime(runDetail.runtime_cpsat)}
                                    </span>
                                </div>

                                <div className={s.metricCard}>
                                    <span className={s.metricLabelRow}>
                                        <span className={s.metricLabel}>
                                            Xung đột bắt buộc
                                        </span>
                                        <InfoHint text="Số lỗi vi phạm quy tắc cứng như trùng giáo viên, trùng phòng, vượt sức chứa hoặc thiếu buổi yêu cầu (HC1–HC9). Bắt buộc phải bằng 0 trước khi áp dụng." />
                                    </span>
                                    <span
                                        className={`${s.metricValue} ${hardViolations === 0 ? s.metricSuccess : s.metricDanger}`}
                                    >
                                        {hardViolations === 0
                                            ? '0 (Đạt chuẩn)'
                                            : hardViolations == null
                                              ? '—'
                                              : `${hardViolations} lỗi`}
                                    </span>
                                    <span className={s.metricSubtext}>
                                        {canEditProposals
                                            ? 'Nhấn vào buổi học để chỉnh tay'
                                            : formatSolverStatus(
                                                  runDetail.solver_status
                                              )}
                                    </span>
                                </div>

                                <div className={s.metricCard}>
                                    <span className={s.metricLabelRow}>
                                        <span className={s.metricLabel}>
                                            Điểm phạt chất lượng
                                        </span>
                                        <InfoHint text="Tổng hợp các yếu tố chưa hoàn hảo (khoảng trống, dạy liên tiếp, lệch giờ ưu tiên). Điểm càng thấp nghĩa là lịch càng đẹp (mã kỹ thuật: Z_core)." />
                                    </span>
                                    <span
                                        className={`${s.metricValue} ${s.metricSuccess}`}
                                    >
                                        {runDetail.penalty_breakdown?.z_core !=
                                        null
                                            ? Number(
                                                  runDetail.penalty_breakdown
                                                      .z_core
                                              ).toFixed(2)
                                            : runDetail.soft_score != null
                                              ? `${runDetail.soft_score}`
                                              : '—'}
                                    </span>
                                    <span className={s.metricSubtext}>
                                        Dùng phòng:{' '}
                                        {runDetail.room_metrics?.u_room != null
                                            ? `${(runDetail.room_metrics.u_room * 100).toFixed(1)}%`
                                            : '—'}
                                    </span>
                                </div>

                                <div className={s.metricCard}>
                                    <span className={s.metricLabelRow}>
                                        <span className={s.metricLabel}>
                                            Buổi học đề xuất
                                        </span>
                                        <InfoHint text="Tổng số buổi học sẽ được tạo vào thời khóa biểu chính thức nếu bạn nhấn Áp dụng." />
                                    </span>
                                    <span className={s.metricValue}>
                                        {runDetail.sessions?.length ?? 0}
                                    </span>
                                    <span className={s.metricSubtext}>
                                        {conflictCount > 0
                                            ? `${conflictCount} buổi cần lưu ý`
                                            : `${runDetail.start_date} – ${runDetail.end_date}`}
                                    </span>
                                </div>
                            </div>

                            {/* Tabs */}
                            <div className={s.tabRow}>
                                <SegmentedControl
                                    mode={cardMode}
                                    variant="glass"
                                    size="sm"
                                    value={activeTab}
                                    onChange={(val) =>
                                        setActiveTab(val as ProposalReviewTab)
                                    }
                                    items={tabItems}
                                />

                                <div className={s.tabLegend}>
                                    <span className={s.legendItem}>
                                        <span
                                            className={s.legendDot}
                                            style={{
                                                background:
                                                    'var(--color-brand-accent)',
                                            }}
                                        />
                                        Đề xuất
                                    </span>
                                    {conflictCount > 0 && (
                                        <span className={s.legendItem}>
                                            <span
                                                className={s.legendDot}
                                                style={{
                                                    background:
                                                        'var(--color-brand-secondary)',
                                                }}
                                            />
                                            Xung đột
                                        </span>
                                    )}
                                </div>
                            </div>

                            {activeTab === 'calendar' && (
                                <div className={s.calendarPreviewWrapper}>
                                    {calendarSessions.length === 0 &&
                                    !isAlgoRunning ? (
                                        <div className={s.emptyCenter}>
                                            Chưa có buổi học nào trong đề xuất
                                            này.
                                        </div>
                                    ) : (
                                        <ScheduleFullCalendar
                                            sessions={calendarSessions}
                                            currentView="timeGridWeek"
                                            isProposalPreview={true}
                                            isLoading={isAlgoRunning}
                                            onEventClick={(ev) => {
                                                if (!canEditProposals) return
                                                const match = proposalById.get(
                                                    ev.session_id
                                                )
                                                if (match)
                                                    setEditingProposal(match)
                                            }}
                                        />
                                    )}
                                </div>
                            )}

                            {activeTab === 'list' && (
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 10,
                                    }}
                                >
                                    <SegmentedControl
                                        mode={cardMode}
                                        variant="glass"
                                        size="xs"
                                        value={listFilter}
                                        onChange={(val) =>
                                            setListFilter(
                                                val as
                                                    'all' | 'valid' | 'conflict'
                                            )
                                        }
                                        items={[
                                            {
                                                label: `Tất cả (${runDetail.sessions?.length ?? 0})`,
                                                value: 'all',
                                            },
                                            {
                                                label: `Hợp lệ (${(runDetail.sessions?.length ?? 0) - conflictCount})`,
                                                value: 'valid',
                                            },
                                            {
                                                label: `Xung đột (${conflictCount})`,
                                                value: 'conflict',
                                            },
                                        ]}
                                    />
                                    <div className={s.tableWrapper}>
                                        <table className={s.table}>
                                            <thead>
                                                <tr>
                                                    <th>Ngày</th>
                                                    <th>Giờ học</th>
                                                    <th>Lớp học</th>
                                                    <th>Giáo viên</th>
                                                    <th>Phòng học</th>
                                                    <th>Trạng thái</th>
                                                    {canEditProposals && (
                                                        <th>Thao tác</th>
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredList.map(
                                                    (sess, idx) => (
                                                        <tr
                                                            key={sess.id || idx}
                                                            className={
                                                                sess.is_conflict
                                                                    ? s.conflictRow
                                                                    : ''
                                                            }
                                                        >
                                                            <td>
                                                                {
                                                                    sess.session_date
                                                                }
                                                            </td>
                                                            <td>
                                                                {sess.start_time?.slice(
                                                                    0,
                                                                    5
                                                                )}{' '}
                                                                –{' '}
                                                                {sess.end_time?.slice(
                                                                    0,
                                                                    5
                                                                )}
                                                            </td>
                                                            <td>
                                                                {
                                                                    sess.class_name
                                                                }
                                                            </td>
                                                            <td>
                                                                {
                                                                    sess.teacher_name
                                                                }
                                                            </td>
                                                            <td>
                                                                {sess.room_name ||
                                                                    'Chưa xếp phòng'}
                                                            </td>
                                                            <td>
                                                                {(() => {
                                                                    const details =
                                                                        sess.conflict_details
                                                                    const reason =
                                                                        typeof details?.reason ===
                                                                        'string'
                                                                            ? details.reason
                                                                            : typeof details?.message ===
                                                                                'string'
                                                                              ? details.message
                                                                              : undefined
                                                                    return (
                                                                        <StyledTooltip
                                                                            content={
                                                                                reason ||
                                                                                ''
                                                                            }
                                                                            disabled={
                                                                                !reason
                                                                            }
                                                                        >
                                                                            <span
                                                                                className={`${s.statusPill} ${sess.is_conflict ? s.statusPillDanger : ''}`}
                                                                            >
                                                                                {sess.is_conflict
                                                                                    ? 'Xung đột'
                                                                                    : 'Hợp lệ'}
                                                                            </span>
                                                                        </StyledTooltip>
                                                                    )
                                                                })()}
                                                            </td>
                                                            {canEditProposals && (
                                                                <td>
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            s.cancelBtn
                                                                        }
                                                                        onClick={() =>
                                                                            setEditingProposal(
                                                                                sess
                                                                            )
                                                                        }
                                                                    >
                                                                        Chỉnh
                                                                        sửa
                                                                    </button>
                                                                </td>
                                                            )}
                                                        </tr>
                                                    )
                                                )}
                                                {filteredList.length === 0 && (
                                                    <tr>
                                                        <td
                                                            colSpan={
                                                                canEditProposals
                                                                    ? 7
                                                                    : 6
                                                            }
                                                            className={
                                                                s.emptyCenter
                                                            }
                                                        >
                                                            Không có buổi học
                                                            phù hợp bộ lọc.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'analytics' && (
                                <ProposalAnalyticsPanel runDetail={runDetail} />
                            )}

                            {activeTab === 'compare' && (
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 10,
                                    }}
                                >
                                    <div className={s.tabRow}>
                                        <span className={s.metricSubtext}>
                                            So sánh các phương án đã chạy.
                                            Phương án có 0 xung đột và điểm phạt
                                            thấp nhất được đánh dấu tốt nhất.
                                        </span>
                                        {onClearSavedRuns && (
                                            <ButtonGhost
                                                onClick={onClearSavedRuns}
                                            >
                                                Xóa danh sách
                                            </ButtonGhost>
                                        )}
                                    </div>
                                    <div className={s.tableWrapper}>
                                        <table className={s.table}>
                                            <thead>
                                                <tr>
                                                    <th>Phương án</th>
                                                    <th>Trạng thái</th>
                                                    <th>
                                                        <span
                                                            className={
                                                                s.metricLabelRow
                                                            }
                                                        >
                                                            Xung đột
                                                            <InfoHint text="Số vi phạm ràng buộc cứng (phải bằng 0 mới áp dụng được)." />
                                                        </span>
                                                    </th>
                                                    <th>
                                                        <span
                                                            className={
                                                                s.metricLabelRow
                                                            }
                                                        >
                                                            Điểm phạt
                                                            <InfoHint text="Điểm tối ưu chất lượng lịch (Z_core) — càng thấp càng tốt." />
                                                        </span>
                                                    </th>
                                                    <th>
                                                        <span
                                                            className={
                                                                s.metricLabelRow
                                                            }
                                                        >
                                                            Dùng phòng
                                                            <InfoHint text="Tỷ lệ lấp đầy thời gian phòng học (U_room) — càng cao càng hiệu quả." />
                                                        </span>
                                                    </th>
                                                    <th>Thời gian</th>
                                                    <th>Thao tác</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {savedRunIds.map((cid, idx) => {
                                                    const q =
                                                        compareQueries[idx]
                                                    const d = q?.data
                                                    const isBest =
                                                        cid === bestCompareId
                                                    const canApplyCandidate =
                                                        Boolean(d) &&
                                                        d?.status ===
                                                            'completed' &&
                                                        d?.hard_violations === 0

                                                    return (
                                                        <tr key={cid}>
                                                            <td>
                                                                {ALGO_LABELS[
                                                                    d?.algorithm_type ??
                                                                        ''
                                                                ] ??
                                                                    d?.algorithm_type ??
                                                                    '...'}
                                                                {isBest && (
                                                                    <span
                                                                        className={
                                                                            s.bestBadge
                                                                        }
                                                                    >
                                                                        Tốt nhất
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td>
                                                                <span
                                                                    className={
                                                                        s.statusPill
                                                                    }
                                                                >
                                                                    {q?.isLoading
                                                                        ? 'Đang tải'
                                                                        : formatSolverStatus(
                                                                              d?.solver_status ||
                                                                                  d?.status
                                                                          )}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {d?.hard_violations ??
                                                                    '—'}
                                                            </td>
                                                            <td>
                                                                {d
                                                                    ?.penalty_breakdown
                                                                    ?.z_core !=
                                                                null
                                                                    ? Number(
                                                                          d
                                                                              .penalty_breakdown
                                                                              .z_core
                                                                      ).toFixed(
                                                                          3
                                                                      )
                                                                    : d?.soft_score !=
                                                                        null
                                                                      ? `${d.soft_score}`
                                                                      : '—'}
                                                            </td>
                                                            <td>
                                                                {d?.room_metrics
                                                                    ?.u_room !=
                                                                null
                                                                    ? `${(d.room_metrics.u_room * 100).toFixed(1)}%`
                                                                    : '—'}
                                                            </td>
                                                            <td>
                                                                {formatRuntime(
                                                                    d?.runtime
                                                                )}
                                                            </td>
                                                            <td>
                                                                <div
                                                                    className={
                                                                        s.buttonGroup
                                                                    }
                                                                >
                                                                    {onSelectRunId && (
                                                                        <button
                                                                            type="button"
                                                                            className={
                                                                                s.cancelBtn
                                                                            }
                                                                            onClick={() => {
                                                                                onSelectRunId(
                                                                                    cid
                                                                                )
                                                                                setActiveTab(
                                                                                    'calendar'
                                                                                )
                                                                            }}
                                                                        >
                                                                            Xem
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            s.applyBtn
                                                                        }
                                                                        disabled={
                                                                            !canApplyCandidate ||
                                                                            applyMutation.isPending
                                                                        }
                                                                        onClick={() =>
                                                                            applyMutation.mutate(
                                                                                cid
                                                                            )
                                                                        }
                                                                    >
                                                                        Áp dụng
                                                                    </button>
                                                                    {onRemoveSavedRun && (
                                                                        <button
                                                                            type="button"
                                                                            className={
                                                                                s.cancelBtn
                                                                            }
                                                                            onClick={() =>
                                                                                onRemoveSavedRun(
                                                                                    cid
                                                                                )
                                                                            }
                                                                        >
                                                                            Gỡ
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </>
                    ) : null}
                </div>

                {/* Sticky Footer */}
                <div className={s.footer}>
                    <div className={s.footerInfo}>
                        {isApplied
                            ? 'Phương án này đã được áp dụng vào lịch chính thức.'
                            : canApply
                              ? 'Đã đạt 0 vi phạm cứng. Sẵn sàng áp dụng nguyên tử vào class_sessions.'
                              : 'Cần 0 vi phạm cứng để phê duyệt & áp dụng.'}
                    </div>
                    <div className={s.buttonGroup}>
                        {onBackToAlgorithmSelect && (
                            <ButtonGhost onClick={onBackToAlgorithmSelect}>
                                Chạy bộ giải khác
                            </ButtonGhost>
                        )}
                        <button
                            type="button"
                            className={s.cancelBtn}
                            onClick={onClose}
                        >
                            Đóng
                        </button>
                        <button
                            type="button"
                            className={s.applyBtn}
                            disabled={!canApply || applyMutation.isPending}
                            onClick={() => runId && applyMutation.mutate(runId)}
                        >
                            {applyMutation.isPending
                                ? 'Đang áp dụng...'
                                : 'Phê duyệt & Áp dụng'}
                        </button>
                    </div>
                </div>
            </div>

            <ProposalEditPopover
                runId={runId}
                proposal={editingProposal}
                onClose={() => setEditingProposal(null)}
                onUpdated={(msg) => setNoticeText(msg)}
            />
        </div>
    )
}

export default ProposalReviewModal
