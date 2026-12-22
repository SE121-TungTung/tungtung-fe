import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

const baseProps = (size: number, props: SVGProps<SVGSVGElement>) => ({
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    ...props,
})

export function IconClose({ size = 16, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </svg>
    )
}

export function IconTrash({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M3 6h18" />
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
        </svg>
    )
}

export function IconPlus({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M12 5v14" />
            <path d="M5 12h14" />
        </svg>
    )
}

export function IconDuplicate({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <rect x="9" y="9" width="13" height="13" rx="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
    )
}

export function IconArrowUp({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="m18 15-6-6-6 6" />
        </svg>
    )
}

export function IconArrowDown({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="m6 9 6 6 6-6" />
        </svg>
    )
}

export function IconChevronDown({ size = 16, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="m6 9 6 6 6-6" />
        </svg>
    )
}

export function IconSparkles({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z" />
            <path d="M19 3v4" />
            <path d="M21 5h-4" />
        </svg>
    )
}

export function IconUpload({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
    )
}

export function IconEye({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    )
}

export function IconSend({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="m22 2-7 20-4-9-9-4Z" />
            <path d="M22 2 11 13" />
        </svg>
    )
}

export function IconSave({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
        </svg>
    )
}

export function IconRotateCcw({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
        </svg>
    )
}

export function IconAlertCircle({ size = 16, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
    )
}

export function IconCheck({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <polyline points="20 6 9 17 4 12" />
        </svg>
    )
}

export function IconExpandAll({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <polyline points="7 15 12 20 17 15" />
            <polyline points="7 9 12 4 17 9" />
        </svg>
    )
}

export function IconCollapseAll({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <polyline points="7 20 12 15 17 20" />
            <polyline points="7 4 12 9 17 4" />
        </svg>
    )
}

export function IconPin({ size = 14, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M12 17v5" />
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1Z" />
        </svg>
    )
}

export function IconFileAudio({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <polyline points="14 2 14 8 20 8" />
            <circle cx="11" cy="16" r="2" />
            <path d="M13 16v-4l3-1" />
        </svg>
    )
}

export function IconImage({ size = 15, ...props }: IconProps) {
    return (
        <svg {...baseProps(size, props)}>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" />
        </svg>
    )
}
