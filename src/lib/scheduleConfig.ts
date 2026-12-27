import { api } from '@/lib/api'

export type GridStepMinutes = 15 | 30

export interface BreakWindowItem {
    start: string
    end: string
    label: string
}

export interface PeriodDefinition {
    key: string
    label: string
    start: string
    end: string
}

export interface SlotTemplateItem {
    slot_number: number
    start_time: string
    end_time: string
    label: string
    period: string
}

export interface ScheduleOperatingConfig {
    version: number
    open_time: string
    close_time: string
    grid_step_minutes: GridStepMinutes
    break_windows: BreakWindowItem[]
    periods: PeriodDefinition[]
    slot_template: SlotTemplateItem[]
}

export type ScheduleOperatingConfigUpdate = Omit<
    ScheduleOperatingConfig,
    'version'
>

export interface ScheduleConfigValidationError {
    fieldId: string
    message: string
}

export interface ScheduleConfigHistoryItem {
    audit_id: string
    version: number
    previous_version: number | null
    changed_at: string
    actor_id: string | null
    actor_name: string | null
    config: ScheduleOperatingConfig
}

export const DEFAULT_SCHEDULE_CONFIG: ScheduleOperatingConfig = {
    version: 1,
    open_time: '08:00',
    close_time: '21:30',
    grid_step_minutes: 15,
    break_windows: [{ start: '11:30', end: '13:00', label: 'Nghỉ trưa' }],
    periods: [
        { key: 'morning', label: 'Sáng', start: '08:00', end: '12:00' },
        { key: 'afternoon', label: 'Chiều', start: '13:00', end: '17:30' },
        { key: 'evening', label: 'Tối', start: '17:30', end: '21:30' },
    ],
    slot_template: [
        {
            slot_number: 1,
            start_time: '08:00',
            end_time: '09:30',
            label: 'Ca 1',
            period: 'morning',
        },
        {
            slot_number: 2,
            start_time: '09:45',
            end_time: '11:15',
            label: 'Ca 2',
            period: 'morning',
        },
        {
            slot_number: 3,
            start_time: '13:00',
            end_time: '14:30',
            label: 'Ca 3',
            period: 'afternoon',
        },
        {
            slot_number: 4,
            start_time: '14:45',
            end_time: '16:15',
            label: 'Ca 4',
            period: 'afternoon',
        },
        {
            slot_number: 5,
            start_time: '18:00',
            end_time: '19:30',
            label: 'Ca 5',
            period: 'evening',
        },
        {
            slot_number: 6,
            start_time: '19:45',
            end_time: '21:15',
            label: 'Ca 6',
            period: 'evening',
        },
    ],
}

export const PRESET_6_SLOTS_90M: ScheduleOperatingConfigUpdate = {
    open_time: DEFAULT_SCHEDULE_CONFIG.open_time,
    close_time: DEFAULT_SCHEDULE_CONFIG.close_time,
    grid_step_minutes: DEFAULT_SCHEDULE_CONFIG.grid_step_minutes,
    break_windows: DEFAULT_SCHEDULE_CONFIG.break_windows.map((b) => ({ ...b })),
    periods: DEFAULT_SCHEDULE_CONFIG.periods.map((p) => ({ ...p })),
    slot_template: DEFAULT_SCHEDULE_CONFIG.slot_template.map((s) => ({ ...s })),
}

export const PRESET_5_SLOTS_120M: ScheduleOperatingConfigUpdate = {
    open_time: '08:00',
    close_time: '21:30',
    grid_step_minutes: 15,
    break_windows: [{ start: '12:15', end: '13:30', label: 'Nghỉ trưa' }],
    periods: [
        { key: 'morning', label: 'Sáng', start: '08:00', end: '12:15' },
        { key: 'afternoon', label: 'Chiều', start: '13:30', end: '18:00' },
        { key: 'evening', label: 'Tối', start: '18:00', end: '21:30' },
    ],
    slot_template: [
        {
            slot_number: 1,
            start_time: '08:00',
            end_time: '10:00',
            label: 'Ca 1',
            period: 'morning',
        },
        {
            slot_number: 2,
            start_time: '10:15',
            end_time: '12:15',
            label: 'Ca 2',
            period: 'morning',
        },
        {
            slot_number: 3,
            start_time: '13:30',
            end_time: '15:30',
            label: 'Ca 3',
            period: 'afternoon',
        },
        {
            slot_number: 4,
            start_time: '15:45',
            end_time: '17:45',
            label: 'Ca 4',
            period: 'afternoon',
        },
        {
            slot_number: 5,
            start_time: '18:30',
            end_time: '20:30',
            label: 'Ca 5',
            period: 'evening',
        },
    ],
}

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function parseHHMM(value: string): number | null {
    if (!value || !HHMM_RE.test(value.trim())) return null
    const [hh, mm] = value.trim().split(':').map(Number)
    return hh * 60 + mm
}

export function formatMinutes(totalMinutes: number): string {
    const clamped = Math.max(
        0,
        Math.min(23 * 60 + 59, Math.round(totalMinutes))
    )
    const hh = Math.floor(clamped / 60)
    const mm = clamped % 60
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function slotDurationMinutes(
    slot: Pick<SlotTemplateItem, 'start_time' | 'end_time'>
): number {
    const s = parseHHMM(slot.start_time)
    const e = parseHHMM(slot.end_time)
    if (s === null || e === null || e <= s) return 0
    return e - s
}

export function toConfigDraft(
    config: ScheduleOperatingConfig
): ScheduleOperatingConfigUpdate {
    return {
        open_time: config.open_time,
        close_time: config.close_time,
        grid_step_minutes: config.grid_step_minutes,
        break_windows: config.break_windows.map((b) => ({ ...b })),
        periods: config.periods.map((p) => ({ ...p })),
        slot_template: config.slot_template.map((s) => ({ ...s })),
    }
}

export function validateScheduleConfigDraft(
    draft: ScheduleOperatingConfigUpdate
): ScheduleConfigValidationError[] {
    const errors: ScheduleConfigValidationError[] = []

    const openMin = parseHHMM(draft.open_time)
    const closeMin = parseHHMM(draft.close_time)
    if (openMin === null || closeMin === null) {
        errors.push({
            fieldId: 'operating-hours',
            message: 'Giờ mở cửa và đóng cửa phải đúng định dạng HH:MM.',
        })
    } else if (openMin >= closeMin) {
        errors.push({
            fieldId: 'operating-hours',
            message: 'Giờ mở cửa phải nhỏ hơn giờ đóng cửa.',
        })
    }

    if (draft.grid_step_minutes !== 15 && draft.grid_step_minutes !== 30) {
        errors.push({
            fieldId: 'grid-step',
            message: 'Bước lưới thời gian chỉ hỗ trợ 15 hoặc 30 phút.',
        })
    }

    // Break windows
    const validBreaks: Array<{
        idx: number
        start: number
        end: number
        label: string
    }> = []
    draft.break_windows.forEach((bw, idx) => {
        const s = parseHHMM(bw.start)
        const e = parseHHMM(bw.end)
        const label = bw.label.trim() || `Khoảng nghỉ ${idx + 1}`
        if (s === null || e === null) {
            errors.push({
                fieldId: `break-${idx}`,
                message: `Khoảng nghỉ "${label}": định dạng giờ chưa hợp lệ.`,
            })
            return
        }
        if (s >= e) {
            errors.push({
                fieldId: `break-${idx}`,
                message: `Khoảng nghỉ "${label}": giờ bắt đầu phải nhỏ hơn giờ kết thúc.`,
            })
            return
        }
        if (
            openMin !== null &&
            closeMin !== null &&
            (s < openMin || e > closeMin)
        ) {
            errors.push({
                fieldId: `break-${idx}`,
                message: `Khoảng nghỉ "${label}" (${bw.start}–${bw.end}) phải nằm trong giờ mở cửa (${draft.open_time}–${draft.close_time}).`,
            })
        }
        validBreaks.push({ idx, start: s, end: e, label })
    })

    const sortedBreaks = [...validBreaks].sort((a, b) => a.start - b.start)
    for (let i = 1; i < sortedBreaks.length; i += 1) {
        const prev = sortedBreaks[i - 1]
        const curr = sortedBreaks[i]
        if (prev.end > curr.start) {
            errors.push({
                fieldId: `break-${curr.idx}`,
                message: `Khoảng nghỉ "${prev.label}" và "${curr.label}" đang bị chồng lấn.`,
            })
        }
    }

    // Periods
    if (draft.periods.length === 0) {
        errors.push({
            fieldId: 'periods-card',
            message: 'Cần cấu hình ít nhất một buổi học trong ngày.',
        })
    }
    const periodKeys = new Set<string>()
    const validPeriods: Array<{
        idx: number
        start: number
        end: number
        label: string
    }> = []
    draft.periods.forEach((p, idx) => {
        const label = p.label.trim() || `Buổi ${idx + 1}`
        if (!p.label.trim()) {
            errors.push({
                fieldId: `period-${idx}`,
                message: `Buổi ${idx + 1}: tên buổi học không được để trống.`,
            })
        }
        if (!p.key.trim() || periodKeys.has(p.key)) {
            errors.push({
                fieldId: `period-${idx}`,
                message: `Mã buổi "${p.key}" bị trống hoặc trùng lặp.`,
            })
        } else {
            periodKeys.add(p.key)
        }
        const s = parseHHMM(p.start)
        const e = parseHHMM(p.end)
        if (s === null || e === null || s >= e) {
            errors.push({
                fieldId: `period-${idx}`,
                message: `Buổi "${label}": giờ bắt đầu phải nhỏ hơn giờ kết thúc.`,
            })
            return
        }
        validPeriods.push({ idx, start: s, end: e, label })
    })

    const sortedPeriods = [...validPeriods].sort((a, b) => a.start - b.start)
    for (let i = 1; i < sortedPeriods.length; i += 1) {
        const prev = sortedPeriods[i - 1]
        const curr = sortedPeriods[i]
        if (prev.end > curr.start) {
            errors.push({
                fieldId: `period-${curr.idx}`,
                message: `Buổi "${prev.label}" và "${curr.label}" không được chồng lấn nhau.`,
            })
        }
    }

    // Slot template
    if (draft.slot_template.length < 1 || draft.slot_template.length > 20) {
        errors.push({
            fieldId: 'slots-card',
            message: 'Danh sách ca học mẫu phải có từ 1 đến 20 ca.',
        })
    }
    const seenSlotNums = new Set<number>()
    const validSlots: Array<{
        idx: number
        start: number
        end: number
        label: string
    }> = []
    draft.slot_template.forEach((slot, idx) => {
        const label = slot.label.trim() || `Ca ${slot.slot_number}`
        if (!slot.label.trim()) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `Ca #${slot.slot_number}: tên ca học không được để trống.`,
            })
        }
        if (seenSlotNums.has(slot.slot_number)) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `Số thứ tự ca ${slot.slot_number} bị trùng lặp.`,
            })
        } else {
            seenSlotNums.add(slot.slot_number)
        }
        if (!periodKeys.has(slot.period)) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `${label}: buổi học được chọn không tồn tại.`,
            })
        }
        const s = parseHHMM(slot.start_time)
        const e = parseHHMM(slot.end_time)
        if (s === null || e === null) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `${label}: định dạng giờ chưa hợp lệ.`,
            })
            return
        }
        if (s >= e) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `${label}: giờ bắt đầu phải nhỏ hơn giờ kết thúc.`,
            })
            return
        }
        const dur = e - s
        if (dur < 15 || dur % 15 !== 0) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `${label}: thời lượng (${dur} phút) phải từ 15 phút và là bội số của 15.`,
            })
        }
        if (
            openMin !== null &&
            closeMin !== null &&
            (s < openMin || e > closeMin)
        ) {
            errors.push({
                fieldId: `slot-${idx}`,
                message: `${label} (${slot.start_time}–${slot.end_time}) phải nằm trong giờ mở cửa (${draft.open_time}–${draft.close_time}).`,
            })
        }
        for (const bw of validBreaks) {
            if (s < bw.end && bw.start < e) {
                errors.push({
                    fieldId: `slot-${idx}`,
                    message: `${label} (${slot.start_time}–${slot.end_time}) đang chồng lấn khoảng nghỉ "${bw.label}".`,
                })
                break
            }
        }
        validSlots.push({ idx, start: s, end: e, label })
    })

    const sortedSlots = [...validSlots].sort((a, b) => a.start - b.start)
    for (let i = 1; i < sortedSlots.length; i += 1) {
        const prev = sortedSlots[i - 1]
        const curr = sortedSlots[i]
        if (prev.end > curr.start) {
            errors.push({
                fieldId: `slot-${curr.idx}`,
                message: `${prev.label} và ${curr.label} đang bị chồng lấn giờ học.`,
            })
        }
    }

    return errors
}

function subtractIntervals(
    baseStart: number,
    baseEnd: number,
    occupied: Array<{ start: number; end: number }>
): Array<{ start: number; end: number }> {
    const merged: Array<{ start: number; end: number }> = []
    const clipped = occupied
        .filter((o) => o.end > baseStart && o.start < baseEnd)
        .map((o) => ({
            start: Math.max(baseStart, o.start),
            end: Math.min(baseEnd, o.end),
        }))
        .sort((a, b) => a.start - b.start)

    for (const seg of clipped) {
        const last = merged[merged.length - 1]
        if (last && seg.start <= last.end) {
            last.end = Math.max(last.end, seg.end)
        } else {
            merged.push({ ...seg })
        }
    }

    const free: Array<{ start: number; end: number }> = []
    let cursor = baseStart
    for (const seg of merged) {
        if (seg.start > cursor) {
            free.push({ start: cursor, end: seg.start })
        }
        cursor = Math.max(cursor, seg.end)
    }
    if (cursor < baseEnd) {
        free.push({ start: cursor, end: baseEnd })
    }
    return free
}

function snapUp(minute: number, step: number): number {
    if (step <= 1) return minute
    return Math.ceil(minute / step) * step
}

function pickPeriodForMinute(
    periods: PeriodDefinition[],
    startMin: number
): string {
    const match = periods.find((p) => {
        const ps = parseHHMM(p.start)
        const pe = parseHHMM(p.end)
        return ps !== null && pe !== null && startMin >= ps && startMin < pe
    })
    if (match) return match.key
    let closest = periods[0]?.key ?? 'morning'
    let bestDist = Infinity
    for (const p of periods) {
        const ps = parseHHMM(p.start)
        const pe = parseHHMM(p.end)
        if (ps === null || pe === null) continue
        const dist = startMin < ps ? ps - startMin : Math.max(0, startMin - pe)
        if (dist < bestDist) {
            bestDist = dist
            closest = p.key
        }
    }
    return closest
}

function inferMedianGap(
    sortedSlots: Array<{ start: number; end: number; period: string }>,
    fallback: number
): number {
    const gaps: number[] = []
    for (let i = 1; i < sortedSlots.length; i += 1) {
        if (sortedSlots[i].period !== sortedSlots[i - 1].period) continue
        const gap = sortedSlots[i].start - sortedSlots[i - 1].end
        if (gap >= 0 && gap <= 60) gaps.push(gap)
    }
    if (gaps.length === 0) return fallback
    gaps.sort((a, b) => a - b)
    return gaps[Math.floor(gaps.length / 2)]
}

/**
 * Compute the next valid, non-overlapping slot continuing the current pattern
 * (respecting operating hours, break windows, typical duration, and gap).
 * Returns null if no free interval can fit at least 15 minutes or all 24 codes are used.
 */
export function computeNextSlotProposal(
    draft: ScheduleOperatingConfigUpdate
): SlotTemplateItem | null {
    if (draft.slot_template.length >= 20) return null
    const openMin = parseHHMM(draft.open_time)
    const closeMin = parseHHMM(draft.close_time)
    if (openMin === null || closeMin === null || openMin >= closeMin) {
        return null
    }

    const usedNums = new Set(draft.slot_template.map((s) => s.slot_number))
    const maxNum = draft.slot_template.reduce(
        (acc, s) => Math.max(acc, s.slot_number),
        0
    )
    let nextNum: number | null = null
    if (maxNum < 24) {
        nextNum = maxNum + 1
    } else {
        for (let n = 1; n <= 24; n += 1) {
            if (!usedNums.has(n)) {
                nextNum = n
                break
            }
        }
    }
    if (nextNum === null) return null

    const parsedSlots = draft.slot_template
        .map((s) => ({
            slot: s,
            start: parseHHMM(s.start_time),
            end: parseHHMM(s.end_time),
        }))
        .filter(
            (x): x is { slot: SlotTemplateItem; start: number; end: number } =>
                x.start !== null && x.end !== null && x.end > x.start
        )
        .sort((a, b) => a.start - b.start)

    const lastSlot = parsedSlots[parsedSlots.length - 1]
    const rawLastDur = lastSlot ? lastSlot.end - lastSlot.start : 90
    const typicalDuration =
        rawLastDur >= 15 && rawLastDur % 15 === 0 ? rawLastDur : 90
    const typicalGap = inferMedianGap(
        parsedSlots.map((x) => ({
            start: x.start,
            end: x.end,
            period: x.slot.period,
        })),
        draft.grid_step_minutes === 30 ? 30 : 15
    )

    const occupied: Array<{ start: number; end: number }> = parsedSlots.map(
        (x) => ({ start: x.start, end: x.end })
    )
    for (const bw of draft.break_windows) {
        const s = parseHHMM(bw.start)
        const e = parseHHMM(bw.end)
        if (s !== null && e !== null && e > s) {
            occupied.push({ start: s, end: e })
        }
    }

    const freeIntervals = subtractIntervals(openMin, closeMin, occupied)
    if (freeIntervals.length === 0) return null

    const slotEnds = new Set(parsedSlots.map((x) => x.end))
    const step = draft.grid_step_minutes === 30 ? 30 : 15
    const lastEnd = lastSlot ? lastSlot.end : openMin

    const tryPickInInterval = (
        iv: { start: number; end: number },
        targetDuration: number
    ): { start: number; end: number } | null => {
        const baseStart = slotEnds.has(iv.start)
            ? iv.start + typicalGap
            : iv.start
        const snapped = snapUp(baseStart, step)
        if (snapped + targetDuration <= iv.end) {
            return { start: snapped, end: snapped + targetDuration }
        }
        // Try without snapping/gap if tight fit
        const tightBase = slotEnds.has(iv.start)
            ? iv.start + typicalGap
            : iv.start
        if (tightBase + targetDuration <= iv.end) {
            return { start: tightBase, end: tightBase + targetDuration }
        }
        if (iv.start + targetDuration <= iv.end) {
            return { start: iv.start, end: iv.start + targetDuration }
        }
        return null
    }

    // 1. Prefer continuing after last existing slot with typicalDuration
    let chosen: { start: number; end: number } | null = null
    for (const iv of freeIntervals) {
        if (iv.end <= lastEnd) continue
        const pick = tryPickInInterval(iv, typicalDuration)
        if (pick) {
            chosen = pick
            break
        }
    }

    // 2. Otherwise scan any earlier free interval for typicalDuration
    if (!chosen) {
        for (const iv of freeIntervals) {
            const pick = tryPickInInterval(iv, typicalDuration)
            if (pick) {
                chosen = pick
                break
            }
        }
    }

    // 3. Fallback: largest 15m multiple (>= 15) inside the widest free interval
    if (!chosen) {
        const widest = [...freeIntervals].sort(
            (a, b) => b.end - b.start - (a.end - a.start)
        )[0]
        const start = snapUp(widest.start, 15)
        const maxDur = Math.floor((widest.end - start) / 15) * 15
        if (maxDur >= 15) {
            chosen = { start, end: start + maxDur }
        } else {
            const rawMaxDur = Math.floor((widest.end - widest.start) / 15) * 15
            if (rawMaxDur >= 15) {
                chosen = { start: widest.start, end: widest.start + rawMaxDur }
            }
        }
    }

    if (!chosen) return null

    return {
        slot_number: nextNum,
        label: `Ca ${nextNum}`,
        period: pickPeriodForMinute(draft.periods, chosen.start),
        start_time: formatMinutes(chosen.start),
        end_time: formatMinutes(chosen.end),
    }
}

/**
 * Compute a non-overlapping default break window inside operating hours.
 * Returns null if no >= 15m free gap exists outside existing breaks and slots.
 */
export function computeNextBreakProposal(
    draft: ScheduleOperatingConfigUpdate
): BreakWindowItem | null {
    const openMin = parseHHMM(draft.open_time)
    const closeMin = parseHHMM(draft.close_time)
    if (openMin === null || closeMin === null || openMin >= closeMin) {
        return null
    }

    const occupied: Array<{ start: number; end: number }> = []
    for (const bw of draft.break_windows) {
        const s = parseHHMM(bw.start)
        const e = parseHHMM(bw.end)
        if (s !== null && e !== null && e > s) {
            occupied.push({ start: s, end: e })
        }
    }
    for (const sl of draft.slot_template) {
        const s = parseHHMM(sl.start_time)
        const e = parseHHMM(sl.end_time)
        if (s !== null && e !== null && e > s) {
            occupied.push({ start: s, end: e })
        }
    }

    const free = subtractIntervals(openMin, closeMin, occupied)
        .filter((iv) => iv.end - iv.start >= 15)
        .sort((a, b) => b.end - b.start - (a.end - a.start))
    if (free.length === 0) return null

    const best = free[0]
    const dur = Math.min(60, Math.floor((best.end - best.start) / 15) * 15)
    if (dur < 15) return null
    return {
        start: formatMinutes(best.start),
        end: formatMinutes(best.start + dur),
        label: 'Nghỉ giải lao',
    }
}

function unwrapConfigResponse(res: unknown): ScheduleOperatingConfig {
    if (res && typeof res === 'object') {
        const record = res as Record<string, unknown>
        if (record.data && typeof record.data === 'object') {
            return record.data as ScheduleOperatingConfig
        }
        if (Array.isArray(record.slot_template)) {
            return res as ScheduleOperatingConfig
        }
    }
    return DEFAULT_SCHEDULE_CONFIG
}

export async function getScheduleConfig(): Promise<ScheduleOperatingConfig> {
    const res = await api<unknown>('/api/v1/schedule/config', { method: 'GET' })
    return unwrapConfigResponse(res)
}

export async function updateScheduleConfig(
    payload: ScheduleOperatingConfigUpdate
): Promise<ScheduleOperatingConfig> {
    const res = await api<unknown>('/api/v1/schedule/config', {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
    return unwrapConfigResponse(res)
}

export async function fetchScheduleConfigHistory(
    limit = 20
): Promise<ScheduleConfigHistoryItem[]> {
    const res = await api<unknown>(
        `/api/v1/schedule/config/history?limit=${limit}`,
        { method: 'GET' }
    )
    if (Array.isArray(res)) return res as ScheduleConfigHistoryItem[]
    if (res && typeof res === 'object') {
        const rec = res as Record<string, unknown>
        if (Array.isArray(rec.data)) {
            return rec.data as ScheduleConfigHistoryItem[]
        }
    }
    return []
}
