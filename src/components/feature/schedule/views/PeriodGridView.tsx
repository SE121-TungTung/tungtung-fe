import { useState } from 'react'
import { addDays, format, isSameDay } from 'date-fns'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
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
    slots: number[] // empty = whole day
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

const PERIOD_GROUPS = [
    {
        id: 'morning',
        label: 'Sáng',
        startCol: 2,
        span: 2,
        dotClass: s.dotMorning,
    },
    {
        id: 'afternoon',
        label: 'Chiều',
        startCol: 4,
        span: 2,
        dotClass: s.dotAfternoon,
    },
    {
        id: 'evening',
        label: 'Tối',
        startCol: 6,
        span: 2,
        dotClass: s.dotEvening,
    },
] as const

const SLOT_DEFS = [
    { slot: 1, label: 'Ca 1', time: '08:00–09:30' },
    { slot: 2, label: 'Ca 2', time: '09:45–11:15' },
    { slot: 3, label: 'Ca 3', time: '13:00–14:30' },
    { slot: 4, label: 'Ca 4', time: '14:45–16:15' },
    { slot: 5, label: 'Ca 5', time: '18:00–19:30' },
    { slot: 6, label: 'Ca 6', time: '19:45–21:15' },
] as const

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

interface PackedSession {
    session: PeriodGridSessionItem
    first: number // 1..6
    last: number // 1..6
    lane: number // 0-indexed
}

function getNormalizedRange(sess: PeriodGridSessionItem): {
    first: number
    last: number
} {
    const raw =
        sess.time_slots && sess.time_slots.length > 0
            ? sess.time_slots
            : inferSlotsFromTime(sess.start_time, sess.end_time)
    const clamped = raw
        .map((n) => Math.max(1, Math.min(6, Math.round(n))))
        .filter((n) => !Number.isNaN(n))
    if (clamped.length === 0) return { first: 1, last: 1 }
    return {
        first: Math.min(...clamped),
        last: Math.max(...clamped),
    }
}

function packLanes(daySessions: PeriodGridSessionItem[]): {
    packed: PackedSession[]
    laneCount: number
} {
    const ranges = daySessions
        .map((session) => ({ session, ...getNormalizedRange(session) }))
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
    slot: number,
    rules: UnavailableOverlayRule[]
): string | null {
    for (const rule of rules) {
        if (rule.dayOfWeek !== dayOfWeek) continue
        if (rule.slots.length === 0) return rule.label || 'Bận cả ngày'
        if (rule.slots.includes(slot)) return rule.label || 'Giờ bận GV'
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
    const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>(
        {}
    )
    const today = new Date()
    const days = Array.from({ length: 7 }, (_, i) => addDays(startDate, i))
    const conflictStyle = getConflictStyle(theme)

    const toggleDay = (iso: string) => {
        setExpandedDays((prev) => ({ ...prev, [iso]: !prev[iso] }))
    }

    return (
        <div
            className={s.wrapper}
            role="region"
            aria-label="Lưới lịch 6 ca theo ngày"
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
                <div className={s.grid}>
                    {/* 2-level sticky header */}
                    <div className={s.cornerCell}>Ngày</div>
                    {PERIOD_GROUPS.map((pg) => (
                        <div
                            key={pg.id}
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
                    {SLOT_DEFS.map((sd) => (
                        <div
                            key={sd.slot}
                            className={`${s.slotHeader} ${sd.slot === 6 ? s.slotHeaderEnd : ''}`}
                            style={{ gridColumn: sd.slot + 1 }}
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
                        const { packed, laneCount } = packLanes(daySessions)
                        const isExpanded = Boolean(expandedDays[iso])
                        const hasOverflow = laneCount > maxLanes
                        const visiblePacked =
                            hasOverflow && !isExpanded
                                ? packed.filter((p) => p.lane < maxLanes)
                                : packed
                        const hiddenCount = packed.length - visiblePacked.length

                        // Track which slots have a card in lane 0 (so blocked chip only shows when free)
                        const occupiedLane0Slots = new Set<number>()
                        for (const p of visiblePacked) {
                            if (p.lane === 0) {
                                for (let sl = p.first; sl <= p.last; sl++) {
                                    occupiedLane0Slots.add(sl)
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
                                        gridRow: dayIdx + 3,
                                        gridTemplateRows: `repeat(${visibleLaneCount}, minmax(54px, auto))`,
                                    }}
                                >
                                    {/* Background 6-ca column dividers & unavailability hatching */}
                                    {SLOT_DEFS.map((sd) => {
                                        const blockedLabel =
                                            getBlockedLabelForSlot(
                                                dayIdx,
                                                sd.slot,
                                                unavailableOverlay
                                            )
                                        const showChip =
                                            Boolean(blockedLabel) &&
                                            !occupiedLane0Slots.has(sd.slot)
                                        return (
                                            <div
                                                key={sd.slot}
                                                className={[
                                                    s.bgCol,
                                                    sd.slot === 1
                                                        ? s.bgColFirst
                                                        : '',
                                                    sd.slot === 6
                                                        ? s.bgColLast
                                                        : '',
                                                    blockedLabel
                                                        ? s.bgColBlocked
                                                        : '',
                                                ]
                                                    .filter(Boolean)
                                                    .join(' ')}
                                                style={{
                                                    gridColumn: sd.slot,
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
                                        const metaLine =
                                            perspective === 'teacher'
                                                ? `${sess.room_name} · ${sess.class_name}`
                                                : perspective === 'room'
                                                  ? `${sess.teacher_name} · ${sess.class_name}`
                                                  : `${sess.room_name} · ${sess.teacher_name}`

                                        const slotBadge = formatSlotBadge(
                                            sess.time_slots,
                                            sess.start_time,
                                            sess.end_time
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
