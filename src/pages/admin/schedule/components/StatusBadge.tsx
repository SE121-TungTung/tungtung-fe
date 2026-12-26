import {
    StatusBadge as SystemStatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import type { GARunStatus } from '@/types/ga-schedule.types'

const STATUS_MAP: Record<
    GARunStatus,
    { variant: StatusBadgeVariant; label: string }
> = {
    pending: { variant: 'warning', label: 'Chờ' },
    running: { variant: 'info', label: 'Đang chạy' },
    completed: { variant: 'success', label: 'Hoàn tất' },
    failed: { variant: 'danger', label: 'Lỗi' },
    applied: { variant: 'accent', label: 'Đã áp dụng' },
    no_feasible: { variant: 'danger', label: 'Không khả thi' },
}

export default function StatusBadge({ status }: { status: GARunStatus }) {
    const config = STATUS_MAP[status] || STATUS_MAP.pending
    return (
        <SystemStatusBadge
            variant={config.variant}
            label={config.label}
            size="sm"
        />
    )
}
