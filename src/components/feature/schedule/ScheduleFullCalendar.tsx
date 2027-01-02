import React, { useMemo, useRef, useEffect } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import type {
    EventContentArg,
    DatesSetArg,
    EventClickArg,
    EventDropArg,
} from '@fullcalendar/core'
import { useUIStore } from '@/stores/ui.store'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import { formatMinutes, parseHHMM } from '@/lib/scheduleConfig'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import {
    formatSessionStatus,
    formatSlotBadge,
    getClassPalette,
    getConflictStyle,
} from './scheduleColors'
import type { SchedulePerspective } from './views/PeriodGridView'
import s from './ScheduleFullCalendar.module.css'
import type { CalendarSession } from '@/types/schedule.types'

export interface ScheduleFullCalendarProps {
    sessions: CalendarSession[]
    currentView?: 'timeGridWeek' | 'dayGridMonth'
    perspective?: SchedulePerspective
    initialDate?: string
    onViewChange?: (view: 'timeGridWeek' | 'dayGridMonth') => void
    onDatesSet?: (dates: {
        start: Date
        end: Date
        startStr: string
        endStr: string
    }) => void
    onEventClick?: (session: CalendarSession) => void
    editable?: boolean
    slotSnapDuration?: string
    onEventDrop?: (info: {
        session: CalendarSession
        newDate: string
        newStartTime: string
        newEndTime: string
        revert: () => void
    }) => void
    isLoading?: boolean
    isProposalPreview?: boolean
}

export const ScheduleFullCalendar: React.FC<ScheduleFullCalendarProps> = ({
    sessions,
    currentView = 'timeGridWeek',
    perspective = 'class',
    initialDate,
    onViewChange,
    onDatesSet,
    onEventClick,
    editable = false,
    slotSnapDuration,
    onEventDrop,
    isLoading = false,
    isProposalPreview = false,
}) => {
    const calendarRef = useRef<FullCalendar>(null)
    const theme = useUIStore((st) => st.theme)
    const { config, slots } = useScheduleConfig()

    const slotMinTime = useMemo(() => {
        const openMin = parseHHMM(config.open_time) ?? 8 * 60
        const min = Math.max(5 * 60, openMin - 30)
        return `${formatMinutes(min)}:00`
    }, [config.open_time])

    const slotMaxTime = useMemo(() => {
        const closeMin = parseHHMM(config.close_time) ?? 21 * 60 + 30
        const max = Math.min(23 * 60 + 30, closeMin + 30)
        return `${formatMinutes(max)}:00`
    }, [config.close_time])

    useEffect(() => {
        if (calendarRef.current) {
            const api = calendarRef.current.getApi()
            if (api.view.type !== currentView) {
                api.changeView(currentView)
            }
        }
    }, [currentView])

    useEffect(() => {
        if (initialDate && calendarRef.current) {
            const api = calendarRef.current.getApi()
            api.gotoDate(initialDate)
        }
    }, [initialDate])

    const events = useMemo(() => {
        const conflictStyle = getConflictStyle(theme)
        return sessions.map((item) => {
            const dateStr = item.session_date
            const startTime = item.start_time
                ? item.start_time.slice(0, 5)
                : '08:00'
            const endTime = item.end_time ? item.end_time.slice(0, 5) : '10:00'
            const classKey = item.class_name || item.class_id || 'default'
            const isConflict = item.is_conflict === true
            const palette = getClassPalette(classKey, theme)

            const primaryTitle =
                perspective === 'teacher'
                    ? item.teacher_name || 'Chưa gán GV'
                    : perspective === 'room'
                      ? item.room_name || 'Chưa gán phòng'
                      : item.class_name || 'Lớp học'

            const secondaryLine =
                perspective === 'teacher'
                    ? `${item.room_name || 'Chưa gán phòng'} · ${item.class_name || 'Lớp học'}`
                    : perspective === 'room'
                      ? `${item.teacher_name || 'Chưa gán GV'} · ${item.class_name || 'Lớp học'}`
                      : `${item.room_name || 'Chưa gán phòng'} · ${item.teacher_name || 'Chưa gán GV'}`

            return {
                id: item.session_id || `${dateStr}-${startTime}`,
                title: primaryTitle,
                start: `${dateStr}T${startTime}:00`,
                end: `${dateStr}T${endTime}:00`,
                extendedProps: {
                    raw: item,
                    palette,
                    conflictStyle,
                    secondaryLine,
                    className: item.class_name || 'Lớp học',
                    teacherName: item.teacher_name || 'Chưa gán GV',
                    roomName: item.room_name || 'Chưa gán phòng',
                    status:
                        item.status ||
                        (isProposalPreview ? 'proposal' : 'scheduled'),
                    isProposal: isProposalPreview || item.status === 'proposal',
                    isConflict,
                    slotLabel: formatSlotBadge(
                        item.time_slots,
                        item.start_time,
                        item.end_time,
                        slots
                    ),
                },
            }
        })
    }, [sessions, isProposalPreview, theme, perspective, slots])

    const handleEventClick = (info: EventClickArg) => {
        const raw = info.event.extendedProps.raw as CalendarSession | undefined
        if (raw && onEventClick) {
            onEventClick(raw)
        }
    }

    const handleEventDrop = (info: EventDropArg) => {
        const raw = info.event.extendedProps.raw as CalendarSession | undefined
        if (!raw || !onEventDrop || !info.event.start) {
            info.revert()
            return
        }
        const pad = (n: number) => String(n).padStart(2, '0')
        const st = info.event.start
        const newDate = `${st.getFullYear()}-${pad(st.getMonth() + 1)}-${pad(st.getDate())}`
        const newStartTime = `${pad(st.getHours())}:${pad(st.getMinutes())}`
        const et =
            info.event.end ??
            new Date(
                st.getTime() +
                    Math.max(
                        15,
                        (parseHHMM(raw.end_time?.slice(0, 5) || '09:30') ??
                            570) -
                            (parseHHMM(raw.start_time?.slice(0, 5) || '08:00') ??
                                480)
                    ) *
                        60_000
            )
        const newEndTime = `${pad(et.getHours())}:${pad(et.getMinutes())}`
        onEventDrop({
            session: raw,
            newDate,
            newStartTime,
            newEndTime,
            revert: info.revert,
        })
    }

    const renderEventContent = (eventInfo: EventContentArg) => {
        const { extendedProps, title } = eventInfo.event
        const palette = extendedProps.palette as ReturnType<
            typeof getClassPalette
        >
        const conflictStyle = extendedProps.conflictStyle as ReturnType<
            typeof getConflictStyle
        >
        const secondaryLine = extendedProps.secondaryLine as string
        const className = extendedProps.className as string
        const teacherName = extendedProps.teacherName as string
        const roomName = extendedProps.roomName as string
        const status = extendedProps.status as string
        const isProposal = extendedProps.isProposal as boolean
        const isConflict = extendedProps.isConflict as boolean
        const slotLabel = extendedProps.slotLabel as string

        let statusText = slotLabel
        let badgeBg = palette.chipBg
        let badgeText = palette.text

        if (isConflict) {
            statusText = 'Xung đột'
            badgeBg = conflictStyle.chipBg
            badgeText = conflictStyle.textColor
        } else if (isProposal) {
            statusText = 'Đề xuất'
        } else if (status === 'completed') {
            statusText = 'Đã học'
        } else if (status === 'cancelled') {
            statusText = 'Đã hủy'
            badgeBg = conflictStyle.chipBg
            badgeText = conflictStyle.textColor
        } else if (status === 'in_progress') {
            statusText = 'Đang học'
        }

        const isMonthView = eventInfo.view.type === 'dayGridMonth'

        const cardStyle: React.CSSProperties = isConflict
            ? {
                  backgroundColor: palette.bg,
                  backgroundImage: conflictStyle.backgroundImage,
                  borderColor: conflictStyle.borderColor,
                  color: conflictStyle.textColor,
              }
            : {
                  backgroundColor: palette.bg,
                  borderColor: palette.border,
                  color: palette.text,
              }

        const tooltipContent = (
            <div className={s.tooltipContent}>
                <div className={s.tooltipTitle}>{className}</div>
                <div>
                    Khung giờ: {slotLabel} ({eventInfo.timeText})
                </div>
                <div>Phòng học: {roomName}</div>
                <div>Giáo viên: {teacherName}</div>
                <div>Trạng thái: {formatSessionStatus(status)}</div>
            </div>
        )

        return (
            <StyledTooltip content={tooltipContent}>
                <div
                    className={`${s.eventCard} ${isProposal && !isConflict ? s.proposalCard : ''}`}
                    style={cardStyle}
                >
                    <div className={s.eventHeader}>
                        <span className={s.titleGroup}>
                            <span
                                className={s.classDot}
                                style={{
                                    background: isConflict
                                        ? conflictStyle.borderColor
                                        : palette.dot,
                                }}
                                aria-hidden="true"
                            />
                            <span className={s.eventClassName}>{title}</span>
                        </span>
                        <span
                            className={s.statusBadge}
                            style={{
                                backgroundColor: badgeBg,
                                color: badgeText,
                            }}
                        >
                            {statusText}
                        </span>
                    </div>

                    {!isMonthView && (
                        <div className={s.eventDetails}>
                            <div className={s.detailRow}>{secondaryLine}</div>
                            <div className={s.eventTime}>
                                {eventInfo.timeText}
                            </div>
                        </div>
                    )}
                </div>
            </StyledTooltip>
        )
    }

    return (
        <div className={s.calendarWrapper}>
            {isLoading && (
                <div className={s.loadingOverlay}>
                    <span className={s.loadingSpinner} aria-hidden="true" />
                    <span>Đang tải dữ liệu thời khóa biểu...</span>
                </div>
            )}
            <FullCalendar
                ref={calendarRef}
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView={currentView}
                initialDate={initialDate}
                headerToolbar={{
                    left: 'prev,next today',
                    center: 'title',
                    right: 'timeGridWeek,dayGridMonth',
                }}
                buttonText={{
                    today: 'Hôm nay',
                    month: 'Tháng',
                    week: 'Tuần',
                }}
                buttonHints={{
                    prev: '',
                    next: '',
                    today: '',
                    month: '',
                    week: '',
                }}
                locale="vi"
                firstDay={1}
                slotMinTime={slotMinTime}
                slotMaxTime={slotMaxTime}
                slotDuration="00:30:00"
                allDaySlot={false}
                events={events}
                eventContent={renderEventContent}
                eventClick={handleEventClick}
                eventDrop={handleEventDrop}
                snapDuration={slotSnapDuration || '00:15:00'}
                datesSet={(arg: DatesSetArg) => {
                    if (onDatesSet) {
                        onDatesSet({
                            start: arg.start,
                            end: arg.end,
                            startStr: arg.startStr.split('T')[0],
                            endStr: arg.endStr.split('T')[0],
                        })
                    }
                    if (onViewChange && arg.view.type !== currentView) {
                        onViewChange(
                            arg.view.type as 'timeGridWeek' | 'dayGridMonth'
                        )
                    }
                }}
                height="auto"
                nowIndicator={true}
                editable={editable}
                eventStartEditable={editable}
                eventDurationEditable={false}
                selectable={false}
                expandRows={true}
                slotEventOverlap={false}
                eventMinHeight={36}
                dayMaxEvents={3}
                moreLinkText={(n) => `+${n} lớp`}
            />
        </div>
    )
}

export default ScheduleFullCalendar
