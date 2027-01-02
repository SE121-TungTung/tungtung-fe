import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import s from '../kpi/AdminKpiOverviewPage.module.css'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { TableActionButton } from '@/components/common/button/TableActionButton'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { PeriodSelector } from '@/components/common/input/PeriodSelector'
import Pagination from '@/components/common/menu/Pagination'
import TabMenu from '@/components/common/menu/TabMenu'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { EmptyState } from '@/components/common/state/EmptyState'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import { useSalaries, usePayrollRuns } from '@/hooks/domain/useKpi'
import { downloadPayrollExcel } from '@/lib/kpi'
import { useTableParams } from '@/hooks/useTableParams'
import { useUIStore } from '@/stores/ui.store'
import type {
    ContractType,
    JobStatus,
    PayrollRun,
    Salary,
} from '@/types/kpi.types'

const TABS = [
    { label: 'Bảng lương chi tiết', value: 'details' },
    { label: 'Lịch sử Đợt chạy', value: 'runs' },
]

const CONTRACT_LABEL_MAP: Record<ContractType, string> = {
    FULL_TIME: 'Toàn thời gian',
    PART_TIME: 'Bán thời gian',
    NATIVE: 'Bản ngữ',
}

const RUN_STATUS_MAP: Record<
    JobStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    COMPLETED: { label: 'Hoàn tất', variant: 'success' },
    FAILED: { label: 'Thất bại', variant: 'danger' },
    PROCESSING: { label: 'Đang xử lý', variant: 'info' },
    PENDING: { label: 'Chờ chạy', variant: 'warning' },
}

function formatVND(val: number): string {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(val)
}

export default function AdminPayrollListPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const [period, setPeriod] = useState<string>('')
    const [activeTab, setActiveTab] = useState<string>('details')

    // useTableParams is 0-based; backend API expects 1-based page
    const { page, setPage, pageSize } = useTableParams({})
    const { data: salaryData, isLoading } = useSalaries({
        period,
        page: page + 1,
        limit: pageSize,
    })

    const { data: runsData, isLoading: isRunsLoading } = usePayrollRuns()

    const items: Salary[] = salaryData?.data || []
    const runsItems: PayrollRun[] = runsData || []
    const meta = salaryData?.meta

    const handlePeriodChange = (val: string) => {
        setPeriod(val)
        setPage(0)
    }

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Quản lý Bảng Lương"
                    subtitle="Theo dõi chi tiết lương cứng, thưởng KPI, thực nhận và lịch sử các đợt chạy bảng lương."
                    actions={
                        <>
                            <ButtonGlow
                                type="button"
                                variant="glass"
                                glow={false}
                                onClick={() =>
                                    downloadPayrollExcel(period || undefined)
                                }
                            >
                                Xuất Excel
                            </ButtonGlow>
                            <ButtonPrimary
                                type="button"
                                onClick={() => navigate('/admin/payroll/run')}
                            >
                                Chạy bảng lương
                            </ButtonPrimary>
                        </>
                    }
                />

                {/* Glass Tabs Bar */}
                <section className={s.controlsCard} aria-label="Chuyển tab">
                    <div className={s.tabsWrap}>
                        <TabMenu
                            items={TABS}
                            value={activeTab}
                            onChange={setActiveTab}
                            fullWidth
                            variant="glass"
                            mode={cardMode}
                        />
                    </div>
                </section>

                {/* Glass Table Card */}
                <Card variant="glass" className={s.tableCard}>
                    {activeTab === 'details' && (
                        <>
                            <div className={s.tableCardHeader}>
                                <PeriodSelector
                                    value={period}
                                    onChange={handlePeriodChange}
                                    label="Lọc theo tháng"
                                    showAll
                                />
                            </div>
                            {isLoading ? (
                                <AdminLoadingSkeleton
                                    variant="table"
                                    rows={6}
                                    bare
                                />
                            ) : items.length > 0 ? (
                                <>
                                    <div className={s.tableWrapper}>
                                        <table className={s.table}>
                                            <thead>
                                                <tr>
                                                    <th>Giáo viên</th>
                                                    <th>Hợp đồng</th>
                                                    <th>Kỳ lương</th>
                                                    <th className={s.thRight}>
                                                        Lương cứng
                                                    </th>
                                                    <th className={s.thRight}>
                                                        Thưởng KPI
                                                    </th>
                                                    <th className={s.thRight}>
                                                        Thực nhận
                                                    </th>
                                                    <th>Trạng thái</th>
                                                    <th className={s.thRight}>
                                                        Thao tác
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {items.map((row) => (
                                                    <tr
                                                        key={row.id}
                                                        className={s.tableRow}
                                                    >
                                                        <td
                                                            className={s.tdName}
                                                        >
                                                            {row.teacher_name ||
                                                                '—'}
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdMuted
                                                            }
                                                        >
                                                            {CONTRACT_LABEL_MAP[
                                                                row
                                                                    .contract_type
                                                            ] ??
                                                                row.contract_type}
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdMuted
                                                            }
                                                        >
                                                            {row.period}
                                                        </td>
                                                        <td className={s.tdNum}>
                                                            {formatVND(
                                                                row.base_salary_calc
                                                            )}
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdBonus
                                                            }
                                                        >
                                                            +
                                                            {formatVND(
                                                                row.kpi_bonus_calc
                                                            )}
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdTotal
                                                            }
                                                        >
                                                            {formatVND(
                                                                row.net_salary
                                                            )}
                                                        </td>
                                                        <td>
                                                            <StatusBadge
                                                                variant={
                                                                    row.status ===
                                                                        'APPROVED' ||
                                                                    row.status ===
                                                                        'PAID'
                                                                        ? 'success'
                                                                        : 'warning'
                                                                }
                                                                size="sm"
                                                                label={
                                                                    row.status ===
                                                                    'APPROVED'
                                                                        ? 'Đã duyệt'
                                                                        : row.status ===
                                                                            'PAID'
                                                                          ? 'Đã TT'
                                                                          : 'Nháp'
                                                                }
                                                            />
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdActions
                                                            }
                                                        >
                                                            <TableActionButton
                                                                icon="view"
                                                                label="Chi tiết"
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/admin/payroll/${row.id}`
                                                                    )
                                                                }
                                                            />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div className={s.tableFooter}>
                                        <span className={s.paginationSummary}>
                                            Hiển thị {items.length} /{' '}
                                            {meta?.total ?? items.length} phiếu
                                            lương
                                        </span>
                                        <Pagination
                                            currentPage={page}
                                            totalPages={meta?.total_pages || 0}
                                            onPageChange={setPage}
                                        />
                                    </div>
                                </>
                            ) : (
                                <EmptyState
                                    title="Bảng lương trống"
                                    description={`Chưa có dữ liệu tính lương cho tháng ${period || ''}.`}
                                />
                            )}
                        </>
                    )}

                    {activeTab === 'runs' && (
                        <>
                            {isRunsLoading ? (
                                <AdminLoadingSkeleton
                                    variant="table"
                                    rows={5}
                                    bare
                                />
                            ) : runsItems.length > 0 ? (
                                <div className={s.tableWrapper}>
                                    <table className={s.table}>
                                        <thead>
                                            <tr>
                                                <th>Kỳ lương</th>
                                                <th>Trạng thái</th>
                                                <th className={s.thRight}>
                                                    Số bản ghi
                                                </th>
                                                <th>Ngày chạy</th>
                                                <th className={s.thRight}>
                                                    Thao tác
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {runsItems.map((run) => {
                                                const st = RUN_STATUS_MAP[
                                                    run.status
                                                ] ?? {
                                                    label: run.status,
                                                    variant: 'neutral' as const,
                                                }
                                                return (
                                                    <tr
                                                        key={run.id}
                                                        className={s.tableRow}
                                                    >
                                                        <td
                                                            className={s.tdName}
                                                        >
                                                            {run.period}
                                                        </td>
                                                        <td>
                                                            <StatusBadge
                                                                variant={
                                                                    st.variant
                                                                }
                                                                size="sm"
                                                                label={st.label}
                                                            />
                                                        </td>
                                                        <td className={s.tdNum}>
                                                            {run.total_processed ||
                                                                0}
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdMuted
                                                            }
                                                        >
                                                            {run.created_at
                                                                ? new Date(
                                                                      run.created_at
                                                                  ).toLocaleString(
                                                                      'vi-VN'
                                                                  )
                                                                : '—'}
                                                        </td>
                                                        <td
                                                            className={
                                                                s.tdActions
                                                            }
                                                        >
                                                            <ButtonGhost
                                                                type="button"
                                                                size="sm"
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/admin/payroll-runs/${run.id}`
                                                                    )
                                                                }
                                                            >
                                                                Xem chi tiết →
                                                            </ButtonGhost>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <EmptyState
                                    title="Chưa có đợt chạy lương"
                                    description="Hệ thống chưa ghi nhận lịch sử đợt chạy lương nào."
                                />
                            )}
                        </>
                    )}
                </Card>
            </main>
        </div>
    )
}
