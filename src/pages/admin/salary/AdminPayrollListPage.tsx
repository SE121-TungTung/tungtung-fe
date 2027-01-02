import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import s from './AdminPayrollListPage.module.css'
import Card from '@/components/common/card/Card'
import StatCard from '@/components/common/card/StatCard'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import Pagination from '@/components/common/menu/Pagination'
import { UserAvatar } from '@/components/common/avatar'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { EmptyState } from '@/components/common/state/EmptyState'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import {
    useSalaries,
    useSalariesSummary,
    usePayrollRuns,
    useKpiPeriods,
    useApproveSalary,
    usePaySalary,
} from '@/hooks/domain/useKpi'
import {
    buildMonthOptions,
    CONTRACT_LABEL_MAP,
    formatPeriodLabel,
    getLatestPayrollPeriod,
} from '@/utils/erpPeriod'
import {
    downloadPayrollCsv,
    downloadPayrollExcel,
    downloadSalaryPayslipPdf,
} from '@/lib/kpi'
import { useDialog } from '@/hooks/useDialog'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { hasPermission } from '@/config/permissions.config'
import type {
    ContractType,
    JobStatus,
    PayrollRun,
    Salary,
    SalaryStatus,
} from '@/types/kpi.types'

const PAGE_LIMIT = 10

const SALARY_STATUS_META: Record<
    SalaryStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    DRAFT: { label: 'Chờ duyệt', variant: 'warning' },
    APPROVED: { label: 'Chờ chi trả', variant: 'info' },
    PAID: { label: 'Đã thanh toán', variant: 'success' },
}

const RUN_STATUS_META: Record<
    JobStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    COMPLETED: { label: 'Hoàn tất', variant: 'success' },
    FAILED: { label: 'Thất bại', variant: 'danger' },
    PROCESSING: { label: 'Đang xử lý', variant: 'info' },
    PENDING: { label: 'Chờ chạy', variant: 'warning' },
}

const RUN_FILTER_ITEMS = [
    { label: 'Tất cả', value: 'ALL' },
    { label: 'Hoàn tất', value: 'COMPLETED' },
    { label: 'Đang xử lý', value: 'PROCESSING' },
    { label: 'Thất bại', value: 'FAILED' },
]

const SORT_OPTIONS = [
    { label: 'Kỳ lương mới nhất', value: 'period:desc' },
    { label: 'Thực nhận cao → thấp', value: 'net_salary:desc' },
    { label: 'Thực nhận thấp → cao', value: 'net_salary:asc' },
    { label: 'Thưởng KPI cao → thấp', value: 'kpi_bonus_calc:desc' },
]

function formatVND(val: number): string {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(val || 0)
}

export default function AdminPayrollListPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { alert: showAlert, confirm: showConfirm } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const role = useSession((st) => st.user?.role)
    const canApprove = hasPermission(role, 'salary:approve')
    const canRunPayroll = hasPermission(role, 'payroll:run')
    const canExport = role === 'center_admin' || role === 'system_admin'

    const initialQueryPeriod = searchParams.get('period') ?? ''
    const [userSelectedPeriod, setUserSelectedPeriod] = useState(
        Boolean(initialQueryPeriod)
    )

    const [activeTab, setActiveTab] = useState<'details' | 'runs'>('details')
    const [searchInput, setSearchInput] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [period, setPeriod] = useState(initialQueryPeriod)
    const [contractType, setContractType] = useState<ContractType | ''>('')
    const [statusFilter, setStatusFilter] = useState<SalaryStatus | ''>('')
    const [sortValue, setSortValue] = useState('period:desc')
    const [page, setPage] = useState(0)
    const [runStatusFilter, setRunStatusFilter] = useState('ALL')
    const [busyPdfId, setBusyPdfId] = useState<string | null>(null)
    const [busyActionId, setBusyActionId] = useState<string | null>(null)

    const { data: runsData, isLoading: isRunsLoading } = usePayrollRuns()
    const { data: kpiPeriods, isLoading: isPeriodsLoading } = useKpiPeriods()

    const defaultPeriod = useMemo(
        () => getLatestPayrollPeriod(runsData, kpiPeriods),
        [runsData, kpiPeriods]
    )

    const effectivePeriod = userSelectedPeriod ? period : defaultPeriod
    const isResolvingDefaultPeriod =
        !userSelectedPeriod && (isRunsLoading || isPeriodsLoading)

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchInput.trim())
            setPage(0)
        }, 250)
        return () => window.clearTimeout(timer)
    }, [searchInput])

    const [sortBy, sortOrder] = sortValue.split(':') as [string, 'asc' | 'desc']

    const filterParams = useMemo(
        () => ({
            period: effectivePeriod || undefined,
            status: statusFilter || undefined,
            contract_type: contractType || undefined,
            search: debouncedSearch || undefined,
        }),
        [effectivePeriod, statusFilter, contractType, debouncedSearch]
    )

    const { data: salaryData, isLoading: isSalariesLoadingRaw } = useSalaries(
        {
            ...filterParams,
            sort_by: sortBy,
            sort_order: sortOrder,
            page: page + 1,
            limit: PAGE_LIMIT,
        },
        { enabled: !isResolvingDefaultPeriod }
    )
    const isSalariesLoading = isResolvingDefaultPeriod || isSalariesLoadingRaw

    const { data: summary, isLoading: isSummaryLoadingRaw } =
        useSalariesSummary(filterParams, { enabled: !isResolvingDefaultPeriod })
    const isSummaryLoading = isResolvingDefaultPeriod || isSummaryLoadingRaw

    const approveMutation = useApproveSalary()
    const payMutation = usePaySalary()

    const items: Salary[] = salaryData?.data ?? []
    const meta = salaryData?.meta
    const runsItems: PayrollRun[] = runsData ?? []

    const periodOptions = useMemo(
        () =>
            buildMonthOptions(
                [
                    ...runsItems.map((r) => r.period),
                    ...(kpiPeriods ?? []).map((p) => p.start_date?.slice(0, 7)),
                ],
                true
            ),
        [runsItems, kpiPeriods]
    )

    const filteredRuns = useMemo(() => {
        if (runStatusFilter === 'ALL') return runsItems
        return runsItems.filter((r) => r.status === runStatusFilter)
    }, [runsItems, runStatusFilter])

    const hasActiveFilters = Boolean(
        searchInput.trim() ||
        (userSelectedPeriod && period !== defaultPeriod) ||
        contractType ||
        statusFilter ||
        sortValue !== 'period:desc'
    )

    const handleResetFilters = () => {
        setUserSelectedPeriod(false)
        setSearchInput('')
        setDebouncedSearch('')
        setPeriod('')
        setContractType('')
        setStatusFilter('')
        setSortValue('period:desc')
        setPage(0)
    }

    const handleExport = async (kind: 'csv' | 'xlsx') => {
        try {
            if (kind === 'csv') {
                await downloadPayrollCsv(effectivePeriod || undefined)
            } else {
                await downloadPayrollExcel(effectivePeriod || undefined)
            }
        } catch (err: unknown) {
            void showAlert(
                err instanceof Error ? err.message : 'Không thể xuất file.',
                'Lỗi xuất báo cáo'
            )
        }
    }

    const handleDownloadPdf = async (row: Salary) => {
        if (busyPdfId) return
        setBusyPdfId(row.id)
        try {
            await downloadSalaryPayslipPdf(row.id, row.period)
        } catch (err: unknown) {
            void showAlert(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải phiếu lương PDF.',
                'Lỗi'
            )
        } finally {
            setBusyPdfId(null)
        }
    }

    const handleQuickApprove = async (row: Salary) => {
        const ok = await showConfirm({
            title: 'Duyệt phiếu lương',
            message: `Xác nhận duyệt phiếu lương kỳ ${formatPeriodLabel(row.period)} của ${row.teacher_name || 'giáo viên'} (${formatVND(row.net_salary)})? Sau khi duyệt sẽ khóa chỉnh sửa.`,
            confirmText: 'Duyệt phiếu',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!ok) return
        setBusyActionId(row.id)
        approveMutation.mutate(row.id, {
            onSuccess: () => {
                void showAlert('Đã duyệt phiếu lương thành công.', 'Thành công')
            },
            onError: (err: unknown) => {
                void showAlert(
                    err instanceof Error
                        ? err.message
                        : 'Không thể duyệt phiếu lương.',
                    'Lỗi'
                )
            },
            onSettled: () => setBusyActionId(null),
        })
    }

    const handleQuickPay = async (row: Salary) => {
        const ok = await showConfirm({
            title: 'Xác nhận chi trả lương',
            message: `Chuyển ${formatVND(row.net_salary)} vào ví nội bộ của ${row.teacher_name || 'giáo viên'} cho kỳ ${formatPeriodLabel(row.period)}?`,
            confirmText: 'Chi trả qua ví',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!ok) return
        setBusyActionId(row.id)
        payMutation.mutate(row.id, {
            onSuccess: () => {
                void showAlert(
                    'Đã thanh toán lương vào ví giáo viên thành công.',
                    'Thành công'
                )
            },
            onError: (err: unknown) => {
                void showAlert(
                    err instanceof Error
                        ? err.message
                        : 'Không thể thanh toán lương.',
                    'Lỗi'
                )
            },
            onSettled: () => setBusyActionId(null),
        })
    }

    const totalRecords = summary?.total_records ?? meta?.total ?? 0
    const pendingTotal =
        (summary?.draft_count ?? 0) + (summary?.approved_count ?? 0)
    const paidPercent =
        totalRecords > 0
            ? Math.round(((summary?.paid_count ?? 0) / totalRecords) * 100)
            : 0

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Quản lý Bảng Lương"
                    subtitle="Theo dõi quỹ lương, phê duyệt phiếu lương và đối soát lịch sử đợt chạy."
                    actions={
                        <>
                            <ButtonGlow
                                type="button"
                                variant="glass"
                                glow={false}
                                size="sm"
                                onClick={() =>
                                    navigate('/admin/system#payroll-defaults')
                                }
                            >
                                Khung lương mặc định
                            </ButtonGlow>
                            {canExport && (
                                <>
                                    <ButtonGlow
                                        type="button"
                                        variant="glass"
                                        glow={false}
                                        size="sm"
                                        onClick={() => void handleExport('csv')}
                                    >
                                        Xuất CSV
                                    </ButtonGlow>
                                    <ButtonGlow
                                        type="button"
                                        variant="glass"
                                        glow={false}
                                        size="sm"
                                        onClick={() =>
                                            void handleExport('xlsx')
                                        }
                                    >
                                        Xuất Excel
                                    </ButtonGlow>
                                </>
                            )}
                            {canRunPayroll && (
                                <ButtonPrimary
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                        navigate('/admin/payroll/run')
                                    }
                                >
                                    Chạy bảng lương
                                </ButtonPrimary>
                            )}
                        </>
                    }
                />

                {/* Executive Summary KPI Strip */}
                <div className={s.statsGrid}>
                    <StatCard
                        title="Tổng thực nhận"
                        value={formatVND(summary?.total_net_salary ?? 0)}
                        subtitle={`${totalRecords} phiếu lương`}
                        loading={isSummaryLoading}
                    />
                    <StatCard
                        title="Thưởng KPI & Phụ cấp"
                        value={formatVND(
                            (summary?.total_kpi_bonus ?? 0) +
                                (summary?.total_allowance_and_adjustments ?? 0)
                        )}
                        subtitle={`Thưởng KPI: ${formatVND(summary?.total_kpi_bonus ?? 0)}`}
                        loading={isSummaryLoading}
                    />
                    <StatCard
                        title="Chờ xử lý"
                        value={pendingTotal}
                        unit="phiếu"
                        subtitle={`${summary?.draft_count ?? 0} chờ duyệt · ${summary?.approved_count ?? 0} chờ chi trả`}
                        loading={isSummaryLoading}
                    />
                    <StatCard
                        title="Đã thanh toán"
                        value={summary?.paid_count ?? 0}
                        unit={`/ ${totalRecords}`}
                        subtitle={
                            (summary?.open_disputes_count ?? 0) > 0
                                ? `${summary?.open_disputes_count} khiếu nại chờ xử lý`
                                : `Hoàn tất ${paidPercent}%`
                        }
                        loading={isSummaryLoading}
                    />
                </div>

                {/* Compact View Switcher (No empty full-width card wrapper) */}
                <div className={s.viewBar}>
                    <SegmentedControl
                        variant="glass"
                        size="sm"
                        mode={cardMode}
                        value={activeTab}
                        onChange={(val) =>
                            setActiveTab(val as 'details' | 'runs')
                        }
                        items={[
                            {
                                label: `Bảng lương chi tiết (${totalRecords})`,
                                value: 'details',
                            },
                            {
                                label: `Lịch sử đợt chạy (${runsItems.length})`,
                                value: 'runs',
                            },
                        ]}
                    />
                    <div className={s.viewBarRight}>
                        {activeTab === 'details' && hasActiveFilters && (
                            <ButtonGhost
                                type="button"
                                size="sm"
                                mode={cardMode}
                                onClick={handleResetFilters}
                            >
                                Đặt lại bộ lọc
                            </ButtonGhost>
                        )}
                        {activeTab === 'runs' && runsItems.length > 0 && (
                            <span>
                                Đợt gần nhất:{' '}
                                <strong>
                                    {formatPeriodLabel(runsItems[0].period)}
                                </strong>
                            </span>
                        )}
                    </div>
                </div>

                {activeTab === 'details' && (
                    <>
                        {/* Balanced 5-Control Filter Card */}
                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.filterCard}
                        >
                            <div className={s.filterGrid}>
                                <InputField
                                    id="payroll-search"
                                    label="Tìm kiếm"
                                    placeholder="Tìm theo họ tên hoặc email..."
                                    value={searchInput}
                                    onChange={(e) =>
                                        setSearchInput(e.target.value)
                                    }
                                    variant="glass"
                                    mode={cardMode}
                                    fullWidth
                                />
                                <SelectField
                                    id="payroll-period"
                                    label="Kỳ lương"
                                    placeholder=""
                                    value={effectivePeriod}
                                    onChange={(e) => {
                                        setUserSelectedPeriod(true)
                                        setPeriod(e.target.value)
                                        setPage(0)
                                    }}
                                    options={periodOptions}
                                    variant="glass"
                                    mode={cardMode}
                                />
                                <SelectField
                                    id="payroll-contract"
                                    label="Hợp đồng"
                                    placeholder=""
                                    value={contractType}
                                    onChange={(e) => {
                                        setContractType(
                                            e.target.value as ContractType | ''
                                        )
                                        setPage(0)
                                    }}
                                    options={[
                                        {
                                            label: 'Tất cả hợp đồng',
                                            value: '',
                                        },
                                        {
                                            label: 'Toàn thời gian',
                                            value: 'FULL_TIME',
                                        },
                                        {
                                            label: 'Bán thời gian',
                                            value: 'PART_TIME',
                                        },
                                        {
                                            label: 'Giáo viên bản ngữ',
                                            value: 'NATIVE',
                                        },
                                    ]}
                                    variant="glass"
                                    mode={cardMode}
                                />
                                <SelectField
                                    id="payroll-status"
                                    label="Trạng thái"
                                    placeholder=""
                                    value={statusFilter}
                                    onChange={(e) => {
                                        setStatusFilter(
                                            e.target.value as SalaryStatus | ''
                                        )
                                        setPage(0)
                                    }}
                                    options={[
                                        {
                                            label: 'Tất cả trạng thái',
                                            value: '',
                                        },
                                        {
                                            label: 'Chờ duyệt (Nháp)',
                                            value: 'DRAFT',
                                        },
                                        {
                                            label: 'Chờ chi trả (Đã duyệt)',
                                            value: 'APPROVED',
                                        },
                                        {
                                            label: 'Đã thanh toán',
                                            value: 'PAID',
                                        },
                                    ]}
                                    variant="glass"
                                    mode={cardMode}
                                />
                                <SelectField
                                    id="payroll-sort"
                                    label="Sắp xếp"
                                    placeholder=""
                                    value={sortValue}
                                    onChange={(e) => {
                                        setSortValue(e.target.value)
                                        setPage(0)
                                    }}
                                    options={SORT_OPTIONS}
                                    variant="glass"
                                    mode={cardMode}
                                />
                            </div>
                        </Card>

                        {/* Financial Payroll Table Card */}
                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.tableCard}
                        >
                            {isSalariesLoading ? (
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
                                                    <th>Kỳ lương</th>
                                                    <th className={s.thRight}>
                                                        Lương cứng
                                                    </th>
                                                    <th className={s.thRight}>
                                                        Thưởng KPI
                                                    </th>
                                                    <th className={s.thRight}>
                                                        Phụ cấp &amp; ĐC
                                                    </th>
                                                    <th className={s.thRight}>
                                                        Thực nhận
                                                    </th>
                                                    <th>Trạng thái</th>
                                                    <th className={s.thRight}>
                                                        Hành động
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {items.map((row) => {
                                                    const allowanceAndAdj =
                                                        (Number(
                                                            row.fixed_allowance
                                                        ) || 0) +
                                                        (Number(
                                                            row.total_adjustments
                                                        ) || 0)
                                                    const statusMeta =
                                                        SALARY_STATUS_META[
                                                            row.status
                                                        ] ??
                                                        SALARY_STATUS_META.DRAFT
                                                    const isBusy =
                                                        busyActionId === row.id
                                                    return (
                                                        <tr
                                                            key={row.id}
                                                            className={
                                                                s.tableRow
                                                            }
                                                        >
                                                            <td>
                                                                <div
                                                                    className={
                                                                        s.teacherCell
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
                                                                        size={
                                                                            36
                                                                        }
                                                                    />
                                                                    <div
                                                                        className={
                                                                            s.teacherInfo
                                                                        }
                                                                    >
                                                                        <span
                                                                            className={
                                                                                s.teacherName
                                                                            }
                                                                        >
                                                                            {row.teacher_name ||
                                                                                '—'}
                                                                        </span>
                                                                        <span
                                                                            className={
                                                                                s.cellSub
                                                                            }
                                                                        >
                                                                            {CONTRACT_LABEL_MAP[
                                                                                row
                                                                                    .contract_type
                                                                            ] ??
                                                                                row.contract_type}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <div
                                                                    className={
                                                                        s.periodCell
                                                                    }
                                                                >
                                                                    <span
                                                                        className={
                                                                            s.periodMain
                                                                        }
                                                                    >
                                                                        {formatPeriodLabel(
                                                                            row.period
                                                                        )}
                                                                    </span>
                                                                    <span
                                                                        className={
                                                                            s.cellSub
                                                                        }
                                                                    >
                                                                        {row.lesson_count ||
                                                                            0}{' '}
                                                                        giờ/tiết
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td
                                                                className={
                                                                    s.numCell
                                                                }
                                                            >
                                                                {formatVND(
                                                                    row.base_salary_calc
                                                                )}
                                                            </td>
                                                            <td
                                                                className={
                                                                    s.bonusCell
                                                                }
                                                            >
                                                                {row.kpi_bonus_calc >
                                                                0
                                                                    ? `+${formatVND(row.kpi_bonus_calc)}`
                                                                    : formatVND(
                                                                          0
                                                                      )}
                                                            </td>
                                                            <td
                                                                className={`${s.numCell} ${allowanceAndAdj > 0 ? s.adjPositive : allowanceAndAdj < 0 ? s.adjNegative : ''}`}
                                                            >
                                                                {allowanceAndAdj >
                                                                0
                                                                    ? `+${formatVND(allowanceAndAdj)}`
                                                                    : allowanceAndAdj <
                                                                        0
                                                                      ? `−${formatVND(Math.abs(allowanceAndAdj))}`
                                                                      : formatVND(
                                                                            0
                                                                        )}
                                                            </td>
                                                            <td
                                                                className={
                                                                    s.netCell
                                                                }
                                                            >
                                                                {formatVND(
                                                                    row.net_salary
                                                                )}
                                                            </td>
                                                            <td>
                                                                <div
                                                                    className={
                                                                        s.statusCell
                                                                    }
                                                                >
                                                                    <StatusBadge
                                                                        variant={
                                                                            statusMeta.variant
                                                                        }
                                                                        size="sm"
                                                                        label={
                                                                            statusMeta.label
                                                                        }
                                                                    />
                                                                    {(row.open_disputes_count ??
                                                                        0) >
                                                                        0 && (
                                                                        <StatusBadge
                                                                            variant="danger"
                                                                            size="sm"
                                                                            label={`Khiếu nại (${row.open_disputes_count})`}
                                                                        />
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td
                                                                className={
                                                                    s.actionsCell
                                                                }
                                                            >
                                                                <TableActions>
                                                                    <TableActionButton
                                                                        icon="view"
                                                                        title="Xem chi tiết & Điều chỉnh"
                                                                        aria-label={`Xem phiếu lương ${row.teacher_name || ''}`}
                                                                        onClick={() =>
                                                                            navigate(
                                                                                `/admin/payroll/${row.id}`
                                                                            )
                                                                        }
                                                                    />
                                                                    <TableActionButton
                                                                        icon="receipt"
                                                                        disabled={
                                                                            busyPdfId ===
                                                                            row.id
                                                                        }
                                                                        title="Tải phiếu lương PDF"
                                                                        aria-label={`Tải PDF ${row.teacher_name || ''}`}
                                                                        onClick={() =>
                                                                            void handleDownloadPdf(
                                                                                row
                                                                            )
                                                                        }
                                                                    />
                                                                    {canApprove &&
                                                                        row.status ===
                                                                            'DRAFT' && (
                                                                            <TableActionButton
                                                                                icon="approve"
                                                                                tone="primary"
                                                                                disabled={
                                                                                    isBusy
                                                                                }
                                                                                title="Duyệt phiếu lương"
                                                                                aria-label={`Duyệt phiếu lương ${row.teacher_name || ''}`}
                                                                                onClick={() =>
                                                                                    void handleQuickApprove(
                                                                                        row
                                                                                    )
                                                                                }
                                                                            />
                                                                        )}
                                                                    {canApprove &&
                                                                        row.status ===
                                                                            'APPROVED' && (
                                                                            <TableActionButton
                                                                                icon="salary"
                                                                                tone="success"
                                                                                disabled={
                                                                                    isBusy
                                                                                }
                                                                                title="Chi trả qua ví"
                                                                                aria-label={`Chi trả lương ${row.teacher_name || ''}`}
                                                                                onClick={() =>
                                                                                    void handleQuickPay(
                                                                                        row
                                                                                    )
                                                                                }
                                                                            />
                                                                        )}
                                                                </TableActions>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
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
                                <div className={s.emptyWrap}>
                                    <EmptyState
                                        title={
                                            hasActiveFilters
                                                ? 'Không tìm thấy phiếu lương phù hợp'
                                                : 'Chưa có dữ liệu bảng lương'
                                        }
                                        description={
                                            hasActiveFilters
                                                ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc xóa bớt bộ lọc.'
                                                : 'Bắt đầu bằng cách chạy đợt tính lương đầu tiên cho trung tâm.'
                                        }
                                    />
                                    {hasActiveFilters ? (
                                        <ButtonGhost
                                            size="sm"
                                            mode={cardMode}
                                            onClick={handleResetFilters}
                                        >
                                            Đặt lại bộ lọc
                                        </ButtonGhost>
                                    ) : (
                                        canRunPayroll && (
                                            <ButtonPrimary
                                                size="sm"
                                                onClick={() =>
                                                    navigate(
                                                        '/admin/payroll/run'
                                                    )
                                                }
                                            >
                                                Chạy bảng lương
                                            </ButtonPrimary>
                                        )
                                    )}
                                </div>
                            )}
                        </Card>
                    </>
                )}

                {activeTab === 'runs' && (
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.tableCard}
                    >
                        <div className={s.runsHeader}>
                            <h2 className={s.runsHeading}>
                                Lịch sử các đợt chạy bảng lương
                            </h2>
                            <SegmentedControl
                                variant="glass"
                                size="sm"
                                mode={cardMode}
                                items={RUN_FILTER_ITEMS}
                                value={runStatusFilter}
                                onChange={setRunStatusFilter}
                            />
                        </div>

                        {isRunsLoading ? (
                            <AdminLoadingSkeleton
                                variant="table"
                                rows={5}
                                bare
                            />
                        ) : filteredRuns.length > 0 ? (
                            <div className={s.tableWrapper}>
                                <table className={s.table}>
                                    <thead>
                                        <tr>
                                            <th>Kỳ lương</th>
                                            <th>Trạng thái</th>
                                            <th className={s.thRight}>
                                                Số phiếu xử lý
                                            </th>
                                            <th>Bắt đầu</th>
                                            <th>Hoàn tất</th>
                                            <th className={s.thRight}>
                                                Hành động
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredRuns.map((run) => {
                                            const st = RUN_STATUS_META[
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
                                                    <td>
                                                        <div
                                                            className={
                                                                s.periodCell
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.periodMain
                                                                }
                                                            >
                                                                {formatPeriodLabel(
                                                                    run.period
                                                                )}
                                                            </span>
                                                            <span
                                                                className={
                                                                    s.cellSub
                                                                }
                                                            >
                                                                {run.period}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <StatusBadge
                                                            variant={st.variant}
                                                            size="sm"
                                                            label={st.label}
                                                        />
                                                    </td>
                                                    <td className={s.numCell}>
                                                        {run.total_processed ||
                                                            0}{' '}
                                                        phiếu
                                                    </td>
                                                    <td className={s.cellSub}>
                                                        {run.created_at
                                                            ? new Date(
                                                                  run.created_at
                                                              ).toLocaleString(
                                                                  'vi-VN'
                                                              )
                                                            : '—'}
                                                    </td>
                                                    <td className={s.cellSub}>
                                                        {run.finished_at
                                                            ? new Date(
                                                                  run.finished_at
                                                              ).toLocaleString(
                                                                  'vi-VN'
                                                              )
                                                            : '—'}
                                                    </td>
                                                    <td
                                                        className={
                                                            s.actionsCell
                                                        }
                                                    >
                                                        <TableActions>
                                                            <TableActionButton
                                                                icon="receipt"
                                                                title="Xem bảng lương kỳ này"
                                                                aria-label={`Lọc bảng lương ${run.period}`}
                                                                onClick={() => {
                                                                    setUserSelectedPeriod(
                                                                        true
                                                                    )
                                                                    setPeriod(
                                                                        run.period
                                                                    )
                                                                    setPage(0)
                                                                    setActiveTab(
                                                                        'details'
                                                                    )
                                                                }}
                                                            />
                                                            <TableActionButton
                                                                icon="view"
                                                                title="Chi tiết đợt chạy"
                                                                aria-label={`Chi tiết đợt chạy ${run.period}`}
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/admin/payroll-runs/${run.id}`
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
                            <div className={s.emptyWrap}>
                                <EmptyState
                                    title="Chưa có đợt chạy lương phù hợp"
                                    description="Hệ thống chưa ghi nhận lịch sử đợt chạy nào theo bộ lọc đã chọn."
                                />
                            </div>
                        )}
                    </Card>
                )}
            </main>
        </div>
    )
}
