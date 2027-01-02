import { useParams, useNavigate } from 'react-router-dom'
import listS from './AdminPayrollListPage.module.css'
import detailS from './AdminSalaryDetailPage.module.css'
import Card from '@/components/common/card/Card'
import StatCard from '@/components/common/card/StatCard'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { EmptyState } from '@/components/common/state/EmptyState'
import { UserAvatar } from '@/components/common/avatar'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import { usePayrollRunDetail, useSalaries } from '@/hooks/domain/useKpi'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import PageSkeleton from '@/components/core/PageSkeleton'
import { useUIStore } from '@/stores/ui.store'
import { formatContractType, formatPeriodLabel } from '@/utils/erpPeriod'
import type { JobStatus, Salary, SalaryStatus } from '@/types/kpi.types'

const RUN_STATUS_META: Record<
    JobStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    COMPLETED: { label: 'Hoàn tất', variant: 'success' },
    FAILED: { label: 'Thất bại', variant: 'danger' },
    PROCESSING: { label: 'Đang xử lý', variant: 'info' },
    PENDING: { label: 'Chờ chạy', variant: 'warning' },
}

const SALARY_STATUS_META: Record<
    SalaryStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    DRAFT: { label: 'Chờ duyệt', variant: 'warning' },
    APPROVED: { label: 'Chờ chi trả', variant: 'info' },
    PAID: { label: 'Đã thanh toán', variant: 'success' },
}

const formatVND = (val: number) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(val || 0)

export default function AdminPayrollRunDetailPage() {
    const { runId } = useParams<{ runId: string }>()
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data: run, isLoading: isRunLoading } = usePayrollRunDetail(runId)

    const { data: salariesData, isLoading: isSalariesLoading } = useSalaries(
        { period: run?.period, limit: 100 },
        { enabled: !!run?.period }
    )

    const salaries: Salary[] = salariesData?.data ?? []
    const isLoading = isRunLoading || isSalariesLoading

    if (isLoading) {
        return <PageSkeleton />
    }

    if (!run) {
        return (
            <div className={listS.page}>
                <main className={listS.container}>
                    <EmptyState
                        title="Không tìm thấy"
                        description="Không tìm thấy thông tin đợt chạy lương này."
                    />
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                        <ButtonGhost
                            mode={cardMode}
                            onClick={() => navigate('/admin/payroll')}
                        >
                            Về danh sách bảng lương
                        </ButtonGhost>
                    </div>
                </main>
            </div>
        )
    }

    const runMeta = RUN_STATUS_META[run.status] ?? {
        label: run.status,
        variant: 'neutral' as const,
    }

    return (
        <div className={listS.page}>
            <main className={listS.container}>
                <AdminPageHeader
                    title={`Đợt chạy lương ${formatPeriodLabel(run.period)}`}
                    subtitle={`Mã đợt: ${run.id}`}
                    breadcrumbs={[
                        { label: 'KPI & Lương', to: '/admin/kpi' },
                        { label: 'Quản lý Lương', to: '/admin/payroll' },
                        { label: `Đợt chạy ${formatPeriodLabel(run.period)}` },
                    ]}
                    replaceBreadcrumbs
                    actions={
                        <ButtonGhost
                            type="button"
                            size="sm"
                            mode={cardMode}
                            onClick={() =>
                                navigate(`/admin/payroll?period=${run.period}`)
                            }
                        >
                            Bảng lương kỳ này
                        </ButtonGhost>
                    }
                />

                <div className={listS.statsGrid}>
                    <StatCard
                        title="Kỳ lương"
                        value={formatPeriodLabel(run.period)}
                        subtitle={run.period}
                    />
                    <StatCard
                        title="Trạng thái đợt chạy"
                        value={runMeta.label}
                        subtitle={
                            run.finished_at
                                ? `Hoàn tất: ${new Date(run.finished_at).toLocaleString('vi-VN')}`
                                : 'Đang ghi nhận'
                        }
                    />
                    <StatCard
                        title="Số phiếu xử lý"
                        value={run.total_processed ?? 0}
                        unit="phiếu"
                        subtitle={`${salaries.length} phiếu đang hiển thị`}
                    />
                    <StatCard
                        title="Thời gian tạo"
                        value={
                            run.created_at
                                ? new Date(run.created_at).toLocaleDateString(
                                      'vi-VN'
                                  )
                                : '—'
                        }
                        subtitle={
                            run.created_at
                                ? new Date(run.created_at).toLocaleTimeString(
                                      'vi-VN'
                                  )
                                : ''
                        }
                    />
                </div>

                {run.error_log && (
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={detailS.errorCard}
                    >
                        <p className={detailS.errorTitle}>
                            Cảnh báo / lỗi ghi nhận khi chạy:
                        </p>
                        <pre className={detailS.errorPre}>{run.error_log}</pre>
                    </Card>
                )}

                <Card
                    variant="glass"
                    mode={cardMode}
                    className={listS.tableCard}
                >
                    <div className={listS.runsHeader}>
                        <h2 className={detailS.sectionHeading}>
                            Danh sách phiếu lương ({salaries.length})
                        </h2>
                        <StatusBadge
                            variant={runMeta.variant}
                            size="sm"
                            label={runMeta.label}
                        />
                    </div>

                    {salaries.length > 0 ? (
                        <div className={listS.tableWrapper}>
                            <table className={listS.table}>
                                <thead>
                                    <tr>
                                        <th>Giáo viên</th>
                                        <th className={listS.thRight}>
                                            Lương cơ bản
                                        </th>
                                        <th className={listS.thRight}>
                                            Thưởng KPI
                                        </th>
                                        <th className={listS.thRight}>
                                            Thực nhận
                                        </th>
                                        <th>Trạng thái</th>
                                        <th className={listS.thRight}>
                                            Hành động
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {salaries.map((row) => {
                                        const st =
                                            SALARY_STATUS_META[row.status] ??
                                            SALARY_STATUS_META.DRAFT
                                        return (
                                            <tr
                                                key={row.id}
                                                className={listS.tableRow}
                                            >
                                                <td>
                                                    <div
                                                        className={
                                                            listS.teacherCell
                                                        }
                                                    >
                                                        <UserAvatar
                                                            userId={
                                                                row.teacher_id
                                                            }
                                                            name={
                                                                row.teacher_name ||
                                                                'GV'
                                                            }
                                                            size={34}
                                                        />
                                                        <div
                                                            className={
                                                                listS.teacherInfo
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    listS.teacherName
                                                                }
                                                            >
                                                                {row.teacher_name ||
                                                                    '—'}
                                                            </span>
                                                            <span
                                                                className={
                                                                    listS.cellSub
                                                                }
                                                            >
                                                                {formatContractType(
                                                                    row.contract_type
                                                                )}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className={listS.numCell}>
                                                    {formatVND(
                                                        row.base_salary_calc
                                                    )}
                                                </td>
                                                <td className={listS.bonusCell}>
                                                    {row.kpi_bonus_calc > 0
                                                        ? `+${formatVND(row.kpi_bonus_calc)}`
                                                        : formatVND(0)}
                                                </td>
                                                <td className={listS.netCell}>
                                                    {formatVND(row.net_salary)}
                                                </td>
                                                <td>
                                                    <StatusBadge
                                                        variant={st.variant}
                                                        size="sm"
                                                        label={st.label}
                                                    />
                                                </td>
                                                <td
                                                    className={
                                                        listS.actionsCell
                                                    }
                                                >
                                                    <TableActions>
                                                        <TableActionButton
                                                            icon="view"
                                                            title="Xem chi tiết phiếu lương"
                                                            aria-label={`Xem phiếu lương ${row.teacher_name || ''}`}
                                                            onClick={() =>
                                                                navigate(
                                                                    `/admin/payroll/${row.id}`
                                                                )
                                                            }
                                                        />
                                                    </TableActions>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className={listS.emptyWrap}>
                            <EmptyState
                                title="Không có bản ghi"
                                description="Đợt chạy này không tạo ra bản ghi lương nào."
                            />
                        </div>
                    )}
                </Card>
            </main>
        </div>
    )
}
