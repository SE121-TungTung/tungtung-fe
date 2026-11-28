import React, { useMemo, useRef, useEffect } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import type {
    EventContentArg,
    DatesSetArg,
    EventClickArg,
} from '@fullcalendar/core'
import s from './ScheduleFullCalendar.module.css'
import type { CalendarSession } from '@/types/schedule.types'

export interface ScheduleFullCalendarProps {
    sessions: CalendarSession[]
    currentView?: 'timeGridWeek' | 'dayGridMonth'
    onViewChange?: (view: 'timeGridWeek' | 'dayGridMonth') => void
    onDatesSet?: (dates: {
        start: Date
        end: Date
        startStr: string
        endStr: string
    }) => void
    onEventClick?: (session: CalendarSession) => void
    isLoading?: boolean
    isProposalPreview?: boolean
}

// Harmonious, modern color palette for distinct classes
const CLASS_PALETTES = [
    {
        bg: '#eff6ff',
        border: '#3b82f6',
        text: '#1d4ed8',
        badgeBg: '#dbeafe',
        badgeText: '#1e40af',
    }, // Blue
    {
        bg: '#f0fdf4',
        border: '#22c55e',
        text: '#15803d',
        badgeBg: '#dcfce7',
        badgeText: '#166534',
    }, // Green
    {
        bg: '#faf5ff',
        border: '#a855f7',
        text: '#7e22ce',
        badgeBg: '#f3e8ff',
        badgeText: '#6b21a8',
    }, // Purple
    {
        bg: '#fff7ed',
        border: '#f97316',
        text: '#c2410c',
        badgeBg: '#ffedd5',
        badgeText: '#9a3412',
    }, // Orange
    {
        bg: '#fdf2f8',
        border: '#ec4899',
        text: '#be185d',
        badgeBg: '#fce7f3',
        badgeText: '#9d174d',
    }, // Pink
    {
        bg: '#f0fdfa',
        border: '#14b8a6',
        text: '#0f766e',
        badgeBg: '#ccfbf1',
        badgeText: '#115e59',
    }, // Teal
    {
        bg: '#fefce8',
        border: '#eab308',
        text: '#a16207',
        badgeBg: '#fef9c3',
        badgeText: '#854d0e',
    }, // Amber
    {
        bg: '#eef2ff',
        border: '#6366f1',
        text: '#4338ca',
        badgeBg: '#e0e7ff',
        badgeText: '#3730a3',
    }, // Indigo
]

function getClassColor(classIdentifier: string) {
    if (!classIdentifier) return CLASS_PALETTES[0]
    let hash = 0
    for (let i = 0; i < classIdentifier.length; i++) {
        hash = classIdentifier.charCodeAt(i) + ((hash << 5) - hash)
    }
    const index = Math.abs(hash) % CLASS_PALETTES.length
    return CLASS_PALETTES[index]
}

export const ScheduleFullCalendar: React.FC<ScheduleFullCalendarProps> = ({
    sessions,
    currentView = 'timeGridWeek',
    onViewChange,
    onDatesSet,
    onEventClick,
    isLoading = false,
    isProposalPreview = false,
}) => {
    const calendarRef = useRef<FullCalendar>(null)

    // Sync view change when prop changes
    useEffect(() => {
        if (calendarRef.current) {
            const api = calendarRef.current.getApi()
            if (api.view.type !== currentView) {
                api.changeView(currentView)
            }
        }
    }, [currentView])

    // Convert sessions to FullCalendar events format
    const events = useMemo(() => {
        return sessions.map((item) => {
            const dateStr = item.session_date
            const startTime = item.start_time
                ? item.start_time.slice(0, 5)
                : '08:00'
            const endTime = item.end_time ? item.end_time.slice(0, 5) : '10:00'
            const classId = item.class_id || item.class_name || 'default'
            const isConflict = item.is_conflict === true
            const colors = isConflict
                ? {
                      bg: '#fef2f2',
                      border: '#ef4444',
                      text: '#991b1b',
                      badgeBg: '#fee2e2',
                      badgeText: '#b91c1c',
                  }
                : getClassColor(classId)

            const startIso = `${dateStr}T${startTime}:00`
            const endIso = `${dateStr}T${endTime}:00`

            return {
                id: item.session_id || `${dateStr}-${startTime}`,
                title: item.class_name || 'Lớp học',
                start: startIso,
                end: endIso,
                extendedProps: {
                    raw: item,
                    colors,
                    teacherName: item.teacher_name || 'Chưa gán GV',
                    roomName: item.room_name || 'Chưa gán phòng',
                    status:
                        item.status ||
                        (isProposalPreview ? 'proposal' : 'scheduled'),
                    topic: item.topic,
                    isProposal: isProposalPreview || item.status === 'proposal',
                    isConflict,
                },
            }
        })
    }, [sessions, isProposalPreview])

    const handleEventClick = (info: EventClickArg) => {
        if (onEventClick) {
            onEventClick(info.event.extendedProps.raw)
        }
    }

    const renderEventContent = (eventInfo: EventContentArg) => {
        const { extendedProps, title } = eventInfo.event
        const {
            colors,
            teacherName,
            roomName,
            status,
            isProposal,
            isConflict,
        } = extendedProps

        let statusText = 'Đã xếp'
        let badgeColor = colors.badgeBg
        let badgeTextColor = colors.badgeText

        if (isConflict) {
            statusText = '⚠ Xung đột'
            badgeColor = '#fee2e2'
            badgeTextColor = '#b91c1c'
        } else if (isProposal) {
            statusText = 'Đề xuất'
            badgeColor = '#fef3c7'
            badgeTextColor = '#b45309'
        } else if (status === 'completed') {
            statusText = 'Đã học'
            badgeColor = '#dcfce7'
            badgeTextColor = '#15803d'
        } else if (status === 'cancelled') {
            statusText = 'Đã hủy'
            badgeColor = '#fee2e2'
            badgeTextColor = '#b91c1c'
        } else if (status === 'in_progress') {
            statusText = 'Đang diễn ra'
            badgeColor = '#dbeafe'
            badgeTextColor = '#1d4ed8'
        }

        const isMonthView = eventInfo.view.type === 'dayGridMonth'

        return (
            <div
                className={`${s.eventCard} ${isConflict ? s.conflictCard : isProposal ? s.proposalCard : ''}`}
                style={{
                    backgroundColor: colors.bg,
                    borderLeft: `4px solid ${colors.border}`,
                    borderTop: `1px solid ${colors.border}40`,
                    borderRight: `1px solid ${colors.border}40`,
                    borderBottom: `1px solid ${colors.border}40`,
                    color: colors.text,
                }}
            >
                <div className={s.eventHeader}>
                    <span className={s.eventClassName} title={title}>
                        {isConflict && (
                            <span style={{ marginRight: 3 }}>⚠️</span>
                        )}
                        {title}
                    </span>
                    <span
                        className={s.statusBadge}
                        style={{
                            backgroundColor: badgeColor,
                            color: badgeTextColor,
                        }}
                    >
                        {statusText}
                    </span>
                </div>

                {!isMonthView && (
                    <div className={s.eventDetails}>
                        <div
                            className={s.detailRow}
                            title={`Giáo viên: ${teacherName}`}
                        >
                            <span className={s.detailIcon}>👨‍🏫</span>
                            <span>{teacherName}</span>
                        </div>
                        <div
                            className={s.detailRow}
                            title={`Phòng: ${roomName}`}
                        >
                            <span className={s.detailIcon}>🚪</span>
                            <span>{roomName}</span>
                        </div>
                        <div className={s.eventTime}>
                            ⏰ {eventInfo.timeText}
                        </div>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className={s.calendarWrapper}>
            {isLoading && (
                <div className={s.loadingOverlay}>
                    <span>⏳</span> Đang tải dữ liệu thời khóa biểu...
                </div>
            )}
            <FullCalendar
                ref={calendarRef}
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView={currentView}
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
                locale="vi"
                firstDay={1} // Monday
                slotMinTime="07:30:00"
                slotMaxTime="22:00:00"
                slotDuration="00:30:00"
                allDaySlot={false}
                events={events}
                eventContent={renderEventContent}
                eventClick={handleEventClick}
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
                editable={false}
                selectable={false}
                expandRows={true}
            />
        </div>
    )
}

export default ScheduleFullCalendar
