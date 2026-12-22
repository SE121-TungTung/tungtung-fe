import { useState, type ReactNode } from 'react'
import s from './CollapsibleCard.module.css'

interface CollapsibleCardProps {
    id?: string
    title: ReactNode
    badge?: ReactNode
    children: ReactNode
    defaultOpen?: boolean
    isOpen?: boolean
    onToggle?: () => void
    level?: 'section' | 'part' | 'group'
    actions?: ReactNode
    hasError?: boolean
}

export default function CollapsibleCard({
    id,
    title,
    badge,
    children,
    defaultOpen = true,
    isOpen: controlledOpen,
    onToggle,
    level = 'section',
    actions,
    hasError = false,
}: CollapsibleCardProps) {
    const [internalOpen, setInternalOpen] = useState(defaultOpen)
    const isControlled = controlledOpen !== undefined
    const expanded = isControlled ? controlledOpen : internalOpen

    const handleToggle = () => {
        if (onToggle) {
            onToggle()
        } else {
            setInternalOpen((prev) => !prev)
        }
    }

    return (
        <div
            id={id}
            className={`${s.container} ${s[level]} ${hasError ? s.hasError : ''}`}
        >
            <div
                className={s.header}
                role="button"
                tabIndex={0}
                aria-expanded={expanded}
                onClick={handleToggle}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleToggle()
                    }
                }}
            >
                <div className={s.titleRow}>
                    <span
                        className={`${s.chevron} ${expanded ? s.chevronOpen : ''}`}
                        aria-hidden="true"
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
                        >
                            <path d="m9 18 6-6-6-6" />
                        </svg>
                    </span>
                    <div className={s.title}>{title}</div>
                    {badge && <div className={s.badge}>{badge}</div>}
                </div>
                {actions && (
                    <div
                        className={s.actions}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                    >
                        {actions}
                    </div>
                )}
            </div>

            {expanded && <div className={s.content}>{children}</div>}
        </div>
    )
}
