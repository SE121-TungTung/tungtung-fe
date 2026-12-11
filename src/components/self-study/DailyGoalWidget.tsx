import { useCallback, useEffect, useState } from 'react'
import { getDailyGoal, type DailyGoal } from '@/lib/self-study'
import styles from './DailyGoalWidget.module.css'

const tracks = [
    {
        key: 'quiz',
        title: 'Bài luyện tập',
        done: 'completed_quizzes',
        target: 'target_quizzes',
    },
    {
        key: 'cards',
        title: 'Thẻ đã ôn',
        done: 'completed_flashcards',
        target: 'target_flashcards',
    },
    {
        key: 'minutes',
        title: 'Phút tập trung',
        done: 'completed_study_minutes',
        target: 'target_study_minutes',
    },
] as const

export function DailyGoalWidget() {
    const [goal, setGoal] = useState<DailyGoal | null>(null)
    const [error, setError] = useState('')
    const [confetti, setConfetti] = useState(false)
    const load = useCallback(async () => {
        try {
            const next = await getDailyGoal()
            setGoal(next)
            setError('')
            if (
                next.is_achieved &&
                localStorage.getItem(`goal-celebrated-${next.goal_date}`) !==
                    '1'
            ) {
                setConfetti(true)
                localStorage.setItem(`goal-celebrated-${next.goal_date}`, '1')
                window.setTimeout(() => setConfetti(false), 3800)
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không tải được mục tiêu ngày'
            )
        }
    }, [])
    useEffect(() => {
        void load()
        const onUpdate = () => void load()
        window.addEventListener('self-study:updated', onUpdate)
        const poll = window.setInterval(load, 60_000)
        return () => {
            window.removeEventListener('self-study:updated', onUpdate)
            window.clearInterval(poll)
        }
    }, [load])

    const overall = goal
        ? Math.round(
              [
                  goal.target_quizzes
                      ? Math.min(
                            100,
                            (goal.completed_quizzes / goal.target_quizzes) * 100
                        )
                      : 100,
                  goal.target_flashcards
                      ? Math.min(
                            100,
                            (goal.completed_flashcards /
                                goal.target_flashcards) *
                                100
                        )
                      : 100,
                  goal.target_study_minutes
                      ? Math.min(
                            100,
                            (goal.completed_study_minutes /
                                goal.target_study_minutes) *
                                100
                        )
                      : 100,
              ].reduce((sum, value) => sum + value, 0) / 3
          )
        : 0
    return (
        <section
            className={styles.widget}
            aria-label="Mục tiêu học tập hôm nay"
        >
            {confetti && (
                <div className={styles.confetti} aria-hidden="true">
                    {Array.from({ length: 24 }, (_, i) => (
                        <i
                            key={i}
                            style={{
                                left: `${(i * 37) % 100}%`,
                                animationDelay: `${(i % 8) * 0.12}s`,
                                backgroundColor: [
                                    '#f59e0b',
                                    '#14b8a6',
                                    '#6366f1',
                                    '#ec4899',
                                ][i % 4],
                            }}
                        />
                    ))}
                </div>
            )}
            <header className={styles.header}>
                <div>
                    <p className={styles.kicker}>MỤC TIÊU HÔM NAY</p>
                    <h2>
                        {goal?.is_achieved
                            ? 'Bạn đã hoàn thành mục tiêu!'
                            : 'Tiến độ học tập'}
                    </h2>
                </div>
                <div className={styles.percent}>{overall}%</div>
            </header>
            {error ? (
                <p className={styles.error}>{error}</p>
            ) : goal ? (
                <>
                    <div className={styles.tracks}>
                        {tracks.map((track) => {
                            const done = goal[track.done]
                            const target = goal[track.target]
                            const percent = target
                                ? Math.min(
                                      100,
                                      Math.round((done / target) * 100)
                                  )
                                : 100
                            return (
                                <div className={styles.track} key={track.key}>
                                    <div>
                                        <span>{track.title}</span>
                                        <strong>
                                            {done} / {target}
                                        </strong>
                                    </div>
                                    <div className={styles.bar}>
                                        <i style={{ width: `${percent}%` }} />
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                    {goal.is_achieved && (
                        <p className={styles.celebration}>
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Tuyệt vời! Hẹn gặp bạn ngày mai.</span>
                        </p>
                    )}
                </>
            ) : (
                <p className={styles.muted}>Đang tải mục tiêu…</p>
            )}
        </section>
    )
}
