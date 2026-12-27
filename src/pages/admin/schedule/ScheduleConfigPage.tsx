import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { useDialog } from '@/hooks/useDialog'
import {
    useScheduleConfig,
    useScheduleConfigHistory,
    useUpdateScheduleConfig,
} from '@/hooks/useScheduleConfig'
import {
    PRESET_5_SLOTS_120M,
    PRESET_6_SLOTS_90M,
    computeNextBreakProposal,
    computeNextSlotProposal,
    formatMinutes,
    parseHHMM,
    slotDurationMinutes,
    toConfigDraft,
    validateScheduleConfigDraft,
    type BreakWindowItem,
    type GridStepMinutes,
    type PeriodDefinition,
    type ScheduleConfigHistoryItem,
    type ScheduleOperatingConfigUpdate,
    type SlotTemplateItem,
} from '@/lib/scheduleConfig'
import s from './ScheduleConfigPage.module.css'

function clonePreset(
    preset: ScheduleOperatingConfigUpdate
): ScheduleOperatingConfigUpdate {
    return {
        open_time: preset.open_time,
        close_time: preset.close_time,
        grid_step_minutes: preset.grid_step_minutes,
        break_windows: preset.break_windows.map((b) => ({ ...b })),
        periods: preset.periods.map((p) => ({ ...p })),
        slot_template: preset.slot_template.map((slot) => ({ ...slot })),
    }
}

function formatDateTimeVi(iso: string): string {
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

function BackArrowIcon() {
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

function ClockIcon() {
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
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </svg>
    )
}

function PlusIcon() {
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
            <path d="M12 5v14" />
            <path d="M5 12h14" />
        </svg>
    )
}

function TrashIcon() {
    return (
        <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
        </svg>
    )
}

function CloseIcon() {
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
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </svg>
    )
}

function getSlotPeriodClass(period: string): string {
    if (period === 'morning') return s.slotMorning
    if (period === 'evening') return s.slotEvening
    return s.slotAfternoon
}

export default function ScheduleConfigPage() {
    const navigate = useNavigate()
    const { confirm } = useDialog()
    const { config, isLoading, isError, refetch } = useScheduleConfig()
    const updateMutation = useUpdateScheduleConfig()

    const [draft, setDraft] = useState<ScheduleOperatingConfigUpdate>(() =>
        toConfigDraft(config)
    )
    const [isDirty, setIsDirty] = useState(false)
    const [hasAttemptedSave, setHasAttemptedSave] = useState(false)
    const [highlightedSlotIdx, setHighlightedSlotIdx] = useState<number | null>(
        null
    )
    const [historyOpen, setHistoryOpen] = useState(false)
    const [banner, setBanner] = useState<{
        type: 'success' | 'error'
        message: string
    } | null>(null)

    const historyQuery = useScheduleConfigHistory(historyOpen, 20)
    const errorSummaryRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        if (!isDirty) {
            setDraft(toConfigDraft(config))
        }
    }, [config, isDirty])

    useEffect(() => {
        if (!historyOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setHistoryOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [historyOpen])

    const validationErrors = useMemo(
        () => validateScheduleConfigDraft(draft),
        [draft]
    )

    const errorByFieldId = useMemo(() => {
        const map = new Map<string, string[]>()
        for (const err of validationErrors) {
            const list = map.get(err.fieldId) ?? []
            list.push(err.message)
            map.set(err.fieldId, list)
        }
        return map
    }, [validationErrors])

    const nextSlotProposal = useMemo(
        () => computeNextSlotProposal(draft),
        [draft]
    )

    const nextBreakProposal = useMemo(
        () => computeNextBreakProposal(draft),
        [draft]
    )

    const updateDraft = (
        updater: (
            prev: ScheduleOperatingConfigUpdate
        ) => ScheduleOperatingConfigUpdate
    ) => {
        setDraft((prev) => updater(prev))
        setIsDirty(true)
        setBanner(null)
    }

    const focusField = (fieldId: string) => {
        const el = document.getElementById(fieldId)
        if (!el) return
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const matchSlot = fieldId.match(/^slot-(\d+)$/)
        if (matchSlot) {
            setHighlightedSlotIdx(Number(matchSlot[1]))
            window.setTimeout(() => setHighlightedSlotIdx(null), 1800)
        }
        const focusable = el.querySelector<HTMLElement>('input, select, button')
        focusable?.focus({ preventScroll: true })
    }

    const handleResetDefault = () => {
        updateDraft(() => clonePreset(PRESET_6_SLOTS_90M))
        setHasAttemptedSave(false)
    }

    const handleApplyPreset = (preset: ScheduleOperatingConfigUpdate) => {
        updateDraft(() => clonePreset(preset))
        setHasAttemptedSave(false)
    }

    const handleRestoreHistoryItem = (item: ScheduleConfigHistoryItem) => {
        setDraft(toConfigDraft(item.config))
        setIsDirty(true)
        setHasAttemptedSave(false)
        setHistoryOpen(false)
        setBanner({
            type: 'success',
            message: `Đã nạp phiên bản v${item.version} vào bản nháp. Kiểm tra lại và bấm "Lưu thay đổi" để áp dụng.`,
        })
    }

    const handleSave = async () => {
        setHasAttemptedSave(true)
        setBanner(null)

        if (validationErrors.length > 0) {
            requestAnimationFrame(() => errorSummaryRef.current?.focus())
            return
        }

        const accepted = await confirm({
            title: 'Lưu cấu hình khung giờ học?',
            message:
                'Cấu hình mới sẽ áp dụng cho các lần xếp lịch tiếp theo. Các buổi học đã tạo trước đó vẫn giữ nguyên giờ cũ. Bạn có muốn tiếp tục?',
            confirmText: 'Lưu cấu hình',
            cancelText: 'Hủy',
            type: 'confirm',
        })
        if (!accepted) return

        try {
            const updated = await updateMutation.mutateAsync(draft)
            setDraft(toConfigDraft(updated))
            setIsDirty(false)
            setHasAttemptedSave(false)
            setBanner({
                type: 'success',
                message: `Đã lưu cấu hình khung giờ học (Phiên bản v${updated.version}).`,
            })
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu cấu hình khung giờ học. Vui lòng thử lại.'
            setBanner({ type: 'error', message: msg })
        }
    }

    const handleUpdateBreak = (
        idx: number,
        patch: Partial<BreakWindowItem>
    ) => {
        updateDraft((prev) => ({
            ...prev,
            break_windows: prev.break_windows.map((b, i) =>
                i === idx ? { ...b, ...patch } : b
            ),
        }))
    }

    const handleAddBreak = () => {
        if (!nextBreakProposal) return
        updateDraft((prev) => ({
            ...prev,
            break_windows: [...prev.break_windows, nextBreakProposal],
        }))
    }

    const handleRemoveBreak = (idx: number) => {
        updateDraft((prev) => ({
            ...prev,
            break_windows: prev.break_windows.filter((_, i) => i !== idx),
        }))
    }

    const handleUpdatePeriod = (
        idx: number,
        patch: Partial<PeriodDefinition>
    ) => {
        updateDraft((prev) => ({
            ...prev,
            periods: prev.periods.map((p, i) =>
                i === idx ? { ...p, ...patch } : p
            ),
        }))
    }

    const handleUpdateSlot = (
        idx: number,
        patch: Partial<SlotTemplateItem>
    ) => {
        updateDraft((prev) => ({
            ...prev,
            slot_template: prev.slot_template.map((item, i) =>
                i === idx ? { ...item, ...patch } : item
            ),
        }))
    }

    const handleAddSlot = () => {
        if (!nextSlotProposal) return
        updateDraft((prev) => ({
            ...prev,
            slot_template: [...prev.slot_template, nextSlotProposal],
        }))
    }

    const handleRemoveSlot = (idx: number) => {
        updateDraft((prev) => ({
            ...prev,
            slot_template: prev.slot_template.filter((_, i) => i !== idx),
        }))
    }

    // Timeline geometry
    const openMin = parseHHMM(draft.open_time) ?? 8 * 60
    const closeMin = parseHHMM(draft.close_time) ?? 21 * 60 + 30
    const totalSpan = Math.max(60, closeMin - openMin)

    const axisTicks = useMemo(() => {
        const ticks: Array<{ label: string; pct: number }> = []
        const startHour = Math.ceil(openMin / 60)
        const endHour = Math.floor(closeMin / 60)
        ticks.push({ label: formatMinutes(openMin), pct: 0 })
        for (let h = startHour; h <= endHour; h += 2) {
            const mins = h * 60
            if (mins - openMin >= 45 && closeMin - mins >= 45) {
                ticks.push({
                    label: `${String(h).padStart(2, '0')}:00`,
                    pct: ((mins - openMin) / totalSpan) * 100,
                })
            }
        }
        ticks.push({ label: formatMinutes(closeMin), pct: 100 })
        return ticks
    }, [openMin, closeMin, totalSpan])

    if (isLoading && !isDirty) {
        return (
            <div className={s.pageShell}>
                <div className={s.glassCard}>
                    <div className={s.loadingState}>
                        Đang tải cấu hình khung giờ học...
                    </div>
                </div>
            </div>
        )
    }

    const addSlotDisabledReason =
        draft.slot_template.length >= 20
            ? 'Đã đạt tối đa 20 ca mẫu trong ngày.'
            : !nextSlotProposal
              ? 'Không còn khoảng trống ≥ 15 phút trong khung giờ mở cửa. Hãy mở rộng giờ đóng cửa hoặc rút ngắn ca hiện có.'
              : ''

    return (
        <div className={s.pageShell}>
            <header className={s.pageHeader}>
                <div className={s.headerLeft}>
                    <button
                        type="button"
                        className={s.backLink}
                        onClick={() => navigate('/admin/schedule')}
                    >
                        <BackArrowIcon />
                        <span>Quay lại Lịch học</span>
                    </button>
                    <div className={s.titleRow}>
                        <h1 className={s.pageTitle}>Khung giờ học</h1>
                        <StyledTooltip content="Xem lịch sử các phiên bản cấu hình và khôi phục về bản cũ">
                            <button
                                type="button"
                                className={s.versionBtn}
                                onClick={() => setHistoryOpen(true)}
                            >
                                <ClockIcon />
                                <span>Phiên bản v{config.version}</span>
                            </button>
                        </StyledTooltip>
                        {isDirty && (
                            <span className={s.dirtyPill}>Chưa lưu</span>
                        )}
                    </div>
                </div>

                <div className={s.headerActions}>
                    <ButtonPrimary
                        variant="outline"
                        type="button"
                        onClick={handleResetDefault}
                        disabled={updateMutation.isPending}
                    >
                        Khôi phục mặc định
                    </ButtonPrimary>
                    <ButtonPrimary
                        variant="solid"
                        type="button"
                        onClick={handleSave}
                        loading={updateMutation.isPending}
                        disabled={!isDirty || updateMutation.isPending}
                    >
                        Lưu thay đổi
                    </ButtonPrimary>
                </div>
            </header>

            {isError && (
                <div
                    className={`${s.statusBanner} ${s.statusError}`}
                    role="alert"
                >
                    <span>
                        Không tải được cấu hình từ máy chủ, đang hiển thị cấu
                        hình mặc định.
                    </span>
                    <button
                        type="button"
                        className={s.presetBtn}
                        onClick={() => void refetch()}
                    >
                        Thử lại
                    </button>
                </div>
            )}

            {banner && (
                <div
                    className={`${s.statusBanner} ${banner.type === 'success' ? s.statusSuccess : s.statusError}`}
                    role={banner.type === 'error' ? 'alert' : 'status'}
                >
                    <span>{banner.message}</span>
                    <button
                        type="button"
                        className={s.dismissBtn}
                        onClick={() => setBanner(null)}
                        aria-label="Đóng thông báo"
                    >
                        <CloseIcon />
                    </button>
                </div>
            )}

            {hasAttemptedSave && validationErrors.length > 0 && (
                <div
                    ref={errorSummaryRef}
                    className={s.errorSummary}
                    role="alert"
                    tabIndex={-1}
                    aria-labelledby="schedule-config-error-title"
                >
                    <h2
                        id="schedule-config-error-title"
                        className={s.errorSummaryTitle}
                    >
                        Cần chỉnh lại {validationErrors.length} mục trước khi
                        lưu
                    </h2>
                    <ul className={s.errorSummaryList}>
                        {validationErrors.map((err, i) => (
                            <li key={`${err.fieldId}-${i}`}>
                                <button
                                    type="button"
                                    className={s.errorSummaryLink}
                                    onClick={() => focusField(err.fieldId)}
                                >
                                    {err.message}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Live Timeline Preview */}
            <section className={s.glassCard} aria-label="Xem trước lịch ngày">
                <div className={s.cardHeader}>
                    <h2 className={s.cardTitle}>
                        Xem trước khung giờ trong ngày
                    </h2>
                    <span className={s.cardMeta}>
                        {draft.open_time} – {draft.close_time} ·{' '}
                        {draft.slot_template.length} ca mẫu · bước lưới{' '}
                        {draft.grid_step_minutes} phút
                    </span>
                </div>

                <div className={s.timelineWrap}>
                    <div className={s.timelineAxis}>
                        {axisTicks.map((tick, idx) => (
                            <span
                                key={`${tick.label}-${idx}`}
                                className={s.axisTick}
                                style={{ left: `${tick.pct}%` }}
                            >
                                {tick.label}
                            </span>
                        ))}
                    </div>

                    <div className={s.timelineTrack}>
                        {draft.break_windows.map((bw, idx) => {
                            const sMin = parseHHMM(bw.start)
                            const eMin = parseHHMM(bw.end)
                            if (
                                sMin === null ||
                                eMin === null ||
                                eMin <= sMin
                            ) {
                                return null
                            }
                            const left =
                                ((Math.max(sMin, openMin) - openMin) /
                                    totalSpan) *
                                100
                            const right =
                                ((Math.min(eMin, closeMin) - openMin) /
                                    totalSpan) *
                                100
                            if (right <= left) return null
                            return (
                                <StyledTooltip
                                    key={`bw-${idx}`}
                                    content={`${bw.label || 'Khoảng nghỉ'}: ${bw.start} – ${bw.end}`}
                                >
                                    <div
                                        className={s.timelineBreak}
                                        style={{
                                            left: `${left}%`,
                                            width: `${right - left}%`,
                                        }}
                                    >
                                        <span>{bw.label || 'Nghỉ'}</span>
                                    </div>
                                </StyledTooltip>
                            )
                        })}

                        {draft.slot_template.map((slot, idx) => {
                            const sMin = parseHHMM(slot.start_time)
                            const eMin = parseHHMM(slot.end_time)
                            if (
                                sMin === null ||
                                eMin === null ||
                                eMin <= sMin
                            ) {
                                return null
                            }
                            const left =
                                ((Math.max(sMin, openMin) - openMin) /
                                    totalSpan) *
                                100
                            const right =
                                ((Math.min(eMin, closeMin) - openMin) /
                                    totalSpan) *
                                100
                            if (right <= left) return null
                            const hasErr = errorByFieldId.has(`slot-${idx}`)
                            const dur = eMin - sMin
                            return (
                                <StyledTooltip
                                    key={`tl-slot-${idx}`}
                                    content={`${slot.label || `Ca ${slot.slot_number}`}: ${slot.start_time} – ${slot.end_time} (${dur} phút)`}
                                >
                                    <button
                                        type="button"
                                        className={`${s.timelineSlot} ${getSlotPeriodClass(slot.period)} ${hasErr ? s.slotConflict : ''} ${highlightedSlotIdx === idx ? s.timelineSlotActive : ''}`}
                                        style={{
                                            left: `${left}%`,
                                            width: `${right - left}%`,
                                        }}
                                        onClick={() =>
                                            focusField(`slot-${idx}`)
                                        }
                                        aria-label={`Chỉnh ${slot.label || `Ca ${slot.slot_number}`}`}
                                    >
                                        <span className={s.timelineSlotTitle}>
                                            {slot.label ||
                                                `Ca ${slot.slot_number}`}
                                        </span>
                                        <span className={s.timelineSlotTime}>
                                            {slot.start_time}–{slot.end_time}
                                        </span>
                                    </button>
                                </StyledTooltip>
                            )
                        })}
                    </div>

                    <div className={s.timelineLegend}>
                        <span className={s.legendItem}>
                            <span
                                className={`${s.legendSwatch} ${s.slotMorning}`}
                            />
                            Buổi sáng
                        </span>
                        <span className={s.legendItem}>
                            <span
                                className={`${s.legendSwatch} ${s.slotAfternoon}`}
                            />
                            Buổi chiều
                        </span>
                        <span className={s.legendItem}>
                            <span
                                className={`${s.legendSwatch} ${s.slotEvening}`}
                            />
                            Buổi tối
                        </span>
                        <span className={s.legendItem}>
                            <span
                                className={`${s.legendSwatch} ${s.timelineBreak}`}
                                style={{ position: 'static' }}
                            />
                            Khoảng nghỉ
                        </span>
                    </div>
                </div>
            </section>

            {/* Middle 2-column balanced settings */}
            <div className={s.settingsRow}>
                {/* Left: Operating Hours, Grid Step & Break Windows */}
                <section className={s.glassCard} id="operating-hours">
                    <div className={s.cardHeader}>
                        <h2 className={s.cardTitle}>
                            Giờ hoạt động & Khoảng nghỉ
                        </h2>
                    </div>

                    <div className={s.fieldGroupRow}>
                        <div className={s.field}>
                            <label
                                htmlFor="cfg-open-time"
                                className={s.fieldLabel}
                            >
                                Giờ mở cửa
                            </label>
                            <input
                                id="cfg-open-time"
                                type="time"
                                className={s.input}
                                value={draft.open_time}
                                onChange={(e) =>
                                    updateDraft((prev) => ({
                                        ...prev,
                                        open_time: e.target.value,
                                    }))
                                }
                            />
                        </div>
                        <div className={s.field}>
                            <label
                                htmlFor="cfg-close-time"
                                className={s.fieldLabel}
                            >
                                Giờ đóng cửa
                            </label>
                            <input
                                id="cfg-close-time"
                                type="time"
                                className={s.input}
                                value={draft.close_time}
                                onChange={(e) =>
                                    updateDraft((prev) => ({
                                        ...prev,
                                        close_time: e.target.value,
                                    }))
                                }
                            />
                        </div>
                    </div>
                    {errorByFieldId.get('operating-hours')?.map((msg, i) => (
                        <p key={i} className={s.inlineError}>
                            {msg}
                        </p>
                    ))}

                    <div className={s.field} id="grid-step">
                        <span className={s.fieldLabel}>
                            Bước lưới khi xếp linh hoạt
                        </span>
                        <div
                            className={s.stepPillGroup}
                            role="group"
                            aria-label="Bước lưới thời gian"
                        >
                            {([15, 30] as GridStepMinutes[]).map((step) => {
                                const active = draft.grid_step_minutes === step
                                return (
                                    <button
                                        key={step}
                                        type="button"
                                        className={`${s.stepPillBtn} ${active ? s.stepPillBtnActive : ''}`}
                                        aria-pressed={active}
                                        onClick={() =>
                                            updateDraft((prev) => ({
                                                ...prev,
                                                grid_step_minutes: step,
                                            }))
                                        }
                                    >
                                        {step} phút
                                    </button>
                                )
                            })}
                        </div>
                        <p className={s.helperText}>
                            {draft.grid_step_minutes === 15
                                ? 'Hỗ trợ mọi thời lượng 45, 60, 75, 90, 105, 135 phút (bắt đầu lúc 08:00, 08:15, 08:30...).'
                                : 'Tối ưu tốc độ xếp lịch cho lớp 60, 90, 120 phút (bắt đầu lúc 08:00, 08:30, 09:00...).'}
                        </p>
                    </div>

                    <div className={s.sectionDivider} />

                    <div className={s.subSectionHeader}>
                        <h3 className={s.subSectionTitle}>
                            Khoảng nghỉ cố định
                        </h3>
                        <span className={s.cardMeta}>
                            {draft.break_windows.length} khoảng
                        </span>
                    </div>

                    {draft.break_windows.length === 0 ? (
                        <div className={s.emptyInline}>
                            Chưa có khoảng nghỉ cố định trong ngày.
                        </div>
                    ) : (
                        <div className={s.tableScroll}>
                            <div
                                className={`${s.flatTable} ${s.breaksFlatTable}`}
                            >
                                <div
                                    className={`${s.tableHeaderRow} ${s.breakGridCols}`}
                                    aria-hidden="true"
                                >
                                    <span>Tên</span>
                                    <span>Từ</span>
                                    <span>Đến</span>
                                    <span />
                                </div>
                                {draft.break_windows.map((bw, idx) => {
                                    const rowErrors =
                                        errorByFieldId.get(`break-${idx}`) ?? []
                                    return (
                                        <div
                                            key={`break-row-${idx}`}
                                            id={`break-${idx}`}
                                            className={`${s.tableRow} ${rowErrors.length > 0 ? s.tableRowError : ''}`}
                                        >
                                            <div className={s.breakGridCols}>
                                                <input
                                                    id={`break-label-${idx}`}
                                                    aria-label={`Tên khoảng nghỉ ${idx + 1}`}
                                                    type="text"
                                                    className={s.input}
                                                    value={bw.label}
                                                    placeholder="VD: Nghỉ trưa"
                                                    onChange={(e) =>
                                                        handleUpdateBreak(idx, {
                                                            label: e.target
                                                                .value,
                                                        })
                                                    }
                                                />
                                                <input
                                                    id={`break-start-${idx}`}
                                                    aria-label={`Giờ bắt đầu khoảng nghỉ ${idx + 1}`}
                                                    type="time"
                                                    className={s.input}
                                                    value={bw.start}
                                                    onChange={(e) =>
                                                        handleUpdateBreak(idx, {
                                                            start: e.target
                                                                .value,
                                                        })
                                                    }
                                                />
                                                <input
                                                    id={`break-end-${idx}`}
                                                    aria-label={`Giờ kết thúc khoảng nghỉ ${idx + 1}`}
                                                    type="time"
                                                    className={s.input}
                                                    value={bw.end}
                                                    onChange={(e) =>
                                                        handleUpdateBreak(idx, {
                                                            end: e.target.value,
                                                        })
                                                    }
                                                />
                                                <StyledTooltip content="Xóa khoảng nghỉ">
                                                    <button
                                                        type="button"
                                                        className={s.iconBtn}
                                                        onClick={() =>
                                                            handleRemoveBreak(
                                                                idx
                                                            )
                                                        }
                                                        aria-label={`Xóa khoảng nghỉ ${bw.label || idx + 1}`}
                                                    >
                                                        <TrashIcon />
                                                    </button>
                                                </StyledTooltip>
                                            </div>
                                            {rowErrors.map((msg, i) => (
                                                <p
                                                    key={i}
                                                    className={s.inlineError}
                                                >
                                                    {msg}
                                                </p>
                                            ))}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    <div className={s.addRowFooter}>
                        <StyledTooltip
                            content={
                                nextBreakProposal
                                    ? `Thêm khoảng nghỉ trống (${nextBreakProposal.start}–${nextBreakProposal.end})`
                                    : 'Không còn khoảng trống ≥ 15 phút ngoài ca dạy để thêm khoảng nghỉ.'
                            }
                        >
                            <span>
                                <button
                                    type="button"
                                    className={s.addBtn}
                                    onClick={handleAddBreak}
                                    disabled={!nextBreakProposal}
                                >
                                    <PlusIcon />
                                    <span>Thêm khoảng nghỉ</span>
                                </button>
                            </span>
                        </StyledTooltip>
                    </div>
                </section>

                {/* Right: Periods */}
                <section className={s.glassCard} id="periods-card">
                    <div className={s.cardHeader}>
                        <h2 className={s.cardTitle}>Phân buổi trong ngày</h2>
                        <span className={s.cardMeta}>
                            {draft.periods.length} buổi
                        </span>
                    </div>

                    <div className={s.tableScroll}>
                        <div className={`${s.flatTable} ${s.periodsFlatTable}`}>
                            <div
                                className={`${s.tableHeaderRow} ${s.periodGridCols}`}
                                aria-hidden="true"
                            >
                                <span>Tên buổi</span>
                                <span>Từ</span>
                                <span>Đến</span>
                            </div>
                            {draft.periods.map((period, idx) => {
                                const rowErrors =
                                    errorByFieldId.get(`period-${idx}`) ?? []
                                return (
                                    <div
                                        key={period.key}
                                        id={`period-${idx}`}
                                        className={`${s.tableRow} ${rowErrors.length > 0 ? s.tableRowError : ''}`}
                                    >
                                        <div className={s.periodGridCols}>
                                            <input
                                                id={`period-label-${idx}`}
                                                aria-label={`Tên buổi ${idx + 1}`}
                                                type="text"
                                                className={s.input}
                                                value={period.label}
                                                onChange={(e) =>
                                                    handleUpdatePeriod(idx, {
                                                        label: e.target.value,
                                                    })
                                                }
                                            />
                                            <input
                                                id={`period-start-${idx}`}
                                                aria-label={`Giờ bắt đầu ${period.label}`}
                                                type="time"
                                                className={s.input}
                                                value={period.start}
                                                onChange={(e) =>
                                                    handleUpdatePeriod(idx, {
                                                        start: e.target.value,
                                                    })
                                                }
                                            />
                                            <input
                                                id={`period-end-${idx}`}
                                                aria-label={`Giờ kết thúc ${period.label}`}
                                                type="time"
                                                className={s.input}
                                                value={period.end}
                                                onChange={(e) =>
                                                    handleUpdatePeriod(idx, {
                                                        end: e.target.value,
                                                    })
                                                }
                                            />
                                        </div>
                                        {rowErrors.map((msg, i) => (
                                            <p
                                                key={i}
                                                className={s.inlineError}
                                            >
                                                {msg}
                                            </p>
                                        ))}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <p className={s.helperText}>
                        Dùng để phân nhóm ca dạy trên bảng lịch và làm tiêu chí
                        ưu tiên buổi học khi xếp lịch tự động.
                    </p>
                </section>
            </div>

            {/* Bottom Full-Width Card: Slot Templates */}
            <section className={s.glassCard} id="slots-card">
                <div className={s.cardHeader}>
                    <h2 className={s.cardTitle}>Mẫu ca dạy trong ngày</h2>
                    <div className={s.presetBar}>
                        <button
                            type="button"
                            className={s.presetBtn}
                            onClick={() =>
                                handleApplyPreset(PRESET_6_SLOTS_90M)
                            }
                        >
                            6 ca × 90 phút
                        </button>
                        <button
                            type="button"
                            className={s.presetBtn}
                            onClick={() =>
                                handleApplyPreset(PRESET_5_SLOTS_120M)
                            }
                        >
                            5 ca × 120 phút
                        </button>
                    </div>
                </div>

                <div className={s.tableScroll}>
                    <div className={`${s.flatTable} ${s.slotsFlatTable}`}>
                        <div
                            className={`${s.tableHeaderRow} ${s.slotGridCols}`}
                            aria-hidden="true"
                        >
                            <span>Mã</span>
                            <span>Tên ca</span>
                            <span>Buổi</span>
                            <span>Bắt đầu</span>
                            <span>Kết thúc</span>
                            <span>Dài</span>
                            <span />
                        </div>

                        {draft.slot_template.map((slot, idx) => {
                            const dur = slotDurationMinutes(slot)
                            const durValid = dur >= 15 && dur % 15 === 0
                            const rowErrors =
                                errorByFieldId.get(`slot-${idx}`) ?? []
                            const isHighlighted = highlightedSlotIdx === idx

                            return (
                                <div
                                    key={`slot-row-${slot.slot_number}-${idx}`}
                                    id={`slot-${idx}`}
                                    className={`${s.tableRow} ${rowErrors.length > 0 ? s.tableRowError : ''} ${isHighlighted ? s.tableRowHighlight : ''}`}
                                >
                                    <div className={s.slotGridCols}>
                                        <span className={s.slotBadge}>
                                            #{slot.slot_number}
                                        </span>
                                        <input
                                            id={`slot-label-${idx}`}
                                            aria-label={`Tên ca ${slot.slot_number}`}
                                            type="text"
                                            className={s.input}
                                            value={slot.label}
                                            onChange={(e) =>
                                                handleUpdateSlot(idx, {
                                                    label: e.target.value,
                                                })
                                            }
                                        />
                                        <select
                                            id={`slot-period-${idx}`}
                                            aria-label={`Buổi học ca ${slot.slot_number}`}
                                            className={s.select}
                                            value={slot.period}
                                            onChange={(e) =>
                                                handleUpdateSlot(idx, {
                                                    period: e.target.value,
                                                })
                                            }
                                        >
                                            {draft.periods.map((p) => (
                                                <option
                                                    key={p.key}
                                                    value={p.key}
                                                >
                                                    {p.label}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            id={`slot-start-${idx}`}
                                            aria-label={`Giờ bắt đầu ca ${slot.slot_number}`}
                                            type="time"
                                            className={s.input}
                                            value={slot.start_time}
                                            onChange={(e) =>
                                                handleUpdateSlot(idx, {
                                                    start_time: e.target.value,
                                                })
                                            }
                                        />
                                        <input
                                            id={`slot-end-${idx}`}
                                            aria-label={`Giờ kết thúc ca ${slot.slot_number}`}
                                            type="time"
                                            className={s.input}
                                            value={slot.end_time}
                                            onChange={(e) =>
                                                handleUpdateSlot(idx, {
                                                    end_time: e.target.value,
                                                })
                                            }
                                        />
                                        <span
                                            className={`${s.durationPill} ${!durValid ? s.durationPillInvalid : ''}`}
                                        >
                                            {dur > 0 ? `${dur}p` : '—'}
                                        </span>
                                        <StyledTooltip content="Xóa ca học">
                                            <button
                                                type="button"
                                                className={s.iconBtn}
                                                onClick={() =>
                                                    handleRemoveSlot(idx)
                                                }
                                                disabled={
                                                    draft.slot_template
                                                        .length <= 1
                                                }
                                                aria-label={`Xóa ${slot.label || `Ca ${slot.slot_number}`}`}
                                            >
                                                <TrashIcon />
                                            </button>
                                        </StyledTooltip>
                                    </div>
                                    {rowErrors.map((msg, i) => (
                                        <p key={i} className={s.inlineError}>
                                            {msg}
                                        </p>
                                    ))}
                                </div>
                            )
                        })}
                    </div>
                </div>

                <div className={s.addRowFooter}>
                    <StyledTooltip
                        content={
                            addSlotDisabledReason ||
                            (nextSlotProposal
                                ? `Tự động nối tiếp ở khung giờ trống ${nextSlotProposal.start_time}–${nextSlotProposal.end_time}`
                                : 'Thêm ca học mới')
                        }
                    >
                        <span>
                            <button
                                type="button"
                                className={s.addBtn}
                                onClick={handleAddSlot}
                                disabled={
                                    draft.slot_template.length >= 20 ||
                                    !nextSlotProposal
                                }
                            >
                                <PlusIcon />
                                <span>Thêm ca học</span>
                            </button>
                        </span>
                    </StyledTooltip>
                    {addSlotDisabledReason && (
                        <span className={s.helperText}>
                            {addSlotDisabledReason}
                        </span>
                    )}
                </div>
            </section>

            {/* Version History Modal */}
            {historyOpen && (
                <div
                    className={s.modalBackdrop}
                    role="presentation"
                    onClick={() => setHistoryOpen(false)}
                >
                    <div
                        className={s.historyModal}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="schedule-history-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={s.historyModalHeader}>
                            <h2
                                id="schedule-history-title"
                                className={s.historyModalTitle}
                            >
                                Lịch sử phiên bản khung giờ
                            </h2>
                            <button
                                type="button"
                                className={s.dismissBtn}
                                onClick={() => setHistoryOpen(false)}
                                aria-label="Đóng hộp thoại lịch sử"
                            >
                                <CloseIcon />
                            </button>
                        </div>

                        <div className={s.historyModalBody}>
                            <p className={s.historyNote}>
                                Mỗi lần lưu tạo một phiên bản mới (hiện tại:{' '}
                                <strong>v{config.version}</strong>). Các lần xếp
                                lịch trước đó giữ nguyên cấu hình tại thời điểm
                                chạy; khôi phục phiên bản cũ chỉ nạp vào bản
                                nháp để bạn kiểm tra trước khi lưu.
                            </p>

                            {historyQuery.isLoading ? (
                                <div className={s.emptyInline}>
                                    Đang tải lịch sử phiên bản...
                                </div>
                            ) : historyQuery.isError ? (
                                <div className={s.emptyInline}>
                                    Không tải được lịch sử phiên bản.
                                </div>
                            ) : !historyQuery.data ||
                              historyQuery.data.length === 0 ? (
                                <div className={s.emptyInline}>
                                    Chưa có lần chỉnh sửa nào được lưu — hệ
                                    thống đang dùng cấu hình mặc định v
                                    {config.version}.
                                </div>
                            ) : (
                                <div className={s.historyList}>
                                    {historyQuery.data.map((item) => (
                                        <div
                                            key={item.audit_id}
                                            className={s.historyItem}
                                        >
                                            <div className={s.historyMeta}>
                                                <div
                                                    className={
                                                        s.historyTitleLine
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            s.historyVerBadge
                                                        }
                                                    >
                                                        v{item.version}
                                                    </span>
                                                    <span
                                                        className={
                                                            s.historyTime
                                                        }
                                                    >
                                                        {formatDateTimeVi(
                                                            item.changed_at
                                                        )}
                                                    </span>
                                                    {item.actor_name && (
                                                        <span
                                                            className={
                                                                s.cardMeta
                                                            }
                                                        >
                                                            · {item.actor_name}
                                                        </span>
                                                    )}
                                                </div>
                                                <span
                                                    className={s.historySummary}
                                                >
                                                    {item.config.open_time} –{' '}
                                                    {item.config.close_time} ·{' '}
                                                    {
                                                        item.config
                                                            .slot_template
                                                            .length
                                                    }{' '}
                                                    ca · bước lưới{' '}
                                                    {
                                                        item.config
                                                            .grid_step_minutes
                                                    }{' '}
                                                    phút
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                className={s.presetBtn}
                                                onClick={() =>
                                                    handleRestoreHistoryItem(
                                                        item
                                                    )
                                                }
                                            >
                                                Khôi phục vào bản nháp
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className={s.historyModalFooter}>
                            <ButtonPrimary
                                variant="outline"
                                type="button"
                                onClick={() => {
                                    setHistoryOpen(false)
                                    navigate('/admin/audit-logs')
                                }}
                            >
                                Mở Nhật ký hệ thống
                            </ButtonPrimary>
                            <ButtonPrimary
                                variant="solid"
                                type="button"
                                onClick={() => setHistoryOpen(false)}
                            >
                                Đóng
                            </ButtonPrimary>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
