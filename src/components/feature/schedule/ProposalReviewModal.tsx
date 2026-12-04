import React, { useState, useEffect, useMemo } from 'react'
import {
    useQuery,
    useQueries,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query'
import { getScheduleRunDetail, applyScheduleRun } from '@/lib/ga-schedule'
import { useDialog } from '@/hooks/useDialog'
import ScheduleFullCalendar from './ScheduleFullCalendar'
import s from './ProposalReviewModal.module.css'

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
    initialTab?: ViewTab
}

type ViewTab = 'calendar' | 'list' | 'compare'

const ALGO_LABELS: Record<string, string> = {
    CP_SAT: 'Google OR-Tools CP-SAT',
    HYBRID: 'Hybrid GA–CP-SAT',
    HYBRID_SEQ: 'Hybrid Sequential (HYBRID_SEQ)',
    HYBRID_SEL: 'Hybrid Selective LNS (HYBRID_SEL)',
    GA: 'Genetic Algorithm',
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
    const [activeTab, setActiveTab] = useState<ViewTab>('calendar')

    const isRunning = (status?: string) =>
        status === 'pending' || status === 'running'

    const {
        data: runDetail,
        isLoading,
        error,
    } = useQuery({
        queryKey: ['schedule-run', runId],
        queryFn: () => (runId ? getScheduleRunDetail(runId) : null),
        enabled: isOpen && !!runId,
        // Auto-poll every 3s while the algorithm is still running/pending
        refetchInterval: (query) => {
            const status = query.state.data?.status
            return isRunning(status) ? 3000 : false
        },
        refetchIntervalInBackground: false,
    })

    // Fetch all saved candidate runs for side-by-side comparison
    const compareQueries = useQueries({
        queries: savedRunIds.map((id) => ({
            queryKey: ['schedule-run', id],
            queryFn: () => getScheduleRunDetail(id),
            enabled: isOpen && savedRunIds.length > 0,
            refetchInterval: (query: {
                state: { data?: { status?: string } }
            }) => {
                const status = query.state.data?.status
                return isRunning(status) ? 3000 : false
            },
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

    // Reset tab when modal opens or runId changes
    useEffect(() => {
        if (isOpen && runId) setActiveTab(initialTab)
    }, [isOpen, runId, initialTab])

    const applyMutation = useMutation({
        mutationFn: (id: string) => applyScheduleRun(id),
        onSuccess: (res) => {
            const skipMsg = res.skipped_count
                ? ` (Bỏ qua ${res.skipped_count} buổi trùng lịch)`
                : ''
            alert(
                res.message
                    ? `${res.message}`
                    : `Đã phê duyệt và lưu ${res.created_count} buổi học vào CSDL thành công!${skipMsg}`,
                'Thành công'
            )
            queryClient.invalidateQueries({ queryKey: ['calendar-schedule'] })
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
            queryClient.invalidateQueries({ queryKey: ['schedule-run'] })
            queryClient.invalidateQueries({ queryKey: ['schedule-runs'] })
            if (onAppliedSuccess) {
                onAppliedSuccess()
            }
            onClose()
        },
        onError: (err: unknown) => {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Có lỗi xảy ra khi phê duyệt đề xuất lịch.',
                'Lỗi phê duyệt'
            )
        },
    })

    // Map GA proposal sessions → CalendarSession-compatible format for FullCalendar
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

    // Keep all hooks above the conditional return so hook order stays stable
    // when the modal opens or closes.
    if (!isOpen || !runId) return null

    const handleApply = () => {
        if (!runId) return
        applyMutation.mutate(runId)
    }

    const isApplied =
        runDetail?.review_status === 'applied' ||
        runDetail?.status === 'applied'
    const hardViolations = runDetail?.hard_violations
    const canApply =
        runDetail &&
        !isApplied &&
        hardViolations === 0 &&
        runDetail.status === 'completed'
    const isAlgoRunning = isRunning(runDetail?.status)

    const formatRuntime = (sec?: number | null) => {
        if (sec === undefined || sec === null) return 'N/A'
        return `${Number(sec).toFixed(2)}s`
    }

    const conflictCount =
        runDetail?.sessions?.filter((s) => s.is_conflict).length ?? 0
    const cleanCount = (runDetail?.sessions?.length ?? 0) - conflictCount

    return (
        <div className={s.overlay} onClick={onClose}>
            <div className={s.modal} onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className={s.header}>
                    <div className={s.titleArea}>
                        <h2 className={s.title}>Duyệt Đề Xuất Lịch Học</h2>
                        {runDetail?.algorithm_type && (
                            <span className={s.algorithmBadge}>
                                ⚡{' '}
                                {ALGO_LABELS[runDetail.algorithm_type] ??
                                    runDetail.algorithm_type}
                            </span>
                        )}
                    </div>
                    <button
                        className={s.closeButton}
                        onClick={onClose}
                        aria-label="Close"
                    >
                        &times;
                    </button>
                </div>

                {/* Content */}
                <div className={s.content}>
                    {isLoading ? (
                        <div
                            style={{
                                textAlign: 'center',
                                padding: '40px 0',
                                color: '#64748b',
                            }}
                        >
                            Đang tải kết quả tính toán và đề xuất...
                        </div>
                    ) : error ? (
                        <div
                            style={{
                                color: '#ef4444',
                                padding: '20px',
                                background: '#fee2e2',
                                borderRadius: '8px',
                            }}
                        >
                            Lỗi tải chi tiết: {(error as Error).message}
                        </div>
                    ) : runDetail ? (
                        <>
                            {/* Running state banner */}
                            {isAlgoRunning && (
                                <div className={s.runningBanner}>
                                    <div className={s.runningSpinner} />
                                    <span>
                                        {runDetail.algorithm_type === 'CP_SAT'
                                            ? 'CP-SAT đang tìm lịch thỏa ràng buộc cứng và giảm điểm phạt mềm.'
                                            : `${ALGO_LABELS[runDetail.algorithm_type ?? ''] ?? 'Thuật toán'} đang chạy.`}{' '}
                                        Trạng thái: {runDetail.status}. Tự cập
                                        nhật mỗi 3 giây.
                                    </span>
                                </div>
                            )}

                            {/* Failed / No-Feasible banner */}
                            {(runDetail.status === 'failed' ||
                                runDetail.status === 'no_feasible') && (
                                <div
                                    style={{
                                        color: '#b91c1c',
                                        padding: '12px 16px',
                                        background: '#fee2e2',
                                        borderRadius: '8px',
                                        marginBottom: '12px',
                                        fontSize: '14px',
                                    }}
                                >
                                    ⚠{' '}
                                    {runDetail.error_message ||
                                        'Không tìm được lịch khả thi thỏa ràng buộc cứng.'}
                                </div>
                            )}

                            {/* Metrics Grid */}
                            <div className={s.metricsGrid}>
                                <div className={s.metricCard}>
                                    <div className={s.metricLabel}>
                                        Thời gian giải (Runtime)
                                    </div>
                                    <div className={s.metricValue}>
                                        {formatRuntime(runDetail.runtime)}
                                    </div>
                                    <div className={s.metricSubtext}>
                                        {runDetail.runtime_ga != null ||
                                        runDetail.runtime_cpsat != null
                                            ? `GA: ${formatRuntime(runDetail.runtime_ga)} · CP-SAT: ${formatRuntime(runDetail.runtime_cpsat)}`
                                            : 'Tốc độ hội tụ thuật toán'}
                                        {runDetail.solver_status
                                            ? ` · ${runDetail.solver_status}`
                                            : ''}
                                    </div>
                                </div>

                                <div className={s.metricCard}>
                                    <div className={s.metricLabel}>
                                        Vi phạm cứng (Hard)
                                    </div>
                                    <div
                                        className={`${s.metricValue} ${hardViolations === 0 ? s.metricSuccess : s.metricDanger}`}
                                    >
                                        {hardViolations === 0
                                            ? '0 (Đạt chuẩn)'
                                            : hardViolations == null
                                              ? 'Chưa có dữ liệu'
                                              : `${hardViolations} lỗi`}
                                    </div>
                                    <div className={s.metricSubtext}>
                                        {hardViolations === 0
                                            ? 'Không vi phạm ràng buộc cứng'
                                            : 'Cần kiểm tra lại'}
                                    </div>
                                </div>

                                <div className={s.metricCard}>
                                    <div className={s.metricLabel}>
                                        Phạt mềm (Soft Penalty)
                                    </div>
                                    <div
                                        className={`${s.metricValue} ${runDetail.soft_score !== null && runDetail.soft_score <= 20 ? s.metricSuccess : s.metricWarning}`}
                                    >
                                        {runDetail.soft_score !== null
                                            ? `${runDetail.soft_score} pts`
                                            : 'N/A'}
                                    </div>
                                    <div className={s.metricSubtext}>
                                        {runDetail.penalty_breakdown
                                            ? `Z_core=${Number(runDetail.penalty_breakdown.z_core ?? 0).toFixed(2)} (consec=${Number(runDetail.penalty_breakdown.p_consec ?? 0).toFixed(2)}, compact=${Number(runDetail.penalty_breakdown.p_compact ?? 0).toFixed(2)})`
                                            : 'Điểm tối ưu ca dạy & dồn lịch'}
                                    </div>
                                </div>

                                <div className={s.metricCard}>
                                    <div className={s.metricLabel}>
                                        Buổi học đề xuất
                                    </div>
                                    <div className={s.metricValue}>
                                        {runDetail.sessions?.length || 0}
                                    </div>
                                    <div className={s.metricSubtext}>
                                        {conflictCount > 0 ? (
                                            <span style={{ color: '#dc2626' }}>
                                                {cleanCount} hợp lệ · ⚠{' '}
                                                {conflictCount} xung đột
                                            </span>
                                        ) : (
                                            <span>
                                                {runDetail.start_date} →{' '}
                                                {runDetail.end_date}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Tab bar */}
                            <div className={s.tabBar}>
                                <button
                                    className={`${s.tabBtn} ${activeTab === 'calendar' ? s.tabBtnActive : ''}`}
                                    onClick={() => setActiveTab('calendar')}
                                >
                                    Xem Lịch
                                </button>
                                <button
                                    className={`${s.tabBtn} ${activeTab === 'list' ? s.tabBtnActive : ''}`}
                                    onClick={() => setActiveTab('list')}
                                >
                                    Danh sách
                                    {(runDetail.sessions?.length ?? 0) > 0 && (
                                        <span className={s.tabBadge}>
                                            {runDetail.sessions?.length}
                                        </span>
                                    )}
                                    {conflictCount > 0 && (
                                        <span className={s.tabBadgeConflict}>
                                            {conflictCount}
                                        </span>
                                    )}
                                </button>
                                {savedRunIds.length > 0 && (
                                    <button
                                        className={`${s.tabBtn} ${activeTab === 'compare' ? s.tabBtnActive : ''}`}
                                        onClick={() => setActiveTab('compare')}
                                    >
                                        So sánh kết quả
                                        <span className={s.tabBadge}>
                                            {savedRunIds.length}
                                        </span>
                                    </button>
                                )}

                                {/* Legend */}
                                <div className={s.tabLegend}>
                                    <span
                                        className={s.legendDot}
                                        style={{ background: '#f59e0b' }}
                                    />
                                    <span>Đề xuất</span>
                                    {conflictCount > 0 && (
                                        <>
                                            <span
                                                className={s.legendDot}
                                                style={{
                                                    background: '#ef4444',
                                                }}
                                            />
                                            <span>Xung đột</span>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Tab content */}
                            {activeTab === 'calendar' && (
                                <div className={s.calendarPreviewWrapper}>
                                    {calendarSessions.length === 0 &&
                                    !isAlgoRunning ? (
                                        <div
                                            style={{
                                                textAlign: 'center',
                                                padding: '40px 0',
                                                color: '#94a3b8',
                                            }}
                                        >
                                            Chưa có buổi học nào trong đề xuất
                                            này.
                                        </div>
                                    ) : (
                                        <ScheduleFullCalendar
                                            sessions={calendarSessions}
                                            currentView="timeGridWeek"
                                            isProposalPreview={true}
                                            isLoading={isAlgoRunning}
                                        />
                                    )}
                                </div>
                            )}

                            {activeTab === 'list' && (
                                <div>
                                    <div className={s.sectionTitle}>
                                        <span>
                                            Danh sách các buổi học đề xuất
                                        </span>
                                        <span
                                            style={{
                                                fontSize: '0.85rem',
                                                fontWeight: 500,
                                                color: '#64748b',
                                            }}
                                        >
                                            Tổng:{' '}
                                            {runDetail.sessions?.length || 0}{' '}
                                            buổi
                                        </span>
                                    </div>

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
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {runDetail.sessions?.map(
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
                                                                -{' '}
                                                                {sess.end_time?.slice(
                                                                    0,
                                                                    5
                                                                )}
                                                            </td>
                                                            <td>
                                                                <strong>
                                                                    {
                                                                        sess.class_name
                                                                    }
                                                                </strong>
                                                            </td>
                                                            <td>
                                                                👨‍🏫{' '}
                                                                {
                                                                    sess.teacher_name
                                                                }
                                                            </td>
                                                            <td>
                                                                🚪{' '}
                                                                {sess.room_name ||
                                                                    'Chưa xếp phòng'}
                                                            </td>
                                                            <td>
                                                                {sess.is_conflict ? (
                                                                    <span
                                                                        style={{
                                                                            color: '#dc2626',
                                                                            fontWeight: 600,
                                                                            display:
                                                                                'flex',
                                                                            alignItems:
                                                                                'center',
                                                                            gap: 4,
                                                                        }}
                                                                    >
                                                                        Xung đột
                                                                        {typeof sess
                                                                            .conflict_details
                                                                            ?.reason ===
                                                                            'string' && (
                                                                            <span
                                                                                style={{
                                                                                    fontSize:
                                                                                        '0.7rem',
                                                                                    color: '#ef4444',
                                                                                    fontWeight: 400,
                                                                                }}
                                                                                title={
                                                                                    sess
                                                                                        .conflict_details
                                                                                        .reason
                                                                                }
                                                                            >
                                                                                ℹ️
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                ) : (
                                                                    <span
                                                                        style={{
                                                                            color: '#16a34a',
                                                                            fontWeight: 600,
                                                                        }}
                                                                    >
                                                                        Hợp lệ
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    )
                                                )}
                                                {(!runDetail.sessions ||
                                                    runDetail.sessions
                                                        .length === 0) && (
                                                    <tr>
                                                        <td
                                                            colSpan={6}
                                                            style={{
                                                                textAlign:
                                                                    'center',
                                                                padding: 24,
                                                                color: '#94a3b8',
                                                            }}
                                                        >
                                                            Không có buổi học
                                                            nào trong đề xuất
                                                            này.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'compare' && (
                                <div className={s.listContainer}>
                                    <div
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '12px 16px',
                                            borderBottom: '1px solid #e2e8f0',
                                            background: '#f8fafc',
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontSize: 13,
                                                color: '#475569',
                                            }}
                                        >
                                            So sánh các kết quả tạm đã chạy
                                            trong phiên này. Chọn{' '}
                                            <strong>Xem lịch</strong> để kiểm
                                            tra hoặc <strong>Áp dụng</strong>{' '}
                                            một phương án.
                                        </span>
                                        {onClearSavedRuns && (
                                            <button
                                                type="button"
                                                className={s.cancelBtn}
                                                style={{
                                                    padding: '4px 10px',
                                                    fontSize: 12,
                                                }}
                                                onClick={onClearSavedRuns}
                                            >
                                                Xóa danh sách
                                            </button>
                                        )}
                                    </div>
                                    <div className={s.tableScroll}>
                                        <table className={s.sessionTable}>
                                            <thead>
                                                <tr>
                                                    <th>Thuật toán</th>
                                                    <th>Trạng thái</th>
                                                    <th>Vi phạm cứng</th>
                                                    <th>Phạt mềm (Z_core)</th>
                                                    <th>Runtime</th>
                                                    <th>Số buổi</th>
                                                    <th>Thao tác</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {savedRunIds.map((cid, idx) => {
                                                    const q =
                                                        compareQueries[idx]
                                                    const d = q?.data
                                                    const isCurrent =
                                                        cid === runId
                                                    const isBest =
                                                        cid === bestCompareId
                                                    const isCandidateApplied =
                                                        d?.review_status ===
                                                            'applied' ||
                                                        d?.status === 'applied'
                                                    const canApplyCandidate =
                                                        Boolean(d) &&
                                                        !isCandidateApplied &&
                                                        d?.status ===
                                                            'completed' &&
                                                        d?.hard_violations === 0

                                                    return (
                                                        <tr
                                                            key={cid}
                                                            style={
                                                                isCurrent
                                                                    ? {
                                                                          background:
                                                                              '#eff6ff',
                                                                      }
                                                                    : undefined
                                                            }
                                                        >
                                                            <td>
                                                                <strong>
                                                                    {ALGO_LABELS[
                                                                        d?.algorithm_type ??
                                                                            ''
                                                                    ] ??
                                                                        d?.algorithm_type ??
                                                                        '...'}
                                                                </strong>
                                                                {isCurrent && (
                                                                    <span
                                                                        className={
                                                                            s.tabBadge
                                                                        }
                                                                        style={{
                                                                            marginLeft: 6,
                                                                        }}
                                                                    >
                                                                        Đang xem
                                                                    </span>
                                                                )}
                                                                {isBest && (
                                                                    <span
                                                                        className={
                                                                            s.tabBadge
                                                                        }
                                                                        style={{
                                                                            marginLeft: 6,
                                                                            background:
                                                                                '#dcfce7',
                                                                            color: '#166534',
                                                                        }}
                                                                    >
                                                                        Tốt nhất
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td>
                                                                {q?.isLoading
                                                                    ? 'Đang tải...'
                                                                    : d?.solver_status ||
                                                                      d?.status ||
                                                                      'N/A'}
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
                                                                {formatRuntime(
                                                                    d?.runtime
                                                                )}
                                                            </td>
                                                            <td>
                                                                {d?.sessions
                                                                    ?.length ??
                                                                    d?.total_sessions ??
                                                                    '—'}
                                                            </td>
                                                            <td>
                                                                <div
                                                                    style={{
                                                                        display:
                                                                            'flex',
                                                                        gap: 6,
                                                                    }}
                                                                >
                                                                    {onSelectRunId && (
                                                                        <button
                                                                            type="button"
                                                                            className={
                                                                                s.cancelBtn
                                                                            }
                                                                            style={{
                                                                                padding:
                                                                                    '4px 10px',
                                                                                fontSize: 12,
                                                                            }}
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
                                                                            lịch
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            s.applyBtn
                                                                        }
                                                                        style={{
                                                                            padding:
                                                                                '4px 10px',
                                                                            fontSize: 12,
                                                                        }}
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
                                                                        {isCandidateApplied
                                                                            ? 'Đã áp dụng'
                                                                            : 'Áp dụng'}
                                                                    </button>
                                                                    {onRemoveSavedRun && (
                                                                        <button
                                                                            type="button"
                                                                            className={
                                                                                s.cancelBtn
                                                                            }
                                                                            style={{
                                                                                padding:
                                                                                    '4px 8px',
                                                                                fontSize: 12,
                                                                            }}
                                                                            onClick={() =>
                                                                                onRemoveSavedRun(
                                                                                    cid
                                                                                )
                                                                            }
                                                                        >
                                                                            Bỏ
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

                {/* Footer */}
                <div className={s.footer}>
                    <div className={s.footerInfo}>
                        {isAlgoRunning ? (
                            <span style={{ color: '#2563eb', fontWeight: 600 }}>
                                Thuật toán đang chạy, vui lòng chờ...
                            </span>
                        ) : isApplied ? (
                            <span style={{ color: '#16a34a', fontWeight: 600 }}>
                                Đề xuất này đã được phê duyệt và lưu vào hệ
                                thống.
                            </span>
                        ) : hardViolations != null && hardViolations > 0 ? (
                            <span style={{ color: '#dc2626', fontWeight: 600 }}>
                                Còn {hardViolations} vi phạm ràng buộc cứng,
                                không thể áp dụng lịch.
                            </span>
                        ) : (
                            <span>
                                Nhấn nút bên phải để ghi nhận các buổi học vào
                                bảng <code>class_sessions</code>.
                            </span>
                        )}
                    </div>

                    <div className={s.buttonGroup}>
                        {onBackToAlgorithmSelect && (
                            <button
                                type="button"
                                className={s.cancelBtn}
                                onClick={onBackToAlgorithmSelect}
                            >
                                Thử thuật toán khác
                            </button>
                        )}
                        <button className={s.cancelBtn} onClick={onClose}>
                            Đóng
                        </button>
                        <button
                            className={s.applyBtn}
                            onClick={handleApply}
                            disabled={!canApply || applyMutation.isPending}
                        >
                            {applyMutation.isPending ? (
                                <>Đang lưu vào CSDL...</>
                            ) : isApplied ? (
                                <>Đã áp dụng</>
                            ) : (
                                <>Phê duyệt &amp; Áp dụng lịch</>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ProposalReviewModal
