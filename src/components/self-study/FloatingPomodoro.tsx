import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { logPomodoro } from '@/lib/self-study'
import { notifyStreakUpdated } from '@/hooks/useSystemStreak'
import s from './FloatingPomodoro.module.css'

type PomodoroMode = 'focus25' | 'focus15' | 'break5'

interface SavedTimer {
    mode: PomodoroMode
    endTime: number | null
    remaining: number
}

interface FloatingPomodoroProps {
    hidden?: boolean
}

const STORAGE_KEY = 'self-study-pomodoro-v1'

const MODE_CONFIG: Record<
    PomodoroMode,
    { label: string; shortLabel: string; seconds: number; focusMinutes: number }
> = {
    focus25: {
        label: 'Tập trung 25p',
        shortLabel: '25p',
        seconds: 25 * 60,
        focusMinutes: 25,
    },
    focus15: {
        label: 'Tập trung 15p',
        shortLabel: '15p',
        seconds: 15 * 60,
        focusMinutes: 15,
    },
    break5: {
        label: 'Nghỉ ngắn 5p',
        shortLabel: '5p',
        seconds: 5 * 60,
        focusMinutes: 0,
    },
}

function durationFor(mode: PomodoroMode): number {
    return MODE_CONFIG[mode]?.seconds ?? 25 * 60
}

function normalizeMode(raw: string | undefined): PomodoroMode {
    if (raw === 'focus15' || raw === 'break5' || raw === 'focus25') {
        return raw
    }
    if (raw === 'break') return 'break5'
    return 'focus25'
}

function readSaved(): SavedTimer {
    try {
        const raw = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || 'null'
        ) as Partial<SavedTimer> | null
        const mode = normalizeMode(raw?.mode)
        if (raw?.endTime && raw.endTime > Date.now()) {
            return {
                mode,
                endTime: raw.endTime,
                remaining: Math.max(
                    0,
                    Math.ceil((raw.endTime - Date.now()) / 1000)
                ),
            }
        }
        return {
            mode,
            endTime: null,
            remaining:
                raw?.remaining && raw.remaining > 0
                    ? raw.remaining
                    : durationFor(mode),
        }
    } catch {
        return {
            mode: 'focus25',
            endTime: null,
            remaining: durationFor('focus25'),
        }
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
        /* Audio may be blocked by browser policy. */
    }
}

export const FloatingPomodoro: React.FC<FloatingPomodoroProps> = ({
    hidden = false,
}) => {
    const queryClient = useQueryClient()
    const [timer, setTimer] = useState<SavedTimer>(readSaved)
    const [expanded, setExpanded] = useState(false)
    const [message, setMessage] = useState('')
    const finishHandled = useRef(false)
    const containerRef = useRef<HTMLDivElement>(null)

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
        if (!expanded) return
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setExpanded(false)
            }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [expanded])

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

            const focusMins = MODE_CONFIG[timer.mode].focusMinutes
            if (focusMins > 0) {
                void logPomodoro(focusMins)
                    .then((result) => {
                        notifyStreakUpdated(queryClient)
                        setMessage(
                            result.is_achieved
                                ? 'Mục tiêu ngày đã hoàn thành — tuyệt vời!'
                                : `Đã cộng ${focusMins} phút học tập trung.`
                        )
                    })
                    .catch((error: unknown) =>
                        setMessage(
                            error instanceof Error
                                ? error.message
                                : 'Không lưu được phiên học.'
                        )
                    )
                setTimer({
                    mode: 'break5',
                    endTime: null,
                    remaining: durationFor('break5'),
                })
                setExpanded(true)
            } else {
                setMessage('Giờ nghỉ đã kết thúc. Sẵn sàng tập trung tiếp?')
                setTimer({
                    mode: 'focus25',
                    endTime: null,
                    remaining: durationFor('focus25'),
                })
                setExpanded(true)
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
    }, [timer.endTime, timer.mode, queryClient])

    const start = useCallback(() => {
        setMessage('')
        setTimer((current) => ({
            ...current,
            endTime: Date.now() + current.remaining * 1000,
        }))
    }, [])

    const pause = useCallback(() => {
        setTimer((current) => ({
            ...current,
            endTime: null,
            remaining: current.endTime
                ? Math.max(0, Math.ceil((current.endTime - Date.now()) / 1000))
                : current.remaining,
        }))
    }, [])

    const reset = useCallback(() => {
        setMessage('')
        setTimer((current) => ({
            ...current,
            endTime: null,
            remaining: durationFor(current.mode),
        }))
    }, [])

    const selectMode = (mode: PomodoroMode) => {
        setMessage('')
        setTimer({ mode, endTime: null, remaining: durationFor(mode) })
    }

    if (hidden) return null

    const totalSec = durationFor(timer.mode)
    const progress = Math.min(1, Math.max(0, 1 - remaining / totalSec))
    const minutes = Math.floor(remaining / 60)
        .toString()
        .padStart(2, '0')
    const seconds = (remaining % 60).toString().padStart(2, '0')
    const isRunning = Boolean(timer.endTime)
    const isBreak = timer.mode === 'break5'

    const miniCircumference = 2 * Math.PI * 10
    const largeCircumference = 2 * Math.PI * 46

    return (
        <div className={s.container} ref={containerRef}>
            {expanded && (
                <section
                    className={s.panel}
                    aria-label="Đồng hồ Pomodoro"
                    role="dialog"
                >
                    <header className={s.panelHeader}>
                        <div className={s.panelTitleGroup}>
                            <span className={s.panelKicker}>POMODORO</span>
                            <h3 className={s.panelTitle}>
                                {isBreak ? 'Nghỉ ngắn' : 'Thời gian tập trung'}
                            </h3>
                        </div>
                        <button
                            type="button"
                            className={s.collapseBtn}
                            onClick={() => setExpanded(false)}
                            aria-label="Thu gọn Pomodoro"
                            title="Thu gọn"
                        >
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>
                    </header>

                    <div className={s.modes}>
                        {(Object.keys(MODE_CONFIG) as PomodoroMode[]).map(
                            (m) => (
                                <button
                                    key={m}
                                    type="button"
                                    className={`${s.modeBtn} ${timer.mode === m ? s.modeActive : ''}`}
                                    onClick={() => selectMode(m)}
                                >
                                    {MODE_CONFIG[m].shortLabel}
                                </button>
                            )
                        )}
                    </div>

                    <div className={s.clock}>
                        <svg viewBox="0 0 108 108" aria-hidden="true">
                            <circle
                                className={s.trackRing}
                                cx="54"
                                cy="54"
                                r="46"
                            />
                            <circle
                                className={`${s.progressRing} ${isBreak ? s.progressBreak : ''}`}
                                cx="54"
                                cy="54"
                                r="46"
                                style={{
                                    strokeDasharray: `${largeCircumference}`,
                                    strokeDashoffset: `${largeCircumference * (1 - progress)}`,
                                }}
                            />
                        </svg>
                        <strong className={s.clockText}>
                            {minutes}:{seconds}
                        </strong>
                    </div>

                    <div className={s.actions}>
                        {isRunning ? (
                            <button
                                type="button"
                                className={s.primaryBtn}
                                onClick={pause}
                            >
                                Tạm dừng
                            </button>
                        ) : (
                            <button
                                type="button"
                                className={s.primaryBtn}
                                onClick={start}
                            >
                                {remaining < totalSec ? 'Tiếp tục' : 'Bắt đầu'}
                            </button>
                        )}
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={reset}
                        >
                            Đặt lại
                        </button>
                    </div>

                    {message && (
                        <p className={s.message} role="status">
                            {message}
                        </p>
                    )}
                </section>
            )}

            <button
                type="button"
                className={`${s.floatBtn} ${isRunning ? s.floatRunning : ''} ${isBreak ? s.floatBreak : ''}`}
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                aria-label={`Pomodoro ${minutes}:${seconds} — ${expanded ? 'Thu gọn' : 'Mở rộng'}`}
                title="Đồng hồ tập trung Pomodoro"
            >
                <span className={s.miniRingWrap}>
                    <svg
                        width="26"
                        height="26"
                        viewBox="0 0 26 26"
                        aria-hidden="true"
                    >
                        <circle
                            cx="13"
                            cy="13"
                            r="10"
                            fill="none"
                            stroke="rgba(23, 86, 118, 0.18)"
                            strokeWidth="2.5"
                        />
                        <circle
                            cx="13"
                            cy="13"
                            r="10"
                            fill="none"
                            stroke={isBreak ? '#4ba3c3' : '#d62839'}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            transform="rotate(-90 13 13)"
                            style={{
                                strokeDasharray: `${miniCircumference}`,
                                strokeDashoffset: `${miniCircumference * (1 - progress)}`,
                            }}
                        />
                    </svg>
                </span>
                <span className={s.floatTime}>
                    {minutes}:{seconds}
                </span>
                {isRunning && <span className={s.liveDot} aria-hidden="true" />}
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`${s.chevron} ${expanded ? s.chevronOpen : ''}`}
                    aria-hidden="true"
                >
                    <polyline points="18 15 12 9 6 15" />
                </svg>
            </button>
        </div>
    )
}
