import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getScheduleRunDetail } from '@/lib/ga-schedule'
import { listClasses } from '@/lib/classes'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { ALGO_SHORT_LABEL, getRunStatusInfo } from './scheduleColors'
import s from './ScheduleRunParamsModal.module.css'

const DAY_LABEL: Record<string, string> = {
    monday: 'Thứ 2',
    tuesday: 'Thứ 3',
    wednesday: 'Thứ 4',
    thursday: 'Thứ 5',
    friday: 'Thứ 6',
    saturday: 'Thứ 7',
    sunday: 'Chủ nhật',
}

const PERIOD_LABEL: Record<string, string> = {
    morning: 'Buổi sáng',
    afternoon: 'Buổi chiều',
    evening: 'Buổi tối',
}

function formatDateVi(iso?: string | null): string {
    if (!iso) return '—'
    const parts = iso.slice(0, 10).split('-')
    if (parts.length !== 3) return iso
    return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function formatDateTimeVi(iso?: string | null): string {
    if (!iso) return '—'
    const dt = new Date(iso)
    if (Number.isNaN(dt.getTime())) return iso
    return dt.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function formatNum(value: unknown, suffix = ''): string {
    if (value == null || value === '') return '—'
    const n = Number(value)
    if (!Number.isFinite(n)) return String(value)
    return `${n}${suffix}`
}

export interface ScheduleRunParamsModalProps {
    isOpen: boolean
    runId: string | null
    onClose: () => void
    onOpenReview?: (runId: string) => void
    onRetryRun?: (runId: string) => void
    onReuseRun?: (runId: string) => void
}

interface RawClassPref {
    class_id: string
    preferred_time_period: string
}

interface RawClassUnavail {
    class_id: string
    day: string
    slots?: number[] | null
    start_time?: string | null
    end_time?: string | null
}

interface RawScheduleConfigSnap {
    version?: number
    open_time?: string
    close_time?: string
    grid_step_minutes?: number
    break_windows?: Array<{ start: string; end: string; label?: string }>
    slot_template?: Array<{ slot_number: number }>
}

export default function ScheduleRunParamsModal({
    isOpen,
    runId,
    onClose,
    onOpenReview,
    onRetryRun,
    onReuseRun,
}: ScheduleRunParamsModalProps) {
    useEffect(() => {
        if (!isOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [isOpen, onClose])

    const {
        data: detail,
        isLoading,
        isError,
    } = useQuery({
        queryKey: ['schedule-runs', 'detail', runId],
        queryFn: () => getScheduleRunDetail(runId!),
        enabled: isOpen && Boolean(runId),
        staleTime: 30_000,
    })

    const { data: classesData } = useQuery({
        queryKey: ['classes', 'run-params-lookup'],
        queryFn: () => listClasses({ limit: 200 }),
        enabled: isOpen && Boolean(runId),
        staleTime: 5 * 60_000,
    })

    const classNameMap = useMemo(() => {
        const map = new Map<string, string>()
        for (const c of classesData?.items ?? []) {
            map.set(c.id, c.name)
        }
        return map
    }, [classesData?.items])

    if (!isOpen || !runId) return null

    const cfg = (detail?.config ?? {}) as Record<string, unknown>
    const statusInfo = detail ? getRunStatusInfo(detail) : null
    const canReview =
        Boolean(detail) &&
        (statusInfo?.bucket === 'ready' ||
            statusInfo?.bucket === 'applied' ||
            statusInfo?.bucket === 'superseded')
    const isOverlapOrApplied =
        statusInfo?.bucket === 'applied' || statusInfo?.bucket === 'superseded'
    const shortId = runId.slice(-6)
    const schedulingMode =
        cfg.scheduling_mode === 'flexible' ? 'Linh hoạt' : 'Ca cố định'
    const algoKey = detail?.algorithm_type ?? (cfg.algorithm_type as string)
    const algoLabel = ALGO_SHORT_LABEL[algoKey ?? ''] || algoKey || 'Thuật toán'
    const isGAOrHybrid = algoKey !== 'CP_SAT'

    const scheduleCfgSnap = (cfg.schedule_config ??
        null) as RawScheduleConfigSnap | null
    const classPrefs = Array.isArray(cfg.class_preferences)
        ? (cfg.class_preferences as RawClassPref[])
        : []
    const classUnavails = Array.isArray(cfg.class_unavailabilities)
        ? (cfg.class_unavailabilities as RawClassUnavail[])
        : []
    const selectedClassIds = Array.isArray(detail?.class_ids)
        ? detail.class_ids
        : []

    const weightRows = [
        { label: 'Hạn chế dạy liên tiếp', value: cfg.w_consec },
        { label: 'Xếp lịch gọn theo ngày', value: cfg.w_compact },
        { label: 'Ưu tiên buổi học', value: cfg.w_pref },
        { label: 'Tối ưu sức chứa phòng', value: cfg.w_cap },
        { label: 'Ổn định so với lịch cũ', value: cfg.w_stab },
        { label: 'Cân bằng tải giáo viên', value: cfg.w_load },
    ]

    const breakText =
        scheduleCfgSnap?.break_windows &&
        scheduleCfgSnap.break_windows.length > 0
            ? scheduleCfgSnap.break_windows
                  .map((b) => `${b.start}–${b.end}`)
                  .join(', ')
            : 'Không có'

    return (
        <div className={s.overlay} onClick={onClose}>
            <div
                className={s.modal}
                role="dialog"
                aria-modal="true"
                aria-labelledby="run-params-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={s.header}>
                    <div className={s.titleGroup}>
                        <h2 id="run-params-modal-title" className={s.title}>
                            Chi tiết tham số lần chạy
                        </h2>
                        <span className={s.idPill}>#{shortId}</span>
                        {statusInfo && (
                            <span
                                className={`${s.statusBadge} ${
                                    statusInfo.tone === 'applied'
                                        ? s.statusApplied
                                        : statusInfo.tone === 'danger'
                                          ? s.statusDanger
                                          : ''
                                }`}
                            >
                                <span
                                    className={s.statusDot}
                                    aria-hidden="true"
                                />
                                {statusInfo.label}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        className={s.closeBtn}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        &times;
                    </button>
                </div>

                <div className={s.body}>
                    {isLoading ? (
                        <div className={s.loadingBox}>
                            Đang tải thông tin tham số lần chạy...
                        </div>
                    ) : isError || !detail ? (
                        <div className={s.errorBox}>
                            Không thể tải chi tiết lần chạy này. Vui lòng thử
                            lại.
                        </div>
                    ) : (
                        <>
                            {detail.error_message && (
                                <div className={s.errorBanner} role="alert">
                                    {detail.error_message}
                                </div>
                            )}

                            {/* 1. Tổng quan */}
                            <section className={s.section}>
                                <h3 className={s.sectionTitle}>
                                    Tổng quan lần chạy
                                </h3>
                                <div className={s.kvGrid}>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Phương án
                                        </span>
                                        <span className={s.kvValue}>
                                            {algoLabel}
                                        </span>
                                    </div>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Chế độ khung giờ
                                        </span>
                                        <span className={s.kvValue}>
                                            {schedulingMode}
                                        </span>
                                    </div>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Kỳ lập lịch
                                        </span>
                                        <span className={s.kvValue}>
                                            {formatDateVi(detail.start_date)} –{' '}
                                            {formatDateVi(detail.end_date)}
                                        </span>
                                    </div>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Thời gian xử lý
                                        </span>
                                        <span className={s.kvValue}>
                                            {detail.runtime != null
                                                ? `${detail.runtime.toFixed(2)}s`
                                                : '—'}
                                        </span>
                                        {(detail.runtime_ga != null ||
                                            detail.runtime_cpsat != null) && (
                                            <span className={s.kvSub}>
                                                GA:{' '}
                                                {detail.runtime_ga != null
                                                    ? `${detail.runtime_ga.toFixed(1)}s`
                                                    : '—'}{' '}
                                                · CP-SAT:{' '}
                                                {detail.runtime_cpsat != null
                                                    ? `${detail.runtime_cpsat.toFixed(1)}s`
                                                    : '—'}
                                            </span>
                                        )}
                                    </div>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Tổng buổi / Xung đột
                                        </span>
                                        <span className={s.kvValue}>
                                            {detail.total_sessions ?? '—'} buổi
                                            · {detail.hard_violations ?? '—'}{' '}
                                            xung đột
                                        </span>
                                    </div>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Thời điểm tạo
                                        </span>
                                        <span className={s.kvValue}>
                                            {formatDateTimeVi(
                                                detail.created_at
                                            )}
                                        </span>
                                        {detail.completed_at && (
                                            <span className={s.kvSub}>
                                                Xong:{' '}
                                                {formatDateTimeVi(
                                                    detail.completed_at
                                                )}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </section>

                            {/* 2. Phạm vi lớp học */}
                            <section className={s.section}>
                                <div className={s.sectionHeader}>
                                    <h3 className={s.sectionTitle}>
                                        Phạm vi lớp học
                                    </h3>
                                    <span className={s.sectionMeta}>
                                        {selectedClassIds.length === 0
                                            ? 'Tất cả lớp khả dụng'
                                            : `${selectedClassIds.length} lớp được chọn`}
                                    </span>
                                </div>
                                {selectedClassIds.length === 0 ? (
                                    <p className={s.emptyNote}>
                                        Chạy trên toàn bộ các lớp đủ điều kiện
                                        tại thời điểm khởi tạo.
                                    </p>
                                ) : (
                                    <div className={s.chipList}>
                                        {selectedClassIds.map((cid) => (
                                            <span key={cid} className={s.chip}>
                                                {classNameMap.get(cid) ??
                                                    `Lớp #${cid.slice(-6)}`}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </section>

                            {/* 3. Snapshot cấu hình khung giờ */}
                            {scheduleCfgSnap && (
                                <section className={s.section}>
                                    <div className={s.sectionHeader}>
                                        <h3 className={s.sectionTitle}>
                                            Khung giờ áp dụng lúc chạy
                                        </h3>
                                        {scheduleCfgSnap.version != null && (
                                            <span className={s.sectionMeta}>
                                                Phiên bản v
                                                {scheduleCfgSnap.version}
                                            </span>
                                        )}
                                    </div>
                                    <div className={s.kvGrid}>
                                        <div className={s.kvItem}>
                                            <span className={s.kvLabel}>
                                                Giờ mở – đóng cửa
                                            </span>
                                            <span className={s.kvValue}>
                                                {scheduleCfgSnap.open_time ??
                                                    '—'}{' '}
                                                –{' '}
                                                {scheduleCfgSnap.close_time ??
                                                    '—'}
                                            </span>
                                        </div>
                                        <div className={s.kvItem}>
                                            <span className={s.kvLabel}>
                                                Bước lưới / Số ca mẫu
                                            </span>
                                            <span className={s.kvValue}>
                                                {formatNum(
                                                    scheduleCfgSnap.grid_step_minutes,
                                                    ' phút'
                                                )}{' '}
                                                ·{' '}
                                                {scheduleCfgSnap.slot_template
                                                    ?.length ?? '—'}{' '}
                                                ca
                                            </span>
                                        </div>
                                        <div className={s.kvItem}>
                                            <span className={s.kvLabel}>
                                                Khoảng nghỉ cố định
                                            </span>
                                            <span className={s.kvValue}>
                                                {breakText}
                                            </span>
                                        </div>
                                    </div>
                                </section>
                            )}

                            {/* 4. Trọng số ưu tiên tối ưu */}
                            <section className={s.section}>
                                <h3 className={s.sectionTitle}>
                                    Trọng số ưu tiên tối ưu
                                </h3>
                                <div className={s.kvGrid}>
                                    {weightRows.map((row) => (
                                        <div
                                            key={row.label}
                                            className={s.kvItem}
                                        >
                                            <span className={s.kvLabel}>
                                                {row.label}
                                            </span>
                                            <span className={s.kvValue}>
                                                {formatNum(row.value)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            {/* 5. Thông số bộ giải */}
                            <section className={s.section}>
                                <h3 className={s.sectionTitle}>
                                    Thông số bộ giải
                                </h3>
                                <div className={s.kvGrid}>
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Giới hạn thời gian
                                        </span>
                                        <span className={s.kvValue}>
                                            {formatNum(
                                                cfg.time_limit_seconds,
                                                ' giây'
                                            )}
                                        </span>
                                    </div>
                                    {isGAOrHybrid && (
                                        <>
                                            <div className={s.kvItem}>
                                                <span className={s.kvLabel}>
                                                    Kích thước quần thể
                                                </span>
                                                <span className={s.kvValue}>
                                                    {formatNum(
                                                        cfg.population_size
                                                    )}
                                                </span>
                                            </div>
                                            <div className={s.kvItem}>
                                                <span className={s.kvLabel}>
                                                    Số thế hệ (đã chạy / tối đa)
                                                </span>
                                                <span className={s.kvValue}>
                                                    {detail.generations_run ??
                                                        '—'}{' '}
                                                    /{' '}
                                                    {formatNum(cfg.generations)}
                                                </span>
                                            </div>
                                            <div className={s.kvItem}>
                                                <span className={s.kvLabel}>
                                                    Lai ghép / Đột biến
                                                </span>
                                                <span className={s.kvValue}>
                                                    {formatNum(
                                                        cfg.crossover_rate
                                                    )}{' '}
                                                    /{' '}
                                                    {formatNum(
                                                        cfg.mutation_rate
                                                    )}
                                                </span>
                                            </div>
                                        </>
                                    )}
                                    <div className={s.kvItem}>
                                        <span className={s.kvLabel}>
                                            Số luồng / Seed
                                        </span>
                                        <span className={s.kvValue}>
                                            {formatNum(cfg.num_search_workers)}{' '}
                                            / {formatNum(cfg.solver_seed)}
                                        </span>
                                    </div>
                                    {(detail.cpsat_call_count ?? 0) > 0 && (
                                        <div className={s.kvItem}>
                                            <span className={s.kvLabel}>
                                                Lượt tinh chỉnh cục bộ
                                            </span>
                                            <span className={s.kvValue}>
                                                {detail.cpsat_call_count}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* 6. Ràng buộc bổ sung */}
                            <section className={s.section}>
                                <div className={s.sectionHeader}>
                                    <h3 className={s.sectionTitle}>
                                        Ràng buộc bổ sung đã áp dụng
                                    </h3>
                                    <span className={s.sectionMeta}>
                                        {classPrefs.length +
                                            classUnavails.length}{' '}
                                        mục
                                    </span>
                                </div>
                                {classPrefs.length === 0 &&
                                classUnavails.length === 0 ? (
                                    <p className={s.emptyNote}>
                                        Không có ràng buộc bổ sung riêng.
                                    </p>
                                ) : (
                                    <div className={s.constraintList}>
                                        {classPrefs.map((pref, i) => (
                                            <div
                                                key={`pref-${pref.class_id}-${i}`}
                                                className={s.constraintRow}
                                            >
                                                <div
                                                    className={s.constraintLeft}
                                                >
                                                    <span
                                                        className={
                                                            s.constraintBadgePref
                                                        }
                                                    >
                                                        Ưu tiên
                                                    </span>
                                                    <span
                                                        className={
                                                            s.constraintClass
                                                        }
                                                    >
                                                        {classNameMap.get(
                                                            pref.class_id
                                                        ) ??
                                                            `Lớp #${pref.class_id.slice(-6)}`}
                                                    </span>
                                                </div>
                                                <span
                                                    className={
                                                        s.constraintDetail
                                                    }
                                                >
                                                    {PERIOD_LABEL[
                                                        pref
                                                            .preferred_time_period
                                                    ] ??
                                                        pref.preferred_time_period}
                                                </span>
                                            </div>
                                        ))}
                                        {classUnavails.map((u, i) => {
                                            const dayTxt =
                                                DAY_LABEL[
                                                    u.day.toLowerCase()
                                                ] ?? u.day
                                            const timeTxt =
                                                u.start_time && u.end_time
                                                    ? `${u.start_time.slice(0, 5)}–${u.end_time.slice(0, 5)}`
                                                    : u.slots &&
                                                        u.slots.length > 0
                                                      ? `Ca ${u.slots.join(', ')}`
                                                      : 'Cả ngày'
                                            return (
                                                <div
                                                    key={`unav-${u.class_id}-${u.day}-${i}`}
                                                    className={s.constraintRow}
                                                >
                                                    <div
                                                        className={
                                                            s.constraintLeft
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                s.constraintBadgeAvoid
                                                            }
                                                        >
                                                            Tránh giờ
                                                        </span>
                                                        <span
                                                            className={
                                                                s.constraintClass
                                                            }
                                                        >
                                                            {classNameMap.get(
                                                                u.class_id
                                                            ) ??
                                                                `Lớp #${u.class_id.slice(-6)}`}
                                                        </span>
                                                    </div>
                                                    <span
                                                        className={
                                                            s.constraintDetail
                                                        }
                                                    >
                                                        {dayTxt} · {timeTxt}
                                                    </span>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </div>

                <div className={s.footer}>
                    {isOverlapOrApplied && onReuseRun && detail && (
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
                    {!isOverlapOrApplied && onRetryRun && detail && (
                        <ButtonPrimary
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                onClose()
                                onRetryRun(runId)
                            }}
                        >
                            Chạy lại với tham số này
                        </ButtonPrimary>
                    )}
                    {onOpenReview && canReview && (
                        <ButtonPrimary
                            size="sm"
                            onClick={() => {
                                onClose()
                                onOpenReview(runId)
                            }}
                        >
                            {isOverlapOrApplied
                                ? 'Xem lại lịch'
                                : 'Xem & Duyệt'}
                        </ButtonPrimary>
                    )}
                    <ButtonGhost onClick={onClose}>Đóng</ButtonGhost>
                </div>
            </div>
        </div>
    )
}
