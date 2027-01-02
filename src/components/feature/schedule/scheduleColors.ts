import type { Theme } from '@/stores/ui.store'
import { parseHHMM, type SlotTemplateItem } from '@/lib/scheduleConfig'

export type PeriodId = 'morning' | 'afternoon' | 'evening'

export interface ClassColorPalette {
    bg: string
    border: string
    dot: string
    text: string
    chipBg: string
}

const LIGHT_PALETTES: readonly ClassColorPalette[] = [
    // Lapis Blue
    {
        bg: '#e4f0f7',
        border: '#9cc5dc',
        dot: '#175676',
        text: '#0e3448',
        chipBg: '#cfe3ef',
    },
    // Rose Red
    {
        bg: '#f9e6eb',
        border: '#e5a9b8',
        dot: '#ba324f',
        text: '#6f1e2f',
        chipBg: '#f2d0d9',
    },
    // Teal
    {
        bg: '#dff5f2',
        border: '#8fd3c9',
        dot: '#0f766e',
        text: '#115e59',
        chipBg: '#c5ece6',
    },
    // Indigo
    {
        bg: '#e8e9fc',
        border: '#a9adf0',
        dot: '#4f46e5',
        text: '#312e81',
        chipBg: '#d6d8fa',
    },
    // Amber
    {
        bg: '#fbefdc',
        border: '#e8c48a',
        dot: '#b45309',
        text: '#78350f',
        chipBg: '#f6e0bb',
    },
    // Violet
    {
        bg: '#efe8fd',
        border: '#c4adf5',
        dot: '#7c3aed',
        text: '#4c1d95',
        chipBg: '#e0d3fb',
    },
    // Emerald
    {
        bg: '#e0f5ec',
        border: '#8fd4b4',
        dot: '#059669',
        text: '#064e3b',
        chipBg: '#c6ecd9',
    },
    // Pacific Cyan
    {
        bg: '#e2f1f6',
        border: '#9fcbdb',
        dot: '#29647a',
        text: '#1b4351',
        chipBg: '#cbe5ee',
    },
]

const DARK_PALETTES: readonly ClassColorPalette[] = [
    {
        bg: '#173f55',
        border: '#3f7fa3',
        dot: '#47a9db',
        text: '#e5f4fc',
        chipBg: '#1f5270',
    },
    {
        bg: '#4a2330',
        border: '#a35a6e',
        dot: '#e88da3',
        text: '#fcebf0',
        chipBg: '#5e2c3c',
    },
    {
        bg: '#12403d',
        border: '#2e8c81',
        dot: '#2dd4bf',
        text: '#e6fffb',
        chipBg: '#175450',
    },
    {
        bg: '#2a2d5c',
        border: '#6b70c9',
        dot: '#a5b4fc',
        text: '#eef2ff',
        chipBg: '#363a75',
    },
    {
        bg: '#45351a',
        border: '#a57e34',
        dot: '#fbbf24',
        text: '#fef3c7',
        chipBg: '#574322',
    },
    {
        bg: '#362a5a',
        border: '#8a6fd0',
        dot: '#c4b5fd',
        text: '#f5f3ff',
        chipBg: '#44366f',
    },
    {
        bg: '#143f30',
        border: '#3f9c74',
        dot: '#34d399',
        text: '#ecfdf5',
        chipBg: '#1a5040',
    },
    {
        bg: '#174354',
        border: '#4b93ad',
        dot: '#6fb5cf',
        text: '#eaf6fa',
        chipBg: '#1e5468',
    },
]

const MONO_PALETTE: ClassColorPalette = {
    bg: '#f5f5f5',
    border: '#737373',
    dot: '#262626',
    text: '#171717',
    chipBg: '#e5e5e5',
}

function hashClassKey(key: string): number {
    let hash = 2166136261
    for (let i = 0; i < key.length; i++) {
        hash ^= key.charCodeAt(i)
        hash = Math.imul(hash, 16777619)
    }
    return (hash ^ (hash >>> 16)) >>> 0
}

export function getClassPalette(
    classKey: string,
    theme: Theme = 'light'
): ClassColorPalette {
    if (theme === 'monochrome') {
        return MONO_PALETTE
    }
    const list = theme === 'dark' ? DARK_PALETTES : LIGHT_PALETTES
    const idx = hashClassKey(classKey || 'default') % list.length
    return list[idx]
}

export function getConflictStyle(theme: Theme = 'light'): {
    backgroundImage: string
    borderColor: string
    textColor: string
    chipBg: string
} {
    if (theme === 'monochrome') {
        return {
            backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(23, 23, 23, 0.08) 0 6px, transparent 6px 12px)',
            borderColor: '#171717',
            textColor: '#171717',
            chipBg: '#e5e5e5',
        }
    }
    if (theme === 'dark') {
        return {
            backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(223, 83, 97, 0.22) 0 6px, transparent 6px 12px)',
            borderColor: 'rgba(231, 126, 136, 0.8)',
            textColor: '#ffe4e6',
            chipBg: 'rgba(214, 40, 57, 0.42)',
        }
    }
    return {
        backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(214, 40, 57, 0.16) 0 6px, transparent 6px 12px)',
        borderColor: 'rgba(214, 40, 57, 0.65)',
        textColor: '#811822',
        chipBg: 'rgba(214, 40, 57, 0.16)',
    }
}

export function inferSlotsFromTime(
    startTime?: string,
    endTime?: string,
    slotTemplate?: SlotTemplateItem[],
    fallbackToNearest = true
): number[] {
    if (!startTime) return []
    const toMinutes = (t: string): number => {
        const parsed = parseHHMM(t.slice(0, 5))
        if (parsed !== null) return parsed
        const [h, m] = t.slice(0, 5).split(':').map(Number)
        return (h || 0) * 60 + (m || 0)
    }
    const startMin = toMinutes(startTime)
    const endMin = endTime ? toMinutes(endTime) : startMin + 90

    if (slotTemplate && slotTemplate.length > 0) {
        const defs = slotTemplate.map((st) => ({
            slot: st.slot_number,
            s: toMinutes(st.start_time),
            e: toMinutes(st.end_time),
        }))
        const matched = defs
            .filter((d) => startMin < d.e && endMin > d.s)
            .map((d) => d.slot)
        if (matched.length > 0) return matched
        if (!fallbackToNearest) return []
        let nearest = defs[0]
        let minDist = Math.abs(defs[0].s - startMin)
        for (let i = 1; i < defs.length; i += 1) {
            const dist = Math.abs(defs[i].s - startMin)
            if (dist < minDist) {
                minDist = dist
                nearest = defs[i]
            }
        }
        return [nearest.slot]
    }

    const defs: Array<{ slot: number; s: number; e: number }> = [
        { slot: 1, s: 8 * 60, e: 9 * 60 + 30 },
        { slot: 2, s: 9 * 60 + 45, e: 11 * 60 + 15 },
        { slot: 3, s: 13 * 60, e: 14 * 60 + 30 },
        { slot: 4, s: 14 * 60 + 45, e: 16 * 60 + 15 },
        { slot: 5, s: 18 * 60, e: 19 * 60 + 30 },
        { slot: 6, s: 19 * 60 + 45, e: 21 * 60 + 15 },
    ]
    const matched = defs
        .filter((d) => startMin < d.e && endMin > d.s)
        .map((d) => d.slot)
    if (matched.length > 0) return matched
    if (!fallbackToNearest) return []
    if (startMin < 12 * 60) return [1]
    if (startMin < 17 * 60) return [3]
    return [5]
}

export function formatSlotBadge(
    timeSlots?: number[],
    startTime?: string,
    endTime?: string,
    slotTemplate?: SlotTemplateItem[]
): string {
    const slots =
        timeSlots && timeSlots.length > 0
            ? [...timeSlots].sort((a, b) => a - b)
            : inferSlotsFromTime(startTime, endTime, slotTemplate)
    if (slots.length === 0) return 'Ca học'
    if (slots.length === 1) return `Ca ${slots[0]}`
    return `Ca ${slots[0]}–${slots[slots.length - 1]}`
}

export function getSessionPeriods(
    timeSlots?: number[],
    startTime?: string,
    endTime?: string
): PeriodId[] {
    const slots =
        timeSlots && timeSlots.length > 0
            ? [...timeSlots].sort((a, b) => a - b)
            : inferSlotsFromTime(startTime, endTime)

    const set = new Set<PeriodId>()
    for (const slot of slots) {
        if (slot <= 2) set.add('morning')
        else if (slot <= 4) set.add('afternoon')
        else set.add('evening')
    }
    if (set.size === 0) {
        const hour = Number((startTime || '08:00').slice(0, 2))
        if (hour < 12) set.add('morning')
        else if (hour < 17) set.add('afternoon')
        else set.add('evening')
    }
    const order: PeriodId[] = ['morning', 'afternoon', 'evening']
    return order.filter((p) => set.has(p))
}

const SESSION_STATUS_LABELS: Record<string, string> = {
    scheduled: 'Đã lên lịch',
    in_progress: 'Đang diễn ra',
    completed: 'Đã hoàn thành',
    cancelled: 'Đã hủy',
    postponed: 'Tạm hoãn',
    proposal: 'Đề xuất',
}

export function formatSessionStatus(status?: string | null): string {
    if (!status) return 'Chưa xác định'
    return SESSION_STATUS_LABELS[status.toLowerCase()] ?? status
}

const SOLVER_STATUS_LABELS: Record<string, string> = {
    optimal: 'Tối ưu tuyệt đối',
    feasible: 'Hợp lệ',
    infeasible: 'Không tìm thấy lịch hợp lệ',
    no_feasible: 'Không tìm thấy lịch hợp lệ',
    completed: 'Hoàn tất',
    running: 'Đang chạy',
    pending: 'Đang chờ',
    applied: 'Đã áp dụng',
    failed: 'Lỗi xử lý',
}

export function formatSolverStatus(status?: string | null): string {
    if (!status) return '—'
    return SOLVER_STATUS_LABELS[status.toLowerCase()] ?? status
}

export type RunStatusFilter =
    | 'all'
    | 'running'
    | 'ready'
    | 'applied'
    | 'failed'
    | 'superseded'

export const ALGO_SHORT_LABEL: Record<string, string> = {
    HYBRID_SEL: 'Hybrid Selective',
    HYBRID_SEQ: 'Hybrid Sequential',
    HYBRID: 'Hybrid',
    CP_SAT: 'CP-SAT Chính xác',
    GA: 'Di truyền (GA)',
}

export function getRunStatusInfo(run: {
    status?: string | null
    review_status?: string | null
    hard_violations?: number | null
    overlap_conflict?: { has_overlap?: boolean; reason?: string | null } | null
}): {
    label: string
    bucket: Exclude<RunStatusFilter, 'all'>
    tone: 'running' | 'applied' | 'danger' | 'ready' | 'muted'
} {
    if (run.status === 'pending' || run.status === 'running') {
        return { label: 'Đang chạy', bucket: 'running', tone: 'running' }
    }
    if (run.status === 'applied' || run.review_status === 'applied') {
        return { label: 'Đã áp dụng', bucket: 'applied', tone: 'applied' }
    }
    if (run.status === 'failed' || run.status === 'no_feasible') {
        return { label: 'Không thành công', bucket: 'failed', tone: 'danger' }
    }
    if ((run.hard_violations ?? 0) > 0) {
        return { label: 'Cần kiểm tra', bucket: 'failed', tone: 'danger' }
    }
    if (run.overlap_conflict?.has_overlap) {
        return {
            label: 'Trùng lịch đã có',
            bucket: 'superseded',
            tone: 'muted',
        }
    }
    return { label: 'Chờ duyệt', bucket: 'ready', tone: 'ready' }
}
