import { useState } from 'react'
import s from '../Class.module.css'
import ScheduleTodayCard from '@/components/common/card/ScheduleToday'
import SessionList from '../SessionList'
import StudentAttendanceCard, {
    type StudentClassRawSession,
} from '../components/StudentAttendanceCard'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import type { Lesson } from '@/components/common/typography/LessonItem'
import { useUIStore } from '@/stores/ui.store'

interface ClassScheduleTabProps {
    classId?: string
    rawSessions?: StudentClassRawSession[]
    todaySessions: Lesson[]
    allSessions: Lesson[]
    onOpenQrScanner: () => void
    onCheckInToday: () => void
}

const viewModeItems: SegItem[] = [
    { label: 'Tuần', value: 'week' },
    { label: 'Tháng', value: 'month' },
]

const QrSvg = () => (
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
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <path d="M14 14h3v3h-3z" />
        <path d="M17 17h4v4h-4z" />
        <path d="M14 21h1" />
        <path d="M21 14v1" />
    </svg>
)

export default function ClassScheduleTab({
    classId,
    rawSessions = [],
    todaySessions,
    allSessions,
    onOpenQrScanner,
    onCheckInToday,
}: ClassScheduleTabProps) {
    const [viewMode, setViewMode] = useState('week')
    const theme = useUIStore((state) => state.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    return (
        <div className={s.grid}>
            {classId && (
                <StudentAttendanceCard
                    classId={classId}
                    sessions={rawSessions}
                />
            )}
            <ScheduleTodayCard
                title="Lịch học hôm nay"
                sessions={todaySessions}
                mode={cardMode}
                onCheckIn={onCheckInToday}
                controls={
                    <div className={s.scheduleControls}>
                        <ButtonGlow
                            type="button"
                            variant="glass"
                            size="sm"
                            mode={cardMode}
                            glow={false}
                            leftIcon={<QrSvg />}
                            onClick={onOpenQrScanner}
                        >
                            Quét QR điểm danh
                        </ButtonGlow>
                        <SegmentedControl
                            items={viewModeItems}
                            value={viewMode}
                            onChange={setViewMode}
                            variant="glass"
                            mode={cardMode}
                            size="sm"
                        />
                    </div>
                }
            />
            <SessionList sessions={allSessions} />
        </div>
    )
}
