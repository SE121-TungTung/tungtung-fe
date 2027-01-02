import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listRooms } from '@/lib/rooms'
import { listUsers } from '@/lib/users'
import { usePatchScheduleProposal } from '@/hooks/domain/useGASchedule'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import { formatMinutes, parseHHMM } from '@/lib/scheduleConfig'
import { useUIStore } from '@/stores/ui.store'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import type { GASessionProposal } from '@/types/ga-schedule.types'
import s from './ProposalReviewModal.module.css'

interface ProposalEditPopoverProps {
    runId: string
    proposal: GASessionProposal | null
    schedulingMode?: 'fixed_slot' | 'flexible'
    onClose: () => void
    onUpdated?: (message: string) => void
}

export default function ProposalEditPopover({
    runId,
    proposal,
    schedulingMode = 'fixed_slot',
    onClose,
    onUpdated,
}: ProposalEditPopoverProps) {
    const patchMutation = usePatchScheduleProposal()
    const { config, slots, gridStepMinutes } = useScheduleConfig()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const [sessionDate, setSessionDate] = useState('')
    const [editMode, setEditMode] = useState<'slot' | 'time'>('slot')
    const [selectedSlots, setSelectedSlots] = useState<number[]>([])
    const [startTime, setStartTime] = useState('08:00')
    const [endTime, setEndTime] = useState('09:30')
    const [baseDuration, setBaseDuration] = useState(90)
    const [roomId, setRoomId] = useState('')
    const [teacherId, setTeacherId] = useState('')
    const [errorText, setErrorText] = useState<string | null>(null)

    const { data: roomsData } = useQuery({
        queryKey: ['rooms', 'proposal-edit'],
        queryFn: () => listRooms({ limit: 100 }),
        enabled: Boolean(proposal),
    })

    const { data: teachersData } = useQuery({
        queryKey: ['users', 'teachers', 'proposal-edit'],
        queryFn: () => listUsers({ role: 'teacher', limit: 100 }),
        enabled: Boolean(proposal),
    })

    useEffect(() => {
        if (!proposal) return
        const st = proposal.start_time
            ? proposal.start_time.slice(0, 5)
            : '08:00'
        const et = proposal.end_time ? proposal.end_time.slice(0, 5) : '09:30'
        const sMin = parseHHMM(st) ?? 8 * 60
        const eMin = parseHHMM(et) ?? sMin + 90
        const dur = Math.max(15, eMin - sMin)

        setSessionDate(proposal.session_date)
        setStartTime(st)
        setEndTime(et)
        setBaseDuration(dur)

        const pSlots = proposal.time_slots || []
        const exactSlotMatch =
            pSlots.length > 0 &&
            (() => {
                const matched = slots.filter((sl) =>
                    pSlots.includes(sl.slot_number)
                )
                if (matched.length !== pSlots.length) return false
                const sorted = [...matched].sort(
                    (a, b) => a.slot_number - b.slot_number
                )
                return (
                    sorted[0].start_time === st &&
                    sorted[sorted.length - 1].end_time === et
                )
            })()

        const validSlotNums = new Set(slots.map((sl) => sl.slot_number))
        const filteredSlots = pSlots.filter((n) => validSlotNums.has(n))
        setSelectedSlots(
            filteredSlots.length > 0
                ? filteredSlots
                : slots[0]
                  ? [slots[0].slot_number]
                  : [1]
        )
        setEditMode(
            schedulingMode === 'flexible' || !exactSlotMatch ? 'time' : 'slot'
        )
        setRoomId(proposal.room_id || '')
        setTeacherId(proposal.teacher_id)
        setErrorText(null)
    }, [proposal, schedulingMode, slots])

    const currentDuration = useMemo(() => {
        const sMin = parseHHMM(startTime)
        const eMin = parseHHMM(endTime)
        if (sMin === null || eMin === null || eMin <= sMin) return 0
        return eMin - sMin
    }, [startTime, endTime])

    useEffect(() => {
        if (!proposal) return
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation()
                onClose()
            }
        }
        window.addEventListener('keydown', handleKey, true)
        return () => window.removeEventListener('keydown', handleKey, true)
    }, [proposal, onClose])

    if (!proposal) return null

    const toggleSlot = (num: number) => {
        setSelectedSlots((prev) =>
            prev.includes(num)
                ? prev.length > 1
                    ? prev.filter((x) => x !== num)
                    : prev
                : [...prev, num].sort((a, b) => a - b)
        )
    }

    const handleStartTimeChange = (nextStart: string) => {
        setStartTime(nextStart)
        const sMin = parseHHMM(nextStart)
        if (sMin !== null) {
            const closeMin = parseHHMM(config.close_time) ?? 23 * 60 + 59
            setEndTime(formatMinutes(Math.min(sMin + baseDuration, closeMin)))
        }
    }

    const nudgeStartTime = (delta: number) => {
        const openMin = parseHHMM(config.open_time) ?? 0
        const closeMin = parseHHMM(config.close_time) ?? 23 * 60 + 59
        const curStart = parseHHMM(startTime) ?? openMin
        const nextStart = Math.max(
            openMin,
            Math.min(closeMin - baseDuration, curStart + delta)
        )
        setStartTime(formatMinutes(nextStart))
        setEndTime(formatMinutes(nextStart + baseDuration))
    }

    const handleSave = () => {
        setErrorText(null)
        if (editMode === 'time') {
            const sMin = parseHHMM(startTime)
            const eMin = parseHHMM(endTime)
            if (sMin === null || eMin === null || sMin >= eMin) {
                setErrorText('Giờ bắt đầu phải nhỏ hơn giờ kết thúc.')
                return
            }
        }

        patchMutation.mutate(
            {
                runId,
                proposalId: proposal.id,
                patch:
                    editMode === 'time'
                        ? {
                              session_date: sessionDate,
                              start_time: `${startTime}:00`,
                              end_time: `${endTime}:00`,
                              room_id: roomId || undefined,
                              teacher_id: teacherId || undefined,
                          }
                        : {
                              session_date: sessionDate,
                              time_slots: selectedSlots,
                              room_id: roomId || undefined,
                              teacher_id: teacherId || undefined,
                          },
            },
            {
                onSuccess: (res) => {
                    const summary =
                        res.hard_violations > 0
                            ? `Đã cập nhật buổi học (phát hiện ${res.hard_violations} xung đột lịch).`
                            : 'Đã cập nhật buổi học hợp lệ (0 xung đột).'
                    onUpdated?.(summary)
                    onClose()
                },
                onError: (err: unknown) => {
                    setErrorText(
                        err instanceof Error
                            ? err.message
                            : 'Không thể cập nhật buổi học.'
                    )
                },
            }
        )
    }

    return (
        <div
            className={s.popoverOverlay}
            onClick={(e) => {
                e.stopPropagation()
                onClose()
            }}
        >
            <div
                className={s.popoverCard}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Tinh chỉnh buổi học đề xuất"
            >
                <div className={s.popoverHeader}>
                    <div>
                        <h3 className={s.popoverTitle}>Tinh chỉnh buổi học</h3>
                        <p className={s.popoverSub}>{proposal.class_name}</p>
                    </div>
                    <button
                        type="button"
                        className={s.closeButton}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        &times;
                    </button>
                </div>

                <div className={s.popoverBody}>
                    {errorText && (
                        <div className={s.errorBanner} role="alert">
                            {errorText}
                        </div>
                    )}

                    <label className={s.fieldLabel}>
                        Ngày học
                        <input
                            type="date"
                            value={sessionDate}
                            onChange={(e) => setSessionDate(e.target.value)}
                            className={s.glassInput}
                        />
                    </label>

                    <div className={s.fieldBlock}>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                            }}
                        >
                            <span className={s.fieldLabel}>Khung giờ</span>
                            <SegmentedControl
                                mode={cardMode}
                                variant="glass"
                                size="xs"
                                value={editMode}
                                onChange={(val) =>
                                    setEditMode(val as 'slot' | 'time')
                                }
                                items={[
                                    { label: 'Theo ca mẫu', value: 'slot' },
                                    { label: 'Giờ tùy chỉnh', value: 'time' },
                                ]}
                            />
                        </div>

                        {editMode === 'slot' ? (
                            <div className={s.slotGrid}>
                                {slots.map((opt) => {
                                    const active = selectedSlots.includes(
                                        opt.slot_number
                                    )
                                    return (
                                        <button
                                            key={opt.slot_number}
                                            type="button"
                                            className={`${s.slotChip} ${active ? s.slotChipActive : ''}`}
                                            onClick={() =>
                                                toggleSlot(opt.slot_number)
                                            }
                                        >
                                            {opt.label ||
                                                `Ca ${opt.slot_number}`}{' '}
                                            · {opt.start_time}–{opt.end_time}
                                        </button>
                                    )
                                })}
                            </div>
                        ) : (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 10,
                                }}
                            >
                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: '1fr 1fr',
                                        gap: 10,
                                    }}
                                >
                                    <label className={s.fieldLabel}>
                                        Giờ bắt đầu
                                        <input
                                            type="time"
                                            step={gridStepMinutes * 60}
                                            value={startTime}
                                            onChange={(e) =>
                                                handleStartTimeChange(
                                                    e.target.value
                                                )
                                            }
                                            className={s.glassInput}
                                        />
                                    </label>
                                    <label className={s.fieldLabel}>
                                        Giờ kết thúc
                                        <input
                                            type="time"
                                            step={15 * 60}
                                            value={endTime}
                                            onChange={(e) =>
                                                setEndTime(e.target.value)
                                            }
                                            className={s.glassInput}
                                        />
                                    </label>
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button
                                            type="button"
                                            className={s.slotChip}
                                            onClick={() =>
                                                nudgeStartTime(-gridStepMinutes)
                                            }
                                        >
                                            −{gridStepMinutes}p
                                        </button>
                                        <button
                                            type="button"
                                            className={s.slotChip}
                                            onClick={() =>
                                                nudgeStartTime(gridStepMinutes)
                                            }
                                        >
                                            +{gridStepMinutes}p
                                        </button>
                                    </div>
                                    <span
                                        style={{
                                            fontSize: 12,
                                            color: 'var(--color-text-muted)',
                                        }}
                                    >
                                        Thời lượng:{' '}
                                        {currentDuration > 0
                                            ? `${currentDuration} phút`
                                            : 'Không hợp lệ'}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    <SelectField
                        label="Phòng học"
                        variant="glass"
                        uiSize="sm"
                        mode={cardMode}
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        options={(roomsData?.items ?? []).map((r) => ({
                            value: r.id,
                            label: `${r.name} (${r.capacity} chỗ)`,
                        }))}
                        placeholder=""
                    />

                    <SelectField
                        label="Giáo viên"
                        variant="glass"
                        uiSize="sm"
                        mode={cardMode}
                        value={teacherId}
                        onChange={(e) => setTeacherId(e.target.value)}
                        options={(teachersData?.users ?? []).map((t) => ({
                            value: t.id,
                            label: t.fullName,
                        }))}
                        placeholder=""
                    />
                </div>

                <div className={s.popoverFooter}>
                    <ButtonGhost onClick={onClose}>Hủy</ButtonGhost>
                    <ButtonPrimary
                        onClick={handleSave}
                        loading={patchMutation.isPending}
                    >
                        Lưu & kiểm tra lại
                    </ButtonPrimary>
                </div>
            </div>
        </div>
    )
}
