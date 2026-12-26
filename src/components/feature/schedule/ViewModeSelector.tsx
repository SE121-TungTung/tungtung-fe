import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { useUIStore } from '@/stores/ui.store'

export type ViewMode =
    'period-grid' | 'full-calendar' | 'time-grid' | 'room-grid' | 'list'

interface ViewModeSelectorProps {
    currentMode: ViewMode
    onModeChange: (mode: ViewMode) => void
}

const VIEW_OPTIONS: Array<{ label: string; value: ViewMode }> = [
    { value: 'period-grid', label: 'Sáng / Chiều / Tối' },
    { value: 'full-calendar', label: 'Lịch tương tác' },
    { value: 'time-grid', label: 'Theo giờ' },
    { value: 'room-grid', label: 'Theo phòng' },
    { value: 'list', label: 'Danh sách' },
]

export default function ViewModeSelector({
    currentMode,
    onModeChange,
}: ViewModeSelectorProps) {
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    return (
        <SegmentedControl
            mode={cardMode}
            variant="glass"
            size="sm"
            value={currentMode}
            onChange={(val) => onModeChange(val as ViewMode)}
            items={VIEW_OPTIONS}
        />
    )
}
