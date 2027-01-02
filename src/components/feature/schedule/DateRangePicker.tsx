import { useEffect, useMemo, useRef, useState } from 'react'
import {
    addDays,
    addMonths,
    differenceInCalendarDays,
    eachDayOfInterval,
    endOfMonth,
    endOfWeek,
    format,
    isAfter,
    isBefore,
    isSameDay,
    isSameMonth,
    isToday,
    parseISO,
    startOfMonth,
    startOfWeek,
    subMonths,
} from 'date-fns'
import { vi } from 'date-fns/locale'
import s from './DateRangePicker.module.css'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export interface DateRangePickerProps {
    startDate: string // yyyy-MM-dd
    endDate: string // yyyy-MM-dd
    onChange: (range: { startDate: string; endDate: string }) => void
}

function safeParseIso(iso: string): Date {
    const parsed = parseISO(iso)
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed
}

function formatViDisplay(iso: string): string {
    return format(safeParseIso(iso), 'dd/MM/yyyy')
}

export default function DateRangePicker({
    startDate,
    endDate,
    onChange,
}: DateRangePickerProps) {
    const rootRef = useRef<HTMLDivElement>(null)
    const [isOpen, setIsOpen] = useState(false)
    const [viewMonth, setViewMonth] = useState<Date>(() =>
        safeParseIso(startDate)
    )
    const [draftStart, setDraftStart] = useState<Date | null>(null)
    const [hoverDate, setHoverDate] = useState<Date | null>(null)

    useEffect(() => {
        if (!isOpen) return
        setViewMonth(safeParseIso(startDate))
        setDraftStart(null)
        setHoverDate(null)
    }, [isOpen, startDate])

    useEffect(() => {
        if (!isOpen) return
        const handleClickOutside = (e: MouseEvent) => {
            if (
                rootRef.current &&
                !rootRef.current.contains(e.target as Node)
            ) {
                setIsOpen(false)
            }
        }
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsOpen(false)
        }
        document.addEventListener('mousedown', handleClickOutside)
        window.addEventListener('keydown', handleKey)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            window.removeEventListener('keydown', handleKey)
        }
    }, [isOpen])

    const calendarDays = useMemo(() => {
        const mStart = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 1 })
        const mEnd = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 1 })
        return eachDayOfInterval({ start: mStart, end: mEnd })
    }, [viewMonth])

    const committedStart = useMemo(() => safeParseIso(startDate), [startDate])
    const committedEnd = useMemo(() => safeParseIso(endDate), [endDate])

    const totalDays = Math.max(
        1,
        differenceInCalendarDays(committedEnd, committedStart) + 1
    )

    const [previewStart, previewEnd] = useMemo(() => {
        if (draftStart) {
            if (hoverDate) {
                return isBefore(hoverDate, draftStart)
                    ? [hoverDate, draftStart]
                    : [draftStart, hoverDate]
            }
            return [draftStart, draftStart]
        }
        return [committedStart, committedEnd]
    }, [draftStart, hoverDate, committedStart, committedEnd])

    const handleDayClick = (day: Date) => {
        if (!draftStart) {
            setDraftStart(day)
            setHoverDate(day)
            return
        }
        const [finalStart, finalEnd] = isBefore(day, draftStart)
            ? [day, draftStart]
            : [draftStart, day]
        onChange({
            startDate: format(finalStart, 'yyyy-MM-dd'),
            endDate: format(finalEnd, 'yyyy-MM-dd'),
        })
        setDraftStart(null)
        setHoverDate(null)
        setIsOpen(false)
    }

    const applyPresetDays = (daysOffset: number) => {
        const base = draftStart ?? committedStart
        const nextEnd = addDays(base, daysOffset)
        onChange({
            startDate: format(base, 'yyyy-MM-dd'),
            endDate: format(nextEnd, 'yyyy-MM-dd'),
        })
        setDraftStart(null)
        setHoverDate(null)
        setIsOpen(false)
    }

    return (
        <div className={s.pickerRoot} ref={rootRef}>
            <button
                type="button"
                className={s.trigger}
                aria-expanded={isOpen}
                aria-haspopup="dialog"
                onClick={() => setIsOpen((prev) => !prev)}
            >
                <span className={s.triggerLeft}>
                    <svg
                        className={s.triggerIcon}
                        width="16"
                        height="16"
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
                    </svg>
                    <span className={s.triggerValue}>
                        {formatViDisplay(startDate)}
                        <span className={s.triggerArrow}>→</span>
                        {formatViDisplay(endDate)}
                    </span>
                </span>
                <span className={s.durationPill}>{totalDays} ngày</span>
            </button>

            {isOpen && (
                <div
                    className={s.popover}
                    role="dialog"
                    aria-label="Chọn khoảng thời gian lập lịch"
                >
                    <div className={s.navRow}>
                        <button
                            type="button"
                            className={s.navBtn}
                            aria-label="Tháng trước"
                            onClick={() => setViewMonth((m) => subMonths(m, 1))}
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
                        </button>
                        <span className={s.monthLabel}>
                            {format(viewMonth, 'MMMM yyyy', { locale: vi })}
                        </span>
                        <button
                            type="button"
                            className={s.navBtn}
                            aria-label="Tháng sau"
                            onClick={() => setViewMonth((m) => addMonths(m, 1))}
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
                                <path d="M9 18l6-6-6-6" />
                            </svg>
                        </button>
                    </div>

                    <div className={s.weekdays}>
                        {WEEKDAYS.map((wd) => (
                            <span key={wd} className={s.weekday}>
                                {wd}
                            </span>
                        ))}
                    </div>

                    <div className={s.daysGrid}>
                        {calendarDays.map((day) => {
                            const outside = !isSameMonth(day, viewMonth)
                            const isStart = isSameDay(day, previewStart)
                            const isEnd = isSameDay(day, previewEnd)
                            const inBetween =
                                isAfter(day, previewStart) &&
                                isBefore(day, previewEnd)
                            const single = isStart && isEnd
                            const today = isToday(day)

                            const cls = [
                                s.dayCell,
                                outside ? s.dayOutside : '',
                                inBetween ? s.dayInRange : '',
                                single
                                    ? s.daySingleSelected
                                    : isStart
                                      ? s.dayRangeStart
                                      : isEnd
                                        ? s.dayRangeEnd
                                        : '',
                                today && !isStart && !isEnd ? s.dayToday : '',
                            ]
                                .filter(Boolean)
                                .join(' ')

                            return (
                                <button
                                    key={day.toISOString()}
                                    type="button"
                                    className={cls}
                                    onClick={() => handleDayClick(day)}
                                    onMouseEnter={() => {
                                        if (draftStart) setHoverDate(day)
                                    }}
                                >
                                    {format(day, 'd')}
                                </button>
                            )
                        })}
                    </div>

                    <div className={s.hintRow}>
                        <span>
                            {draftStart
                                ? 'Chọn ngày kết thúc'
                                : 'Chọn ngày bắt đầu'}
                        </span>
                        <div className={s.presetRow}>
                            {[
                                { label: '1 tuần', days: 6 },
                                { label: '2 tuần', days: 13 },
                                { label: '4 tuần', days: 27 },
                            ].map((p) => (
                                <button
                                    key={p.label}
                                    type="button"
                                    className={s.presetBtn}
                                    onClick={() => applyPresetDays(p.days)}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
