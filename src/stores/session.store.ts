import { create } from 'zustand'
import { type User } from '../types/auth'
import { queryClient } from '@/lib/query'

type SessionState = {
    user: User | null | undefined
    isAuthenticated: boolean
    setUser: (u: User | null) => void
    clear: () => void
    login: (
        accessToken: string,
        refreshToken: string,
        remember: boolean
    ) => void
}

const hasStoredSession = (): boolean =>
    typeof window !== 'undefined' &&
    Boolean(
        localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token') ||
            localStorage.getItem('refresh_token') ||
            sessionStorage.getItem('refresh_token')
    )

const PROMPTED_SESSIONS_KEY = 'tungtung_prompted_sessions_v1'

export const useSession = create<SessionState>((set) => ({
    user: undefined,
    isAuthenticated: hasStoredSession(),
    setUser: (u) => set({ user: u }),
    clear: () => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        sessionStorage.removeItem('access_token')
        sessionStorage.removeItem('refresh_token')
        localStorage.removeItem('is_first_login')
        sessionStorage.removeItem(PROMPTED_SESSIONS_KEY)
        queryClient.clear()
        set({ user: null, isAuthenticated: false })
    },
    login: (accessToken: string, refreshToken: string, remember: boolean) => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        sessionStorage.removeItem('access_token')
        sessionStorage.removeItem('refresh_token')
        sessionStorage.removeItem(PROMPTED_SESSIONS_KEY)
        queryClient.clear()
        const storage = remember ? localStorage : sessionStorage
        storage.setItem('access_token', accessToken)
        storage.setItem('refresh_token', refreshToken)
        set({ isAuthenticated: true })
    },
}))
