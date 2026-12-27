import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Modal } from '@/components/core/Modal'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { scheduleApi } from '@/lib/schedule'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import { formatMinutes, parseHHMM } from '@/lib/scheduleConfig'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'

import s from './CreateSessionModal.module.css'

interface Option {
    label: string
    value: string
}

interface CreateSessionModalProps {
    isOpen: boolean
    onClose: () => void
    classes: Option[]
    teachers: Option[]
    rooms: Option[]
}

interface FormValues {
    class_id: string
    teacher_id: string
    room_id: string
    session_date: string
    time_slots: number[]
}

const DURATION_PRESETS = [45, 60, 90, 120, 135]

export default function CreateSessionModal({
    isOpen,
    onClose,
    classes,
    teachers,
    rooms,
}: CreateSessionModalProps) {
    const qc = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const { config, slots, gridStepMinutes } = useScheduleConfig()

    const [timeMode, setTimeMode] = useState<'slot' | 'custom'>('slot')
    const defaultStart = slots[0]?.start_time || config.open_time || '08:00'
    const defaultEnd =
        slots[0]?.end_time ||
        formatMinutes(
            Math.min(
                (parseHHMM(defaultStart) ?? 8 * 60) + 90,
                parseHHMM(config.close_time) ?? 23 * 60 + 59
            )
        )
    const [startTime, setStartTime] = useState(defaultStart)
    const [endTime, setEndTime] = useState(defaultEnd)

    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<FormValues>({
        defaultValues: {
            class_id: '',
            teacher_id: '',
            room_id: '',
            session_date: new Date().toISOString().split('T')[0],
            time_slots: [],
        },
    })

    const selectedSlots = watch('time_slots') || []

    const createMutation = useMutation({
        mutationFn: scheduleApi.createSession,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['schedule'] })
            qc.invalidateQueries({ queryKey: ['calendar-schedule'] })
            alert('Thêm buổi học thành công!')
            handleClose()
        },
        onError: (err: unknown) => {
            const msg =
                err && typeof err === 'object'
                    ? ((err as { detail?: string; message?: string }).detail ??
                      (err as { message?: string }).message)
                    : undefined
            alert(msg || 'Lỗi khi tạo buổi học')
        },
    })

    const applyDurationPreset = (minutes: number) => {
        const sMin = parseHHMM(startTime) ?? 8 * 60
        const closeMin = parseHHMM(config.close_time) ?? 23 * 60 + 59
        setEndTime(formatMinutes(Math.min(sMin + minutes, closeMin)))
    }

    const onSubmit = (data: FormValues) => {
        if (timeMode === 'slot') {
            if (data.time_slots.length === 0) {
                alert('Vui lòng chọn ít nhất 1 ca học')
                return
            }
            createMutation.mutate({
                class_id: data.class_id,
                teacher_id: data.teacher_id,
                room_id: data.room_id,
                session_date: data.session_date,
                time_slots: data.time_slots.map(Number),
                topic: 'Buổi học bổ sung',
            })
            return
        }

        const sMin = parseHHMM(startTime)
        const eMin = parseHHMM(endTime)
        if (sMin === null || eMin === null || sMin >= eMin) {
            alert('Giờ bắt đầu phải nhỏ hơn giờ kết thúc')
            return
        }
        createMutation.mutate({
            class_id: data.class_id,
            teacher_id: data.teacher_id,
            room_id: data.room_id,
            session_date: data.session_date,
            start_time: `${startTime}:00`,
            end_time: `${endTime}:00`,
            topic: 'Buổi học bổ sung',
        })
    }

    const toggleSlot = (slot: number) => {
        const next = selectedSlots.includes(slot)
            ? selectedSlots.filter((item) => item !== slot)
            : [...selectedSlots, slot].sort((a, b) => a - b)
        setValue('time_slots', next)
    }

    const handleClose = () => {
        reset()
        setTimeMode('slot')
        const nextStart = slots[0]?.start_time || config.open_time || '08:00'
        const nextEnd =
            slots[0]?.end_time ||
            formatMinutes(
                Math.min(
                    (parseHHMM(nextStart) ?? 8 * 60) + 90,
                    parseHHMM(config.close_time) ?? 23 * 60 + 59
                )
            )
        setStartTime(nextStart)
        setEndTime(nextEnd)
        onClose()
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title="Thêm buổi học thủ công"
        >
            <form onSubmit={handleSubmit(onSubmit)} className={s.form}>
                <div className={s.row}>
                    <SelectField
                        label="Lớp học"
                        registration={register('class_id', {
                            required: 'Vui lòng chọn lớp',
                        })}
                        options={[
                            { label: '-- Chọn lớp --', value: '' },
                            ...classes,
                        ]}
                        error={errors.class_id?.message}
                    />
                    <InputField
                        type="date"
                        label="Ngày học"
                        {...register('session_date', {
                            required: 'Vui lòng chọn ngày',
                        })}
                        error={errors.session_date?.message}
                    />
                </div>

                <div className={s.row}>
                    <SelectField
                        label="Giáo viên"
                        registration={register('teacher_id', {
                            required: 'Vui lòng chọn giáo viên',
                        })}
                        options={[
                            { label: '-- Chọn GV --', value: '' },
                            ...teachers,
                        ]}
                        error={errors.teacher_id?.message}
                    />
                    <SelectField
                        label="Phòng học"
                        registration={register('room_id', {
                            required: 'Vui lòng chọn phòng',
                        })}
                        options={[
                            { label: '-- Chọn phòng --', value: '' },
                            ...rooms,
                        ]}
                        error={errors.room_id?.message}
                    />
                </div>

                <div className={s.slotSection}>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            flexWrap: 'wrap',
                        }}
                    >
                        <label className={s.label}>
                            Khung giờ học{' '}
                            <span
                                style={{ color: 'var(--color-status-danger)' }}
                            >
                                *
                            </span>
                        </label>
                        <SegmentedControl
                            mode={cardMode}
                            variant="glass"
                            size="xs"
                            value={timeMode}
                            onChange={(val) =>
                                setTimeMode(val as 'slot' | 'custom')
                            }
                            items={[
                                { label: 'Theo ca mẫu', value: 'slot' },
                                { label: 'Giờ tùy chỉnh', value: 'custom' },
                            ]}
                        />
                    </div>

                    {timeMode === 'slot' ? (
                        <div className={s.slotGrid}>
                            {slots.map((slot) => (
                                <button
                                    key={slot.slot_number}
                                    type="button"
                                    onClick={() => toggleSlot(slot.slot_number)}
                                    className={`${s.slotButton} ${
                                        selectedSlots.includes(slot.slot_number)
                                            ? s.selected
                                            : ''
                                    }`}
                                >
                                    {slot.label || `Ca ${slot.slot_number}`} (
                                    {slot.start_time}–{slot.end_time})
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                            }}
                        >
                            <div className={s.row}>
                                <InputField
                                    type="time"
                                    label="Giờ bắt đầu"
                                    step={gridStepMinutes * 60}
                                    value={startTime}
                                    onChange={(e) =>
                                        setStartTime(e.target.value)
                                    }
                                />
                                <InputField
                                    type="time"
                                    label="Giờ kết thúc"
                                    step={15 * 60}
                                    value={endTime}
                                    onChange={(e) => setEndTime(e.target.value)}
                                />
                            </div>
                            <div className={s.slotGrid}>
                                {DURATION_PRESETS.map((dur) => (
                                    <button
                                        key={dur}
                                        type="button"
                                        className={s.slotButton}
                                        onClick={() => applyDurationPreset(dur)}
                                    >
                                        +{dur} phút
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className={s.footer}>
                    <ButtonGhost onClick={handleClose} type="button">
                        Hủy
                    </ButtonGhost>
                    <ButtonPrimary
                        type="submit"
                        loading={createMutation.isPending}
                    >
                        Lưu buổi học
                    </ButtonPrimary>
                </div>
            </form>
        </Modal>
    )
}
