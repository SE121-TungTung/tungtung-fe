import { useState } from 'react'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useUIStore } from '@/stores/ui.store'
import { AuditActionLabels } from '@/types/audit_log.types'
import type { AuditLogFilters as Filters } from '@/types/audit_log.types'
import s from './AuditLogFilters.module.css'

interface AuditLogFiltersProps {
    filters: Filters
    onFiltersChange: (filters: Filters) => void
    onReset: () => void
}

export const AuditLogFilters: React.FC<AuditLogFiltersProps> = ({
    filters,
    onFiltersChange,
    onReset,
}) => {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const [localFilters, setLocalFilters] = useState<Filters>(filters)

    const handleFilterChange = (
        key: keyof Filters,
        value: string | boolean | undefined
    ) => {
        const updated = {
            ...localFilters,
            [key]: value === '' ? undefined : value,
        }
        setLocalFilters(updated)
    }

    const handleApply = () => {
        onFiltersChange(localFilters)
    }

    const handleReset = () => {
        const resetFilters: Filters = {
            skip: 0,
            limit: 20,
        }
        setLocalFilters(resetFilters)
        onReset()
    }

    return (
        <Card variant="glass" mode={cardMode} className={s.filterCard}>
            <div className={s.filterGrid}>
                <InputField
                    id="audit-search"
                    label="Tìm kiếm"
                    placeholder="Tìm trong bảng, lỗi, user agent..."
                    value={localFilters.search || ''}
                    onChange={(e) =>
                        handleFilterChange('search', e.target.value)
                    }
                    mode={cardMode}
                    fullWidth
                />

                <SelectField
                    id="audit-action"
                    label="Hành động"
                    placeholder=""
                    mode={cardMode}
                    value={localFilters.action || ''}
                    onChange={(e) =>
                        handleFilterChange('action', e.target.value)
                    }
                    options={[
                        { label: 'Tất cả', value: '' },
                        ...Object.entries(AuditActionLabels).map(
                            ([value, label]) => ({ label, value })
                        ),
                    ]}
                />

                <InputField
                    id="audit-table"
                    label="Bảng dữ liệu"
                    placeholder="users, classes, tests..."
                    value={localFilters.table_name || ''}
                    onChange={(e) =>
                        handleFilterChange('table_name', e.target.value)
                    }
                    mode={cardMode}
                    fullWidth
                />

                <SelectField
                    id="audit-status"
                    label="Trạng thái"
                    placeholder=""
                    mode={cardMode}
                    value={
                        localFilters.success === undefined
                            ? ''
                            : String(localFilters.success)
                    }
                    onChange={(e) =>
                        handleFilterChange(
                            'success',
                            e.target.value === ''
                                ? undefined
                                : e.target.value === 'true'
                        )
                    }
                    options={[
                        { label: 'Tất cả', value: '' },
                        { label: 'Thành công', value: 'true' },
                        { label: 'Thất bại', value: 'false' },
                    ]}
                />
            </div>

            <div className={s.actions}>
                <ButtonGhost size="sm" mode={cardMode} onClick={handleReset}>
                    Đặt lại
                </ButtonGhost>
                <ButtonPrimary size="sm" onClick={handleApply}>
                    Áp dụng
                </ButtonPrimary>
            </div>
        </Card>
    )
}
