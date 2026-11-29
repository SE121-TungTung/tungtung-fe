import { useEffect } from 'react'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { getMe } from '@/lib/users'
import { hasAnyAuthToken } from '@/lib/api'
import { GlobalLoadingOverlay } from '@/components/core/LoadingPage'

export function AppBootstrap({ children }: { children: React.ReactNode }) {
    const setUser = useSession((s) => s.setUser)
    const theme = useUIStore((s) => s.theme)

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme)
    }, [theme])

    useEffect(() => {
        if (!hasAnyAuthToken()) {
            setUser(null)
            return
        }
        ;(async () => {
            try {
                setUser(await getMe())
            } catch (err: unknown) {
                const status = (err as { status?: number })?.status
                if (status === 401 || status === 403 || !hasAnyAuthToken()) {
                    setUser(null)
                }
            }
        })()
    }, [setUser])

    return (
        <>
            {children}
            <GlobalLoadingOverlay />
        </>
    )
}
