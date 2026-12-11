import type { ReactNode } from 'react'
import styles from './StudentPageHeader.module.css'

export interface StudentPageHeaderProps {
    /** Optional small pill badge above title (e.g. "Phương pháp ôn tập ngắt quãng") */
    badge?: ReactNode
    /** Optional icon displayed inside badge */
    badgeIcon?: ReactNode
    /** First part of the H1 title (standard text color) */
    title: string
    /** Highlighted part of the H1 title rendered with TungTung brand gradient */
    gradientTitle?: string
    /** Optional concise description underneath the title */
    description?: string
    /** Optional action buttons / toolbar centered below description */
    actions?: ReactNode
    /** Optional compact back link above the centered hero */
    topLeft?: ReactNode
    /** Optional compact right slot on the top row */
    topRight?: ReactNode
}

export function StudentPageHeader({
    badge,
    badgeIcon,
    title,
    gradientTitle,
    description,
    actions,
    topLeft,
    topRight,
}: StudentPageHeaderProps) {
    return (
        <header className={styles.wrapper}>
            {(topLeft || topRight) && (
                <div className={styles.utilityRow}>
                    <div className={styles.utilityLeft}>{topLeft}</div>
                    <div className={styles.utilityRight}>{topRight}</div>
                </div>
            )}

            <div className={styles.heroCentered}>
                {badge && (
                    <div className={styles.badge}>
                        {badgeIcon && (
                            <span
                                className={styles.badgeIcon}
                                aria-hidden="true"
                            >
                                {badgeIcon}
                            </span>
                        )}
                        <span>{badge}</span>
                    </div>
                )}

                <h1 className={styles.title}>
                    <span>{title}</span>
                    {gradientTitle && (
                        <>
                            {' '}
                            <span className={styles.gradientText}>
                                {gradientTitle}
                            </span>
                        </>
                    )}
                </h1>

                {description && (
                    <p className={styles.description}>{description}</p>
                )}

                {actions && <div className={styles.actions}>{actions}</div>}
            </div>
        </header>
    )
}
