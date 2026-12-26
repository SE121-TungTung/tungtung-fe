import React from 'react'
import styles from './StatusBadge.module.css'

export type StatusBadgeVariant =
    'success' | 'warning' | 'danger' | 'neutral' | 'info' | 'accent'

export type StatusBadgeSize = 'sm' | 'md'

export interface StatusBadgeProps {
    variant: StatusBadgeVariant
    label: React.ReactNode
    size?: StatusBadgeSize
    icon?: React.ReactNode
    dot?: boolean
    className?: string
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
    variant,
    label,
    size = 'md',
    icon,
    dot,
    className = '',
}) => {
    const validVariant = styles[variant] ? variant : 'neutral'
    const showDot = dot ?? !icon
    const classes = [
        styles.badge,
        styles[validVariant],
        size === 'sm' ? styles.sm : '',
        !showDot ? styles.noDot : '',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <span className={classes}>
            {icon && (
                <span className={styles.icon} aria-hidden="true">
                    {icon}
                </span>
            )}
            {label}
        </span>
    )
}
