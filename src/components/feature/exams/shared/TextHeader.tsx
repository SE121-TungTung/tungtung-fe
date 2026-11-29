import React, { useEffect, useState } from 'react'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import s from './TextHeader.module.css'

interface TestHeaderProps {
    skillName: string
    icon?: React.ReactNode
    timeLeft: number
    formattedTime: string
    isLowTime: boolean
    onPauseExit?: () => void
}

type FontScaleKey = 'sm' | 'md' | 'lg'

const FONT_SCALE_OPTIONS: {
    key: FontScaleKey
    label: string
    scale: string
    hint: string
}[] = [
    { key: 'sm', label: 'A-', scale: '0.92', hint: 'Small text size' },
    { key: 'md', label: 'A', scale: '1', hint: 'Standard text size' },
    { key: 'lg', label: 'A+', scale: '1.12', hint: 'Large text size' },
]

export const TestHeader = React.memo(
    ({
        skillName,
        icon,
        formattedTime,
        isLowTime,
        onPauseExit,
    }: TestHeaderProps) => {
        const [fontScaleKey, setFontScaleKey] = useState<FontScaleKey>('md')

        useEffect(() => {
            const option = FONT_SCALE_OPTIONS.find(
                (item) => item.key === fontScaleKey
            )
            if (typeof document !== 'undefined' && option) {
                document.documentElement.style.setProperty(
                    '--exam-font-scale',
                    option.scale
                )
            }
        }, [fontScaleKey])

        useEffect(() => {
            return () => {
                if (typeof document !== 'undefined') {
                    document.documentElement.style.removeProperty(
                        '--exam-font-scale'
                    )
                }
            }
        }, [])

        const renderCustomIcon =
            icon && typeof icon !== 'string' ? (
                <span className={s.customIcon}>{icon}</span>
            ) : null

        return (
            <header className={s.header}>
                <div className={s.leftZone}>
                    <span className={s.ieltsBadge}>IELTS</span>
                    {renderCustomIcon}
                    <span className={s.skillTitle}>{skillName}</span>
                </div>

                <div className={s.centerZone}>
                    <StyledTooltip content="Time remaining">
                        <div
                            className={`${s.timer} ${
                                isLowTime ? s.timerLow : ''
                            }`}
                            role="timer"
                            aria-label="Time remaining"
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
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span className={s.timerText}>{formattedTime}</span>
                        </div>
                    </StyledTooltip>
                </div>

                <div className={s.rightZone}>
                    <div
                        className={s.fontScaleGroup}
                        role="group"
                        aria-label="Adjust text size"
                    >
                        {FONT_SCALE_OPTIONS.map((opt) => {
                            const active = fontScaleKey === opt.key
                            return (
                                <StyledTooltip key={opt.key} content={opt.hint}>
                                    <button
                                        type="button"
                                        className={`${s.fontScaleBtn} ${
                                            active ? s.fontScaleBtnActive : ''
                                        }`}
                                        onClick={() => setFontScaleKey(opt.key)}
                                        aria-label={opt.hint}
                                        aria-pressed={active}
                                    >
                                        {opt.label}
                                    </button>
                                </StyledTooltip>
                            )
                        })}
                    </div>

                    {onPauseExit && (
                        <StyledTooltip content="Pause test and save progress">
                            <button
                                type="button"
                                onClick={onPauseExit}
                                className={s.pauseBtn}
                                aria-label="Pause test and save progress"
                            >
                                <svg
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="6"
                                        y="4"
                                        width="4"
                                        height="16"
                                        rx="1"
                                    />
                                    <rect
                                        x="14"
                                        y="4"
                                        width="4"
                                        height="16"
                                        rx="1"
                                    />
                                </svg>
                                <span>Pause</span>
                            </button>
                        </StyledTooltip>
                    )}
                </div>
            </header>
        )
    }
)
