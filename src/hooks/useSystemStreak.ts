import { useEffect } from 'react'
import {
    useQuery,
    useQueryClient,
    type QueryClient,
} from '@tanstack/react-query'
import { getSystemStreak } from '@/lib/streak'
import { useSession } from '@/stores/session.store'

export const SYSTEM_STREAK_QUERY_KEY = ['system-streak'] as const
export const STREAK_UPDATED_EVENT = 'streak:updated'

export function notifyStreakUpdated(queryClient?: QueryClient) {
    if (queryClient) {
        void queryClient.invalidateQueries({
            queryKey: SYSTEM_STREAK_QUERY_KEY,
        })
        void queryClient.invalidateQueries({
            queryKey: ['streak-calendar'],
        })
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(STREAK_UPDATED_EVENT))
    }
}

export function useSystemStreak(explicitEnabled?: boolean) {
    const user = useSession((state) => state.user)
    const queryClient = useQueryClient()
    const isLearner = user?.role === 'student' || user?.role === 'guest_student'
    const enabled = explicitEnabled ?? isLearner

    useEffect(() => {
        if (!enabled) return
        const handler = () => {
            void queryClient.invalidateQueries({
                queryKey: SYSTEM_STREAK_QUERY_KEY,
            })
        }
        window.addEventListener(STREAK_UPDATED_EVENT, handler)
        window.addEventListener('self-study:updated', handler)
        return () => {
            window.removeEventListener(STREAK_UPDATED_EVENT, handler)
            window.removeEventListener('self-study:updated', handler)
        }
    }, [enabled, queryClient])

    return useQuery({
        queryKey: SYSTEM_STREAK_QUERY_KEY,
        queryFn: getSystemStreak,
        enabled,
        staleTime: 60_000,
    })
}
