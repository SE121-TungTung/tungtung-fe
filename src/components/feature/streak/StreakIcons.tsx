import React, { useId } from 'react'

interface FlameProps {
    size?: number
    active?: boolean
    className?: string
}

/** Multi-tone colorful SVG flame icon for Global Nav & Streak cards */
export const ColorfulFlameIcon: React.FC<FlameProps> = ({
    size = 20,
    active = true,
    className,
}) => {
    const uid = useId().replace(/:/g, '')
    const outerGrad = `flame-outer-${uid}`
    const innerGrad = `flame-inner-${uid}`

    if (!active) {
        return (
            <svg
                width={size}
                height={size}
                viewBox="0 0 24 24"
                fill="none"
                className={className}
                aria-hidden="true"
            >
                <path
                    d="M12.3 2.3c.3 2.4-.8 4.4-2.5 5.9-1.5 1.3-2.6 2.8-2.8 4.7-.1.7.1 1.4.3 2-.9-.7-1.4-1.8-1.4-3-.9 1.1-1.4 2.5-1.4 4.1 0 3.9 3.1 6.7 7.5 6.7 4.2 0 7.5-3 7.5-7.3 0-3.3-1.8-6-4.2-8.2-.9-.8-1.9-1.8-3-4.9z"
                    fill="#94a3b8"
                    opacity="0.72"
                />
                <path
                    d="M12 19.8c-2 0-3.4-1.3-3.4-3.1 0-1.5.9-2.8 2.4-4 .4 1.2 1.1 1.8 1.9 2.2.8-.8 1.1-1.8.9-2.8 1.2 1.2 1.8 2.6 1.8 4.2 0 2-1.5 3.5-3.6 3.5z"
                    fill="#cbd5e1"
                />
            </svg>
        )
    }

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            className={className}
            aria-hidden="true"
        >
            <defs>
                <linearGradient
                    id={outerGrad}
                    x1="12"
                    y1="2"
                    x2="12"
                    y2="22"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="48%" stopColor="#f97316" />
                    <stop offset="100%" stopColor="#d62839" />
                </linearGradient>
                <linearGradient
                    id={innerGrad}
                    x1="12"
                    y1="11"
                    x2="12"
                    y2="21"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
            </defs>
            <path
                d="M12.4 2.1c.4 2.7-.8 4.8-2.6 6.4-1.6 1.4-2.7 3-2.9 4.9-.1.8.1 1.5.4 2.1-1-.7-1.6-1.8-1.6-3.1-1 1.2-1.5 2.7-1.5 4.4 0 4.1 3.3 7 7.8 7 4.4 0 7.8-3.1 7.8-7.6 0-3.5-1.8-6.2-4.4-8.5-1-.9-2-2-3-5.6z"
                fill={`url(#${outerGrad})`}
            />
            <path
                d="M12.1 20.5c-2.1 0-3.6-1.4-3.6-3.3 0-1.6 1-3 2.5-4.3.4 1.3 1.2 2 2 2.4.9-.9 1.2-2 1-3 1.3 1.3 1.9 2.8 1.9 4.5 0 2.1-1.6 3.7-3.8 3.7z"
                fill={`url(#${innerGrad})`}
            />
        </svg>
    )
}

interface TierBadgeIconProps {
    iconKey?: string
    color?: string
    imageUrl?: string | null
    size?: number
    className?: string
}

/** Colorful preset SVG badges for Streak Tiers (with custom imageUrl fallback) */
export const TierBadgeIcon: React.FC<TierBadgeIconProps> = ({
    iconKey = 'flame',
    color = '#d62839',
    imageUrl,
    size = 20,
    className,
}) => {
    const uid = useId().replace(/:/g, '')

    if (imageUrl) {
        return (
            <img
                src={imageUrl}
                alt="Badge"
                width={size}
                height={size}
                className={className}
                style={{
                    width: size,
                    height: size,
                    objectFit: 'cover',
                    borderRadius: '50%',
                    display: 'inline-block',
                }}
            />
        )
    }

    switch (iconKey) {
        case 'spark':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={`spark-${uid}`}
                            x1="4"
                            y1="2"
                            x2="20"
                            y2="22"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#67e8f9" />
                            <stop
                                offset="100%"
                                stopColor={color || '#2484b5'}
                            />
                        </linearGradient>
                    </defs>
                    <path
                        d="M13.5 2L5.5 13h5.7l-1.2 9 8.5-11.5h-5.8L13.5 2z"
                        fill={`url(#spark-${uid})`}
                        stroke="#0e7490"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                    />
                </svg>
            )
        case 'shield':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={`shield-${uid}`}
                            x1="4"
                            y1="2"
                            x2="20"
                            y2="22"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#4ba3c3" />
                            <stop
                                offset="100%"
                                stopColor={color || '#175676'}
                            />
                        </linearGradient>
                    </defs>
                    <path
                        d="M12 2.5L4.5 5.6v5.8c0 5 3.2 9.4 7.5 10.6 4.3-1.2 7.5-5.6 7.5-10.6V5.6L12 2.5z"
                        fill={`url(#shield-${uid})`}
                    />
                    <path
                        d="M9.5 12.2l1.8 1.8 3.6-4"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            )
        case 'crown':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={`crown-${uid}`}
                            x1="3"
                            y1="5"
                            x2="21"
                            y2="20"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#fde047" />
                            <stop offset="55%" stopColor="#f59e0b" />
                            <stop
                                offset="100%"
                                stopColor={color || '#d97706'}
                            />
                        </linearGradient>
                    </defs>
                    <path
                        d="M3.5 17.5L2.5 8l5.2 4L12 5.5l4.3 6.5L21.5 8l-1 9.5H3.5z"
                        fill={`url(#crown-${uid})`}
                        stroke="#b45309"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                    />
                    <rect
                        x="4"
                        y="18.5"
                        width="16"
                        height="2.2"
                        rx="1.1"
                        fill="#d97706"
                    />
                </svg>
            )
        case 'phoenix':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={`phx-${uid}`}
                            x1="3"
                            y1="3"
                            x2="21"
                            y2="21"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#fbbf24" />
                            <stop offset="50%" stopColor="#d62839" />
                            <stop
                                offset="100%"
                                stopColor={color || '#ba324f'}
                            />
                        </linearGradient>
                    </defs>
                    <path
                        d="M12 2.5c1.5 2.4 2.2 4.3 1.4 6.1 2.2-.8 4.4-2.5 5.8-4.8-.3 3.2-1.8 5.9-4.1 7.6 1.8.4 3.4-.2 4.6-1.3-.9 3.4-3.7 5.7-7.7 6.3V21l-2.3-2.5L7.5 21v-4.6C3.8 15.8 1.5 13.5.7 10.1c1.2 1.1 2.8 1.7 4.6 1.3C3 9.7 1.5 7 1.2 3.8c1.4 2.3 3.6 4 5.8 4.8-.8-1.8-.1-3.7 1.4-6.1l1.8 2.4L12 2.5z"
                        transform="translate(1.8 0.5) scale(0.85)"
                        fill={`url(#phx-${uid})`}
                    />
                </svg>
            )
        case 'diamond':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={`dia-${uid}`}
                            x1="3"
                            y1="4"
                            x2="21"
                            y2="20"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#a5f3fc" />
                            <stop offset="50%" stopColor="#38bdf8" />
                            <stop
                                offset="100%"
                                stopColor={color || '#175676'}
                            />
                        </linearGradient>
                    </defs>
                    <path
                        d="M6.5 4.5h11l3.5 5-9 11-9-11 3.5-5z"
                        fill={`url(#dia-${uid})`}
                    />
                    <path
                        d="M3 9.5h18M9.5 4.5L7.5 9.5l4.5 11 4.5-11-2-5"
                        stroke="#ffffff"
                        strokeOpacity="0.65"
                        strokeWidth="1.2"
                    />
                </svg>
            )
        case 'star':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={`star-${uid}`}
                            x1="4"
                            y1="3"
                            x2="20"
                            y2="21"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#fef08a" />
                            <stop
                                offset="100%"
                                stopColor={color || '#f59e0b'}
                            />
                        </linearGradient>
                    </defs>
                    <path
                        d="M12 2.8l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 17.36l-5.71 3 1.09-6.35-4.61-4.5 6.38-.93L12 2.8z"
                        fill={`url(#star-${uid})`}
                    />
                </svg>
            )
        case 'flame':
        default:
            return (
                <ColorfulFlameIcon size={size} active className={className} />
            )
    }
}

interface ActivityColorIconProps {
    type: string
    size?: number
    className?: string
}

/** Colorful SVG icons representing each system-wide learning activity */
export const ActivityColorIcon: React.FC<ActivityColorIconProps> = ({
    type,
    size = 18,
    className,
}) => {
    switch (type) {
        case 'pronunciation':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <rect
                        x="9"
                        y="2.5"
                        width="6"
                        height="11"
                        rx="3"
                        fill="#d62839"
                    />
                    <path
                        d="M5.5 10.5a6.5 6.5 0 0013 0"
                        stroke="#ba324f"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                    <path
                        d="M12 17v4M8.5 21h7"
                        stroke="#175676"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </svg>
            )
        case 'flashcard':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <rect
                        x="3"
                        y="5"
                        width="14"
                        height="14"
                        rx="2.5"
                        fill="#4ba3c3"
                        opacity="0.35"
                    />
                    <rect
                        x="6.5"
                        y="3"
                        width="14.5"
                        height="16"
                        rx="2.8"
                        fill="#175676"
                    />
                    <path
                        d="M10.5 9h6.5M10.5 12.5h4.5"
                        stroke="#e0f2fe"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                    />
                </svg>
            )
        case 'exam':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <rect
                        x="4"
                        y="2.5"
                        width="16"
                        height="19"
                        rx="3"
                        fill="#e0f2fe"
                        stroke="#175676"
                        strokeWidth="1.6"
                    />
                    <path
                        d="M8 8h8M8 12h5"
                        stroke="#175676"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                    />
                    <path
                        d="M8.5 16.5l2 2 4.5-4"
                        stroke="#16a34a"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            )
        case 'class_attendance':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <path d="M12 3L2 8l10 5 10-5-10-5z" fill="#175676" />
                    <path
                        d="M6 10.5v5c0 2 2.7 3.8 6 3.8s6-1.8 6-3.8v-5"
                        fill="#4ba3c3"
                        opacity="0.85"
                    />
                    <path
                        d="M20 9v6"
                        stroke="#d62839"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </svg>
            )
        case 'adaptive_quiz':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <circle
                        cx="12"
                        cy="12"
                        r="9"
                        fill="#fef3c7"
                        stroke="#f59e0b"
                        strokeWidth="1.8"
                    />
                    <circle
                        cx="12"
                        cy="12"
                        r="5"
                        fill="#fed7aa"
                        stroke="#ea580c"
                        strokeWidth="1.6"
                    />
                    <circle cx="12" cy="12" r="2" fill="#d62839" />
                </svg>
            )
        case 'mistake_retry':
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="9" fill="#dcfce7" />
                    <path
                        d="M7.5 12a4.5 4.5 0 017.8-3l1.2 1.2"
                        stroke="#16a34a"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                    <path
                        d="M16.5 6.5v3.7h-3.7"
                        stroke="#16a34a"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M9 14.2l2 2 4-3.8"
                        stroke="#15803d"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            )
        case 'pomodoro':
        default:
            return (
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                >
                    <circle
                        cx="12"
                        cy="13"
                        r="8"
                        fill="#ffe4e6"
                        stroke="#d62839"
                        strokeWidth="1.8"
                    />
                    <path
                        d="M9.5 3h5M12 9v4.2l2.8 1.6"
                        stroke="#175676"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </svg>
            )
    }
}
