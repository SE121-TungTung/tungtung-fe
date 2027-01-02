import React, { useState, useEffect, useMemo } from 'react'
import {
    useQuery,
    useQueries,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query'
import { getScheduleRunDetail, applyScheduleRun } from '@/lib/ga-schedule'
import { usePatchScheduleProposal } from '@/hooks/domain/useGASchedule'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import { formatMinutes, parseHHMM } from '@/lib/scheduleConfig'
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
import ScheduleComparePanel from './ScheduleComparePanel'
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
    onReuseRun?: (runId: string) => void
    onBackToAlgorithmSelect?: () => void
    initialTab?: ProposalReviewTab
}

const ALGO_LABELS: Record<string, string> = {
    CP_SAT: 'Google OR-Tools CP-SAT',
    HYBRID: 'Hybrid GA–CP-SAT',
    HYBRID_SEQ: 'Hybrid Sequential',
    HYBRID_SEL: 'Hybrid Selective LNS',
    GA: 'Thuật toán di truyền',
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

function CheckCircleIcon() {
    return (
        <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
        </svg>
    )
}

function CalendarEmptyIcon() {
    return (
        <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
            <path d="m10 14 4 4" />
            <path d="m14 14-4 4" />
        </svg>
    )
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
    onReuseRun,
    onBackToAlgorithmSelect,
    initialTab = 'calendar',
}) => {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const patchMutation = usePatchScheduleProposal()
    const { config: scheduleConfig, slots: configuredSlots, gridStepMinutes } =
        useScheduleConfig()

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
            setListFilter('all')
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
    const isOverlapBlocked =
        Boolean(runDetail?.overlap_conflict?.has_overlap) && !isApplied
    const canEditProposals =
        runDetail?.status === 'completed' && !isApplied && !isOverlapBlocked
    const hardViolations = runDetail?.hard_violations
    const canApply =
        Boolean(runDetail) &&
        !isApplied &&
        !isOverlapBlocked &&
        hardViolations === 0 &&
        runDetail?.status === 'completed'
    const isAlgoRunning = isRunning(runDetail?.status)
    const isFlexibleMode = runDetail?.config?.scheduling_mode === 'flexible'

    const handleCalendarDrop = (info: {
        session: { session_id: string }
        newDate: string
        newStartTime: string
        newEndTime: string
        revert: () => void
    }) => {
        if (!runId || !canEditProposals) {
            info.revert()
            return
        }
        const match = proposalById.get(info.session.session_id)
        if (!match) {
            info.revert()
            return
        }

        const dropStartMin = parseHHMM(info.newStartTime)
        const dropEndMin = parseHHMM(info.newEndTime)
        if (dropStartMin === null || dropEndMin === null) {
            info.revert()
            return
        }

        if (isFlexibleMode) {
            const openMin = parseHHMM(scheduleConfig.open_time) ?? 0
            const closeMin = parseHHMM(scheduleConfig.close_time) ?? 23 * 60 + 59
            const origStart = parseHHMM(match.start_time.slice(0, 5)) ?? dropStartMin
            const origEnd = parseHHMM(match.end_time.slice(0, 5)) ?? dropEndMin
            const dur = Math.max(15, origEnd - origStart)
            const snappedStart =
                Math.round(dropStartMin / gridStepMinutes) * gridStepMinutes
            const snappedEnd = snappedStart + dur
            if (snappedStart < openMin || snappedEnd > closeMin) {
                info.revert()
                setNoticeText(
                    `Không thể di chuyển ${match.class_name}: vượt ngoài khung giờ mở cửa (${scheduleConfig.open_time}–${scheduleConfig.close_time}).`
                )
                return
            }
            patchMutation.mutate(
                {
                    runId,
                    proposalId: match.id,
                    patch: {
                        session_date: info.newDate,
                        start_time: `${formatMinutes(snappedStart)}:00`,
                        end_time: `${formatMinutes(snappedEnd)}:00`,
                    },
                },
                {
                    onSuccess: (res) => {
                        setNoticeText(
                            res.hard_violations > 0
                                ? `Đã di chuyển ${match.class_name} — phát hiện ${res.hard_violations} xung đột lịch. Kéo lại hoặc nhấn để chỉnh GV/phòng.`
                                : `Đã di chuyển ${match.class_name} hợp lệ (0 xung đột).`
                        )
                    },
                    onError: (err) => {
                        info.revert()
                        setNoticeText(
                            err instanceof Error
                                ? `Không thể di chuyển: ${err.message}`
                                : 'Không thể di chuyển buổi học.'
                        )
                    },
                }
            )
            return
        }

        // Fixed slot mode: snap to nearest slot preserving slot count
        const sortedSlots = [...configuredSlots].sort(
            (a, b) => a.slot_number - b.slot_number
        )
        if (sortedSlots.length === 0) {
            info.revert()
            return
        }
        const slotCount = Math.max(1, match.time_slots?.length ?? 1)
        let nearestIdx = 0
        let minDiff = Infinity
        sortedSlots.forEach((sl, idx) => {
            const sMin = parseHHMM(sl.start_time) ?? 0
            const diff = Math.abs(sMin - dropStartMin)
            if (diff < minDiff) {
                minDiff = diff
                nearestIdx = idx
            }
        })
        if (nearestIdx + slotCount > sortedSlots.length) {
            info.revert()
            setNoticeText(
                `Không thể xếp ${slotCount} ca liên tiếp từ ${sortedSlots[nearestIdx].label || `Ca ${sortedSlots[nearestIdx].slot_number}`} (vượt quá ca cuối ngày).`
            )
            return
        }
        const picked = sortedSlots.slice(nearestIdx, nearestIdx + slotCount)
        patchMutation.mutate(
            {
                runId,
                proposalId: match.id,
                patch: {
                    session_date: info.newDate,
                    time_slots: picked.map((sl) => sl.slot_number),
                },
            },
            {
                onSuccess: (res) => {
                    setNoticeText(
                        res.hard_violations > 0
                            ? `Đã di chuyển ${match.class_name} — phát hiện ${res.hard_violations} xung đột lịch. Kéo lại hoặc nhấn để chỉnh GV/phòng.`
                            : `Đã di chuyển ${match.class_name} hợp lệ (0 xung đột).`
                    )
                },
                onError: (err) => {
                    info.revert()
                    setNoticeText(
                        err instanceof Error
                            ? `Không thể di chuyển: ${err.message}`
                            : 'Không thể di chuyển buổi học.'
                    )
                },
            }
        )
    }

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
        <>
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

                <div className={s.modalBody}>
                    {isLoading ? (
                        <div className={s.tabBody}>
                            <div className={s.emptyFill}>
                                <div
                                    className={s.runningSpinner}
                                    aria-hidden="true"
                                />
                                <span>Đang tải kết quả đề xuất...</span>
                            </div>
                        </div>
                    ) : error ? (
                        <div className={s.tabBody}>
                            <div className={s.errorBanner} role="alert">
                                Lỗi tải chi tiết: {(error as Error).message}
                            </div>
                        </div>
                    ) : runDetail ? (
                        <>
                            <div className={s.topSection}>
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
                                                    runDetail.algorithm_type ??
                                                        ''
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
                                                'Không tìm được lịch hợp lệ thỏa các điều kiện bắt buộc.'}
                                        </span>
                                    </div>
                                )}

                                {isOverlapBlocked && (
                                    <div className={s.staleBanner} role="alert">
                                        <div className={s.staleDetails}>
                                            <strong>
                                                Không thể áp dụng: đã có lịch
                                                học trùng khoảng thời gian
                                            </strong>
                                            <span>
                                                {runDetail.overlap_conflict
                                                    ?.reason ||
                                                    'Khoảng thời gian lập lịch của lần chạy này đã tồn tại lịch học hoặc đã được áp dụng trước đó.'}
                                            </span>
                                            {(runDetail.overlap_conflict
                                                ?.conflicting_classes?.length ??
                                                0) > 0 && (
                                                <span>
                                                    Lớp trùng:{' '}
                                                    {runDetail.overlap_conflict!.conflicting_classes!.join(
                                                        ', '
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        {onReuseRun && (
                                            <ButtonPrimary
                                                size="sm"
                                                onClick={() => {
                                                    onClose()
                                                    onReuseRun(runId)
                                                }}
                                            >
                                                Tái sử dụng cho kỳ tiếp theo
                                            </ButtonPrimary>
                                        )}
                                    </div>
                                )}

                                {staleDiff && (
                                    <div className={s.staleBanner} role="alert">
                                        <div className={s.staleDetails}>
                                            <strong>
                                                Dữ liệu đầu vào đã thay đổi sau
                                                khi chạy đề xuất
                                            </strong>
                                            {staleDiff.changed_classes &&
                                                staleDiff.changed_classes
                                                    .length > 0 && (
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
                                                            staleDiff
                                                                .changed_rooms
                                                                .length
                                                        }
                                                    </span>
                                                )}
                                            {staleDiff.teacher_unavailability_changed && (
                                                <span>
                                                    Lịch bận giáo viên đã được
                                                    cập nhật.
                                                </span>
                                            )}
                                            {staleDiff.schedule_config_changed && (
                                                <span>
                                                    Cấu hình khung giờ học đã
                                                    thay đổi.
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
                                            {formatRuntime(
                                                runDetail.runtime_ga
                                            )}{' '}
                                            · CP-SAT:{' '}
                                            {formatRuntime(
                                                runDetail.runtime_cpsat
                                            )}
                                        </span>
                                    </div>

                                    <div className={s.metricCard}>
                                        <span className={s.metricLabelRow}>
                                            <span className={s.metricLabel}>
                                                Xung đột bắt buộc
                                            </span>
                                            <InfoHint text="Số lỗi vi phạm quy tắc bắt buộc như trùng giáo viên, trùng phòng, vượt sức chứa hoặc thiếu buổi yêu cầu. Bắt buộc phải bằng 0 trước khi áp dụng." />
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
                                                ? 'Kéo thả đổi giờ hoặc nhấn chỉnh tay'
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
                                            <InfoHint text="Tổng hợp các yếu tố chưa hoàn hảo (khoảng trống, dạy liên tiếp, lệch giờ ưu tiên). Điểm càng thấp nghĩa là lịch càng đẹp." />
                                        </span>
                                        <span
                                            className={`${s.metricValue} ${s.metricSuccess}`}
                                        >
                                            {runDetail.penalty_breakdown
                                                ?.z_core != null
                                                ? Number(
                                                      runDetail
                                                          .penalty_breakdown
                                                          .z_core
                                                  ).toFixed(2)
                                                : runDetail.soft_score != null
                                                  ? `${runDetail.soft_score}`
                                                  : '—'}
                                        </span>
                                        <span className={s.metricSubtext}>
                                            Dùng phòng:{' '}
                                            {runDetail.room_metrics?.u_room !=
                                            null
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
                                            setActiveTab(
                                                val as ProposalReviewTab
                                            )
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
                            </div>

                            <div className={s.tabBody}>
                                {activeTab === 'calendar' && (
                                    <div className={s.calendarPreviewWrapper}>
                                        {calendarSessions.length === 0 &&
                                        !isAlgoRunning ? (
                                            <div className={s.emptyFill}>
                                                <div
                                                    className={`${s.emptyIconWrap} ${s.emptyIconWrapNeutral}`}
                                                    aria-hidden="true"
                                                >
                                                    <CalendarEmptyIcon />
                                                </div>
                                                <p className={s.emptyTitle}>
                                                    Chưa có buổi học nào
                                                </p>
                                                <p className={s.emptySubtitle}>
                                                    Đề xuất này chưa có buổi học
                                                    để hiển thị trên lưới lịch.
                                                </p>
                                            </div>
                                        ) : (
                                            <ScheduleFullCalendar
                                                sessions={calendarSessions}
                                                currentView="timeGridWeek"
                                                initialDate={
                                                    runDetail.start_date
                                                }
                                                isProposalPreview={true}
                                                editable={canEditProposals}
                                                slotSnapDuration={
                                                    isFlexibleMode
                                                        ? `00:${String(gridStepMinutes).padStart(2, '0')}:00`
                                                        : '00:15:00'
                                                }
                                                onEventDrop={handleCalendarDrop}
                                                isLoading={
                                                    isAlgoRunning ||
                                                    patchMutation.isPending
                                                }
                                                onEventClick={(ev) => {
                                                    if (!canEditProposals)
                                                        return
                                                    const match =
                                                        proposalById.get(
                                                            ev.session_id
                                                        )
                                                    if (match)
                                                        setEditingProposal(
                                                            match
                                                        )
                                                }}
                                            />
                                        )}
                                    </div>
                                )}

                                {activeTab === 'list' && (
                                    <div className={s.listPanel}>
                                        <div className={s.listFilterBar}>
                                            <SegmentedControl
                                                mode={cardMode}
                                                variant="glass"
                                                size="xs"
                                                value={listFilter}
                                                onChange={(val) =>
                                                    setListFilter(
                                                        val as
                                                            | 'all'
                                                            | 'valid'
                                                            | 'conflict'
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
                                            <span className={s.listCountHint}>
                                                Hiển thị {filteredList.length} /{' '}
                                                {runDetail.sessions?.length ??
                                                    0}{' '}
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
                                                        {canEditProposals && (
                                                            <th>Thao tác</th>
                                                        )}
                                                    </tr>
                                                </thead>
                                                {filteredList.length > 0 && (
                                                    <tbody>
                                                        {filteredList.map(
                                                            (sess, idx) => (
                                                                <tr
                                                                    key={
                                                                        sess.id ||
                                                                        idx
                                                                    }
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
                                                    </tbody>
                                                )}
                                            </table>
                                            {filteredList.length === 0 && (
                                                <div
                                                    className={
                                                        s.tableEmptyState
                                                    }
                                                >
                                                    {listFilter ===
                                                        'conflict' &&
                                                    conflictCount === 0 ? (
                                                        <>
                                                            <div
                                                                className={
                                                                    s.emptyIconWrap
                                                                }
                                                                aria-hidden="true"
                                                            >
                                                                <CheckCircleIcon />
                                                            </div>
                                                            <p
                                                                className={
                                                                    s.emptyTitle
                                                                }
                                                            >
                                                                Không có xung
                                                                đột nào
                                                            </p>
                                                            <p
                                                                className={
                                                                    s.emptySubtitle
                                                                }
                                                            >
                                                                Tất cả buổi học
                                                                đề xuất đều hợp
                                                                lệ, không trùng
                                                                lịch và sẵn sàng
                                                                áp dụng.
                                                            </p>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div
                                                                className={`${s.emptyIconWrap} ${s.emptyIconWrapNeutral}`}
                                                                aria-hidden="true"
                                                            >
                                                                <CalendarEmptyIcon />
                                                            </div>
                                                            <p
                                                                className={
                                                                    s.emptyTitle
                                                                }
                                                            >
                                                                Không có buổi
                                                                học phù hợp
                                                            </p>
                                                            <p
                                                                className={
                                                                    s.emptySubtitle
                                                                }
                                                            >
                                                                Thử chuyển bộ
                                                                lọc để xem các
                                                                buổi học khác
                                                                trong đề xuất.
                                                            </p>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'analytics' && (
                                    <div className={s.analyticsScroll}>
                                        <ProposalAnalyticsPanel
                                            runDetail={runDetail}
                                        />
                                    </div>
                                )}

                                {activeTab === 'compare' && (
                                    <ScheduleComparePanel
                                        candidates={savedRunIds.map(
                                            (cid, idx) => ({
                                                runId: cid,
                                                data: compareQueries[idx]?.data,
                                                isLoading: Boolean(
                                                    compareQueries[idx]
                                                        ?.isLoading
                                                ),
                                            })
                                        )}
                                        bestRunId={bestCompareId}
                                        isApplying={applyMutation.isPending}
                                        onSelectRun={
                                            onSelectRunId
                                                ? (cid) => {
                                                      onSelectRunId(cid)
                                                      setActiveTab('calendar')
                                                  }
                                                : undefined
                                        }
                                        onApplyRun={(cid) =>
                                            applyMutation.mutate(cid)
                                        }
                                        onRemoveRun={onRemoveSavedRun}
                                        onClearAll={onClearSavedRuns}
                                    />
                                )}
                            </div>
                        </>
                    ) : null}
                </div>

                {/* Sticky Footer */}
                <div className={s.footer}>
                    <div className={s.footerInfo}>
                        {isApplied
                            ? 'Phương án này đã được áp dụng vào lịch chính thức.'
                            : isOverlapBlocked
                              ? 'Khoảng thời gian này đã có lịch học — hãy tái sử dụng cấu hình cho kỳ tiếp theo.'
                              : canApply
                                ? 'Đã đạt 0 xung đột. Sẵn sàng áp dụng toàn bộ vào thời khóa biểu chính thức.'
                                : 'Cần 0 vi phạm cứng để phê duyệt & áp dụng.'}
                    </div>
                    <div className={s.buttonGroup}>
                        {(isApplied || isOverlapBlocked) && onReuseRun && (
                            <ButtonPrimary
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    onClose()
                                    onReuseRun(runId)
                                }}
                            >
                                Tái sử dụng cho kỳ tiếp theo
                            </ButtonPrimary>
                        )}
                        {!isApplied &&
                            !isOverlapBlocked &&
                            onBackToAlgorithmSelect && (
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
        </div>

        <ProposalEditPopover
            runId={runId}
            proposal={editingProposal}
            schedulingMode={isFlexibleMode ? 'flexible' : 'fixed_slot'}
            onClose={() => setEditingProposal(null)}
            onUpdated={(msg) => setNoticeText(msg)}
        />
        </>
    )
}

export default ProposalReviewModal
