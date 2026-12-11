import { useSystemStreak } from '@/hooks/useSystemStreak'
import { ColorfulFlameIcon } from '@/components/feature/streak/StreakIcons'
import styles from './StreakBadge.module.css'

interface StreakBadgeProps {
    streakDays?: number
}

export function StreakBadge({
    streakDays: initialStreak = 0,
}: StreakBadgeProps) {
    const { data: streak } = useSystemStreak(true)
    const streakDays = streak?.current_streak ?? initialStreak
    const goalAchieved = streak?.today_completed ?? true
    const isHot = streakDays >= 7
    const hour = new Date().getHours()
    const needsReminder = hour >= 20 && !goalAchieved && streakDays > 0

    return (
        <div
            className={`${styles.badge} ${isHot ? styles.hot : ''} ${needsReminder ? styles.reminder : ''}`}
            title={
                needsReminder ? 'Duy trì chuỗi ngày trước 23:59!' : undefined
            }
        >
            <div className={styles.iconWrapper}>
                <ColorfulFlameIcon
                    size={18}
                    active={goalAchieved || streakDays > 0}
                    className={isHot ? styles.fireAnimation : undefined}
                />
            </div>
            <div className={styles.content}>
                <span className={styles.value}>{streakDays}</span>
                <span className={styles.label}>
                    {needsReminder
                        ? 'Duy trì chuỗi trước 23:59!'
                        : 'ngày liên tiếp'}
                </span>
            </div>
        </div>
    )
}
