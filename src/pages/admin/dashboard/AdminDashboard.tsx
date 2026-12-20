import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import s from './AdminDashboard.module.css'

import Card from '@/components/common/card/Card'
import { TextHorizontal } from '@/components/common/text/TextHorizontal'
import TextType from '@/components/common/text/TextType'
import Skeleton from '@/components/effect/Skeleton'
import { useUIStore } from '@/stores/ui.store'

// Assets (SVG only — no emojis)
import ChartBarIcon from '@/assets/Chart Bar.svg'
import SettingsIcon from '@/assets/User Settings.svg'
import UserIcon from '@/assets/User.svg'
import WalletIcon from '@/assets/Shop Money.svg'
import DangerIcon from '@/assets/Information.svg'
import CheckBadgeIcon from '@/assets/Check Badge.svg'
import BookOpenIcon from '@/assets/Book Open.svg'
import RobotIcon from '@/assets/Robot.svg'

// Libs & Types
import { getMe, getUserOverview } from '@/lib/users'
import { getCenterOverview } from '@/lib/analytics'
import { getPendingApprovals, getSystemHealth } from '@/lib/systemHealth'
import type { Role } from '@/types/auth'
import type {
    AdminOverviewStats,
    SystemAdminOverviewStats,
} from '@/types/user.types'

// ============================================
// SUB-COMPONENTS
// ============================================

const BRAND_CHART_COLORS = [
    '#175676', // Lapis Lazuli (primary)
    '#4ba3c3', // Pacific Cyan
    '#d62839', // Crimson (secondary)
    '#ba324f', // Rose
    '#64748b', // Neutral Slate
    '#2b7a9b', // Deep Cyan
]

const ROLE_LABELS: Record<string, string> = {
    student: 'Học sinh',
    guest_student: 'Học sinh tự do',
    guest: 'Khách',
    teacher: 'Giáo viên',
    ta: 'Trợ giảng',
    office_admin: 'Admin Văn phòng',
    center_admin: 'Admin Trung tâm',
    system_admin: 'Admin Hệ thống',
}

const UserDistributionChart = ({
    distribution,
}: {
    distribution: Record<string, number>
}) => {
    const entries = Object.entries(distribution).filter(
        ([, count]) => count > 0
    )
    const total = entries.reduce((sum, [, count]) => sum + count, 0)

    return (
        <div className={s.chartWrapper}>
            <p className={s.chartTitle}>
                Phân bổ {total} tài khoản đang hoạt động theo vai trò
            </p>
            <div
                className={s.progressBar}
                role="img"
                aria-label="Biểu đồ phân bổ người dùng theo vai trò"
            >
                {entries.map(([role, count], idx) => {
                    const pct = total > 0 ? (count / total) * 100 : 0
                    return (
                        <div
                            key={role}
                            style={{
                                width: `${pct}%`,
                                backgroundColor:
                                    BRAND_CHART_COLORS[
                                        idx % BRAND_CHART_COLORS.length
                                    ],
                            }}
                            className={s.progressSegment}
                            title={`${ROLE_LABELS[role] || role}: ${count} (${Math.round(pct)}%)`}
                        />
                    )
                })}
            </div>
            <div className={s.chartLegend}>
                {entries.map(([role, count], idx) => {
                    const pct =
                        total > 0 ? Math.round((count / total) * 100) : 0
                    return (
                        <div key={role} className={s.legendItem}>
                            <span
                                className={s.legendDot}
                                style={{
                                    backgroundColor:
                                        BRAND_CHART_COLORS[
                                            idx % BRAND_CHART_COLORS.length
                                        ],
                                }}
                            />
                            <span className={s.legendLabel}>
                                {ROLE_LABELS[role] || role}
                            </span>
                            <span className={s.legendValue}>
                                {count} ({pct}%)
                            </span>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

interface KpiGlassCardProps {
    label: string
    value: string | number
    unit?: string
    footText: string
    trendText: string
    trendTone: 'primary' | 'secondary' | 'cyan'
    icon: string
    mode: 'light' | 'dark'
    onClick: () => void
    loading?: boolean
}

const KpiGlassCard = ({
    label,
    value,
    unit,
    footText,
    trendText,
    trendTone,
    icon,
    mode,
    onClick,
    loading,
}: KpiGlassCardProps) => {
    const trendClass =
        trendTone === 'secondary'
            ? s.trendSecondary
            : trendTone === 'cyan'
              ? s.trendCyan
              : s.trendPrimary

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
        }
    }

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onClick}
            onKeyDown={handleKeyDown}
            className={s.clickableCard}
            style={{ borderRadius: 20 }}
        >
            <Card variant="glass" mode={mode} className={s.summaryCard}>
                {loading ? (
                    <Skeleton height={92} variant="rect" />
                ) : (
                    <div className={s.kpiCardInner}>
                        <div className={s.kpiTopRow}>
                            <span className={s.sectionLabel}>{label}</span>
                            <img
                                src={icon}
                                alt=""
                                className={s.kpiHeaderIcon}
                            />
                        </div>
                        <div className={s.kpiValue}>
                            {value}
                            {unit && <span className={s.kpiUnit}>{unit}</span>}
                        </div>
                        <div className={s.kpiFootRow}>
                            <span className={s.kpiFootText}>{footText}</span>
                            <span className={`${s.kpiTrend} ${trendClass}`}>
                                {trendText}
                            </span>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    )
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function AdminDashboard() {
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data: userData, isLoading: userLoading } = useQuery({
        queryKey: ['me'],
        queryFn: () => getMe(),
    })

    const userRole = (userData?.role || 'office_admin') as Role
    const isSystemAdmin = userRole === 'system_admin'

    const { data: overviewData, isLoading: statsLoading } = useQuery({
        queryKey: ['admin-overview', userRole],
        queryFn: () =>
            getUserOverview<AdminOverviewStats | SystemAdminOverviewStats>(),
    })

    const { data: centerAnalytics, isLoading: analyticsLoading } = useQuery({
        queryKey: ['center-analytics-overview', 30],
        queryFn: () => getCenterOverview(30),
        enabled: !isSystemAdmin,
    })

    const { data: healthData, isLoading: healthLoading } = useQuery({
        queryKey: ['system-health'],
        queryFn: getSystemHealth,
        enabled: isSystemAdmin,
    })

    const { data: approvalsData, isLoading: approvalsLoading } = useQuery({
        queryKey: ['pending-approvals'],
        queryFn: getPendingApprovals,
        enabled: !isSystemAdmin,
    })

    const healthyServicesCount =
        healthData?.services.filter((svc) => svc.status === 'healthy').length ??
        0
    const totalServicesCount = healthData?.services.length ?? 0

    const fullName = userData
        ? `${userData.firstName} ${userData.lastName}`.trim()
        : ''

    const greetingTexts = useMemo(() => {
        if (!userData) return ['Xin chào Quản trị viên!']
        if (userRole === 'system_admin')
            return [
                `System Admin: ${fullName}`,
                'Giám sát hạ tầng, AI và phân quyền hệ thống.',
            ]
        if (userRole === 'center_admin')
            return [
                `Giám đốc: ${fullName}`,
                'Báo cáo vận hành và KPI trung tâm đã sẵn sàng.',
            ]
        return [
            `Quản trị viên: ${fullName}`,
            'Chúc bạn một ngày điều phối hiệu quả!',
        ]
    }, [userData, userRole, fullName])

    const renderKpiStrip = () => {
        if (isSystemAdmin) {
            const sysData = overviewData as SystemAdminOverviewStats | undefined
            const roleCount = Object.keys(
                sysData?.user_distribution ?? {}
            ).length
            const isHealthy = healthData?.overall_status !== 'degraded'
            return (
                <section
                    className={s.topSummaryRow}
                    aria-label="Chỉ số hệ thống"
                >
                    <KpiGlassCard
                        label="TỔNG TÀI KHOẢN"
                        value={sysData?.total_users ?? 0}
                        footText="Phân quyền hệ thống"
                        trendText={`${roleCount} vai trò`}
                        trendTone="primary"
                        icon={UserIcon}
                        mode={cardMode}
                        loading={statsLoading}
                        onClick={() => navigate('/admin/users')}
                    />
                    <KpiGlassCard
                        label="DỊCH VỤ & AI"
                        value={
                            healthData
                                ? `${healthyServicesCount}/${totalServicesCount}`
                                : '—'
                        }
                        footText="Trạng thái hạ tầng"
                        trendText={
                            !healthData
                                ? 'Đang kiểm tra'
                                : isHealthy
                                  ? 'Ổn định'
                                  : 'Cần kiểm tra'
                        }
                        trendTone={isHealthy ? 'cyan' : 'secondary'}
                        icon={RobotIcon}
                        mode={cardMode}
                        loading={healthLoading}
                        onClick={() => navigate('/admin/system/health')}
                    />
                    <KpiGlassCard
                        label="LỚP ĐANG VẬN HÀNH"
                        value={sysData?.total_active_classes ?? 0}
                        footText="Chương trình đào tạo"
                        trendText={`${sysData?.total_courses ?? 0} khóa học`}
                        trendTone="primary"
                        icon={BookOpenIcon}
                        mode={cardMode}
                        loading={statsLoading}
                        onClick={() => navigate('/admin/classes')}
                    />
                    <KpiGlassCard
                        label="KIỂM TOÁN & CẤU HÌNH"
                        value="RBAC"
                        footText="Nhật ký bảo mật"
                        trendText="Audit Logs"
                        trendTone="cyan"
                        icon={SettingsIcon}
                        mode={cardMode}
                        loading={false}
                        onClick={() => navigate('/admin/audit-logs')}
                    />
                </section>
            )
        }

        const adminData = overviewData as AdminOverviewStats | undefined
        const kpi = centerAnalytics?.kpi
        const activeStudents =
            kpi?.active_students ?? adminData?.total_students ?? 0
        const participationRate = Math.round(kpi?.participation_rate ?? 0)
        const activeClasses =
            kpi?.active_classes ?? adminData?.active_classes ?? 0
        const avgAttendance = Math.round(kpi?.avg_attendance_rate ?? 0)
        const atRiskCount = kpi?.at_risk_students_count ?? 0
        const totalPending = approvalsData?.total ?? 0
        const sessionsToday = adminData?.sessions_today_count ?? 0
        const kpiLoading = statsLoading || analyticsLoading

        return (
            <section
                className={s.topSummaryRow}
                aria-label="Tổng quan vận hành"
            >
                <KpiGlassCard
                    label="HỌC VIÊN ĐANG HỌC"
                    value={activeStudents}
                    footText="Tỷ lệ tham gia tuần"
                    trendText={`${participationRate}%`}
                    trendTone="primary"
                    icon={UserIcon}
                    mode={cardMode}
                    loading={kpiLoading}
                    onClick={() => navigate('/admin/analytics')}
                />
                <KpiGlassCard
                    label="LỚP VẬN HÀNH"
                    value={activeClasses}
                    footText="Đội ngũ giảng viên"
                    trendText={`${adminData?.total_teachers ?? 0} GV`}
                    trendTone="cyan"
                    icon={BookOpenIcon}
                    mode={cardMode}
                    loading={kpiLoading}
                    onClick={() => navigate('/admin/classes')}
                />
                <KpiGlassCard
                    label="CHUYÊN CẦN TRUNG BÌNH"
                    value={avgAttendance}
                    unit="%"
                    footText="Học viên cần hỗ trợ"
                    trendText={`${atRiskCount} At-Risk`}
                    trendTone={atRiskCount > 0 ? 'secondary' : 'primary'}
                    icon={CheckBadgeIcon}
                    mode={cardMode}
                    loading={kpiLoading}
                    onClick={() => navigate('/admin/analytics')}
                />
                <KpiGlassCard
                    label="VIỆC CHỜ PHÊ DUYỆT"
                    value={totalPending}
                    footText="Lịch dạy hôm nay"
                    trendText={`${sessionsToday} buổi`}
                    trendTone={totalPending > 0 ? 'secondary' : 'cyan'}
                    icon={ChartBarIcon}
                    mode={cardMode}
                    loading={statsLoading || approvalsLoading}
                    onClick={() => navigate('/admin/leads')}
                />
            </section>
        )
    }

    const renderShortcuts = () => {
        if (userRole === 'office_admin') {
            return (
                <div className={s.shortcutList}>
                    <TextHorizontal
                        icon={<img src={ChartBarIcon} alt="" />}
                        title="Báo cáo & Thống kê"
                        description="Theo dõi chuyên cần, tỷ lệ tham gia và so sánh lớp"
                        mode={cardMode}
                        onClick={() => navigate('/admin/analytics')}
                    />
                    <TextHorizontal
                        icon={<img src={SettingsIcon} alt="" />}
                        title="Sắp xếp lịch học"
                        description="Truy cập công cụ xếp thời khóa biểu tự động"
                        mode={cardMode}
                        onClick={() => navigate('/admin/schedule')}
                    />
                    <TextHorizontal
                        icon={<img src={UserIcon} alt="" />}
                        title="Quản lý người dùng"
                        description="Xem và chỉnh sửa danh sách nhân sự"
                        mode={cardMode}
                        onClick={() => navigate('/admin/users')}
                    />
                </div>
            )
        }

        if (userRole === 'center_admin') {
            return (
                <div className={s.shortcutList}>
                    <TextHorizontal
                        icon={<img src={ChartBarIcon} alt="" />}
                        title="Báo cáo & Thống kê"
                        description="Phân tích KPI học vụ, phễu tuyển sinh và xuất CSV"
                        mode={cardMode}
                        onClick={() => navigate('/admin/analytics')}
                    />
                    <TextHorizontal
                        icon={<img src={WalletIcon} alt="" />}
                        title="Phê duyệt bảng lương"
                        description="Xác nhận lương giáo viên tháng này"
                        mode={cardMode}
                        onClick={() => navigate('/admin/payroll')}
                    />
                    <TextHorizontal
                        icon={<img src={BookOpenIcon} alt="" />}
                        title="Báo cáo doanh thu"
                        description="Phân tích số liệu tài chính trung tâm"
                        mode={cardMode}
                        onClick={() => navigate('/admin/finance/reports')}
                    />
                </div>
            )
        }

        return (
            <div className={s.shortcutList}>
                <TextHorizontal
                    icon={<img src={RobotIcon} alt="" />}
                    title="Sức khỏe Hệ thống & AI"
                    description="Giám sát PostgreSQL, Redis và các microservices AI"
                    mode={cardMode}
                    onClick={() => navigate('/admin/system/health')}
                />
                <TextHorizontal
                    icon={<img src={UserIcon} alt="" />}
                    title="Ma trận Phân quyền (RBAC)"
                    description="Quản lý 8 vai trò và phạm vi truy cập từng phân hệ"
                    mode={cardMode}
                    onClick={() => navigate('/admin/system/roles')}
                />
                <TextHorizontal
                    icon={<img src={SettingsIcon} alt="" />}
                    title="Cấu hình hệ thống"
                    description="Điều chỉnh tham số toàn cục và thông báo broadcast"
                    mode={cardMode}
                    onClick={() => navigate('/admin/system')}
                />
                <TextHorizontal
                    icon={<img src={DangerIcon} alt="" />}
                    title="Nhật ký kiểm toán (Audit Logs)"
                    description="Kiểm tra lịch sử truy cập và thay đổi dữ liệu"
                    mode={cardMode}
                    onClick={() => navigate('/admin/audit-logs')}
                />
            </div>
        )
    }

    const renderPrimaryPanel = () => {
        if (isSystemAdmin) {
            const sysData = overviewData as SystemAdminOverviewStats | undefined
            return (
                <Card
                    variant="glass"
                    mode={cardMode}
                    className={s.glassSection}
                >
                    <div className={s.sectionHeader}>
                        <div className={s.sectionTitleGroup}>
                            <h2 className={s.sectionHeading}>
                                Phân bổ tài khoản &amp; Tình trạng dịch vụ
                            </h2>
                            <p className={s.sectionSubtitle}>
                                Dữ liệu tài khoản đang hoạt động và
                                microservices lõi
                            </p>
                        </div>
                        <button
                            type="button"
                            className={s.textLinkBtn}
                            onClick={() => navigate('/admin/system/health')}
                        >
                            Chi tiết hạ tầng →
                        </button>
                    </div>

                    {statsLoading ? (
                        <Skeleton height={120} variant="rect" />
                    ) : sysData?.user_distribution ? (
                        <UserDistributionChart
                            distribution={sysData.user_distribution}
                        />
                    ) : (
                        <p className={s.sectionSubtitle}>
                            Chưa có dữ liệu phân bổ người dùng.
                        </p>
                    )}

                    {healthData?.services?.length ? (
                        <div className={s.serviceGrid}>
                            {healthData.services.map((svc) => {
                                const healthy = svc.status === 'healthy'
                                return (
                                    <div
                                        key={svc.name}
                                        className={s.serviceTile}
                                    >
                                        <span className={s.serviceName}>
                                            {svc.name}
                                        </span>
                                        <span
                                            className={`${s.serviceBadge} ${
                                                healthy
                                                    ? s.badgeHealthy
                                                    : s.badgeDegraded
                                            }`}
                                        >
                                            {healthy ? 'Healthy' : svc.status}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    ) : null}
                </Card>
            )
        }

        return (
            <Card variant="glass" mode={cardMode} className={s.glassSection}>
                <div className={s.sectionHeader}>
                    <div className={s.sectionTitleGroup}>
                        <h2 className={s.sectionHeading}>
                            Trung tâm Phê duyệt &amp; Xử lý nhanh
                        </h2>
                        <p className={s.sectionSubtitle}>
                            {approvalsData
                                ? `${approvalsData.total} đầu việc đang chờ xử lý`
                                : 'Leads, dạy thay, KPI, hoàn tiền và ví điện tử'}
                        </p>
                    </div>
                    <button
                        type="button"
                        className={s.textLinkBtn}
                        onClick={() => navigate('/admin/analytics')}
                    >
                        Mở Báo cáo Trung tâm →
                    </button>
                </div>

                {approvalsLoading ? (
                    <div className={s.approvalGrid}>
                        <Skeleton height={72} variant="rect" count={4} />
                    </div>
                ) : (
                    <div className={s.approvalGrid}>
                        <TextHorizontal
                            icon={<img src={UserIcon} alt="" />}
                            title={`Khách hàng tiềm năng (${approvalsData?.pending_leads ?? 0})`}
                            description="Yêu cầu tư vấn khóa học mới cần liên hệ"
                            mode={cardMode}
                            onClick={() => navigate('/admin/leads')}
                        />
                        <TextHorizontal
                            icon={<img src={SettingsIcon} alt="" />}
                            title={`Yêu cầu dạy thay (${approvalsData?.pending_substitutions ?? 0})`}
                            description="Đơn dạy thay chờ duyệt hoặc phân công GV"
                            mode={cardMode}
                            onClick={() => navigate('/admin/schedule')}
                        />
                        <TextHorizontal
                            icon={<img src={ChartBarIcon} alt="" />}
                            title={`Khiếu nại KPI (${approvalsData?.pending_kpi_disputes ?? 0})`}
                            description="Đơn giải trình điểm KPI từ giảng viên"
                            mode={cardMode}
                            onClick={() => navigate('/admin/kpi/disputes')}
                        />
                        <TextHorizontal
                            icon={<img src={WalletIcon} alt="" />}
                            title={`Hoàn tiền (${approvalsData?.pending_refunds ?? 0}) & Ví (${approvalsData?.pending_wallet_transactions ?? 0})`}
                            description="Đơn hoàn học phí và giao dịch ví chờ duyệt"
                            mode={cardMode}
                            onClick={() => navigate('/admin/finance/invoices')}
                        />
                    </div>
                )}
            </Card>
        )
    }

    return (
        <div className={s.dashboard}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                <span className={`${s.ambientOrb} ${s.orbCyan}`} />
            </div>

            <main className={s.mainContent}>
                <h1 className={s.welcomeMessage}>
                    {userLoading ? (
                        <Skeleton
                            width="55%"
                            height="3rem"
                            style={{ margin: '0 auto' }}
                        />
                    ) : (
                        userData && (
                            <TextType
                                text={greetingTexts}
                                typingSpeed={60}
                                pauseDuration={4000}
                                renderText={(text) => (
                                    <>
                                        {fullName
                                            ? text
                                                  .split(fullName)
                                                  .map((part, i, arr) => (
                                                      <React.Fragment key={i}>
                                                          {part}
                                                          {i <
                                                              arr.length -
                                                                  1 && (
                                                              <span
                                                                  className={
                                                                      s.gradientText
                                                                  }
                                                              >
                                                                  {fullName}
                                                              </span>
                                                          )}
                                                      </React.Fragment>
                                                  ))
                                            : text}
                                    </>
                                )}
                            />
                        )
                    )}
                </h1>

                {renderKpiStrip()}

                <div className={s.dashboardLayout}>
                    <div className={s.leftColumn}>{renderPrimaryPanel()}</div>
                    <aside className={s.rightColumn}>
                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.glassSection}
                        >
                            <div className={s.sectionHeader}>
                                <div className={s.sectionTitleGroup}>
                                    <h2 className={s.sectionHeading}>
                                        Phím tắt quản lý
                                    </h2>
                                    <p className={s.sectionSubtitle}>
                                        Truy cập nhanh các phân hệ trọng yếu
                                    </p>
                                </div>
                            </div>
                            {userLoading ? (
                                <Skeleton height={56} count={3} />
                            ) : (
                                renderShortcuts()
                            )}
                        </Card>
                    </aside>
                </div>
            </main>
        </div>
    )
}
