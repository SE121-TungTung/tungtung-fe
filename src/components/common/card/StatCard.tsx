import React from 'react'
import Skeleton from '@/components/effect/Skeleton'
import s from './StatCard.module.css'

export type StatCardVariant = 'glass' | 'inset'
export type StatCardSize = 'md' | 'sm'
export type StatCardTrendTone =
    | 'primary'
    | 'secondary'
    | 'cyan'
    | 'success'
    | 'warning'
    | 'danger'
    | 'neutral'

export interface StatCardProps extends Omit<
    React.HTMLAttributes<HTMLDivElement>,
    'title'
> {
    title: React.ReactNode
    value: React.ReactNode
    unit?: React.ReactNode
    subtitle?: React.ReactNode
    trend?: React.ReactNode
    trendTone?: StatCardTrendTone
    /** SVG/asset URL string or inline React icon element (rendered unboxed). */
    icon?: React.ReactNode | string
    /** Optional contextual hint (e.g. `<InfoHint />`) rendered beside the title. */
    hint?: React.ReactNode
    /** Optional semantic color override for the main KPI value. */
    valueColor?: string
    variant?: StatCardVariant
    size?: StatCardSize
    active?: boolean
    loading?: boolean
    /** @deprecated Theme now adapts automatically via `[data-theme]`. */
    mode?: 'light' | 'dark'
}

export default function StatCard({
    title,
    value,
    unit,
    subtitle,
    trend,
    trendTone = 'primary',
    icon,
    hint,
    valueColor,
    variant = 'glass',
    size = 'md',
    active = false,
    loading = false,
    mode: _mode,
    className = '',
    onClick,
    onKeyDown,
    role,
    tabIndex,
    ...rest
}: StatCardProps) {
    void _mode
    const isInteractive = typeof onClick === 'function'

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(e)
        if (
            !e.defaultPrevented &&
            isInteractive &&
            (e.key === 'Enter' || e.key === ' ')
        ) {
            e.preventDefault()
            onClick(e as unknown as React.MouseEvent<HTMLDivElement>)
        }
    }

    const classes = [
        s.stat,
        s[`variant-${variant}`],
        size === 'sm' ? s.sizeSm : '',
        active ? s.active : '',
        isInteractive ? s.clickable : '',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    const hasFoot = Boolean(subtitle) || Boolean(trend)

    return (
        <div
            {...rest}
            role={role ?? (isInteractive ? 'button' : undefined)}
            tabIndex={tabIndex ?? (isInteractive ? 0 : undefined)}
            onClick={onClick}
            onKeyDown={isInteractive || onKeyDown ? handleKeyDown : undefined}
            className={classes}
        >
            {loading ? (
                <Skeleton height={size === 'sm' ? 62 : 92} variant="rect" />
            ) : (
                <>
                    <div className={s.topRow}>
                        <div className={s.titleGroup}>
                            <span className={s.title}>{title}</span>
                            {hint}
                        </div>
                        {typeof icon === 'string' ? (
                            <img src={icon} alt="" className={s.iconImg} />
                        ) : icon ? (
                            <span className={s.icon} aria-hidden="true">
                                {icon}
                            </span>
                        ) : null}
                    </div>

                    <div
                        className={s.value}
                        style={valueColor ? { color: valueColor } : undefined}
                    >
                        {value}
                        {unit && <span className={s.unit}>{unit}</span>}
                    </div>

                    {hasFoot && (
                        <div className={s.footRow}>
                            <span className={s.subtitle}>{subtitle}</span>
                            {trend && (
                                <span
                                    className={`${s.trend} ${s[`trend-${trendTone}`]}`}
                                >
                                    {trend}
                                </span>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
