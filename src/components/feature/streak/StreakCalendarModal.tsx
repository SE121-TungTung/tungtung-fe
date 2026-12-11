import React, { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/core/Modal'
import { getStreakCalendar } from '@/lib/streak'
import type { StreakTier, StreakCalendarDay } from '@/types/streak'
import {
    ActivityColorIcon,
    ColorfulFlameIcon,
    TierBadgeIcon,
} from './StreakIcons'
import s from './StreakCalendarModal.module.css'

interface StreakCalendarModalProps {
    isOpen: boolean
    onClose: () => void
    currentStreak: number
    longestStreak: number
    totalActiveDays: number
    allTiers: StreakTier[]
    currentTier: StreakTier | null
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export const StreakCalendarModal: React.FC<StreakCalendarModalProps> = ({
    isOpen,
    onClose,
    currentStreak,
    longestStreak,
    totalActiveDays,
    allTiers,
    currentTier,
}) => {
    const now = new Date()
    const [year, setYear] = useState(now.getFullYear())
    const [month, setMonth] = useState(now.getMonth() + 1)
    const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null)
    const [activeSection, setActiveSection] = useState<'calendar' | 'tiers'>(
        'calendar'
    )

    const { data: calendarData, isLoading } = useQuery({
        queryKey: ['streak-calendar', year, month],
        queryFn: () => getStreakCalendar(year, month),
        enabled: isOpen,
    })

    const dayMap = useMemo(() => {
        const map = new Map<string, StreakCalendarDay>()
        for (const d of calendarData?.days || []) {
            map.set(d.date, d)
        }
        return map
    }, [calendarData])

    const calendarCells = useMemo(() => {
        const firstDay = new Date(year, month - 1, 1)
        const totalDays = new Date(year, month, 0).getDate()
        // Convert JS getDay() (0=Sun) to Monday-first index (0=Mon..6=Sun)
        const leadingBlanks = (firstDay.getDay() + 6) % 7
        const cells: Array<{
            dayNum: number | null
            dateStr: string | null
            info?: StreakCalendarDay
        }> = []

        for (let i = 0; i < leadingBlanks; i++) {
            cells.push({ dayNum: null, dateStr: null })
        }
        for (let d = 1; d <= totalDays; d++) {
            const mm = String(month).padStart(2, '0')
            const dd = String(d).padStart(2, '0')
            const dateStr = `${year}-${mm}-${dd}`
            cells.push({
                dayNum: d,
                dateStr,
                info: dayMap.get(dateStr),
            })
        }
        return cells
    }, [year, month, dayMap])

    const selectedDayInfo = selectedDateStr ? dayMap.get(selectedDateStr) : null

    const handlePrevMonth = () => {
        setSelectedDateStr(null)
        if (month === 1) {
            setYear((y) => y - 1)
            setMonth(12)
        } else {
            setMonth((m) => m - 1)
        }
    }

    const handleNextMonth = () => {
        setSelectedDateStr(null)
        if (month === 12) {
            setYear((y) => y + 1)
            setMonth(1)
        } else {
            setMonth((m) => m + 1)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Hành Trình Chuỗi Học Tập"
        >
            <div className={s.container}>
                {/* Summary strip */}
                <div className={s.summaryGrid}>
                    <div className={s.summaryItem}>
                        <ColorfulFlameIcon
                            size={22}
                            active={currentStreak > 0}
                        />
                        <div>
                            <span className={s.summaryLabel}>
                                Chuỗi hiện tại
                            </span>
                            <strong className={s.summaryValue}>
                                {currentStreak} ngày
                            </strong>
                        </div>
                    </div>
                    <div className={s.summaryItem}>
                        <TierBadgeIcon
                            iconKey={currentTier?.badge_icon_key || 'crown'}
                            color={currentTier?.badge_color || '#f59e0b'}
                            imageUrl={currentTier?.badge_image_url}
                            size={22}
                        />
                        <div>
                            <span className={s.summaryLabel}>
                                Kỷ lục dài nhất
                            </span>
                            <strong className={s.summaryValue}>
                                {longestStreak} ngày
                            </strong>
                        </div>
                    </div>
                    <div className={s.summaryItem}>
                        <TierBadgeIcon
                            iconKey="star"
                            color="#2484b5"
                            size={22}
                        />
                        <div>
                            <span className={s.summaryLabel}>
                                Tổng ngày học
                            </span>
                            <strong className={s.summaryValue}>
                                {totalActiveDays} ngày
                            </strong>
                        </div>
                    </div>
                </div>

                {/* Section Switcher */}
                <div className={s.tabsRow}>
                    <button
                        type="button"
                        className={`${s.tabBtn} ${activeSection === 'calendar' ? s.tabBtnActive : ''}`}
                        onClick={() => setActiveSection('calendar')}
                    >
                        Lịch hoạt động
                    </button>
                    <button
                        type="button"
                        className={`${s.tabBtn} ${activeSection === 'tiers' ? s.tabBtnActive : ''}`}
                        onClick={() => setActiveSection('tiers')}
                    >
                        Cấp độ &amp; Khung Avatar ({allTiers.length})
                    </button>
                </div>

                {activeSection === 'calendar' ? (
                    <div className={s.calendarSection}>
                        <div className={s.monthNav}>
                            <button
                                type="button"
                                className={s.navBtn}
                                onClick={handlePrevMonth}
                            >
                                ‹ Tháng trước
                            </button>
                            <div className={s.monthTitle}>
                                <strong>
                                    Tháng {month}/{year}
                                </strong>
                                <span>
                                    {calendarData?.active_days_count ?? 0} ngày
                                    đạt chuỗi
                                </span>
                            </div>
                            <button
                                type="button"
                                className={s.navBtn}
                                onClick={handleNextMonth}
                            >
                                Tháng sau ›
                            </button>
                        </div>

                        <div className={s.weekdaysRow}>
                            {WEEKDAYS.map((w) => (
                                <div key={w} className={s.weekdayCell}>
                                    {w}
                                </div>
                            ))}
                        </div>

                        {isLoading ? (
                            <div className={s.loadingBox}>
                                Đang tải lịch hoạt động...
                            </div>
                        ) : (
                            <div className={s.daysGrid}>
                                {calendarCells.map((cell, idx) => {
                                    if (!cell.dayNum || !cell.dateStr) {
                                        return (
                                            <div
                                                key={`empty-${idx}`}
                                                className={s.dayBlank}
                                            />
                                        )
                                    }
                                    const qualifies = Boolean(
                                        cell.info?.qualifies_streak
                                    )
                                    const hasAny =
                                        (cell.info?.total_count || 0) > 0
                                    const isSelected =
                                        selectedDateStr === cell.dateStr
                                    return (
                                        <button
                                            key={cell.dateStr}
                                            type="button"
                                            onClick={() =>
                                                setSelectedDateStr(cell.dateStr)
                                            }
                                            className={`${s.dayCell} ${
                                                qualifies
                                                    ? s.dayQualifies
                                                    : hasAny
                                                      ? s.dayPartial
                                                      : ''
                                            } ${isSelected ? s.daySelected : ''}`}
                                        >
                                            <span>{cell.dayNum}</span>
                                            {qualifies && (
                                                <span className={s.dayDot} />
                                            )}
                                        </button>
                                    )
                                })}
                            </div>
                        )}

                        {selectedDateStr && (
                            <div className={s.detailPanel}>
                                <div className={s.detailHeader}>
                                    <strong>Ngày {selectedDateStr}</strong>
                                    <span
                                        className={
                                            selectedDayInfo?.qualifies_streak
                                                ? s.badgePass
                                                : s.badgeNeutral
                                        }
                                    >
                                        {selectedDayInfo?.qualifies_streak
                                            ? 'Đạt chuỗi ngày'
                                            : 'Chưa đạt ngưỡng chuỗi'}
                                    </span>
                                </div>
                                {selectedDayInfo &&
                                selectedDayInfo.activities.length > 0 ? (
                                    <ul className={s.activityList}>
                                        {selectedDayInfo.activities.map((a) => (
                                            <li
                                                key={a.activity_type}
                                                className={s.activityItem}
                                            >
                                                <span
                                                    className={s.activityName}
                                                >
                                                    <ActivityColorIcon
                                                        type={a.activity_type}
                                                        size={16}
                                                    />
                                                    <span>{a.label}</span>
                                                </span>
                                                <strong>
                                                    {a.count} {a.unit}
                                                </strong>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className={s.emptyDetail}>
                                        Không ghi nhận hoạt động học tập nào
                                        trong ngày này.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className={s.tiersGrid}>
                        {allTiers.map((tier) => {
                            const unlocked =
                                longestStreak >= tier.min_days ||
                                currentStreak >= tier.min_days
                            const isCurrent = currentTier?.id === tier.id
                            return (
                                <div
                                    key={tier.id}
                                    className={`${s.tierCard} ${unlocked ? s.tierUnlocked : s.tierLocked} ${isCurrent ? s.tierCurrent : ''}`}
                                >
                                    <div className={s.tierIconWrap}>
                                        <TierBadgeIcon
                                            iconKey={tier.badge_icon_key}
                                            color={tier.badge_color}
                                            imageUrl={tier.badge_image_url}
                                            size={28}
                                        />
                                    </div>
                                    <div className={s.tierInfo}>
                                        <div className={s.tierTop}>
                                            <strong>{tier.name}</strong>
                                            <span className={s.tierDaysPill}>
                                                {tier.min_days} ngày
                                            </span>
                                        </div>
                                        <span className={s.tierBadgeLabel}>
                                            {tier.badge_label}
                                        </span>
                                        {tier.description && (
                                            <p className={s.tierDesc}>
                                                {tier.description}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </Modal>
    )
}
