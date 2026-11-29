import React, { useEffect, useRef, useState } from 'react'
import { useLoadingStore } from '@/stores/loading.store'
import { useSession } from '@/stores/session.store'
import {
    MASCOT_ACTIVITY_META,
    ROLE_LOADING_PROFILES,
    cycleMascotActivity,
    pickNextMascotActivity,
    resolveLoadingRoleBucket,
    type MascotActivity,
    type TipIconKind,
} from './loadingTips'
import { MascotActivityLoader } from './RunningMascotLoader'
import { BrandLogo } from '@/components/common/brand/BrandLogo'
import s from './LoadingPage.module.css'

export type LoadingPageProps = {
    title?: string
    subtitle?: string
    /** Optional exact progress (0-100). */
    progress?: number
}

const TipCategoryIcon: React.FC<{ kind: TipIconKind }> = ({ kind }) => {
    switch (kind) {
        case 'book':
            return (
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
            )
        case 'mic':
            return (
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <rect x="9" y="2" width="6" height="11" rx="3" />
                    <path d="M5 10a7 7 0 0 0 14 0" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                </svg>
            )
        case 'calendar':
            return (
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
            )
        case 'chart':
            return (
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
            )
        case 'shield':
            return (
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                </svg>
            )
        case 'sparkles':
        default:
            return (
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
                    <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
                </svg>
            )
    }
}

/**
 * GlobalLoadingOverlay:
 * Full-canvas editorial TungTung loading stage with 5 animated mascot scenes
 * (running, reading, singing, drumming, thinking) and role-tailored tips.
 */
export const GlobalLoadingOverlay: React.FC = () => {
    const { status, progress, title, subtitle } = useLoadingStore()
    const userRole = useSession((state) => state.user?.role)

    const roleBucket = resolveLoadingRoleBucket(userRole)
    const roleProfile = ROLE_LOADING_PROFILES[roleBucket]

    const [activity, setActivity] = useState<MascotActivity>('running')
    const [tipIndex, setTipIndex] = useState<number>(0)
    const prevStatusRef = useRef(status)
    const lastActivityRef = useRef<MascotActivity | null>(null)

    // Pick a fresh non-repeating mascot pose & starting tip whenever a new loading cycle begins
    useEffect(() => {
        const wasIdleOrExiting =
            prevStatusRef.current === 'idle' ||
            prevStatusRef.current === 'exiting'
        if (wasIdleOrExiting && status === 'loading') {
            const nextAct = pickNextMascotActivity(lastActivityRef.current)
            lastActivityRef.current = nextAct
            setActivity(nextAct)

            const tipsLen = roleProfile.tips.length
            setTipIndex(Math.floor(Math.random() * tipsLen))
        }
        prevStatusRef.current = status
    }, [status, roleProfile.tips.length])

    // Reset tip index safely if role changes mid-session
    useEffect(() => {
        setTipIndex((current) => current % roleProfile.tips.length)
    }, [roleProfile.tips.length])

    // Rotate tips gently if loading lasts longer than 4.2 seconds
    useEffect(() => {
        if (status !== 'loading') return
        const timer = setInterval(() => {
            setTipIndex((current) => (current + 1) % roleProfile.tips.length)
        }, 4200)
        return () => clearInterval(timer)
    }, [status, roleProfile.tips.length])

    if (status === 'idle') {
        return null
    }

    const displayProgress = Math.min(100, Math.max(0, Math.round(progress)))
    const isCompleted = displayProgress >= 100
    const isFreezing = status === 'freezing'
    const isExiting = status === 'exiting'

    const activeTip =
        roleProfile.tips[tipIndex % roleProfile.tips.length] ??
        roleProfile.tips[0]
    const activityMeta = MASCOT_ACTIVITY_META[activity]
    const effectiveSubtitle = subtitle ?? roleProfile.subtitle

    const handleCycleActivity = () => {
        if (isCompleted) return
        setActivity((prev) => {
            const next = cycleMascotActivity(prev)
            lastActivityRef.current = next
            return next
        })
    }

    const handleNextTip = () => {
        setTipIndex((current) => (current + 1) % roleProfile.tips.length)
    }

    const rootClasses = [
        s.root,
        isFreezing ? s.freezing : '',
        isExiting ? s.exiting : '',
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div className={rootClasses} role="status" aria-live="polite">
            {/* Subtle architectural dot pattern & ambient brand glow */}
            <div className={s.atmosphere} aria-hidden="true">
                <div className={s.dotGrid} />
                <div className={s.orbCrimson} />
                <div className={s.orbLapis} />
                <div className={s.orbCyan} />
            </div>

            <div className={s.stageShell}>
                {/* Minimal Top Editorial Bar */}
                <header className={s.topBar}>
                    <div className={s.brandMark}>
                        <BrandLogo height={30} alt="TungTung" />
                        <span className={s.roleTag}>
                            {roleProfile.badgeLabel}
                        </span>
                    </div>

                    <button
                        type="button"
                        className={s.activityChip}
                        onClick={handleCycleActivity}
                        disabled={isCompleted}
                        title="Nhấn để đổi hoạt động của linh vật"
                    >
                        <span
                            className={`${s.activityDot} ${isCompleted ? s.activityDotDone : ''}`}
                            aria-hidden="true"
                        />
                        <span>
                            {isCompleted ? 'Hoàn tất' : activityMeta.label}
                        </span>
                    </button>
                </header>

                {/* Open Center Mascot Stage */}
                <main className={s.centerStage}>
                    <MascotActivityLoader
                        activity={activity}
                        isCompleted={isCompleted}
                        onCycleActivity={handleCycleActivity}
                    />

                    {/* Stage Horizon Progress Rail */}
                    <div className={s.railBlock}>
                        <div className={s.railMeta}>
                            <div className={s.railHeading}>
                                <h2 className={s.title}>
                                    {isCompleted
                                        ? roleProfile.completedText
                                        : title}
                                </h2>
                                <p className={s.subtitle}>
                                    {isCompleted
                                        ? effectiveSubtitle
                                        : activityMeta.caption}
                                </p>
                            </div>
                            <div
                                className={s.percentReadout}
                                aria-label={`Tiến trình ${displayProgress}%`}
                            >
                                <span className={s.percentValue}>
                                    {displayProgress}
                                </span>
                                <span className={s.percentUnit}>%</span>
                            </div>
                        </div>

                        <div className={s.progressTrack} aria-hidden="true">
                            <div
                                className={s.progressBar}
                                style={{ width: `${displayProgress}%` }}
                            />
                        </div>
                    </div>
                </main>

                {/* Bottom Role-Tailored Editorial Tip Strip */}
                <footer className={s.tipStrip}>
                    <div className={s.tipAccent} aria-hidden="true" />
                    <div className={s.tipIcon} aria-hidden="true">
                        <TipCategoryIcon kind={activeTip.icon} />
                    </div>
                    <div
                        className={s.tipBody}
                        key={`${roleBucket}-${tipIndex}`}
                    >
                        <span className={s.tipCategory}>
                            {activeTip.category}
                        </span>
                        <p className={s.tipText}>{activeTip.text}</p>
                    </div>
                    <button
                        type="button"
                        className={s.nextTipBtn}
                        onClick={handleNextTip}
                        aria-label="Xem mẹo tiếp theo"
                        title="Xem mẹo tiếp theo"
                    >
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <polyline points="9 18 15 12 9 6" />
                        </svg>
                    </button>
                </footer>
            </div>
        </div>
    )
}

/**
 * LoadingPage:
 * Drop-in component for Suspense fallbacks and async route guards.
 * Automatically signals the persistent overlay to load to 100%, freeze, and blur exit.
 */
export default function LoadingPage({
    title = 'Đang nạp dữ liệu…',
    subtitle,
    progress: controlledProgress,
}: LoadingPageProps) {
    const startLoading = useLoadingStore((state) => state.startLoading)
    const finishLoading = useLoadingStore((state) => state.finishLoading)
    const setProgress = useLoadingStore((state) => state.setProgress)

    useEffect(() => {
        startLoading(title, subtitle)
        return () => {
            finishLoading()
        }
    }, [title, subtitle, startLoading, finishLoading])

    useEffect(() => {
        if (typeof controlledProgress === 'number') {
            setProgress(controlledProgress)
        }
    }, [controlledProgress, setProgress])

    return <div className={s.suspenseFallbackBackdrop} aria-hidden="true" />
}

export { LoadingPage }
