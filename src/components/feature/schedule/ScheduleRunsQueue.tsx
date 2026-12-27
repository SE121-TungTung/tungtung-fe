import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { vi } from 'date-fns/locale'
import { getScheduleRuns } from '@/lib/ga-schedule'
import { useUIStore } from '@/stores/ui.store'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import ProposalReviewModal, {
    type ProposalReviewTab,
} from './ProposalReviewModal'
import ScheduleRunParamsModal from './ScheduleRunParamsModal'
import {
    ALGO_SHORT_LABEL,
    getRunStatusInfo,
    type RunStatusFilter,
} from './scheduleColors'
import s from './ScheduleRunsQueue.module.css'

function formatShortTerm(start: string, end: string): string {
    const sDate = start?.slice(5) || ''
    const eDate = end?.slice(5) || ''
    const fmt = (mmdd: string) => {
        const [m, d] = mmdd.split('-')
        return m && d ? `${d}/${m}` : mmdd
    }
    return `${fmt(sDate)} – ${fmt(eDate)}`
}

function formatRelative(iso: string): string {
    try {
        return formatDistanceToNow(parseISO(iso), {
            addSuffix: true,
            locale: vi,
        })
    } catch {
        return 'Vừa xong'
    }
}

export interface ScheduleRunsQueueProps {
    onCreateNew: () => void
    onRetryRun?: (runId: string) => void
    onBackToSchedule?: () => void
    highlightRunId?: string | null
    onAppliedSuccess?: () => void
}

export default function ScheduleRunsQueue({
    onCreateNew,
    onRetryRun,
    onBackToSchedule,
    highlightRunId = null,
    onAppliedSuccess,
}: ScheduleRunsQueueProps) {
    const queryClient = useQueryClient()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [filter, setFilter] = useState<RunStatusFilter>('all')
    const [isCompareMode, setIsCompareMode] = useState(false)
    const [compareIds, setCompareIds] = useState<string[]>([])
    const [reviewRunId, setReviewRunId] = useState<string | null>(null)
    const [reviewTab, setReviewTab] = useState<ProposalReviewTab>('calendar')
    const [detailRunId, setDetailRunId] = useState<string | null>(null)

    const { data: runsData, isLoading } = useQuery({
        queryKey: ['schedule-runs', 'queue'],
        queryFn: () => getScheduleRuns(1, 20),
        refetchInterval: (query) => {
            const list = query.state.data?.data ?? []
            const hasActive = list.some(
                (r) => r.status === 'pending' || r.status === 'running'
            )
            return hasActive ? 3000 : false
        },
        refetchIntervalInBackground: false,
    })

    const runs = useMemo(() => runsData?.data ?? [], [runsData?.data])

    const counts = useMemo(() => {
        const c = { running: 0, ready: 0, applied: 0, failed: 0 }
        for (const r of runs) {
            c[getRunStatusInfo(r).bucket] += 1
        }
        return c
    }, [runs])

    const filteredRuns = useMemo(() => {
        if (filter === 'all') return runs
        return runs.filter((r) => getRunStatusInfo(r).bucket === filter)
    }, [runs, filter])

    const comparableCount = counts.ready + counts.applied

    const toggleCompareSelection = (runId: string) => {
        setCompareIds((prev) => {
            if (prev.includes(runId)) {
                return prev.filter((id) => id !== runId)
            }
            if (prev.length >= 2) return prev
            const next = [...prev, runId]
            if (next.length === 2) {
                window.setTimeout(() => {
                    setReviewTab('compare')
                    setReviewRunId(next[0])
                    setIsCompareMode(false)
                }, 0)
            }
            return next
        })
    }

    return (
        <div className={s.pageShell}>
            {/* Header */}
            <header className={s.pageHeader}>
                <div className={s.headerLeft}>
                    {onBackToSchedule && (
                        <button
                            type="button"
                            className={s.backLink}
                            onClick={onBackToSchedule}
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <path d="M15 18l-6-6 6-6" />
                            </svg>
                            Thời khóa biểu
                        </button>
                    )}
                    <h1 className={s.pageTitle}>Xếp lịch tự động</h1>
                </div>

                <ButtonPrimary onClick={onCreateNew}>
                    <span className={s.btnContent}>
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            aria-hidden="true"
                        >
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                        Tạo lần chạy mới
                    </span>
                </ButtonPrimary>
            </header>

            {/* 4 opaque inset stat cards */}
            <div className={s.statsGrid}>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Đang chạy</span>
                    <span className={`${s.statValue} ${s.statValueBrand}`}>
                        {counts.running}
                    </span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Chờ duyệt</span>
                    <span className={s.statValue}>{counts.ready}</span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Đã áp dụng</span>
                    <span className={s.statValue}>{counts.applied}</span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Không thành công</span>
                    <span
                        className={`${s.statValue} ${counts.failed > 0 ? s.statValueDanger : ''}`}
                    >
                        {counts.failed}
                    </span>
                </div>
            </div>

            {/* Single glass pane wrapping toolbar + opaque inset list */}
            <section className={s.glassPane} aria-label="Hàng đợi lần chạy">
                <div className={s.toolbar}>
                    <SegmentedControl
                        mode={cardMode}
                        variant="glass"
                        size="sm"
                        value={filter}
                        onChange={(val) => setFilter(val as RunStatusFilter)}
                        items={[
                            { label: `Tất cả (${runs.length})`, value: 'all' },
                            { label: 'Đang chạy', value: 'running' },
                            { label: 'Chờ duyệt', value: 'ready' },
                            { label: 'Đã áp dụng', value: 'applied' },
                            { label: 'Không thành công', value: 'failed' },
                        ]}
                    />

                    <div className={s.toolbarActions}>
                        {!isCompareMode && (
                            <StyledTooltip
                                content="Cần ít nhất 2 lần chạy hoàn tất để so sánh"
                                disabled={comparableCount >= 2}
                            >
                                <span>
                                    <ButtonPrimary
                                        size="sm"
                                        variant="outline"
                                        disabled={comparableCount < 2}
                                        onClick={() => {
                                            setCompareIds([])
                                            setIsCompareMode(true)
                                        }}
                                    >
                                        So sánh phương án
                                    </ButtonPrimary>
                                </span>
                            </StyledTooltip>
                        )}
                        <ButtonGhost
                            onClick={() =>
                                queryClient.invalidateQueries({
                                    queryKey: ['schedule-runs'],
                                })
                            }
                        >
                            Làm mới
                        </ButtonGhost>
                    </div>
                </div>

                {isCompareMode && (
                    <div className={s.compareBanner} role="status">
                        <div className={s.compareBannerLeft}>
                            <span className={s.compareBannerTitle}>
                                Chọn 2 phương án đã hoàn tất để so sánh
                            </span>
                            <span className={s.compareCountPill}>
                                {compareIds.length} / 2 đã chọn
                            </span>
                        </div>
                        <ButtonGhost
                            onClick={() => {
                                setIsCompareMode(false)
                                setCompareIds([])
                            }}
                        >
                            Hủy
                        </ButtonGhost>
                    </div>
                )}

                <div className={s.listSurface}>
                    {isLoading ? (
                        <div className={s.emptyState}>
                            <span
                                className={s.miniSpinner}
                                aria-hidden="true"
                            />
                            <p className={s.emptyDesc}>
                                Đang tải danh sách các lần chạy...
                            </p>
                        </div>
                    ) : filteredRuns.length === 0 ? (
                        <div className={s.emptyState}>
                            <svg
                                width="38"
                                height="38"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                aria-hidden="true"
                            >
                                <rect
                                    x="3"
                                    y="4"
                                    width="18"
                                    height="16"
                                    rx="3"
                                />
                                <path d="M8 9h8M8 13h5" />
                            </svg>
                            <p className={s.emptyTitle}>
                                {runs.length === 0
                                    ? 'Chưa có lần chạy xếp lịch nào'
                                    : 'Không có lần chạy nào khớp bộ lọc'}
                            </p>
                            <p className={s.emptyDesc}>
                                {runs.length === 0
                                    ? 'Khởi tạo một lần chạy mới để hệ thống tự động tìm phương án lịch học tối ưu.'
                                    : 'Hãy thử chọn trạng thái khác để xem toàn bộ lịch sử.'}
                            </p>
                            {runs.length === 0 && (
                                <ButtonPrimary onClick={onCreateNew}>
                                    Tạo lần chạy đầu tiên
                                </ButtonPrimary>
                            )}
                        </div>
                    ) : (
                        <div className={s.listScrollInner}>
                            <div
                                className={`${s.listHeader} ${isCompareMode ? s.listHeaderCompare : ''}`}
                            >
                                {isCompareMode && (
                                    <span
                                        style={{ textAlign: 'center' }}
                                        aria-hidden="true"
                                    >
                                        Chọn
                                    </span>
                                )}
                                <span>Trạng thái</span>
                                <span>Phương án</span>
                                <span>Kỳ lập lịch</span>
                                <span>Thời điểm</span>
                                <span>Xử lý</span>
                                <span>Xung đột</span>
                                <span>Dùng phòng</span>
                                <span className={s.actionHeader}>Thao tác</span>
                            </div>

                            {filteredRuns.map((run) => {
                                const info = getRunStatusInfo(run)
                                const isRunning = info.tone === 'running'
                                const isApplied = info.tone === 'applied'
                                const isFailed = info.bucket === 'failed'
                                const isComparable = !isRunning && !isFailed
                                const isChecked = compareIds.includes(
                                    run.run_id
                                )
                                const isHighlighted =
                                    Boolean(highlightRunId) &&
                                    run.run_id === highlightRunId
                                const shortId = run.run_id.slice(-6)
                                const conflicts = run.hard_violations

                                return (
                                    <div
                                        key={run.run_id}
                                        className={`${s.runRow} ${isCompareMode ? s.runRowCompare : s.runRowClickable} ${isCompareMode && !isComparable ? s.runRowDisabled : ''} ${isCompareMode && isComparable ? s.runRowSelectable : ''} ${isChecked && isCompareMode ? s.runRowSelected : ''} ${isHighlighted ? s.runRowHighlight : ''}`}
                                        tabIndex={
                                            isCompareMode && !isComparable
                                                ? -1
                                                : 0
                                        }
                                        role="button"
                                        aria-label={
                                            isCompareMode
                                                ? `Chọn so sánh lần chạy #${shortId}`
                                                : `Xem chi tiết tham số lần chạy #${shortId}`
                                        }
                                        onClick={() => {
                                            if (isCompareMode) {
                                                if (isComparable) {
                                                    toggleCompareSelection(
                                                        run.run_id
                                                    )
                                                }
                                                return
                                            }
                                            setDetailRunId(run.run_id)
                                        }}
                                        onKeyDown={(e) => {
                                            if (
                                                e.key !== 'Enter' &&
                                                e.key !== ' '
                                            ) {
                                                return
                                            }
                                            e.preventDefault()
                                            if (isCompareMode) {
                                                if (isComparable) {
                                                    toggleCompareSelection(
                                                        run.run_id
                                                    )
                                                }
                                                return
                                            }
                                            setDetailRunId(run.run_id)
                                        }}
                                    >
                                        {isCompareMode && (
                                            <div
                                                className={s.checkCell}
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    disabled={!isComparable}
                                                    aria-label={`Chọn so sánh ${run.run_id}`}
                                                    onChange={() =>
                                                        toggleCompareSelection(
                                                            run.run_id
                                                        )
                                                    }
                                                />
                                            </div>
                                        )}

                                        <div className={s.statusCell}>
                                            <StyledTooltip
                                                content={
                                                    run.error_message || ''
                                                }
                                                disabled={
                                                    !isFailed ||
                                                    !run.error_message
                                                }
                                            >
                                                <span
                                                    className={`${s.statusBadge} ${
                                                        info.tone === 'applied'
                                                            ? s.statusApplied
                                                            : info.tone ===
                                                                'danger'
                                                              ? s.statusDanger
                                                              : ''
                                                    }`}
                                                >
                                                    {isRunning ? (
                                                        <span
                                                            className={
                                                                s.miniSpinner
                                                            }
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <span
                                                            className={
                                                                s.statusDot
                                                            }
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    {info.label}
                                                </span>
                                            </StyledTooltip>
                                        </div>

                                        <div className={s.algoCell}>
                                            <span className={s.algoTitleRow}>
                                                <span className={s.algoName}>
                                                    {ALGO_SHORT_LABEL[
                                                        run.algorithm_type ?? ''
                                                    ] ||
                                                        run.algorithm_type ||
                                                        'Thuật toán'}
                                                </span>
                                                {isHighlighted && (
                                                    <span className={s.newChip}>
                                                        Mới
                                                    </span>
                                                )}
                                            </span>
                                            <span className={s.shortId}>
                                                #{shortId}
                                            </span>
                                        </div>

                                        <div className={s.mobileMeta}>
                                            <span className={s.cellMuted}>
                                                {formatShortTerm(
                                                    run.start_date,
                                                    run.end_date
                                                )}
                                            </span>
                                            <span className={s.cellMuted}>
                                                {formatRelative(run.created_at)}
                                            </span>
                                            <span className={s.cellNum}>
                                                {run.runtime != null
                                                    ? `${run.runtime.toFixed(1)}s`
                                                    : '—'}
                                            </span>
                                            <span
                                                className={`${s.cellNum} ${(conflicts ?? 0) > 0 ? s.cellDanger : ''}`}
                                            >
                                                {conflicts ?? '—'}
                                            </span>
                                            <span className={s.cellNum}>
                                                {run.room_metrics?.u_room !=
                                                null
                                                    ? `${(run.room_metrics.u_room * 100).toFixed(1)}%`
                                                    : '—'}
                                            </span>
                                        </div>

                                        <div
                                            className={s.actionCell}
                                            onClick={(e) => e.stopPropagation()}
                                            onKeyDown={(e) =>
                                                e.stopPropagation()
                                            }
                                        >
                                            {isApplied ? (
                                                <ButtonGhost
                                                    onClick={() => {
                                                        setReviewTab('calendar')
                                                        setReviewRunId(
                                                            run.run_id
                                                        )
                                                    }}
                                                >
                                                    Xem lại
                                                </ButtonGhost>
                                            ) : isFailed ? (
                                                <ButtonPrimary
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        onRetryRun
                                                            ? onRetryRun(
                                                                  run.run_id
                                                              )
                                                            : onCreateNew()
                                                    }
                                                >
                                                    Chạy lại
                                                </ButtonPrimary>
                                            ) : (
                                                <ButtonPrimary
                                                    size="sm"
                                                    disabled={isRunning}
                                                    onClick={() => {
                                                        setReviewTab('calendar')
                                                        setReviewRunId(
                                                            run.run_id
                                                        )
                                                    }}
                                                >
                                                    {isRunning
                                                        ? 'Đang xử lý'
                                                        : 'Xem & Duyệt'}
                                                </ButtonPrimary>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </section>

            <ScheduleRunParamsModal
                isOpen={Boolean(detailRunId)}
                runId={detailRunId}
                onClose={() => setDetailRunId(null)}
                onOpenReview={(id) => {
                    setDetailRunId(null)
                    setReviewTab('calendar')
                    setReviewRunId(id)
                }}
                onRetryRun={
                    onRetryRun
                        ? (id) => {
                              setDetailRunId(null)
                              onRetryRun(id)
                          }
                        : undefined
                }
            />

            <ProposalReviewModal
                isOpen={Boolean(reviewRunId)}
                onClose={() => setReviewRunId(null)}
                runId={reviewRunId}
                initialTab={reviewTab}
                savedRunIds={compareIds}
                onSelectRunId={(id) => {
                    setReviewTab('calendar')
                    setReviewRunId(id)
                }}
                onRemoveSavedRun={(id) =>
                    setCompareIds((prev) => prev.filter((item) => item !== id))
                }
                onClearSavedRuns={() => setCompareIds([])}
                onBackToAlgorithmSelect={() => {
                    setReviewRunId(null)
                    onCreateNew()
                }}
                onAppliedSuccess={() => {
                    queryClient.invalidateQueries({
                        queryKey: ['schedule-runs'],
                    })
                    onAppliedSuccess?.()
                }}
            />
        </div>
    )
}
