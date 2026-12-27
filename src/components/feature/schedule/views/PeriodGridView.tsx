import { useMemo, useState } from 'react'
import { addDays, format, isSameDay } from 'date-fns'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import type { SlotTemplateItem } from '@/lib/scheduleConfig'
import { useUIStore } from '@/stores/ui.store'
import {
    formatSlotBadge,
    getClassPalette,
    getConflictStyle,
    inferSlotsFromTime,
} from '../scheduleColors'
import s from './PeriodGridView.module.css'

export interface PeriodGridSessionItem {
    id: string
    class_id?: string | null
    class_name: string
    teacher_name: string
    room_name: string
    session_date: string
    start_time: string
    end_time: string
    time_slots?: number[]
    is_conflict?: boolean
    status?: string
    lesson_summary?: string | null
    homework_assigned?: string | null
    makeup_for_session_id?: string | null
}

export interface UnavailableOverlayRule {
    dayOfWeek: number // 0 = Monday .. 6 = Sunday
    slots: number[] // empty = whole day (unless start_time/end_time provided)
    start_time?: string
    end_time?: string
    label?: string
}

export type SchedulePerspective = 'class' | 'teacher' | 'room'

interface PeriodGridViewProps {
    startDate: Date
    sessions: PeriodGridSessionItem[]
    perspective?: SchedulePerspective
    unavailableOverlay?: UnavailableOverlayRule[]
    maxLanes?: number
    onSessionClick?: (session: PeriodGridSessionItem) => void
}

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function getPeriodDotClass(periodKey: string): string {
    if (periodKey === 'morning') return s.dotMorning
    if (periodKey === 'evening') return s.dotEvening
    return s.dotAfternoon
}

interface PackedSession {
    session: PeriodGridSessionItem
    first: number // 1-based column index
    last: number // 1-based column index
    lane: number // 0-indexed
}

function getNormalizedRange(
    sess: PeriodGridSessionItem,
    slots: SlotTemplateItem[]
): {
    first: number
    last: number
} {
    const slotCount = Math.max(1, slots.length)
    const slotNumToCol = new Map<number, number>()
    slots.forEach((sl, idx) => slotNumToCol.set(sl.slot_number, idx + 1))

    const raw =
        sess.time_slots && sess.time_slots.length > 0
            ? sess.time_slots
            : inferSlotsFromTime(sess.start_time, sess.end_time, slots)
    const cols = raw
        .map((n) => slotNumToCol.get(Math.round(n)))
        .filter(
            (c): c is number =>
                typeof c === 'number' && c >= 1 && c <= slotCount
        )
    if (cols.length === 0) {
        const inferred = inferSlotsFromTime(
            sess.start_time,
            sess.end_time,
            slots
        )
        const fallbackCols = inferred
            .map((n) => slotNumToCol.get(n))
            .filter((c): c is number => typeof c === 'number')
        if (fallbackCols.length === 0) return { first: 1, last: 1 }
        return {
            first: Math.min(...fallbackCols),
            last: Math.max(...fallbackCols),
        }
    }
    return {
        first: Math.min(...cols),
        last: Math.max(...cols),
    }
}

function packLanes(
    daySessions: PeriodGridSessionItem[],
    slots: SlotTemplateItem[]
): {
    packed: PackedSession[]
    laneCount: number
} {
    const ranges = daySessions
        .map((session) => ({ session, ...getNormalizedRange(session, slots) }))
        .sort((a, b) => {
            if (a.first !== b.first) return a.first - b.first
            const spanA = a.last - a.first
            const spanB = b.last - b.first
            if (spanA !== spanB) return spanB - spanA
            return (a.session.class_name || '').localeCompare(
                b.session.class_name || ''
            )
        })

    const laneEnds: number[] = []
    const packed: PackedSession[] = []

    for (const item of ranges) {
        let lane = laneEnds.findIndex((end) => end < item.first)
        if (lane === -1) {
            lane = laneEnds.length
            laneEnds.push(item.last)
        } else {
            laneEnds[lane] = item.last
        }
        packed.push({
            session: item.session,
            first: item.first,
            last: item.last,
            lane,
        })
    }

    return { packed, laneCount: laneEnds.length }
}

function getBlockedLabelForSlot(
    dayOfWeek: number,
    slotNumber: number,
    rules: UnavailableOverlayRule[],
    slots: SlotTemplateItem[]
): string | null {
    for (const rule of rules) {
        if (rule.dayOfWeek !== dayOfWeek) continue
        if (rule.start_time && rule.end_time) {
            const matched = inferSlotsFromTime(
                rule.start_time,
                rule.end_time,
                slots,
                false
            )
            if (matched.includes(slotNumber)) {
                return (
                    rule.label ||
                    `${rule.start_time.slice(0, 5)}–${rule.end_time.slice(0, 5)}`
                )
            }
            continue
        }
        if (rule.slots.length === 0) return rule.label || 'Bận cả ngày'
        if (rule.slots.includes(slotNumber)) return rule.label || 'Giờ bận GV'
    }
    return null
}

export default function PeriodGridView({
    startDate,
    sessions,
    perspective = 'class',
    unavailableOverlay = [],
    maxLanes = 3,
    onSessionClick,
}: PeriodGridViewProps) {
    const theme = useUIStore((st) => st.theme)
    const { config, slots, periodMap } = useScheduleConfig()
    const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>(
        {}
    )
    const today = new Date()
    const days = Array.from({ length: 7 }, (_, i) => addDays(startDate, i))
    const conflictStyle = getConflictStyle(theme)

    const slotDefs = useMemo(
        () =>
            slots.map((sl, idx) => ({
                slot: sl.slot_number,
                col: idx + 1,
                label: sl.label || `Ca ${sl.slot_number}`,
                time: `${sl.start_time}–${sl.end_time}`,
                period: sl.period,
            })),
        [slots]
    )

    const periodGroups = useMemo(() => {
        const groups: Array<{
            id: string
            label: string
            startCol: number
            span: number
            dotClass: string
        }> = []
        slotDefs.forEach((sd, idx) => {
            const prev = groups[groups.length - 1]
            if (prev && prev.id === sd.period) {
                prev.span += 1
            } else {
                const pDef =
                    periodMap.get(sd.period) ??
                    config.periods.find((p) => p.key === sd.period)
                groups.push({
                    id: sd.period,
                    label: pDef?.label ?? sd.period,
                    startCol: idx + 2,
                    span: 1,
                    dotClass: getPeriodDotClass(sd.period),
                })
            }
        })
        return groups
    }, [config.periods, periodMap, slotDefs])

    const toggleDay = (iso: string) => {
        setExpandedDays((prev) => ({ ...prev, [iso]: !prev[iso] }))
    }

    const colCount = Math.max(1, slotDefs.length)

    return (
        <div
            className={s.wrapper}
            role="region"
            aria-label={`Lưới lịch ${colCount} ca theo ngày`}
        >
            <div className={s.legendBar}>
                <span className={s.legendItem}>
                    <span className={s.swatchColor} aria-hidden="true" />
                    Màu sắc phân biệt lớp học
                </span>
                <span className={s.legendItem}>
                    <span className={s.swatchConflict} aria-hidden="true" />
                    Sọc đỏ: xung đột lịch
                </span>
                <span className={s.legendItem}>
                    <span className={s.swatchBlocked} aria-hidden="true" />
                    Gạch xám: giờ bận giáo viên
                </span>
            </div>

            <div className={s.scrollArea}>
                <div
                    className={s.grid}
                    style={{
                        gridTemplateColumns: `84px repeat(${colCount}, minmax(0, 1fr))`,
                        minWidth: `${Math.max(960, 84 + colCount * 140)}px`,
                    }}
                >
                    {/* 2-level sticky header */}
                    <div className={s.cornerCell}>Ngày</div>
                    {periodGroups.map((pg, idx) => (
                        <div
                            key={`${pg.id}-${idx}`}
                            className={s.periodHeader}
                            style={{
                                gridColumn: `${pg.startCol} / span ${pg.span}`,
                            }}
                        >
                            <span
                                className={`${s.periodDot} ${pg.dotClass}`}
                                aria-hidden="true"
                            />
                            <span className={s.periodTitle}>{pg.label}</span>
                        </div>
                    ))}
                    {slotDefs.map((sd) => (
                        <div
                            key={sd.slot}
                            className={`${s.slotHeader} ${sd.col === colCount ? s.slotHeaderEnd : ''}`}
                            style={{ gridColumn: sd.col + 1 }}
                        >
                            <StyledTooltip
                                content={`${sd.label} · ${sd.time}`}
                                placement="bottom"
                            >
                                <span className={s.slotHeaderText}>
                                    {sd.label}
                                </span>
                            </StyledTooltip>
                        </div>
                    ))}

                    {/* 7 day rows */}
                    {days.map((day, dayIdx) => {
                        const iso = format(day, 'yyyy-MM-dd')
                        const isToday = isSameDay(day, today)
                        const isLastDay = dayIdx === days.length - 1
                        const daySessions = sessions.filter(
                            (item) => item.session_date === iso
                        )
                        const { packed, laneCount } = packLanes(
                            daySessions,
                            slots
                        )
                        const isExpanded = Boolean(expandedDays[iso])
                        const hasOverflow = laneCount > maxLanes
                        const visiblePacked =
                            hasOverflow && !isExpanded
                                ? packed.filter((p) => p.lane < maxLanes)
                                : packed
                        const hiddenCount = packed.length - visiblePacked.length

                        // Track which columns have a card in lane 0 (so blocked chip only shows when free)
                        const occupiedLane0Cols = new Set<number>()
                        for (const p of visiblePacked) {
                            if (p.lane === 0) {
                                for (let col = p.first; col <= p.last; col++) {
                                    occupiedLane0Cols.add(col)
                                }
                            }
                        }

                        const visibleLaneCount = Math.max(
                            1,
                            visiblePacked.reduce(
                                (max, p) => Math.max(max, p.lane + 1),
                                0
                            )
                        )

                        return (
                            <div key={iso} style={{ display: 'contents' }}>
                                <div
                                    className={`${s.dayCell} ${isLastDay ? s.dayCellLast : ''}`}
                                    style={{ gridRow: dayIdx + 3 }}
                                >
                                    <div
                                        className={`${s.dayPill} ${isToday ? s.dayPillToday : ''}`}
                                    >
                                        <span className={s.dayName}>
                                            {DAY_LABELS[dayIdx]}
                                        </span>
                                        <span className={s.dayNum}>
                                            {format(day, 'dd/MM')}
                                        </span>
                                    </div>
                                    {hasOverflow && (
                                        <button
                                            type="button"
                                            className={s.expandBtn}
                                            onClick={() => toggleDay(iso)}
                                            aria-expanded={isExpanded}
                                        >
                                            {isExpanded
                                                ? 'Thu gọn'
                                                : `+${hiddenCount} lớp`}
                                        </button>
                                    )}
                                </div>

                                <div
                                    className={`${s.trackCell} ${isLastDay ? s.trackCellLast : ''}`}
                                    style={{
                                        gridColumn: `2 / span ${colCount}`,
                                        gridRow: dayIdx + 3,
                                        gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                                        gridTemplateRows: `repeat(${visibleLaneCount}, minmax(54px, auto))`,
                                    }}
                                >
                                    {/* Background dynamic column dividers & unavailability hatching */}
                                    {slotDefs.map((sd) => {
                                        const blockedLabel =
                                            getBlockedLabelForSlot(
                                                dayIdx,
                                                sd.slot,
                                                unavailableOverlay,
                                                slots
                                            )
                                        const showChip =
                                            Boolean(blockedLabel) &&
                                            !occupiedLane0Cols.has(sd.col)
                                        return (
                                            <div
                                                key={sd.slot}
                                                className={[
                                                    s.bgCol,
                                                    sd.col === 1
                                                        ? s.bgColFirst
                                                        : '',
                                                    sd.col === colCount
                                                        ? s.bgColLast
                                                        : '',
                                                    blockedLabel
                                                        ? s.bgColBlocked
                                                        : '',
                                                ]
                                                    .filter(Boolean)
                                                    .join(' ')}
                                                style={{
                                                    gridColumn: sd.col,
                                                    gridRow: `1 / ${visibleLaneCount + 1}`,
                                                }}
                                                aria-label={
                                                    blockedLabel
                                                        ? `${sd.label}: ${blockedLabel}`
                                                        : undefined
                                                }
                                            >
                                                {blockedLabel && (
                                                    <StyledTooltip
                                                        content={`${sd.label}: ${blockedLabel}`}
                                                    >
                                                        <div
                                                            className={
                                                                s.blockedHitArea
                                                            }
                                                        >
                                                            {showChip && (
                                                                <span
                                                                    className={
                                                                        s.blockedChip
                                                                    }
                                                                >
                                                                    {
                                                                        blockedLabel
                                                                    }
                                                                </span>
                                                            )}
                                                        </div>
                                                    </StyledTooltip>
                                                )}
                                            </div>
                                        )
                                    })}

                                    {/* Non-overlapping lane-packed session cards */}
                                    {visiblePacked.map((item) => {
                                        const sess = item.session
                                        const palette = getClassPalette(
                                            sess.class_name,
                                            theme
                                        )
                                        const isConflict = Boolean(
                                            sess.is_conflict
                                        )
                                        const primaryTitle =
                                            perspective === 'teacher'
                                                ? sess.teacher_name
                                                : perspective === 'room'
                                                  ? sess.room_name
                                                  : sess.class_name
                                        const clockRange = `${sess.start_time.slice(0, 5)}–${sess.end_time.slice(0, 5)}`
                                        const metaLine =
                                            perspective === 'teacher'
                                                ? `${clockRange} · ${sess.room_name} · ${sess.class_name}`
                                                : perspective === 'room'
                                                  ? `${clockRange} · ${sess.teacher_name} · ${sess.class_name}`
                                                  : `${clockRange} · ${sess.room_name} · ${sess.teacher_name}`

                                        const slotBadge = formatSlotBadge(
                                            sess.time_slots,
                                            sess.start_time,
                                            sess.end_time,
                                            slots
                                        )

                                        const cardStyle: React.CSSProperties =
                                            isConflict
                                                ? {
                                                      backgroundColor:
                                                          palette.bg,
                                                      backgroundImage:
                                                          conflictStyle.backgroundImage,
                                                      borderColor:
                                                          conflictStyle.borderColor,
                                                      color: conflictStyle.textColor,
                                                  }
                                                : {
                                                      backgroundColor:
                                                          palette.bg,
                                                      borderColor:
                                                          palette.border,
                                                      color: palette.text,
                                                  }

                                        return (
                                            <div
                                                key={sess.id}
                                                className={s.cardSlot}
                                                style={{
                                                    gridColumn: `${item.first} / ${item.last + 1}`,
                                                    gridRow: item.lane + 1,
                                                }}
                                            >
                                                <StyledTooltip
                                                    content={
                                                        <div
                                                            className={
                                                                s.tooltipContent
                                                            }
                                                        >
                                                            <div
                                                                className={
                                                                    s.tooltipTitle
                                                                }
                                                            >
                                                                {
                                                                    sess.class_name
                                                                }
                                                            </div>
                                                            <div>
                                                                Khung giờ:{' '}
                                                                {slotBadge} ·{' '}
                                                                {sess.start_time.slice(
                                                                    0,
                                                                    5
                                                                )}
                                                                –
                                                                {sess.end_time.slice(
                                                                    0,
                                                                    5
                                                                )}
                                                            </div>
                                                            <div>
                                                                Giáo viên:{' '}
                                                                {
                                                                    sess.teacher_name
                                                                }
                                                            </div>
                                                            <div>
                                                                Phòng:{' '}
                                                                {sess.room_name}
                                                            </div>
                                                            {isConflict && (
                                                                <div>
                                                                    Trạng thái:
                                                                    Xung đột
                                                                    lịch cần
                                                                    kiểm tra
                                                                </div>
                                                            )}
                                                        </div>
                                                    }
                                                >
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.sessionCard
                                                        }
                                                        style={cardStyle}
                                                        onClick={() =>
                                                            onSessionClick?.(
                                                                sess
                                                            )
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.cardTop
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.titleGroup
                                                                }
                                                            >
                                                                <span
                                                                    className={
                                                                        s.dot
                                                                    }
                                                                    style={{
                                                                        background:
                                                                            isConflict
                                                                                ? conflictStyle.borderColor
                                                                                : palette.dot,
                                                                    }}
                                                                    aria-hidden="true"
                                                                />
                                                                <span
                                                                    className={
                                                                        s.classTitle
                                                                    }
                                                                >
                                                                    {
                                                                        primaryTitle
                                                                    }
                                                                </span>
                                                            </span>
                                                            {isConflict && (
                                                                <span
                                                                    className={
                                                                        s.conflictChip
                                                                    }
                                                                    style={{
                                                                        background:
                                                                            conflictStyle.chipBg,
                                                                        color: conflictStyle.textColor,
                                                                    }}
                                                                >
                                                                    Xung đột
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div
                                                            className={
                                                                s.metaLine
                                                            }
                                                        >
                                                            {metaLine}
                                                        </div>
                                                    </button>
                                                </StyledTooltip>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
