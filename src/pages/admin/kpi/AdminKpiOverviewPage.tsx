import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import s from './AdminKpiOverviewPage.module.css'
import Card from '@/components/common/card/Card'
import StatCard from '@/components/common/card/StatCard'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { TableActionButton } from '@/components/common/button/TableActionButton'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { EmptyState } from '@/components/common/state/EmptyState'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import Pagination from '@/components/common/menu/Pagination'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { KpiPeriodSelector } from '@/components/common/input/KpiPeriodSelector'
import { CreateKpiPeriodModal } from './CreateKpiPeriodModal'
import {
    useKpiRecords,
    useKpiDashboard,
    useKpiPeriods,
    useCloseKpiPeriod,
} from '@/hooks/domain/useKpi'
import { useDialog } from '@/hooks/useDialog'
import { useSession } from '@/stores/session.store'
import { hasPermission } from '@/config/permissions.config'
import type { KPIRecordListItem, ApprovalStatus } from '@/types/kpi.types'

function ScoreBadge({ score }: { score: number | null | undefined }) {
    if (score == null) return <span className={s.tdMuted}>—</span>
    const pct = score <= 1 ? (score * 100).toFixed(1) : score.toFixed(1)
    const variant: StatusBadgeVariant =
        score >= 0.85
            ? 'success'
            : score >= 0.7
              ? 'info'
              : score >= 0.5
                ? 'warning'
                : 'danger'
    return (
        <StatusBadge
            variant={variant}
            size="sm"
            dot={false}
            label={`${pct}%`}
        />
    )
}

function ApprovalBadge({ status }: { status: ApprovalStatus }) {
    const map: Record<
        ApprovalStatus,
        { variant: StatusBadgeVariant; label: string }
    > = {
        DRAFT: { variant: 'neutral', label: 'Nháp' },
        SUBMITTED: { variant: 'info', label: 'Chờ duyệt' },
        APPROVED: { variant: 'success', label: 'Đã duyệt' },
        REJECTED: { variant: 'danger', label: 'Từ chối' },
    }
    const c = map[status] ?? map.DRAFT
    return <StatusBadge variant={c.variant} label={c.label} size="sm" />
}

function formatCurrency(v: number | null | undefined): string {
    if (v == null) return '—'
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(v)
}

export default function AdminKpiOverviewPage() {
    const navigate = useNavigate()
    const { confirm } = useDialog()
    const userRole = useSession((st) => st.user?.role)
    const canManageKpi = hasPermission(userRole, 'kpi:manage')
    const [periodId, setPeriodId] = useState('')
    const [page, setPage] = useState(1)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const limit = 15

    const { data: periods = [] } = useKpiPeriods()
    const closePeriodMutation = useCloseKpiPeriod()
    const selectedPeriod = periods.find((p) => p.id === periodId)

    const handlePeriodChange = useCallback((id: string) => {
        setPeriodId(id)
        setPage(1)
    }, [])

    const handleClosePeriod = async () => {
        if (!selectedPeriod) return
        const ok = await confirm({
            title: 'Đóng kỳ KPI',
            message: `Đóng kỳ KPI "${selectedPeriod.name}"? Sau khi đóng sẽ không thể chỉnh sửa hoặc tính lại.`,
            confirmText: 'Đóng kỳ',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!ok) return
        closePeriodMutation.mutate(selectedPeriod.id)
    }

    const {
        data: recordsResult,
        isLoading,
        isError,
    } = useKpiRecords({ period_id: periodId, page, limit })

    const { data: dashboard } = useKpiDashboard(periodId || undefined)

    const items: KPIRecordListItem[] = recordsResult?.data ?? []
    const meta = recordsResult?.meta

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Tổng quan KPI"
                    subtitle="Theo dõi điểm đánh giá, tiến độ phê duyệt và tổng thưởng KPI theo từng kỳ."
                    actions={
                        canManageKpi ? (
                            <>
                                <ButtonGlow
                                    type="button"
                                    variant="glass"
                                    glow={false}
                                    onClick={() => setIsCreateModalOpen(true)}
                                >
                                    Tạo kỳ mới
                                </ButtonGlow>
                                <ButtonGlow
                                    type="button"
                                    variant="glass"
                                    glow={false}
                                    onClick={() =>
                                        navigate('/admin/kpi/templates')
                                    }
                                >
                                    Quản lý Template
                                </ButtonGlow>
                                {selectedPeriod?.is_active && (
                                    <ButtonPrimary
                                        type="button"
                                        onClick={handleClosePeriod}
                                        disabled={closePeriodMutation.isPending}
                                        tone="danger"
                                        variant="outline"
                                    >
                                        {closePeriodMutation.isPending
                                            ? 'Đang đóng...'
                                            : 'Đóng kỳ KPI'}
                                    </ButtonPrimary>
                                )}
                                <ButtonPrimary
                                    type="button"
                                    onClick={() =>
                                        navigate(
                                            `/admin/kpi/calculation${periodId ? `?periodId=${periodId}` : ''}`
                                        )
                                    }
                                >
                                    Chạy tính KPI
                                </ButtonPrimary>
                            </>
                        ) : undefined
                    }
                />

                {/* Glass Filter Controls */}
                <section className={s.controlsCard} aria-label="Chọn kỳ KPI">
                    <div className={s.controlsRow}>
                        <KpiPeriodSelector
                            value={periodId}
                            onChange={handlePeriodChange}
                            label="Chọn kỳ đánh giá"
                        />
                    </div>
                </section>

                <CreateKpiPeriodModal
                    isOpen={isCreateModalOpen}
                    onClose={() => setIsCreateModalOpen(false)}
                    onSuccess={(newId) => handlePeriodChange(newId)}
                />

                {/* Stat Cards from Dashboard API */}
                {!isLoading && dashboard && (
                    <div className={s.statsRow}>
                        <StatCard
                            title="Tổng nhân sự"
                            value={dashboard.total_staff}
                            unit="người"
                        />
                        <StatCard
                            title="Điểm TB"
                            value={
                                dashboard.avg_score != null
                                    ? `${(dashboard.avg_score * 100).toFixed(1)}%`
                                    : '—'
                            }
                        />
                        <StatCard
                            title="Đã duyệt"
                            value={dashboard.approved_count}
                            unit={`/ ${dashboard.total_staff}`}
                        />
                        <StatCard
                            title="Tổng thưởng"
                            value={formatCurrency(dashboard.total_bonus_amount)}
                        />
                    </div>
                )}

                {/* Glass Table Card */}
                <Card variant="glass" className={s.tableCard}>
                    {isLoading ? (
                        <AdminLoadingSkeleton variant="table" rows={6} bare />
                    ) : isError ? (
                        <EmptyState
                            title="Lỗi tải dữ liệu"
                            description="Không thể kết nối đến máy chủ. Vui lòng thử lại."
                        />
                    ) : items.length === 0 ? (
                        <EmptyState
                            title="Chưa có dữ liệu KPI"
                            description="Kỳ này chưa có bản ghi KPI. Hãy tạo kỳ KPI mới hoặc chọn kỳ khác."
                        />
                    ) : (
                        <>
                            <div className={s.tableWrapper}>
                                <table className={s.table}>
                                    <thead>
                                        <tr>
                                            <th>#</th>
                                            <th>Nhân viên</th>
                                            <th>Loại HĐ</th>
                                            <th>Tổng điểm</th>
                                            <th className={s.thRight}>
                                                Thưởng
                                            </th>
                                            <th className={s.thRight}>
                                                Giờ dạy
                                            </th>
                                            <th>Trạng thái</th>
                                            <th className={s.thRight}>
                                                Hành động
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((item, idx) => (
                                            <tr
                                                key={item.id}
                                                className={s.tableRow}
                                            >
                                                <td className={s.tdIndex}>
                                                    {(page - 1) * limit +
                                                        idx +
                                                        1}
                                                </td>
                                                <td className={s.tdName}>
                                                    {item.staff_name ?? '—'}
                                                </td>
                                                <td className={s.tdMuted}>
                                                    {item.staff_contract ?? '—'}
                                                </td>
                                                <td>
                                                    <ScoreBadge
                                                        score={item.total_score}
                                                    />
                                                </td>
                                                <td className={s.tdBonus}>
                                                    {formatCurrency(
                                                        item.bonus_amount
                                                    )}
                                                </td>
                                                <td className={s.tdNum}>
                                                    {item.teaching_hours != null
                                                        ? `${item.teaching_hours}h`
                                                        : '—'}
                                                </td>
                                                <td>
                                                    <ApprovalBadge
                                                        status={
                                                            item.approval_status
                                                        }
                                                    />
                                                </td>
                                                <td className={s.tdActions}>
                                                    <TableActionButton
                                                        icon="view"
                                                        label="Chi tiết"
                                                        onClick={() =>
                                                            navigate(
                                                                `/admin/kpi/records/${item.id}`
                                                            )
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {meta && meta.total > 0 && (
                                <div className={s.tableFooter}>
                                    <span className={s.paginationSummary}>
                                        Hiển thị {items.length} / {meta.total}{' '}
                                        bản ghi
                                    </span>
                                    <Pagination
                                        currentPage={page - 1}
                                        totalPages={meta.total_pages}
                                        onPageChange={(pageIndex) =>
                                            setPage(pageIndex + 1)
                                        }
                                    />
                                </div>
                            )}
                        </>
                    )}
                </Card>
            </main>
        </div>
    )
}
