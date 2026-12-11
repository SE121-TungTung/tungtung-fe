import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Card from '@/components/common/card/Card'
import { UserAvatar } from '@/components/common/avatar'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { useSystemStreak } from '@/hooks/useSystemStreak'
import { toAvatarFrameProp } from '@/lib/streak'
import {
    ActivityColorIcon,
    ColorfulFlameIcon,
    TierBadgeIcon,
} from './StreakIcons'
import { StreakCalendarModal } from './StreakCalendarModal'
import s from './LearningStreakCard.module.css'

export const LearningStreakCard: React.FC = () => {
    const navigate = useNavigate()
    const user = useSession((state) => state.user)
    const theme = useUIStore((state) => state.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const { data: streak, isLoading } = useSystemStreak(true)
    const [calendarOpen, setCalendarOpen] = useState(false)

    const currentStreak = streak?.current_streak ?? 0
    const longestStreak = streak?.longest_streak ?? 0
    const todayCompleted = streak?.today_completed ?? false
    const activeDaysThisMonth = streak?.active_days_this_month ?? 0
    const currentTier = streak?.current_tier ?? null
    const nextTier = streak?.next_tier ?? null
    const streakFrame = toAvatarFrameProp(currentTier)
    const enabledActivities = (streak?.today_activities || []).filter(
        (a) => a.enabled
    )

    const nextProgressPct = (() => {
        if (!nextTier) return 100
        const prevMin = currentTier?.min_days ?? 0
        const span = Math.max(1, nextTier.min_days - prevMin)
        return Math.min(
            100,
            Math.max(0, Math.round(((currentStreak - prevMin) / span) * 100))
        )
    })()

    return (
        <>
            <Card variant="glass" mode={cardMode} className={s.card}>
                <div className={s.header}>
                    <div className={s.headerLeft}>
                        <ColorfulFlameIcon
                            size={22}
                            active={todayCompleted || currentStreak > 0}
                        />
                        <h3 className={s.title}>CHUỖI HỌC TẬP TOÀN HỆ THỐNG</h3>
                    </div>
                    <button
                        type="button"
                        className={s.calendarLink}
                        onClick={() => setCalendarOpen(true)}
                    >
                        Xem lịch &amp; huy hiệu ›
                    </button>
                </div>

                <div className={s.heroRow}>
                    <UserAvatar
                        userId={user?.id}
                        src={user?.avatarUrl}
                        name={
                            user
                                ? `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
                                  user.email
                                : 'Student'
                        }
                        size={52}
                        streakFrame={streakFrame}
                    />
                    <div className={s.heroInfo}>
                        <div className={s.streakRow}>
                            <strong className={s.streakNum}>
                                {isLoading ? '...' : currentStreak}
                            </strong>
                            <span className={s.streakUnit}>ngày liên tiếp</span>
                            <span
                                className={
                                    todayCompleted
                                        ? s.statusDone
                                        : s.statusPending
                                }
                            >
                                {todayCompleted
                                    ? 'Hôm nay đã đạt'
                                    : 'Chưa hoàn thành hôm nay'}
                            </span>
                        </div>
                        <div className={s.metaLine}>
                            <span>Kỷ lục: {longestStreak} ngày</span>
                            <span>·</span>
                            <span>Tháng này: {activeDaysThisMonth} ngày</span>
                            {currentTier && (
                                <>
                                    <span>·</span>
                                    <span
                                        className={s.tierInline}
                                        style={{
                                            color: currentTier.badge_color,
                                        }}
                                    >
                                        <TierBadgeIcon
                                            iconKey={currentTier.badge_icon_key}
                                            color={currentTier.badge_color}
                                            imageUrl={
                                                currentTier.badge_image_url
                                            }
                                            size={14}
                                        />
                                        <span>{currentTier.badge_label}</span>
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {nextTier && (
                    <div className={s.nextTierWrap}>
                        <div className={s.nextTierLabels}>
                            <span>
                                Tiếp theo: <strong>{nextTier.name}</strong> (
                                {nextTier.min_days} ngày)
                            </span>
                            <span>
                                Còn {streak?.days_to_next_tier ?? 0} ngày
                            </span>
                        </div>
                        <div className={s.progressTrack}>
                            <div
                                className={s.progressFill}
                                style={{ width: `${nextProgressPct}%` }}
                            />
                        </div>
                    </div>
                )}

                <div className={s.chipsRow}>
                    {enabledActivities.map((act) => (
                        <button
                            key={act.activity_type}
                            type="button"
                            className={`${s.actChip} ${act.qualifies_streak ? s.actChipDone : ''}`}
                            onClick={() => navigate(act.action_route)}
                            title={`${act.label}: ${act.current_count}/${act.min_count} ${act.unit}`}
                        >
                            <ActivityColorIcon
                                type={act.activity_type}
                                size={15}
                            />
                            <span>{act.label}</span>
                            <strong>
                                {act.current_count}/{act.min_count}
                            </strong>
                        </button>
                    ))}
                </div>
            </Card>

            {streak && (
                <StreakCalendarModal
                    isOpen={calendarOpen}
                    onClose={() => setCalendarOpen(false)}
                    currentStreak={streak.current_streak}
                    longestStreak={streak.longest_streak}
                    totalActiveDays={streak.total_active_days}
                    allTiers={streak.all_tiers}
                    currentTier={streak.current_tier}
                />
            )}
        </>
    )
}
