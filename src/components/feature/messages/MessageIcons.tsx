import React from 'react'

export interface MessageIconProps {
    size?: number
    className?: string
}

const baseProps = (size: number, className?: string) => ({
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    className,
})

export const SearchIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
    </svg>
)

export const PlusIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M12 5v14M5 12h14" />
    </svg>
)

export const MoreHorizontalIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <circle cx="6" cy="12" r="1.25" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
        <circle cx="18" cy="12" r="1.25" fill="currentColor" stroke="none" />
    </svg>
)

export const ArrowLeftIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
)

export const InfoCircleIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
    </svg>
)

export const PaperclipIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
)

export const SmileIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2" />
        <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.2" />
    </svg>
)

export const SendPlaneIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M22 2 11 13" />
        <path d="m22 2-7 20-4-9-9-4 20-7Z" />
    </svg>
)

export const EditPenIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
    </svg>
)

export const TrashIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M3 6h18" />
        <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        <path d="M10 11v6M14 11v6" />
    </svg>
)

export const BellOffIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
        <path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        <path d="m2 2 20 20" />
    </svg>
)

export const BellOnIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
)

export const CheckIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M20 6 9 17l-5-5" />
    </svg>
)

export const CheckDoubleIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M18 6 7 17l-5-5" />
        <path d="m22 10-7.5 7.5L13 16" />
    </svg>
)

export const UserPlusIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6M16 11h6" />
    </svg>
)

export const ImageEditIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="9" cy="10" r="1.5" />
        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
    </svg>
)

export const LogOutIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="M16 17l5-5-5-5" />
        <path d="M21 12H9" />
    </svg>
)

export const BanIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <circle cx="12" cy="12" r="9" />
        <path d="m4.9 4.9 14.2 14.2" />
    </svg>
)

export const CloseXIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M18 6 6 18M6 6l12 12" />
    </svg>
)

export const ChevronUpIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="m18 15-6-6-6 6" />
    </svg>
)

export const ChevronDownIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="m6 9 6 6 6-6" />
    </svg>
)

export const UsersGroupIcon: React.FC<MessageIconProps> = ({
    size = 18,
    className,
}) => (
    <svg {...baseProps(size, className)}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
)

export const MessageEmptyIcon: React.FC<MessageIconProps> = ({
    size = 40,
    className,
}) => (
    <svg {...baseProps(size, className)} strokeWidth={1.5}>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <path d="M8 9h8M8 13h5" />
    </svg>
)
