import React from 'react'
import s from './TableActionButton.module.css'

export type TableActionIconName =
    | 'edit'
    | 'delete'
    | 'view'
    | 'lock'
    | 'unlock'
    | 'approve'
    | 'reject'
    | 'assign'
    | 'courses'
    | 'salary'
    | 'chat'
    | 'shield'
    | 'replace'
    | 'publish'
    | 'grading'
    | 'receipt'
    | 'play'

export type TableActionTone =
    'neutral' | 'primary' | 'success' | 'danger' | 'danger-solid'

export interface TableActionButtonProps extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    'children'
> {
    icon?: TableActionIconName
    label?: string
    tone?: TableActionTone
    /** Optional custom icon element (e.g. loading spinner while action is busy) */
    iconNode?: React.ReactNode
}

const renderIcon = (name: TableActionIconName): React.ReactNode => {
    const svgProps = {
        width: 16,
        height: 16,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.85,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        'aria-hidden': true,
    }

    switch (name) {
        case 'edit':
            return (
                <svg {...svgProps}>
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
            )
        case 'delete':
            return (
                <svg {...svgProps}>
                    <path d="M3 6h18" />
                    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
            )
        case 'view':
            return (
                <svg {...svgProps}>
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            )
        case 'lock':
            return (
                <svg {...svgProps}>
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
            )
        case 'unlock':
            return (
                <svg {...svgProps}>
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 7.7-1.5" />
                </svg>
            )
        case 'approve':
            return (
                <svg {...svgProps}>
                    <polyline points="20 6 9 17 4 12" />
                </svg>
            )
        case 'reject':
            return (
                <svg {...svgProps}>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
            )
        case 'assign':
            return (
                <svg {...svgProps}>
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="20" y1="8" x2="20" y2="14" />
                    <line x1="17" y1="11" x2="23" y2="11" />
                </svg>
            )
        case 'courses':
            return (
                <svg {...svgProps}>
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
            )
        case 'salary':
            return (
                <svg {...svgProps}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M15 9.5a3 2 0 0 0-3-1.5c-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2a3 2 0 0 1-3-1.5" />
                    <path d="M12 6.5v11" />
                </svg>
            )
        case 'chat':
            return (
                <svg {...svgProps}>
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
            )
        case 'shield':
            return (
                <svg {...svgProps}>
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <circle cx="12" cy="10" r="2.2" />
                    <path d="M8.8 15.8c.7-1.3 1.9-1.8 3.2-1.8s2.5.5 3.2 1.8" />
                </svg>
            )
        case 'replace':
            return (
                <svg {...svgProps}>
                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                    <path d="M16 16h5v5" />
                </svg>
            )
        case 'publish':
            return (
                <svg {...svgProps}>
                    <path d="M22 2L11 13" />
                    <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                </svg>
            )
        case 'grading':
            return (
                <svg {...svgProps}>
                    <rect x="4" y="4" width="16" height="17" rx="2" />
                    <path d="M9 4V2h6v2" />
                    <path d="M9 13l2 2 4-4" />
                </svg>
            )
        case 'receipt':
            return (
                <svg {...svgProps}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="16" y2="17" />
                </svg>
            )
        case 'play':
            return (
                <svg {...svgProps}>
                    <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
            )
    }
}

const TONE_CLASS: Record<TableActionTone, string> = {
    neutral: '',
    primary: s.tonePrimary,
    success: s.toneSuccess,
    danger: s.toneDanger,
    'danger-solid': s.toneDangerSolid,
}

export const TableActions: React.FC<{
    children: React.ReactNode
    className?: string
}> = ({ children, className = '' }) => (
    <div className={`${s.group} ${className}`.trim()}>{children}</div>
)

export const TableActionButton: React.FC<TableActionButtonProps> = ({
    icon,
    iconNode,
    label,
    tone = 'neutral',
    className = '',
    type = 'button',
    title,
    'aria-label': ariaLabel,
    ...rest
}) => {
    const isIconOnly = !label
    const classes = [
        s.btn,
        isIconOnly ? s.iconOnly : '',
        TONE_CLASS[tone],
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <button
            type={type}
            className={classes}
            title={title ?? label}
            aria-label={ariaLabel ?? title ?? label}
            {...rest}
        >
            {iconNode ?? (icon ? renderIcon(icon) : null)}
            {label && <span>{label}</span>}
        </button>
    )
}

export default TableActionButton
