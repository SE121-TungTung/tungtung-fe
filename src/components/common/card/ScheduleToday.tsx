import React from 'react'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import s from './ScheduleToday.module.css'
import LessonItem, {
    type Lesson,
} from '@/components/common/typography/LessonItem'
import Icon from '@/assets/Escape Top Right.svg'
import Skeleton from '@/components/effect/Skeleton'

export interface ScheduleTodayCardProps {
    title?: React.ReactNode
    sessions: Lesson[]
    onCheckIn?: () => void
    mode?: 'light' | 'dark'
    controls?: React.ReactNode
    isLoading?: boolean
    emptyText?: string
}

export default function ScheduleTodayCard({
    title = 'Lịch học hôm nay',
    sessions,
    onCheckIn,
    mode = 'light',
    controls,
    isLoading = false,
    emptyText = 'Hôm nay bạn không có lịch học.',
}: ScheduleTodayCardProps) {
    const hasSessions = sessions.length > 0
    const isAllCheckedIn =
        hasSessions && sessions.every((s) => s.attendanceTaken)

    return (
        <section className={`${s.root} ${s[mode]}`}>
            <header className={s.header}>
                <div>
                    <h3 className={s.h}>{title}</h3>
                    <span className={s.underline} />
                </div>
                <div className={s.controls}>
                    {controls}
                    {onCheckIn && !isLoading && hasSessions && (
                        <ButtonGlow
                            size="sm"
                            variant="outline"
                            mode={mode}
                            onClick={onCheckIn}
                            disabled={isAllCheckedIn}
                            rightIcon={
                                !isAllCheckedIn ? (
                                    <img src={Icon} alt="checkin icon" />
                                ) : undefined
                            }
                        >
                            {isAllCheckedIn ? 'Đã điểm danh' : 'Điểm danh ngay'}
                        </ButtonGlow>
                    )}
                </div>
            </header>

            <div className={s.panel}>
                {isLoading ? (
                    <div className={s.grid}>
                        <Skeleton
                            height={100}
                            variant="rect"
                            count={2}
                            style={{
                                borderRadius: '12px',
                                marginBottom: '12px',
                            }}
                        />
                    </div>
                ) : sessions.length === 0 ? (
                    <div className={s.empty}>{emptyText}</div>
                ) : (
                    <div className={s.grid}>
                        {sessions.map((x) => (
                            <LessonItem key={x.id} {...x} mode={mode} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    )
}
