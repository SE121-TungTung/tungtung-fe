import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useUIStore } from '@/stores/ui.store'

export type StoryMode = 'light' | 'dark'

/**
 * Maps TungTung's 3-mode global theme (`light` | `dark` | `monochrome`)
 * to the legacy `mode?: 'light' | 'dark'` prop used by older common components.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useStoryMode(): StoryMode {
    return useUIStore((s) => (s.theme === 'dark' ? 'dark' : 'light'))
}

interface StoryCanvasProps {
    title?: string
    subtitle?: string
    children: ReactNode
    maxWidth?: number
}

export function StoryCanvas({
    title,
    subtitle,
    children,
    maxWidth = 1120,
}: StoryCanvasProps) {
    return (
        <div
            style={{
                padding: '28px 24px 48px',
                maxWidth,
                margin: '0 auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 24,
                color: 'var(--color-text-primary)',
                fontFamily: 'var(--primitive-font-sans, Inter, sans-serif)',
            }}
        >
            {(title || subtitle) && (
                <header
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--glass-panel-border)',
                    }}
                >
                    {title && (
                        <h1
                            style={{
                                margin: 0,
                                fontSize: 22,
                                fontWeight: 700,
                                letterSpacing: '-0.02em',
                            }}
                        >
                            {title}
                        </h1>
                    )}
                    {subtitle && (
                        <p
                            style={{
                                margin: 0,
                                fontSize: 13,
                                color: 'var(--color-text-secondary)',
                                lineHeight: 1.5,
                            }}
                        >
                            {subtitle}
                        </p>
                    )}
                </header>
            )}
            {children}
        </div>
    )
}

interface StorySectionProps {
    title: string
    description?: string
    tag?: ReactNode
    children: ReactNode
}

export function StorySection({
    title,
    description,
    tag,
    children,
}: StorySectionProps) {
    return (
        <section
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                padding: 20,
                borderRadius: 16,
                background: 'var(--glass-panel-bg)',
                border: '1px solid var(--glass-panel-border)',
                backdropFilter: 'var(--glass-blur)',
                boxShadow: 'var(--glass-panel-shadow)',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    paddingBottom: 10,
                    borderBottom: '1px solid var(--glass-panel-border)',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                    }}
                >
                    <h2
                        style={{
                            margin: 0,
                            fontSize: 14,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            color: 'var(--color-text-primary)',
                        }}
                    >
                        {title}
                    </h2>
                    {tag}
                </div>
                {description && (
                    <p
                        style={{
                            margin: 0,
                            fontSize: 12.5,
                            color: 'var(--color-text-secondary)',
                            lineHeight: 1.45,
                        }}
                    >
                        {description}
                    </p>
                )}
            </div>
            {children}
        </section>
    )
}

interface StoryRowProps {
    label?: string
    children: ReactNode
    align?: 'center' | 'start' | 'end' | 'stretch'
    gap?: number
}

export function StoryRow({
    label,
    children,
    align = 'center',
    gap = 12,
}: StoryRowProps) {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
            }}
        >
            {label && (
                <span
                    style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: 'var(--color-text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                    }}
                >
                    {label}
                </span>
            )}
            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: align,
                    gap,
                }}
            >
                {children}
            </div>
        </div>
    )
}

export type StoryTagTone = 'neutral' | 'warning' | 'danger' | 'info'

interface StoryTagProps {
    tone?: StoryTagTone
    children: ReactNode
}

const TAG_COLORS: Record<
    StoryTagTone,
    { bg: string; color: string; border: string }
> = {
    neutral: {
        bg: 'rgba(23, 86, 118, 0.1)',
        color: 'var(--color-text-secondary)',
        border: 'rgba(23, 86, 118, 0.25)',
    },
    info: {
        bg: 'rgba(75, 163, 195, 0.14)',
        color: 'var(--primitive-lapis-500, #175676)',
        border: 'rgba(75, 163, 195, 0.35)',
    },
    warning: {
        bg: 'rgba(186, 50, 79, 0.12)',
        color: 'var(--primitive-rose-500, #ba324f)',
        border: 'rgba(186, 50, 79, 0.32)',
    },
    danger: {
        bg: 'rgba(214, 40, 57, 0.12)',
        color: 'var(--primitive-crimson-500, #d62839)',
        border: 'rgba(214, 40, 57, 0.32)',
    },
}

export function StoryTag({ tone = 'neutral', children }: StoryTagProps) {
    const palette = TAG_COLORS[tone]
    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 600,
                background: palette.bg,
                color: palette.color,
                border: `1px solid ${palette.border}`,
                lineHeight: 1.4,
            }}
        >
            {children}
        </span>
    )
}

export interface SeedEntry {
    queryKey: readonly unknown[]
    data: unknown
}

interface SeededQueryProviderProps {
    entries: SeedEntry[]
    children: ReactNode
}

/**
 * Isolated TanStack Query client pre-seeded with mock data so components that
 * internally call `useQuery` (e.g. KpiPeriodSelector, NotificationBell) render
 * deterministically in Storybook without firing live HTTP requests.
 */
export function SeededQueryProvider({
    entries,
    children,
}: SeededQueryProviderProps) {
    const [client] = useState(() => {
        const qc = new QueryClient({
            defaultOptions: {
                queries: {
                    retry: false,
                    staleTime: Infinity,
                    gcTime: Infinity,
                    refetchOnWindowFocus: false,
                    refetchOnMount: false,
                    refetchOnReconnect: false,
                    refetchInterval: false,
                },
                mutations: {
                    retry: false,
                },
            },
        })
        for (const entry of entries) {
            qc.setQueryData(entry.queryKey, entry.data)
        }
        return qc
    })

    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** Minimal inline SVG icons used across system component stories (no emojis). */
// eslint-disable-next-line react-refresh/only-export-components
export const StoryIcons = {
    plus: (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M12 5v14M5 12h14" />
        </svg>
    ),
    search: (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    ),
    check: (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M20 6 9 17l-5-5" />
        </svg>
    ),
    arrowRight: (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M5 12h14M13 5l7 7-7 7" />
        </svg>
    ),
    book: (
        <svg
            width="18"
            height="18"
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
    ),
    calendar: (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
    ),
    users: (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
    ),
    chart: (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3 3v18h18" />
            <path d="M7 16v-5M12 16V8M17 16v-3" />
        </svg>
    ),
    sparkles: (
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
            <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
        </svg>
    ),
    inbox: (
        <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
            <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
        </svg>
    ),
}
