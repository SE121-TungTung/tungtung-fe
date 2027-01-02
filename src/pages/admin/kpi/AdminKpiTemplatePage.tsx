import { useState } from 'react'
import s from './AdminKpiOverviewPage.module.css'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { EmptyState } from '@/components/common/state/EmptyState'
import { Modal } from '@/components/core/Modal'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import {
    useAutoMetricCatalog,
    useKpiTemplates,
    useKpiTemplate,
    useCreateKpiTemplate,
    useUpdateKpiTemplate,
} from '@/hooks/domain/useKpi'
import { useUIStore } from '@/stores/ui.store'
import { formatContractType } from '@/utils/erpPeriod'
import type {
    KPITemplateListItem,
    KPITemplateCreate,
    KPITemplateMetricCreate,
    BonusType,
    ContractType,
    MetricUnit,
} from '@/types/kpi.types'

function ContractBadge({ type }: { type: ContractType }) {
    return (
        <StatusBadge
            variant="info"
            size="sm"
            dot={false}
            label={formatContractType(type)}
        />
    )
}

function formatCurrency(v: number | null | undefined): string {
    if (v == null) return '—'
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(v)
}

const defaultMetric: KPITemplateMetricCreate = {
    metric_code: '',
    metric_name: '',
    is_group_header: false,
    unit: 'score',
    target_min: 0,
    target_max: 1,
    weight: 0,
    group_weight: null,
    auto_source: null,
    sort_order: 0,
    description: null,
}

const CONTRACT_OPTIONS = [
    { label: 'Giáo viên', value: 'FULL_TIME' },
    { label: 'TA (Part-time)', value: 'PART_TIME' },
    { label: 'Bản xứ', value: 'NATIVE' },
]

const BONUS_OPTIONS = [
    { label: 'Cố định / kỳ', value: 'FIXED_PER_PERIOD' },
    { label: 'Theo giờ dạy', value: 'PER_HOUR' },
]

const UNIT_OPTIONS = [
    { label: '%', value: '%' },
    { label: 'score', value: 'score' },
    { label: 'count', value: 'count' },
    { label: 'student', value: 'student' },
]

export default function AdminKpiTemplatePage() {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const { data: templates, isLoading } = useKpiTemplates()
    const { data: autoCatalog = [] } = useAutoMetricCatalog()
    const createMutation = useCreateKpiTemplate()
    const updateMutation = useUpdateKpiTemplate()

    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [viewingId, setViewingId] = useState<string | null>(null)

    const [form, setForm] = useState<{
        name: string
        contract_type: ContractType
        max_bonus_amount: number
        bonus_type: BonusType
        description: string
        metrics: (KPITemplateMetricCreate & { id?: string })[]
    }>({
        name: '',
        contract_type: 'FULL_TIME',
        max_bonus_amount: 0,
        bonus_type: 'FIXED_PER_PERIOD',
        description: '',
        metrics: [],
    })

    const { data: viewingTemplate } = useKpiTemplate(viewingId ?? undefined)

    const totalWeight = form.metrics
        .filter((m) => !m.is_group_header)
        .reduce((acc, m) => acc + Number(m.weight || 0), 0)
    const weightValid =
        form.metrics.filter((m) => !m.is_group_header).length === 0 ||
        (totalWeight >= 0.99 && totalWeight <= 1.01)

    const openEditTemplate = (tplId: string) => {
        setViewingId(null)
        setEditingId(tplId)
        setIsCreateOpen(true)
    }

    const { data: editingTemplate } = useKpiTemplate(editingId ?? undefined)
    const [loadedEditId, setLoadedEditId] = useState<string | null>(null)
    if (
        editingId &&
        editingTemplate &&
        editingTemplate.id === editingId &&
        loadedEditId !== editingId
    ) {
        setLoadedEditId(editingId)
        setForm({
            name: editingTemplate.name,
            contract_type: editingTemplate.contract_type,
            max_bonus_amount: editingTemplate.max_bonus_amount,
            bonus_type: editingTemplate.bonus_type,
            description: editingTemplate.description ?? '',
            metrics: editingTemplate.metrics.map((m) => ({
                id: m.id,
                metric_code: m.metric_code,
                metric_name: m.metric_name,
                is_group_header: m.is_group_header,
                unit: m.unit ?? 'score',
                target_min: m.target_min ?? 0,
                target_max: m.target_max ?? 1,
                weight: m.weight ?? 0,
                group_weight: m.group_weight ?? null,
                auto_source: m.auto_source ?? null,
                sort_order: m.sort_order,
                description: m.description ?? null,
            })),
        })
    }

    const resetForm = () => {
        setEditingId(null)
        setLoadedEditId(null)
        setForm({
            name: '',
            contract_type: 'FULL_TIME',
            max_bonus_amount: 0,
            bonus_type: 'FIXED_PER_PERIOD',
            description: '',
            metrics: [],
        })
    }

    const handleCreateSubmit = () => {
        if (editingId) {
            updateMutation.mutate(
                {
                    id: editingId,
                    payload: {
                        name: form.name,
                        max_bonus_amount: form.max_bonus_amount,
                        bonus_type: form.bonus_type,
                        description: form.description || null,
                        metrics: form.metrics,
                    },
                },
                {
                    onSuccess: () => {
                        setIsCreateOpen(false)
                        resetForm()
                    },
                }
            )
            return
        }
        const payload: KPITemplateCreate = {
            name: form.name,
            contract_type: form.contract_type,
            max_bonus_amount: form.max_bonus_amount,
            bonus_type: form.bonus_type,
            description: form.description || null,
            metrics: form.metrics,
        }
        createMutation.mutate(payload, {
            onSuccess: () => {
                setIsCreateOpen(false)
                resetForm()
            },
        })
    }

    const addMetric = () => {
        setForm((prev) => ({
            ...prev,
            metrics: [
                ...prev.metrics,
                { ...defaultMetric, sort_order: prev.metrics.length },
            ],
        }))
    }

    const updateMetric = (
        idx: number,
        field: string,
        value: string | number | boolean | null
    ) => {
        setForm((prev) => ({
            ...prev,
            metrics: prev.metrics.map((m, i) =>
                i === idx ? { ...m, [field]: value } : m
            ),
        }))
    }

    const removeMetric = (idx: number) => {
        setForm((prev) => ({
            ...prev,
            metrics: prev.metrics.filter((_, i) => i !== idx),
        }))
    }

    const handleToggleActive = (tpl: KPITemplateListItem) => {
        updateMutation.mutate({
            id: tpl.id,
            payload: { is_active: !tpl.is_active },
        })
    }

    const autoSourceOptions = [
        { label: 'Thủ công (Nhập tay)', value: '' },
        ...autoCatalog.map((item) => ({
            label: `Tự động: ${item.label}`,
            value: item.key,
        })),
    ]

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Quản lý Template KPI"
                    subtitle="Cấu hình bộ tiêu chí, trọng số và nguồn dữ liệu đánh giá KPI theo từng loại hợp đồng."
                    actions={
                        <ButtonPrimary
                            type="button"
                            onClick={() => setIsCreateOpen(true)}
                        >
                            Tạo Template mới
                        </ButtonPrimary>
                    }
                />

                {isLoading ? (
                    <AdminLoadingSkeleton variant="cards" rows={4} />
                ) : !templates || templates.length === 0 ? (
                    <EmptyState
                        title="Chưa có template"
                        description='Bấm "Tạo Template mới" để bắt đầu cấu hình bộ tiêu chí KPI.'
                    />
                ) : (
                    <div className={s.templateGrid}>
                        {templates.map((tpl) => (
                            <Card
                                key={tpl.id}
                                variant="glass"
                                mode={cardMode}
                                className={s.templateCard}
                                onClick={() => setViewingId(tpl.id)}
                            >
                                <div
                                    className={`${s.templateCardBody} ${
                                        !tpl.is_active
                                            ? s.templateCardInactiveBody
                                            : ''
                                    }`}
                                >
                                    <div className={s.templateCardTop}>
                                        <h3 className={s.templateTitle}>
                                            {tpl.name}
                                        </h3>
                                        <div className={s.templateBadges}>
                                            <ContractBadge
                                                type={tpl.contract_type}
                                            />
                                            <StatusBadge
                                                variant={
                                                    tpl.is_active
                                                        ? 'success'
                                                        : 'neutral'
                                                }
                                                size="sm"
                                                label={
                                                    tpl.is_active
                                                        ? 'Đang hoạt động'
                                                        : 'Tạm tắt'
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div className={s.templateMeta}>
                                        <span>v{tpl.version}</span>
                                        <span>
                                            Thưởng tối đa:{' '}
                                            {formatCurrency(
                                                tpl.max_bonus_amount
                                            )}
                                        </span>
                                        <span>
                                            Loại:{' '}
                                            {tpl.bonus_type ===
                                            'FIXED_PER_PERIOD'
                                                ? 'Cố định/kỳ'
                                                : 'Theo giờ'}
                                        </span>
                                    </div>
                                </div>
                                <div className={s.templateCardActions}>
                                    <ButtonGhost
                                        type="button"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            openEditTemplate(tpl.id)
                                        }}
                                    >
                                        Chỉnh sửa
                                    </ButtonGhost>
                                    <ButtonGhost
                                        type="button"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            handleToggleActive(tpl)
                                        }}
                                    >
                                        {tpl.is_active ? 'Tắt' : 'Bật'}
                                    </ButtonGhost>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </main>

            {/* View Template Detail */}
            <Modal
                isOpen={!!viewingId}
                onClose={() => setViewingId(null)}
                title={viewingTemplate?.name ?? 'Chi tiết Template'}
                size="lg"
            >
                {viewingTemplate && (
                    <div className={s.modalStack}>
                        <div className={s.modalMetaList}>
                            <p>
                                Loại HĐ:{' '}
                                <strong>
                                    {formatContractType(
                                        viewingTemplate.contract_type
                                    )}
                                </strong>
                            </p>
                            <p>
                                Phiên bản:{' '}
                                <strong>v{viewingTemplate.version}</strong>
                            </p>
                            <p>
                                Thưởng tối đa:{' '}
                                <strong>
                                    {formatCurrency(
                                        viewingTemplate.max_bonus_amount
                                    )}
                                </strong>
                            </p>
                            {viewingTemplate.description && (
                                <p>Mô tả: {viewingTemplate.description}</p>
                            )}
                        </div>

                        <h4 className={s.modalSectionTitle}>
                            Các tiêu chí ({viewingTemplate.metrics.length})
                        </h4>
                        <div className={s.tableWrapper}>
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th>Mã</th>
                                        <th>Tên</th>
                                        <th>Nguồn</th>
                                        <th className={s.thRight}>Đơn vị</th>
                                        <th className={s.thRight}>Min</th>
                                        <th className={s.thRight}>Max</th>
                                        <th className={s.thRight}>Trọng số</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {viewingTemplate.metrics.map((m) => (
                                        <tr
                                            key={m.id}
                                            className={
                                                m.is_group_header
                                                    ? s.tableGroupRow
                                                    : s.tableRow
                                            }
                                        >
                                            <td className={s.tdMuted}>
                                                {m.metric_code}
                                            </td>
                                            <td
                                                style={{
                                                    paddingLeft:
                                                        m.is_group_header
                                                            ? 16
                                                            : 28,
                                                }}
                                            >
                                                {m.metric_name}
                                            </td>
                                            <td>
                                                {m.is_group_header ? null : m.auto_source ? (
                                                    <StatusBadge
                                                        variant="info"
                                                        size="sm"
                                                        dot={false}
                                                        label="Tự động"
                                                    />
                                                ) : (
                                                    <StatusBadge
                                                        variant="neutral"
                                                        size="sm"
                                                        dot={false}
                                                        label="Thủ công"
                                                    />
                                                )}
                                            </td>
                                            <td className={s.tdNum}>
                                                {m.unit ?? '—'}
                                            </td>
                                            <td className={s.tdNum}>
                                                {m.target_min ?? '—'}
                                            </td>
                                            <td className={s.tdNum}>
                                                {m.target_max ?? '—'}
                                            </td>
                                            <td className={s.tdNum}>
                                                {m.is_group_header
                                                    ? m.group_weight != null
                                                        ? `${(m.group_weight * 100).toFixed(0)}%`
                                                        : '—'
                                                    : m.weight != null
                                                      ? `${(m.weight * 100).toFixed(0)}%`
                                                      : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Create / Edit Template Modal */}
            <Modal
                isOpen={isCreateOpen}
                onClose={() => {
                    setIsCreateOpen(false)
                    resetForm()
                }}
                title={
                    editingId
                        ? 'Chỉnh sửa Template KPI'
                        : 'Tạo Template KPI mới'
                }
                size="lg"
                footer={
                    <div className={s.modalFooterSpread}>
                        <span
                            className={
                                weightValid ? s.weightValid : s.weightInvalid
                            }
                        >
                            Tổng trọng số: {(totalWeight * 100).toFixed(1)}%
                        </span>
                        <div className={s.actionsGroup}>
                            <ButtonGhost
                                type="button"
                                onClick={() => {
                                    setIsCreateOpen(false)
                                    resetForm()
                                }}
                            >
                                Hủy
                            </ButtonGhost>
                            <ButtonPrimary
                                type="button"
                                onClick={handleCreateSubmit}
                                disabled={
                                    createMutation.isPending ||
                                    updateMutation.isPending ||
                                    !form.name.trim() ||
                                    !weightValid
                                }
                            >
                                {editingId
                                    ? updateMutation.isPending
                                        ? 'Đang lưu...'
                                        : 'Lưu thay đổi'
                                    : createMutation.isPending
                                      ? 'Đang tạo...'
                                      : 'Tạo Template'}
                            </ButtonPrimary>
                        </div>
                    </div>
                }
            >
                <div className={s.modalScrollBody}>
                    <InputField
                        label="Tên template"
                        value={form.name}
                        onChange={(e) =>
                            setForm((f) => ({ ...f, name: e.target.value }))
                        }
                        placeholder="VD: Bảng KPI Giáo viên kỳ 1/2025"
                        fullWidth
                    />

                    <div className={s.modalFieldGrid}>
                        <SelectField
                            label="Loại hợp đồng"
                            value={form.contract_type}
                            onChange={(e) =>
                                setForm((f) => ({
                                    ...f,
                                    contract_type: e.target
                                        .value as ContractType,
                                }))
                            }
                            options={CONTRACT_OPTIONS}
                            placeholder=""
                        />
                        <SelectField
                            label="Loại thưởng"
                            value={form.bonus_type}
                            onChange={(e) =>
                                setForm((f) => ({
                                    ...f,
                                    bonus_type: e.target.value as BonusType,
                                }))
                            }
                            options={BONUS_OPTIONS}
                            placeholder=""
                        />
                    </div>

                    <InputField
                        label="Thưởng tối đa (VNĐ)"
                        type="number"
                        min={0}
                        value={form.max_bonus_amount}
                        onChange={(e) =>
                            setForm((f) => ({
                                ...f,
                                max_bonus_amount: Number(e.target.value),
                            }))
                        }
                        fullWidth
                    />

                    <label className={s.modalFieldLabel}>
                        <span>Mô tả</span>
                        <textarea
                            className={s.modalTextarea}
                            rows={2}
                            value={form.description}
                            onChange={(e) =>
                                setForm((f) => ({
                                    ...f,
                                    description: e.target.value,
                                }))
                            }
                        />
                    </label>

                    <div className={s.modalStack}>
                        <div className={s.modalSectionHeader}>
                            <h4 className={s.modalSectionTitle}>
                                Tiêu chí ({form.metrics.length})
                            </h4>
                            <ButtonGhost
                                type="button"
                                size="sm"
                                onClick={addMetric}
                            >
                                + Thêm tiêu chí
                            </ButtonGhost>
                        </div>
                        {form.metrics.map((m, idx) => (
                            <div
                                key={idx}
                                className={`${s.metricBox} ${
                                    m.is_group_header ? s.metricBoxGroup : ''
                                }`}
                            >
                                <div className={s.metricTopRow}>
                                    <InputField
                                        label="Mã"
                                        placeholder="VD: A1"
                                        value={m.metric_code}
                                        onChange={(e) =>
                                            updateMetric(
                                                idx,
                                                'metric_code',
                                                e.target.value
                                            )
                                        }
                                        fullWidth
                                    />
                                    <InputField
                                        label="Tên tiêu chí"
                                        placeholder="Nhập tên tiêu chí"
                                        value={m.metric_name}
                                        onChange={(e) =>
                                            updateMetric(
                                                idx,
                                                'metric_name',
                                                e.target.value
                                            )
                                        }
                                        fullWidth
                                    />
                                    <label className={s.metricCheckboxLabel}>
                                        <input
                                            type="checkbox"
                                            checked={m.is_group_header}
                                            onChange={(e) =>
                                                updateMetric(
                                                    idx,
                                                    'is_group_header',
                                                    e.target.checked
                                                )
                                            }
                                        />
                                        Nhóm
                                    </label>
                                    <button
                                        type="button"
                                        className={s.metricRemoveBtn}
                                        aria-label="Xóa tiêu chí"
                                        title="Xóa tiêu chí"
                                        onClick={() => removeMetric(idx)}
                                    >
                                        ×
                                    </button>
                                </div>
                                {!m.is_group_header ? (
                                    <div className={s.metricParamsRow}>
                                        <SelectField
                                            label="Nguồn dữ liệu"
                                            value={m.auto_source ?? ''}
                                            options={autoSourceOptions}
                                            placeholder=""
                                            onChange={(e) => {
                                                const val =
                                                    e.target.value || null
                                                updateMetric(
                                                    idx,
                                                    'auto_source',
                                                    val
                                                )
                                                if (val) {
                                                    const meta =
                                                        autoCatalog.find(
                                                            (a) => a.key === val
                                                        )
                                                    if (meta) {
                                                        updateMetric(
                                                            idx,
                                                            'unit',
                                                            meta.unit
                                                        )
                                                        updateMetric(
                                                            idx,
                                                            'target_min',
                                                            meta.default_min
                                                        )
                                                        updateMetric(
                                                            idx,
                                                            'target_max',
                                                            meta.default_max
                                                        )
                                                    }
                                                }
                                            }}
                                        />
                                        <SelectField
                                            label="Đơn vị"
                                            value={m.unit ?? 'score'}
                                            options={UNIT_OPTIONS}
                                            placeholder=""
                                            onChange={(e) =>
                                                updateMetric(
                                                    idx,
                                                    'unit',
                                                    e.target.value as MetricUnit
                                                )
                                            }
                                        />
                                        <InputField
                                            label="Min"
                                            type="number"
                                            step="0.01"
                                            value={m.target_min ?? 0}
                                            onChange={(e) =>
                                                updateMetric(
                                                    idx,
                                                    'target_min',
                                                    Number(e.target.value)
                                                )
                                            }
                                            fullWidth
                                        />
                                        <InputField
                                            label="Max"
                                            type="number"
                                            step="0.01"
                                            value={m.target_max ?? 1}
                                            onChange={(e) =>
                                                updateMetric(
                                                    idx,
                                                    'target_max',
                                                    Number(e.target.value)
                                                )
                                            }
                                            fullWidth
                                        />
                                        <InputField
                                            label="Trọng số"
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            max={1}
                                            value={m.weight ?? 0}
                                            onChange={(e) =>
                                                updateMetric(
                                                    idx,
                                                    'weight',
                                                    Number(e.target.value)
                                                )
                                            }
                                            fullWidth
                                        />
                                    </div>
                                ) : (
                                    <div className={s.modalFieldGrid}>
                                        <InputField
                                            label="Trọng số nhóm"
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            max={1}
                                            value={m.group_weight ?? 0}
                                            onChange={(e) =>
                                                updateMetric(
                                                    idx,
                                                    'group_weight',
                                                    Number(e.target.value)
                                                )
                                            }
                                            fullWidth
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {(createMutation.isError || updateMutation.isError) && (
                        <div className={s.modalErrorBox} role="alert">
                            {(
                                (createMutation.error ??
                                    updateMutation.error) as Error
                            )?.message ?? 'Lỗi lưu template'}
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    )
}
