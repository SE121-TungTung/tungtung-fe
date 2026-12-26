import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listRooms } from '@/lib/rooms'
import { listUsers } from '@/lib/users'
import { usePatchScheduleProposal } from '@/hooks/domain/useGASchedule'
import { useUIStore } from '@/stores/ui.store'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import type { GASessionProposal } from '@/types/ga-schedule.types'
import s from './ProposalReviewModal.module.css'

interface ProposalEditPopoverProps {
    runId: string
    proposal: GASessionProposal | null
    onClose: () => void
    onUpdated?: (message: string) => void
}

const SLOT_OPTIONS = [
    { num: 1, label: 'Ca 1 · 08:00–09:30' },
    { num: 2, label: 'Ca 2 · 09:45–11:15' },
    { num: 3, label: 'Ca 3 · 13:00–14:30' },
    { num: 4, label: 'Ca 4 · 14:45–16:15' },
    { num: 5, label: 'Ca 5 · 18:00–19:30' },
    { num: 6, label: 'Ca 6 · 19:45–21:15' },
]

export default function ProposalEditPopover({
    runId,
    proposal,
    onClose,
    onUpdated,
}: ProposalEditPopoverProps) {
    const patchMutation = usePatchScheduleProposal()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const [sessionDate, setSessionDate] = useState('')
    const [selectedSlots, setSelectedSlots] = useState<number[]>([])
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
        setSessionDate(proposal.session_date)
        setSelectedSlots(proposal.time_slots || [1])
        setRoomId(proposal.room_id || '')
        setTeacherId(proposal.teacher_id)
        setErrorText(null)
    }, [proposal])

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

    const handleSave = () => {
        setErrorText(null)
        patchMutation.mutate(
            {
                runId,
                proposalId: proposal.id,
                patch: {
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
                            ? `Đã cập nhật buổi học (phát hiện ${res.hard_violations} vi phạm cứng HC1–HC9).`
                            : 'Đã cập nhật buổi học hợp lệ (0 vi phạm cứng).'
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
        <div className={s.popoverOverlay} onClick={onClose}>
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
                        <span className={s.fieldLabel}>Ca học (1–6)</span>
                        <div className={s.slotGrid}>
                            {SLOT_OPTIONS.map((opt) => {
                                const active = selectedSlots.includes(opt.num)
                                return (
                                    <button
                                        key={opt.num}
                                        type="button"
                                        className={`${s.slotChip} ${active ? s.slotChipActive : ''}`}
                                        onClick={() => toggleSlot(opt.num)}
                                    >
                                        {opt.label}
                                    </button>
                                )
                            })}
                        </div>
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
