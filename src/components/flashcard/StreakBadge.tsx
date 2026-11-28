import { useEffect, useState } from 'react'
import { getDailyGoal } from '@/lib/self-study'
import { FlameIcon, SparklesIcon } from './FlashcardIcons'
import styles from './StreakBadge.module.css'

interface StreakBadgeProps {
    streakDays?: number
}

export function StreakBadge({
    streakDays: initialStreak = 0,
}: StreakBadgeProps) {
    const [streakDays, setStreakDays] = useState(initialStreak)
    const isHot = streakDays >= 7
    const [goalAchieved, setGoalAchieved] = useState(true)
    const [hour, setHour] = useState(new Date().getHours())

    useEffect(() => {
        const load = () =>
            void getDailyGoal()
                .then((goal) => {
                    setGoalAchieved(goal.is_achieved)
                    setStreakDays(goal.streak_count)
                })
                .catch(() => setGoalAchieved(true))
        load()
        const timer = window.setInterval(
            () => setHour(new Date().getHours()),
            60_000
        )
        window.addEventListener('self-study:updated', load)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener('self-study:updated', load)
        }
    }, [])

    const needsReminder = hour >= 20 && !goalAchieved

    return (
        <div
            className={`${styles.badge} ${isHot ? styles.hot : ''} ${needsReminder ? styles.reminder : ''}`}
            title={
                needsReminder ? 'Duy trì chuỗi ngày trước 23:59!' : undefined
            }
        >
            <div className={styles.iconWrapper}>
                {isHot ? (
                    <FlameIcon size={18} className={styles.fireAnimation} />
                ) : (
                    <SparklesIcon size={16} className={styles.normalIcon} />
                )}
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
