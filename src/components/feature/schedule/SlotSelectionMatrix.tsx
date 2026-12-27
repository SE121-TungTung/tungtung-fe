import React from 'react'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import styles from './SlotSelectionMatrix.module.css'

const DAYS = [
    { value: 'monday', label: 'T2' },
    { value: 'tuesday', label: 'T3' },
    { value: 'wednesday', label: 'T4' },
    { value: 'thursday', label: 'T5' },
    { value: 'friday', label: 'T6' },
    { value: 'saturday', label: 'T7' },
    { value: 'sunday', label: 'CN' },
]

type SlotConfig = { day: string; slots: number[] }

interface Props {
    value?: SlotConfig[]
    onChange?: (value: SlotConfig[]) => void
    readOnly?: boolean
}

export const SlotSelectionMatrix: React.FC<Props> = ({
    value = [],
    onChange,
    readOnly = false,
}) => {
    const { slots } = useScheduleConfig()

    const handleToggle = (day: string, slot: number) => {
        if (readOnly || !onChange) return
        let newConfig = [...(value || [])]
        let dayObj = newConfig.find((d) => d.day === day)

        if (!dayObj) {
            dayObj = { day, slots: [slot] }
            newConfig.push(dayObj)
        } else {
            if (dayObj.slots.includes(slot)) {
                dayObj.slots = dayObj.slots.filter((s) => s !== slot)
            } else {
                dayObj.slots.push(slot)
                dayObj.slots.sort((a, b) => a - b)
            }
        }

        // Remove days with empty slots
        newConfig = newConfig.filter((d) => d.slots.length > 0)
        onChange(newConfig)
    }

    const isSelected = (day: string, slot: number) => {
        const dayObj = (value || []).find((d) => d.day === day)
        return dayObj ? dayObj.slots.includes(slot) : false
    }

    return (
        <div className={styles.matrix}>
            <div className={styles.headerRow}>
                <div className={styles.cellEmpty}></div>
                {slots.map((slot) => (
                    <div key={slot.slot_number} className={styles.headerCell}>
                        <StyledTooltip
                            content={`${slot.label || `Ca ${slot.slot_number}`} · ${slot.start_time}–${slot.end_time}`}
                            placement="top"
                        >
                            <span>
                                {slot.label || `Ca ${slot.slot_number}`}
                            </span>
                        </StyledTooltip>
                    </div>
                ))}
            </div>
            {DAYS.map((day) => (
                <div key={day.value} className={styles.row}>
                    <div className={styles.dayLabel}>{day.label}</div>
                    {slots.map((slot) => (
                        <div
                            key={`${day.value}-${slot.slot_number}`}
                            className={`${styles.cell} ${isSelected(day.value, slot.slot_number) ? styles.selected : ''} ${readOnly ? styles.readOnly : ''}`}
                            onClick={() =>
                                handleToggle(day.value, slot.slot_number)
                            }
                        >
                            {isSelected(day.value, slot.slot_number) && '✓'}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    )
}
