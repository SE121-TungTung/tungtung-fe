import { describe, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'
import {
    DEFAULT_SCHEDULE_CONFIG,
    PRESET_5_SLOTS_120M,
    computeNextBreakProposal,
    computeNextSlotProposal,
    fetchScheduleConfigHistory,
    formatMinutes,
    getScheduleConfig,
    parseHHMM,
    slotDurationMinutes,
    toConfigDraft,
    updateScheduleConfig,
    validateScheduleConfigDraft,
} from './scheduleConfig'
import {
    formatSlotBadge,
    inferSlotsFromTime,
} from '@/components/feature/schedule/scheduleColors'

vi.mock('@/lib/api', () => ({
    api: vi.fn(),
}))

const mockedApi = vi.mocked(api)

describe('scheduleConfig helpers & validation', () => {
    it('parses and formats HH:MM safely', () => {
        expect(parseHHMM('08:00')).toBe(480)
        expect(parseHHMM('21:30')).toBe(1290)
        expect(parseHHMM('25:00')).toBeNull()
        expect(parseHHMM('8:00')).toBeNull()
        expect(parseHHMM('')).toBeNull()

        expect(formatMinutes(480)).toBe('08:00')
        expect(formatMinutes(1290)).toBe('21:30')
        expect(formatMinutes(-10)).toBe('00:00')
        expect(formatMinutes(9999)).toBe('23:59')
        expect(
            slotDurationMinutes({ start_time: '08:00', end_time: '09:30' })
        ).toBe(90)
        expect(
            slotDurationMinutes({ start_time: '10:00', end_time: '09:00' })
        ).toBe(0)
    })

    it('accepts default 6x90m and 5x120m presets without errors', () => {
        expect(
            validateScheduleConfigDraft(toConfigDraft(DEFAULT_SCHEDULE_CONFIG))
        ).toEqual([])
        expect(validateScheduleConfigDraft(PRESET_5_SLOTS_120M)).toEqual([])
    })

    it('rejects open_time >= close_time, invalid format, and bad grid_step_minutes', () => {
        const draft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        draft.open_time = '21:30'
        draft.close_time = '08:00'
        expect(
            validateScheduleConfigDraft(draft).some(
                (e) => e.fieldId === 'operating-hours'
            )
        ).toBe(true)

        const badFmt = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        badFmt.open_time = 'bad'
        expect(
            validateScheduleConfigDraft(badFmt).some(
                (e) => e.fieldId === 'operating-hours'
            )
        ).toBe(true)

        const badStep = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        badStep.grid_step_minutes = 20 as 15
        expect(
            validateScheduleConfigDraft(badStep).some(
                (e) => e.fieldId === 'grid-step'
            )
        ).toBe(true)
    })

    it('validates break windows for format, range, out-of-hours, and overlap', () => {
        const draft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        draft.break_windows = [
            { start: 'bad', end: '12:00', label: 'Lỗi định dạng' },
            { start: '13:00', end: '12:00', label: 'Ngược giờ' },
            { start: '07:00', end: '08:30', label: 'Ngoài giờ' },
            { start: '11:30', end: '13:00', label: 'Nghỉ 1' },
            { start: '12:30', end: '13:30', label: 'Nghỉ 2' },
        ]
        const errs = validateScheduleConfigDraft(draft)
        expect(errs.some((e) => e.message.includes('định dạng'))).toBe(true)
        expect(
            errs.some((e) => e.message.includes('nhỏ hơn giờ kết thúc'))
        ).toBe(true)
        expect(
            errs.some((e) => e.message.includes('nằm trong giờ mở cửa'))
        ).toBe(true)
        expect(errs.some((e) => e.message.includes('chồng lấn'))).toBe(true)
    })

    it('validates periods for empty list, duplicate keys, invalid range, and overlap', () => {
        const emptyDraft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        emptyDraft.periods = []
        expect(
            validateScheduleConfigDraft(emptyDraft).some(
                (e) => e.fieldId === 'periods-card'
            )
        ).toBe(true)

        const dupDraft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        dupDraft.periods = [
            { key: 'morning', label: 'Sáng 1', start: '08:00', end: '12:00' },
            { key: 'morning', label: 'Sáng 2', start: '11:00', end: '15:00' },
            { key: 'evening', label: 'Tối', start: '20:00', end: '18:00' },
        ]
        const errs = validateScheduleConfigDraft(dupDraft)
        expect(errs.some((e) => e.message.includes('trùng lặp'))).toBe(true)
        expect(
            errs.some((e) => e.message.includes('không được chồng lấn'))
        ).toBe(true)
        expect(
            errs.some((e) => e.message.includes('nhỏ hơn giờ kết thúc'))
        ).toBe(true)
    })

    it('validates slot_template count, duplicates, format, reversed range, overlap, duration, and period', () => {
        const emptySlots = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        emptySlots.slot_template = []
        expect(
            validateScheduleConfigDraft(emptySlots).some(
                (e) => e.fieldId === 'slots-card'
            )
        ).toBe(true)

        const draft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        draft.slot_template = [
            {
                slot_number: 1,
                start_time: '08:00',
                end_time: '09:30',
                label: 'Ca 1',
                period: 'morning',
            },
            {
                slot_number: 1,
                start_time: '09:00',
                end_time: '10:30',
                label: 'Ca trùng',
                period: 'morning',
            },
            {
                slot_number: 3,
                start_time: '11:00',
                end_time: '12:30',
                label: 'Ca đụng nghỉ',
                period: 'morning',
            },
            {
                slot_number: 4,
                start_time: '07:00',
                end_time: '07:50',
                label: 'Ca sớm',
                period: 'night',
            },
            {
                slot_number: 5,
                start_time: 'xx',
                end_time: '15:00',
                label: 'Ca lỗi',
                period: 'afternoon',
            },
            {
                slot_number: 6,
                start_time: '16:00',
                end_time: '15:00',
                label: 'Ca ngược',
                period: 'afternoon',
            },
        ]
        const errs = validateScheduleConfigDraft(draft)
        expect(errs.some((e) => e.message.includes('trùng lặp'))).toBe(true)
        expect(errs.some((e) => e.message.includes('chồng lấn giờ học'))).toBe(
            true
        )
        expect(
            errs.some((e) => e.message.includes('chồng lấn khoảng nghỉ'))
        ).toBe(true)
        expect(errs.some((e) => e.message.includes('buổi học'))).toBe(true)
        expect(errs.some((e) => e.message.includes('bội số của 15'))).toBe(true)
        expect(errs.some((e) => e.message.includes('giờ mở cửa'))).toBe(true)
        expect(errs.some((e) => e.message.includes('định dạng giờ'))).toBe(true)
        expect(
            errs.some((e) => e.message.includes('nhỏ hơn giờ kết thúc'))
        ).toBe(true)
    })

    it('infers slots and badges against custom dynamic slot templates', () => {
        const customSlots = PRESET_5_SLOTS_120M.slot_template
        expect(inferSlotsFromTime('08:00', '10:00', customSlots)).toEqual([1])
        expect(inferSlotsFromTime('09:30', '11:30', customSlots)).toEqual([
            1, 2,
        ])
        expect(inferSlotsFromTime('13:30', '14:15', customSlots)).toEqual([3])
        expect(formatSlotBadge([], '09:30', '11:30', customSlots)).toBe(
            'Ca 1–2'
        )
    })

    it('calls API client for getScheduleConfig and updateScheduleConfig with safe unwrapping', async () => {
        mockedApi.mockResolvedValueOnce({ data: DEFAULT_SCHEDULE_CONFIG })
        expect(await getScheduleConfig()).toEqual(DEFAULT_SCHEDULE_CONFIG)

        mockedApi.mockResolvedValueOnce(DEFAULT_SCHEDULE_CONFIG)
        expect(await getScheduleConfig()).toEqual(DEFAULT_SCHEDULE_CONFIG)

        mockedApi.mockResolvedValueOnce(null)
        expect(await getScheduleConfig()).toEqual(DEFAULT_SCHEDULE_CONFIG)

        const updated = { ...DEFAULT_SCHEDULE_CONFIG, version: 2 }
        mockedApi.mockResolvedValueOnce({ data: updated })
        const draft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        const res = await updateScheduleConfig(draft)
        expect(res.version).toBe(2)
        expect(mockedApi).toHaveBeenLastCalledWith('/api/v1/schedule/config', {
            method: 'PUT',
            body: JSON.stringify(draft),
        })
    })

    it('computes non-overlapping next slot proposals continuing the pattern and jumping breaks', () => {
        const preset5 = {
            ...PRESET_5_SLOTS_120M,
            open_time: '08:00',
            close_time: '23:00',
            slot_template: PRESET_5_SLOTS_120M.slot_template.map((s) => ({
                ...s,
            })),
        }
        const next5 = computeNextSlotProposal(preset5)
        expect(next5).not.toBeNull()
        expect(next5?.slot_number).toBe(6)
        expect(next5?.start_time).toBe('20:45')
        expect(next5?.end_time).toBe('22:45')

        // Default 6x90m ends at 21:15 with close 21:30 -> should find free gap in morning/afternoon/evening
        const defaultDraft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        const gapSlot = computeNextSlotProposal(defaultDraft)
        if (gapSlot) {
            expect(
                validateScheduleConfigDraft({
                    ...defaultDraft,
                    slot_template: [...defaultDraft.slot_template, gapSlot],
                })
            ).toEqual([])
        }

        // Completely packed schedule returns null instead of overlapping
        const packed = {
            open_time: '08:00',
            close_time: '11:00',
            grid_step_minutes: 15 as const,
            break_windows: [{ start: '09:30', end: '09:40', label: 'Nghỉ' }],
            periods: [
                { key: 'morning', label: 'Sáng', start: '08:00', end: '11:00' },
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
                    start_time: '09:40',
                    end_time: '11:00',
                    label: 'Ca 2',
                    period: 'morning',
                },
            ],
        }
        expect(computeNextSlotProposal(packed)).toBeNull()
        expect(computeNextBreakProposal(packed)).toBeNull()

        // Reuses lowest free slot_number when #24 is already present
        const with24 = {
            open_time: '08:00',
            close_time: '14:00',
            grid_step_minutes: 15 as const,
            break_windows: [],
            periods: [
                { key: 'morning', label: 'Sáng', start: '08:00', end: '14:00' },
            ],
            slot_template: [
                {
                    slot_number: 24,
                    start_time: '08:00',
                    end_time: '09:30',
                    label: 'Ca 24',
                    period: 'morning',
                },
            ],
        }
        const reused = computeNextSlotProposal(with24)
        expect(reused?.slot_number).toBe(1)
        expect(reused?.start_time).toBe('09:45')
        expect(reused?.end_time).toBe('11:15')
    })

    it('rejects empty period and slot labels and fetches history safely', async () => {
        const draft = toConfigDraft(DEFAULT_SCHEDULE_CONFIG)
        draft.periods[0].label = '   '
        draft.slot_template[0].label = ''
        const errs = validateScheduleConfigDraft(draft)
        expect(errs.some((e) => e.fieldId === 'period-0')).toBe(true)
        expect(errs.some((e) => e.fieldId === 'slot-0')).toBe(true)

        mockedApi.mockResolvedValueOnce({ data: [] })
        expect(await fetchScheduleConfigHistory(10)).toEqual([])
    })
})
