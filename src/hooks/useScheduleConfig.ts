import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    DEFAULT_SCHEDULE_CONFIG,
    fetchScheduleConfigHistory,
    getScheduleConfig,
    updateScheduleConfig,
    type PeriodDefinition,
    type ScheduleOperatingConfigUpdate,
    type SlotTemplateItem,
} from '@/lib/scheduleConfig'

export const SCHEDULE_CONFIG_QUERY_KEY = [
    'schedule',
    'operating-config',
] as const

export const SCHEDULE_CONFIG_HISTORY_QUERY_KEY = [
    'schedule',
    'operating-config-history',
] as const

export function useScheduleConfig() {
    const query = useQuery({
        queryKey: SCHEDULE_CONFIG_QUERY_KEY,
        queryFn: getScheduleConfig,
        staleTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
    })

    const config = query.data ?? DEFAULT_SCHEDULE_CONFIG

    const slots = useMemo(
        () =>
            [...config.slot_template].sort(
                (a, b) => a.slot_number - b.slot_number
            ),
        [config.slot_template]
    )

    const slotMap = useMemo(() => {
        const map = new Map<number, SlotTemplateItem>()
        for (const s of slots) map.set(s.slot_number, s)
        return map
    }, [slots])

    const periodMap = useMemo(() => {
        const map = new Map<string, PeriodDefinition>()
        for (const p of config.periods) map.set(p.key, p)
        return map
    }, [config.periods])

    return {
        config,
        slots,
        slotMap,
        periodMap,
        gridStepMinutes: config.grid_step_minutes,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        isError: query.isError,
        refetch: query.refetch,
    }
}

export function useUpdateScheduleConfig() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (payload: ScheduleOperatingConfigUpdate) =>
            updateScheduleConfig(payload),
        onSuccess: (updated) => {
            queryClient.setQueryData(SCHEDULE_CONFIG_QUERY_KEY, updated)
            void queryClient.invalidateQueries({
                queryKey: SCHEDULE_CONFIG_QUERY_KEY,
            })
            void queryClient.invalidateQueries({
                queryKey: SCHEDULE_CONFIG_HISTORY_QUERY_KEY,
            })
        },
    })
}

export function useScheduleConfigHistory(enabled: boolean, limit = 20) {
    return useQuery({
        queryKey: [...SCHEDULE_CONFIG_HISTORY_QUERY_KEY, limit],
        queryFn: () => fetchScheduleConfigHistory(limit),
        enabled,
        staleTime: 30_000,
    })
}
