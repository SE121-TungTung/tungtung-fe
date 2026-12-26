import { useEffect, useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DialogProvider } from '@/context/DialogContext'
import { useUIStore, type Theme } from '@/stores/ui.store'

interface StoryProvidersProps {
    theme: Theme
    children: ReactNode
}

export function StoryProviders({ theme, children }: StoryProvidersProps) {
    const [queryClient] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: {
                        retry: false,
                        staleTime: 0,
                    },
                },
            })
    )

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme)
        useUIStore.getState().setTheme(theme)
    }, [theme])

    return (
        <MemoryRouter>
            <QueryClientProvider client={queryClient}>
                <DialogProvider>
                    <div
                        style={{
                            minHeight: '100vh',
                            background: 'var(--bg-page-gradient)',
                            color: 'var(--color-text-primary)',
                            fontFamily: "'Inter', system-ui, sans-serif",
                        }}
                    >
                        {children}
                    </div>
                </DialogProvider>
            </QueryClientProvider>
        </MemoryRouter>
    )
}
