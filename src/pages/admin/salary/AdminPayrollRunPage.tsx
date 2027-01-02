import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import layoutStyles from '../users/UserManagementPage.module.css'
import s from './AdminPayrollRunPage.module.css'
import { AsyncJobCard } from '@/components/common/async/AsyncJobCard'
import { SelectField } from '@/components/common/input/SelectField'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { TableActionButton } from '@/components/common/button/TableActionButton'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { TeacherFinanceModal } from '@/pages/admin/users/TeacherFinanceModal'
import { api } from '@/lib/api'
import {
    usePayrollPrecheck,
    useKpiPeriods,
    usePayrollRuns,
} from '@/hooks/domain/useKpi'
import {
    buildMonthOptions,
    currentMonthStr,
    formatPeriodLabel,
    getLatestKpiMonth,
} from '@/utils/erpPeriod'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import type {
    ApprovalStatus,
    PayrollPrecheckMissingConfigUser,
    PayrollRun,
} from '@/types/kpi.types'
import type { Role, User } from '@/types/user.types'

const INITIAL_UNAPPROVED_VISIBLE = 5

const ROLE_LABELS: Record<string, string> = {
    teacher: 'Giáo viên',
    ta: 'Trợ giảng',
    office_admin: 'Admin Văn phòng',
    center_admin: 'Admin Trung tâm',
    system_admin: 'Admin Hệ thống',
    student: 'Học sinh',
}

const APPROVAL_META: Record<
    ApprovalStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    DRAFT: { label: 'Nháp', variant: 'neutral' },
    SUBMITTED: { label: 'Chờ duyệt', variant: 'info' },
    APPROVED: { label: 'Đã duyệt', variant: 'success' },
    REJECTED: { label: 'Từ chối', variant: 'danger' },
}

function formatScore(score: number | null | undefined): string {
    if (score == null) return '—'
    const pct = score <= 1 ? score * 100 : score
    return `${pct.toFixed(1)}%`
}

function toModalUser(u: PayrollPrecheckMissingConfigUser): User {
    const now = new Date().toISOString()
    return {
        id: u.user_id,
        firstName: u.first_name || u.full_name,
        lastName: u.last_name || '',
        fullName: u.full_name,
        email: u.email,
        phone: '',
        dateOfBirth: '',
        address: '',
        role: (u.role || 'teacher') as Role,
        status: 'active',
        avatarUrl: '',
        lastLogin: '',
        createdAt: now,
        updatedAt: now,
        isFirstLogin: false,
    }
}

export default function AdminPayrollRunPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { alert: showAlert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data: kpiPeriods, isLoading: isPeriodsLoading } = useKpiPeriods()
    const { data: runsData } = usePayrollRuns()

    const [selectedPeriod, setSelectedPeriod] = useState<string>(
        () => searchParams.get('period') ?? ''
    )
    const [showAllUnapproved, setShowAllUnapproved] = useState(false)
    const [financeTargetUser, setFinanceTargetUser] = useState<User | null>(
        null
    )

    const defaultPeriod = useMemo(
        () => getLatestKpiMonth(kpiPeriods) ?? currentMonthStr(),
        [kpiPeriods]
    )
    const period = selectedPeriod || defaultPeriod

    const periodOptions = useMemo(
        () =>
            buildMonthOptions(
                [
                    ...(kpiPeriods ?? []).map((p) => p.start_date?.slice(0, 7)),
                    ...(runsData ?? []).map((r) => r.period),
                ],
                false
            ),
        [kpiPeriods, runsData]
    )

    const shouldFetchPrecheck = !isPeriodsLoading || Boolean(selectedPeriod)
    const { data: precheck, isLoading: isPrecheckLoadingRaw } =
        usePayrollPrecheck(shouldFetchPrecheck ? period : '')
    const isPrecheckLoading = !shouldFetchPrecheck || isPrecheckLoadingRaw

    const unapprovedItems = useMemo(
        () => precheck?.unapproved_kpi_items ?? [],
        [precheck]
    )
    const missingConfigUsers = useMemo(
        () => precheck?.missing_payroll_config_users ?? [],
        [precheck]
    )
    const pendingDisputes = useMemo(
        () => precheck?.pending_disputes ?? [],
        [precheck]
    )

    const visibleUnapproved = showAllUnapproved
        ? unapprovedItems
        : unapprovedItems.slice(0, INITIAL_UNAPPROVED_VISIBLE)

    const readyToPayCount =
        precheck?.ready_to_pay_count ??
        Math.max(
            0,
            (precheck?.approved_kpi_count ?? 0) -
                (precheck?.missing_payroll_config_count ?? 0)
        )

    const defaultConfigCount = precheck?.default_config_count ?? 0
    const customConfigCount = precheck?.custom_config_count ?? 0

    const hasActionItems = Boolean(
        precheck &&
        (!precheck.kpi_period_id ||
            missingConfigUsers.length > 0 ||
            (precheck.missing_payroll_config_count > 0 &&
                missingConfigUsers.length === 0) ||
            precheck.pending_disputes_count > 0 ||
            precheck.unapproved_kpi_count > 0 ||
            (precheck.kpi_period_id &&
                precheck.approved_kpi_count === 0 &&
                precheck.unapproved_kpi_count === 0))
    )

    const overallStatus = useMemo<{
        label: string
        variant: StatusBadgeVariant
    }>(() => {
        if (!precheck) return { label: 'Đang kiểm tra', variant: 'neutral' }
        if (!precheck.kpi_period_id || !precheck.can_run) {
            return { label: 'Chưa đủ điều kiện', variant: 'danger' }
        }
        if (hasActionItems) {
            return {
                label: `Sẵn sàng (${readyToPayCount} nhân sự) · còn mục cần rà soát`,
                variant: 'warning',
            }
        }
        return {
            label: `Sẵn sàng chạy lương (${readyToPayCount} nhân sự)`,
            variant: 'success',
        }
    }, [precheck, hasActionItems, readyToPayCount])

    const handlePeriodChange = (nextPeriod: string) => {
        setSelectedPeriod(nextPeriod)
        setShowAllUnapproved(false)
    }

    const handleStartJob = async () => {
        if (!precheck?.can_run) {
            const msg = !precheck?.kpi_period_id
                ? `Chưa có kỳ KPI nào phủ tháng ${period}. Vui lòng tạo kỳ KPI trước khi chạy lương.`
                : precheck.approved_kpi_count === 0
                  ? 'Chưa có bản ghi KPI nào được duyệt trong kỳ này. Hãy duyệt KPI ở danh sách việc cần xử lý.'
                  : 'Tất cả nhân sự đã duyệt KPI đều có mức lương/đơn giá bằng 0. Vui lòng cập nhật khung lương mặc định hoặc ghi đè riêng trước khi chạy.'
            await showAlert(msg, 'Chưa đủ điều kiện chạy lương')
            throw new Error(msg)
        }
        const res = await api<PayrollRun>('/api/v1/payroll-runs', {
            method: 'POST',
            body: JSON.stringify({ period }),
        })
        return res.id
    }

    const handlePollJob = async (jobId: string) => {
        const res = await api<PayrollRun>(`/api/v1/payroll-runs/${jobId}`)
        return {
            status: res.status,
            processed: res.total_processed,
            total: readyToPayCount || res.total_processed,
            error: res.error_log,
        }
    }

    return (
        <div className={layoutStyles.pageWrapperWithoutHeader}>
            <main className={layoutStyles.mainContent}>
                <AdminPageHeader
                    title="Chạy Bảng Lương"
                    subtitle="Kiểm tra KPI, cấu hình lương và khiếu nại trước khi chạy."
                    breadcrumbs={[{ label: 'Chạy bảng lương' }]}
                    actions={
                        <div className={s.headerControls}>
                            <div className={s.inlinePeriodWrap}>
                                <span className={s.inlinePeriodLabel}>
                                    Tháng lương:
                                </span>
                                <div className={s.inlinePeriodSelect}>
                                    <SelectField
                                        id="period-selector"
                                        aria-label="Chọn tháng tính lương"
                                        value={period}
                                        onChange={(e) =>
                                            handlePeriodChange(e.target.value)
                                        }
                                        options={periodOptions}
                                        placeholder=""
                                        variant="glass"
                                        uiSize="sm"
                                        mode={cardMode}
                                    />
                                </div>
                            </div>
                            <ButtonGhost
                                type="button"
                                size="sm"
                                mode={cardMode}
                                onClick={() =>
                                    navigate('/admin/system#payroll-defaults')
                                }
                            >
                                Khung lương mặc định
                            </ButtonGhost>
                            <ButtonGhost
                                type="button"
                                size="sm"
                                mode={cardMode}
                                onClick={() => navigate('/admin/payroll')}
                            >
                                Bảng lương
                            </ButtonGhost>
                        </div>
                    }
                />

                <div className={s.workspace}>
                    <div className={s.leftCol}>
                        {isPrecheckLoading && (
                            <AdminLoadingSkeleton variant="detail" rows={5} />
                        )}

                        {!isPrecheckLoading && precheck && (
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.precheckCard}
                            >
                                <div className={s.precheckInner}>
                                    <div className={s.precheckHeader}>
                                        <div>
                                            <div className={s.precheckTitleRow}>
                                                <h2 className={s.precheckTitle}>
                                                    Kiểm tra điều kiện ({period}
                                                    )
                                                </h2>
                                                {precheck.kpi_period_name ? (
                                                    <StatusBadge
                                                        variant="info"
                                                        size="sm"
                                                        label={
                                                            precheck.kpi_period_name
                                                        }
                                                    />
                                                ) : (
                                                    <StatusBadge
                                                        variant="danger"
                                                        size="sm"
                                                        label="Chưa có kỳ KPI"
                                                    />
                                                )}
                                            </div>
                                            <p className={s.precheckSubtitle}>
                                                {precheck.approved_kpi_count > 0
                                                    ? `Nguồn cấu hình lương đã duyệt: ${defaultConfigCount} theo khung mặc định hệ thống · ${customConfigCount} ghi đè riêng.`
                                                    : 'Chỉ các nhân sự đã duyệt KPI và có đơn giá/lương hợp lệ mới được xuất phiếu lương.'}
                                            </p>
                                        </div>
                                        <StatusBadge
                                            variant={overallStatus.variant}
                                            label={overallStatus.label}
                                            size="sm"
                                        />
                                    </div>

                                    <div className={s.statsGrid}>
                                        <div className={s.statTile}>
                                            <span className={s.statLabel}>
                                                KPI đã duyệt
                                            </span>
                                            <span
                                                className={`${s.statValue} ${precheck.approved_kpi_count > 0 ? s.statSuccess : s.statMuted}`}
                                            >
                                                {precheck.approved_kpi_count}
                                            </span>
                                        </div>
                                        <div className={s.statTile}>
                                            <span className={s.statLabel}>
                                                KPI chưa duyệt
                                            </span>
                                            <span
                                                className={`${s.statValue} ${precheck.unapproved_kpi_count > 0 ? s.statWarning : s.statMuted}`}
                                            >
                                                {precheck.unapproved_kpi_count}
                                            </span>
                                        </div>
                                        <div className={s.statTile}>
                                            <span className={s.statLabel}>
                                                Khiếu nại chờ
                                            </span>
                                            <span
                                                className={`${s.statValue} ${precheck.pending_disputes_count > 0 ? s.statDanger : s.statMuted}`}
                                            >
                                                {
                                                    precheck.pending_disputes_count
                                                }
                                            </span>
                                        </div>
                                        <div className={s.statTile}>
                                            <span className={s.statLabel}>
                                                Thiếu mức lương
                                            </span>
                                            <span
                                                className={`${s.statValue} ${precheck.missing_payroll_config_count > 0 ? s.statDanger : s.statMuted}`}
                                            >
                                                {
                                                    precheck.missing_payroll_config_count
                                                }
                                            </span>
                                        </div>
                                    </div>

                                    {hasActionItems ? (
                                        <div className={s.checklist}>
                                            <h3 className={s.checklistTitle}>
                                                Danh sách việc cần xử lý
                                            </h3>

                                            {!precheck.kpi_period_id && (
                                                <div className={s.actionGroup}>
                                                    <div
                                                        className={
                                                            s.actionGroupHeader
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.actionGroupHeading
                                                            }
                                                        >
                                                            <h4
                                                                className={
                                                                    s.actionGroupTitle
                                                                }
                                                            >
                                                                Chưa có kỳ KPI
                                                                cho tháng{' '}
                                                                {period}
                                                            </h4>
                                                            <p
                                                                className={
                                                                    s.actionGroupDesc
                                                                }
                                                            >
                                                                Cần tạo và duyệt
                                                                ít nhất một kỳ
                                                                KPI phủ tháng
                                                                này trước khi
                                                                chạy lương.
                                                            </p>
                                                        </div>
                                                        <ButtonPrimary
                                                            size="sm"
                                                            onClick={() =>
                                                                navigate(
                                                                    '/admin/kpi'
                                                                )
                                                            }
                                                        >
                                                            Tạo kỳ KPI
                                                        </ButtonPrimary>
                                                    </div>
                                                </div>
                                            )}

                                            {precheck.kpi_period_id &&
                                                precheck.approved_kpi_count ===
                                                    0 &&
                                                precheck.unapproved_kpi_count ===
                                                    0 && (
                                                    <div
                                                        className={
                                                            s.actionGroup
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.actionGroupHeader
                                                            }
                                                        >
                                                            <div
                                                                className={
                                                                    s.actionGroupHeading
                                                                }
                                                            >
                                                                <h4
                                                                    className={
                                                                        s.actionGroupTitle
                                                                    }
                                                                >
                                                                    Chưa có bản
                                                                    ghi KPI nào
                                                                    trong kỳ này
                                                                </h4>
                                                                <p
                                                                    className={
                                                                        s.actionGroupDesc
                                                                    }
                                                                >
                                                                    Hãy kiểm tra
                                                                    và tính điểm
                                                                    KPI cho giáo
                                                                    viên/trợ
                                                                    giảng ở Tổng
                                                                    quan KPI.
                                                                </p>
                                                            </div>
                                                            <ButtonPrimary
                                                                size="sm"
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/admin/kpi?periodId=${precheck.kpi_period_id}`
                                                                    )
                                                                }
                                                            >
                                                                Mở Tổng quan KPI
                                                            </ButtonPrimary>
                                                        </div>
                                                    </div>
                                                )}

                                            {precheck.missing_payroll_config_count >
                                                0 && (
                                                <div className={s.actionGroup}>
                                                    <div
                                                        className={
                                                            s.actionGroupHeader
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.actionGroupHeading
                                                            }
                                                        >
                                                            <h4
                                                                className={
                                                                    s.actionGroupTitle
                                                                }
                                                            >
                                                                Thiếu mức lương
                                                                hợp lệ (
                                                                {
                                                                    precheck.missing_payroll_config_count
                                                                }{' '}
                                                                nhân sự đã duyệt
                                                                KPI)
                                                            </h4>
                                                            <p
                                                                className={
                                                                    s.actionGroupDesc
                                                                }
                                                            >
                                                                Các nhân sự dưới
                                                                đây đang có mức
                                                                lương cơ bản và
                                                                đơn giá bằng 0.
                                                                Hãy cập nhật
                                                                riêng hoặc sửa
                                                                Khung lương mặc
                                                                định.
                                                            </p>
                                                        </div>
                                                        <ButtonGhost
                                                            size="sm"
                                                            onClick={() =>
                                                                navigate(
                                                                    '/admin/system#payroll-defaults'
                                                                )
                                                            }
                                                        >
                                                            Sửa khung chung
                                                        </ButtonGhost>
                                                    </div>

                                                    {missingConfigUsers.length >
                                                        0 && (
                                                        <div
                                                            className={
                                                                s.itemList
                                                            }
                                                        >
                                                            {missingConfigUsers.map(
                                                                (u) => (
                                                                    <div
                                                                        key={
                                                                            u.user_id
                                                                        }
                                                                        className={
                                                                            s.itemRow
                                                                        }
                                                                    >
                                                                        <div
                                                                            className={
                                                                                s.itemIdentity
                                                                            }
                                                                        >
                                                                            <span
                                                                                className={
                                                                                    s.itemName
                                                                                }
                                                                            >
                                                                                {
                                                                                    u.full_name
                                                                                }
                                                                            </span>
                                                                            <span
                                                                                className={
                                                                                    s.itemSub
                                                                                }
                                                                            >
                                                                                {u.email
                                                                                    ? `${u.email} · `
                                                                                    : ''}
                                                                                {ROLE_LABELS[
                                                                                    u
                                                                                        .role
                                                                                ] ||
                                                                                    u.role}
                                                                            </span>
                                                                        </div>
                                                                        <div
                                                                            className={
                                                                                s.itemRight
                                                                            }
                                                                        >
                                                                            <ButtonPrimary
                                                                                size="sm"
                                                                                onClick={() =>
                                                                                    setFinanceTargetUser(
                                                                                        toModalUser(
                                                                                            u
                                                                                        )
                                                                                    )
                                                                                }
                                                                            >
                                                                                Cấu
                                                                                hình
                                                                                lương
                                                                            </ButtonPrimary>
                                                                            <TableActionButton
                                                                                icon="view"
                                                                                title="Xem hồ sơ người dùng"
                                                                                aria-label={`Xem hồ sơ ${u.full_name}`}
                                                                                onClick={() =>
                                                                                    navigate(
                                                                                        `/admin/users?search=${encodeURIComponent(u.email || u.full_name)}`
                                                                                    )
                                                                                }
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                )
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {precheck.pending_disputes_count >
                                                0 && (
                                                <div className={s.actionGroup}>
                                                    <div
                                                        className={
                                                            s.actionGroupHeader
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.actionGroupHeading
                                                            }
                                                        >
                                                            <h4
                                                                className={
                                                                    s.actionGroupTitle
                                                                }
                                                            >
                                                                Khiếu nại KPI
                                                                chờ xử lý (
                                                                {
                                                                    precheck.pending_disputes_count
                                                                }
                                                                )
                                                            </h4>
                                                            <p
                                                                className={
                                                                    s.actionGroupDesc
                                                                }
                                                            >
                                                                Nên giải quyết
                                                                khiếu nại trước
                                                                khi chốt lương
                                                                để tránh điều
                                                                chỉnh sau kỳ.
                                                            </p>
                                                        </div>
                                                        <ButtonPrimary
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                navigate(
                                                                    '/admin/kpi/disputes'
                                                                )
                                                            }
                                                        >
                                                            Giải quyết khiếu nại
                                                        </ButtonPrimary>
                                                    </div>

                                                    {pendingDisputes.length >
                                                        0 && (
                                                        <div
                                                            className={
                                                                s.itemList
                                                            }
                                                        >
                                                            {pendingDisputes.map(
                                                                (d) => (
                                                                    <div
                                                                        key={
                                                                            d.dispute_id
                                                                        }
                                                                        className={
                                                                            s.itemRow
                                                                        }
                                                                    >
                                                                        <div
                                                                            className={
                                                                                s.itemIdentity
                                                                            }
                                                                        >
                                                                            <span
                                                                                className={
                                                                                    s.itemName
                                                                                }
                                                                            >
                                                                                {
                                                                                    d.teacher_name
                                                                                }
                                                                            </span>
                                                                            <span
                                                                                className={
                                                                                    s.itemSub
                                                                                }
                                                                            >
                                                                                {
                                                                                    d.reason
                                                                                }
                                                                            </span>
                                                                        </div>
                                                                        <div
                                                                            className={
                                                                                s.itemRight
                                                                            }
                                                                        >
                                                                            <ButtonGhost
                                                                                size="sm"
                                                                                onClick={() =>
                                                                                    navigate(
                                                                                        '/admin/kpi/disputes'
                                                                                    )
                                                                                }
                                                                            >
                                                                                Xử
                                                                                lý
                                                                            </ButtonGhost>
                                                                            {d.kpi_record_id && (
                                                                                <TableActionButton
                                                                                    icon="view"
                                                                                    title="Xem bản ghi KPI liên quan"
                                                                                    aria-label={`Xem KPI ${d.teacher_name}`}
                                                                                    onClick={() =>
                                                                                        navigate(
                                                                                            `/admin/kpi/records/${d.kpi_record_id}`
                                                                                        )
                                                                                    }
                                                                                />
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {precheck.unapproved_kpi_count >
                                                0 && (
                                                <div className={s.actionGroup}>
                                                    <div
                                                        className={
                                                            s.actionGroupHeader
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.actionGroupHeading
                                                            }
                                                        >
                                                            <h4
                                                                className={
                                                                    s.actionGroupTitle
                                                                }
                                                            >
                                                                Bản ghi KPI chưa
                                                                duyệt (
                                                                {
                                                                    precheck.unapproved_kpi_count
                                                                }
                                                                )
                                                            </h4>
                                                            <p
                                                                className={
                                                                    s.actionGroupDesc
                                                                }
                                                            >
                                                                Các bản ghi
                                                                Nháp, Chờ duyệt
                                                                hoặc Từ chối sẽ
                                                                bị bỏ qua khi
                                                                chạy bảng lương.
                                                            </p>
                                                        </div>
                                                        <ButtonPrimary
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                navigate(
                                                                    precheck.kpi_period_id
                                                                        ? `/admin/kpi?periodId=${precheck.kpi_period_id}`
                                                                        : '/admin/kpi'
                                                                )
                                                            }
                                                        >
                                                            Mở trang Duyệt KPI
                                                        </ButtonPrimary>
                                                    </div>

                                                    {visibleUnapproved.length >
                                                        0 && (
                                                        <div
                                                            className={
                                                                s.itemList
                                                            }
                                                        >
                                                            {visibleUnapproved.map(
                                                                (item) => {
                                                                    const statusMeta =
                                                                        APPROVAL_META[
                                                                            item
                                                                                .approval_status
                                                                        ] ??
                                                                        APPROVAL_META.DRAFT
                                                                    return (
                                                                        <div
                                                                            key={
                                                                                item.record_id
                                                                            }
                                                                            className={
                                                                                s.itemRow
                                                                            }
                                                                        >
                                                                            <div
                                                                                className={
                                                                                    s.itemIdentity
                                                                                }
                                                                            >
                                                                                <span
                                                                                    className={
                                                                                        s.itemName
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        item.staff_name
                                                                                    }
                                                                                </span>
                                                                                <span
                                                                                    className={
                                                                                        s.itemSub
                                                                                    }
                                                                                >
                                                                                    {item.staff_email
                                                                                        ? `${item.staff_email} · `
                                                                                        : ''}
                                                                                    {ROLE_LABELS[
                                                                                        item
                                                                                            .staff_role
                                                                                    ] ||
                                                                                        item.staff_role}
                                                                                </span>
                                                                            </div>
                                                                            <div
                                                                                className={
                                                                                    s.itemRight
                                                                                }
                                                                            >
                                                                                <span
                                                                                    className={
                                                                                        s.scorePill
                                                                                    }
                                                                                >
                                                                                    {formatScore(
                                                                                        item.total_score
                                                                                    )}
                                                                                </span>
                                                                                <StatusBadge
                                                                                    variant={
                                                                                        statusMeta.variant
                                                                                    }
                                                                                    label={
                                                                                        statusMeta.label
                                                                                    }
                                                                                    size="sm"
                                                                                />
                                                                                <ButtonGhost
                                                                                    size="sm"
                                                                                    onClick={() =>
                                                                                        navigate(
                                                                                            `/admin/kpi/records/${item.record_id}`
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Duyệt
                                                                                    KPI
                                                                                </ButtonGhost>
                                                                                <TableActionButton
                                                                                    icon="view"
                                                                                    title="Xem & Duyệt KPI"
                                                                                    aria-label={`Xem KPI của ${item.staff_name}`}
                                                                                    onClick={() =>
                                                                                        navigate(
                                                                                            `/admin/kpi/records/${item.record_id}`
                                                                                        )
                                                                                    }
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    )
                                                                }
                                                            )}
                                                        </div>
                                                    )}

                                                    {unapprovedItems.length >
                                                        INITIAL_UNAPPROVED_VISIBLE && (
                                                        <div
                                                            className={
                                                                s.expandRow
                                                            }
                                                        >
                                                            <ButtonGhost
                                                                size="sm"
                                                                onClick={() =>
                                                                    setShowAllUnapproved(
                                                                        (
                                                                            prev
                                                                        ) =>
                                                                            !prev
                                                                    )
                                                                }
                                                            >
                                                                {showAllUnapproved
                                                                    ? 'Thu gọn danh sách'
                                                                    : `Xem tất cả ${unapprovedItems.length} nhân sự`}
                                                            </ButtonGhost>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className={s.readyBanner}>
                                            <span>
                                                Tất cả{' '}
                                                {precheck.approved_kpi_count}{' '}
                                                bản ghi KPI đã duyệt, có cấu
                                                hình lương đầy đủ và không có
                                                khiếu nại chờ xử lý.
                                            </span>
                                            <StatusBadge
                                                variant="success"
                                                size="sm"
                                                label="Đủ điều kiện chạy"
                                            />
                                        </div>
                                    )}

                                    {!precheck.can_run && (
                                        <p className={s.blockerHint}>
                                            Lưu ý: Cần tối thiểu 1 nhân sự đã
                                            duyệt KPI và có mức lương/đơn giá
                                            lớn hơn 0 trước khi khởi chạy bảng
                                            lương tháng {period}.
                                        </p>
                                    )}
                                </div>
                            </Card>
                        )}
                    </div>

                    <div className={s.rightCol}>
                        <AsyncJobCard
                            resetKey={period}
                            title={`Tính lương ${formatPeriodLabel(period)}`}
                            description={`Tổng hợp số giờ dạy thực tế, thưởng KPI đã duyệt, phụ cấp và thù lao dạy thay cho ${readyToPayCount} nhân sự đủ điều kiện.`}
                            onStart={handleStartJob}
                            pollJob={handlePollJob}
                            onSuccess={() =>
                                navigate(`/admin/payroll?period=${period}`)
                            }
                            buttonText="Chạy tính lương"
                            successButtonText="Xem bảng lương"
                            disabled={isPrecheckLoading || !precheck?.can_run}
                            disabledHint={
                                !isPrecheckLoading && !precheck?.can_run
                                    ? 'Cần tối thiểu 1 nhân sự đã duyệt KPI và có mức lương hợp lệ.'
                                    : undefined
                            }
                        />

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.policyCard}
                        >
                            <div className={s.policyInner}>
                                <h3 className={s.policyTitle}>
                                    Nguyên tắc tính &amp; nguồn cấu hình lương
                                </h3>
                                <ul className={s.policyList}>
                                    <li>
                                        Thực nhận = Lương hợp đồng/giờ dạy +
                                        Thưởng KPI kỳ đã duyệt + Phụ cấp cố định
                                        + Điều chỉnh/Dạy thay.
                                    </li>
                                    <li>
                                        Nhân sự chưa cấu hình riêng sẽ tự động
                                        kế thừa <strong>Khung mặc định</strong>{' '}
                                        theo loại hợp đồng trên hồ sơ.
                                    </li>
                                    <li>
                                        Phiếu lương ở trạng thái Nháp sẽ được
                                        cập nhật lại khi chạy lại kỳ; phiếu Đã
                                        duyệt hoặc Đã thanh toán được khóa an
                                        toàn.
                                    </li>
                                </ul>
                                <div className={s.policyFooter}>
                                    <ButtonGhost
                                        size="sm"
                                        mode={cardMode}
                                        onClick={() =>
                                            navigate(
                                                '/admin/system#payroll-defaults'
                                            )
                                        }
                                    >
                                        Mở Cấu hình khung lương
                                    </ButtonGhost>
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>
            </main>

            <TeacherFinanceModal
                isOpen={Boolean(financeTargetUser)}
                onClose={() => setFinanceTargetUser(null)}
                user={financeTargetUser}
            />
        </div>
    )
}
