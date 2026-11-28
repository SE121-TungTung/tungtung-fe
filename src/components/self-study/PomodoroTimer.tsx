import { useCallback, useEffect, useRef, useState } from 'react'
import { logPomodoro } from '@/lib/self-study'
import styles from './PomodoroTimer.module.css'

type Mode = 'focus' | 'break'
const STORAGE_KEY = 'self-study-pomodoro-v1'
const durationFor = (mode: Mode) => (mode === 'focus' ? 25 * 60 : 5 * 60)
interface SavedTimer {
    mode: Mode
    endTime: number | null
    remaining: number
}

function readSaved(): SavedTimer {
    try {
        const value = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || 'null'
        ) as SavedTimer | null
        if (!value || (value.mode !== 'focus' && value.mode !== 'break'))
            return {
                mode: 'focus',
                endTime: null,
                remaining: durationFor('focus'),
            }
        if (value.endTime && value.endTime > Date.now())
            return {
                ...value,
                remaining: Math.max(
                    0,
                    Math.ceil((value.endTime - Date.now()) / 1000)
                ),
            }
        return {
            mode: value.mode,
            endTime: null,
            remaining:
                value.remaining > 0 ? value.remaining : durationFor(value.mode),
        }
    } catch {
        return { mode: 'focus', endTime: null, remaining: durationFor('focus') }
    }
}

function ringBell() {
    try {
        const audio = new AudioContext()
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = 880
        gain.gain.setValueAtTime(0.001, audio.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.18, audio.currentTime + 0.04)
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.65)
        oscillator.connect(gain)
        gain.connect(audio.destination)
        oscillator.start()
        oscillator.stop(audio.currentTime + 0.7)
        window.setTimeout(() => void audio.close(), 800)
    } catch {
        /* Audio may be unavailable or blocked by browser settings. */
    }
}

export function PomodoroTimer() {
    const [timer, setTimer] = useState<SavedTimer>(readSaved)
    const [message, setMessage] = useState('')
    const finishHandled = useRef(false)
    const remaining = timer.endTime
        ? Math.max(0, Math.ceil((timer.endTime - Date.now()) / 1000))
        : timer.remaining

    useEffect(() => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ ...timer, remaining })
        )
    }, [timer, remaining])
    useEffect(() => {
        if (!timer.endTime) return
        finishHandled.current = false
        const update = () => {
            const left = Math.max(
                0,
                Math.ceil((timer.endTime! - Date.now()) / 1000)
            )
            if (left > 0) {
                setTimer((current) =>
                    current.endTime === timer.endTime &&
                    current.remaining !== left
                        ? { ...current, remaining: left }
                        : current
                )
                return
            }
            if (finishHandled.current) return
            finishHandled.current = true
            ringBell()
            if (timer.mode === 'focus') {
                void logPomodoro(25)
                    .then((result) =>
                        setMessage(
                            result.is_achieved
                                ? 'Mục tiêu ngày đã hoàn thành — tuyệt vời!'
                                : 'Đã cộng 25 phút học tập trung.'
                        )
                    )
                    .catch((error: unknown) =>
                        setMessage(
                            error instanceof Error
                                ? error.message
                                : 'Không lưu được phiên học.'
                        )
                    )
                setTimer({
                    mode: 'break',
                    endTime: null,
                    remaining: durationFor('break'),
                })
            } else {
                setMessage(
                    'Giờ nghỉ đã kết thúc. Sẵn sàng cho phiên tập trung tiếp theo?'
                )
                setTimer({
                    mode: 'focus',
                    endTime: null,
                    remaining: durationFor('focus'),
                })
            }
        }
        update()
        const interval = window.setInterval(update, 250)
        const onVisibility = () => update()
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            window.clearInterval(interval)
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [timer.endTime, timer.mode])

    const start = useCallback(() => {
        setMessage('')
        setTimer((current) => ({
            ...current,
            endTime: Date.now() + current.remaining * 1000,
        }))
    }, [])
    const pause = useCallback(
        () =>
            setTimer((current) => ({
                ...current,
                endTime: null,
                remaining: current.endTime
                    ? Math.max(
                          0,
                          Math.ceil((current.endTime - Date.now()) / 1000)
                      )
                    : current.remaining,
            })),
        []
    )
    const reset = useCallback(
        () =>
            setTimer((current) => ({
                ...current,
                endTime: null,
                remaining: durationFor(current.mode),
            })),
        []
    )
    const setMode = (mode: Mode) => {
        setMessage('')
        setTimer({ mode, endTime: null, remaining: durationFor(mode) })
    }
    const minutes = Math.floor(remaining / 60)
        .toString()
        .padStart(2, '0')
    const seconds = (remaining % 60).toString().padStart(2, '0')
    const progress = 1 - remaining / durationFor(timer.mode)

    return (
        <section className={styles.widget} aria-label="Đồng hồ Pomodoro">
            <p className={styles.kicker}>POMODORO</p>
            <h2>
                {timer.mode === 'focus' ? 'Thời gian tập trung' : 'Nghỉ ngắn'}
            </h2>
            <div className={styles.modes}>
                <button
                    className={timer.mode === 'focus' ? styles.active : ''}
                    onClick={() => setMode('focus')}
                >
                    Tập trung · 25 phút
                </button>
                <button
                    className={timer.mode === 'break' ? styles.active : ''}
                    onClick={() => setMode('break')}
                >
                    Nghỉ · 5 phút
                </button>
            </div>
            <div className={styles.clock} aria-live="off">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                    <circle cx="60" cy="60" r="52" />
                    <circle
                        className={styles.progress}
                        cx="60"
                        cy="60"
                        r="52"
                        style={{
                            strokeDasharray: `${2 * Math.PI * 52}`,
                            strokeDashoffset: `${2 * Math.PI * 52 * (1 - progress)}`,
                        }}
                    />
                </svg>
                <strong>
                    {minutes}:{seconds}
                </strong>
            </div>
            <div className={styles.actions}>
                {timer.endTime ? (
                    <button className={styles.primary} onClick={pause}>
                        Tạm dừng
                    </button>
                ) : (
                    <button className={styles.primary} onClick={start}>
                        {remaining < durationFor(timer.mode)
                            ? 'Tiếp tục'
                            : 'Bắt đầu'}
                    </button>
                )}
                <button onClick={reset}>Đặt lại</button>
            </div>
            {message && (
                <p className={styles.message} role="status">
                    {message}
                </p>
            )}
            <p className={styles.caption}>
                Đổi tab hay khóa màn hình, đồng hồ vẫn tính theo thời gian thực.
            </p>
        </section>
    )
}
