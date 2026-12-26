import type { WeeklySession } from '@/types/schedule.types'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { useUIStore } from '@/stores/ui.store'
import {
    formatSlotBadge,
    getClassPalette,
    getConflictStyle,
} from './scheduleColors'
import type { SchedulePerspective } from './views/PeriodGridView'
import s from './views/ScheduleViews.module.css'

interface SessionCardProps {
    session: WeeklySession
    compact?: boolean
    perspective?: SchedulePerspective
    onClick?: (session: WeeklySession) => void
}

export default function SessionCard({
    session,
    compact = false,
    perspective = 'class',
    onClick,
}: SessionCardProps) {
    const theme = useUIStore((st) => st.theme)
    const palette = getClassPalette(session.class_name, theme)
    const conflictStyle = getConflictStyle(theme)
    const isConflict = Boolean(session.is_conflict)
    const slotLabel = formatSlotBadge(
        undefined,
        session.start_time,
        session.end_time
    )

    const primaryTitle =
        perspective === 'teacher'
            ? session.teacher_name
            : perspective === 'room'
              ? session.room_name
              : session.class_name
    const secondaryCompact =
        perspective === 'teacher'
            ? session.class_name
            : perspective === 'room'
              ? session.class_name
              : session.room_name
    const secondaryFullLeft =
        perspective === 'teacher' ? session.class_name : session.teacher_name
    const secondaryFullRight =
        perspective === 'room' ? session.class_name : session.room_name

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

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation()
        onClick?.(session)
    }

    const tooltipContent = (
        <div className={s.tooltipBody}>
            <div className={s.tooltipHeader}>{session.class_name}</div>
            <div className={s.tooltipRow}>
                <span>Khung giờ:</span>
                <span>
                    {session.start_time.slice(0, 5)}–
                    {session.end_time.slice(0, 5)} ({slotLabel})
                </span>
            </div>
            <div className={s.tooltipRow}>
                <span>Giáo viên:</span>
                <span>{session.teacher_name}</span>
            </div>
            <div className={s.tooltipRow}>
                <span>Phòng học:</span>
                <span>{session.room_name}</span>
            </div>
            {session.topic && (
                <div className={s.tooltipRow}>
                    <span>Chủ đề:</span>
                    <span>{session.topic}</span>
                </div>
            )}
            {isConflict && (
                <div className={s.tooltipRow}>
                    <span>Trạng thái:</span>
                    <span>Xung đột lịch cần kiểm tra</span>
                </div>
            )}
        </div>
    )

    if (compact) {
        return (
            <StyledTooltip content={tooltipContent}>
                <button
                    type="button"
                    className={s.sessionCardCompact}
                    style={cardStyle}
                    onClick={handleClick}
                >
                    <div className={s.cardInner}>
                        <div className={s.cardTitleRow}>
                            <span
                                className={s.classDot}
                                style={{
                                    background: isConflict
                                        ? conflictStyle.borderColor
                                        : palette.dot,
                                }}
                                aria-hidden="true"
                            />
                            <span className={s.sessionTitle}>
                                {primaryTitle}
                            </span>
                        </div>
                        <div className={s.sessionMeta}>
                            {isConflict
                                ? `Xung đột · ${secondaryCompact}`
                                : `${slotLabel} · ${secondaryCompact}`}
                        </div>
                    </div>
                </button>
            </StyledTooltip>
        )
    }

    return (
        <button
            type="button"
            className={s.sessionCardFull}
            style={cardStyle}
            onClick={handleClick}
        >
            <div className={s.cardHeader}>
                <div className={s.cardTitleRow}>
                    <span
                        className={s.classDot}
                        style={{
                            background: isConflict
                                ? conflictStyle.borderColor
                                : palette.dot,
                        }}
                        aria-hidden="true"
                    />
                    <span className={s.sessionTitle}>{primaryTitle}</span>
                </div>
                <span
                    className={s.slotChip}
                    style={{
                        background: isConflict
                            ? conflictStyle.chipBg
                            : palette.chipBg,
                        color: isConflict
                            ? conflictStyle.textColor
                            : palette.text,
                    }}
                >
                    {isConflict
                        ? 'Xung đột'
                        : `${slotLabel} · ${session.start_time.slice(0, 5)}–${session.end_time.slice(0, 5)}`}
                </span>
            </div>
            <div className={s.cardBody}>
                <div className={s.cardInfo}>
                    <span>{secondaryFullLeft}</span>
                    <span aria-hidden="true">·</span>
                    <span>{secondaryFullRight}</span>
                </div>
                {session.topic && (
                    <div className={s.cardTopic}>{session.topic}</div>
                )}
            </div>
        </button>
    )
}
