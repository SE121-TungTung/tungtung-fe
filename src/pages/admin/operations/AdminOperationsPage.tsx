import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Legend,
} from 'recharts'
import { getOperationsOverview } from '@/lib/operations'
import { useKpiPeriods, usePayrollRuns } from '@/hooks/domain/useKpi'
import {
    buildMonthOptions,
    formatPeriodLabel,
    getLatestKpiMonth,
    getLatestPayrollPeriod,
} from '@/utils/erpPeriod'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import { useUIStore } from '@/stores/ui.store'
import Card from '@/components/common/card/Card'
import StatCard from '@/components/common/card/StatCard'
import { SelectField } from '@/components/common/input/SelectField'
import { EmptyState } from '@/components/common/state/EmptyState'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import s from './AdminOperationsPage.module.css'

const formatVND = (v: number) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(v)

type QueueTone = 'primary' | 'danger' | 'accent' | 'success'

const ACTIVE_CLASS: Record<QueueTone, string> = {
    primary: s.queueBtnPrimaryActive,
    danger: s.queueBtnDangerActive,
    accent: s.queueBtnAccentActive,
    success: s.queueBtnSuccessActive,
}

const COUNT_CLASS: Record<QueueTone, string> = {
    primary: s.queueCountPrimary,
    danger: s.queueCountDanger,
    accent: s.queueCountAccent,
    success: s.queueCountSuccess,
}

function ChevronRightIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={s.queueChevron}
        >
            <path d="m9 18 6-6-6-6" />
        </svg>
    )
}

export default function AdminOperationsPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const isDark = theme === 'dark'
    const cardMode: 'light' | 'dark' = isDark ? 'dark' : 'light'

    const { data: kpiPeriods, isLoading: isPeriodsLoading } = useKpiPeriods()
    const { data: runsData } = usePayrollRuns()

    const [selectedMonth, setSelectedMonth] = useState('')

    const defaultMonth = useMemo(
        () =>
            getLatestKpiMonth(kpiPeriods) ??
            getLatestPayrollPeriod(runsData, kpiPeriods),
        [kpiPeriods, runsData]
    )
    const month = selectedMonth || defaultMonth

    const monthOptions = useMemo(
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

    const readyToFetch = !isPeriodsLoading || Boolean(selectedMonth)
    const {
        data,
        isLoading: isOverviewLoading,
        error,
    } = useQuery({
        queryKey: ['operations-overview', month],
        queryFn: () => getOperationsOverview(month),
        enabled: readyToFetch && Boolean(month),
    })

    const isLoading = !readyToFetch || isOverviewLoading

    const queueCards: Array<{
        label: string
        count: number
        href: string
        tone: QueueTone
    }> = [
        {
            label: 'Yêu cầu dạy thay chờ duyệt',
            count: data?.pending_queues.pending_substitutions ?? 0,
            href: '/admin/schedule/substitutions',
            tone: 'primary',
        },
        {
            label: 'Khiếu nại KPI & Lương',
            count: data?.pending_queues.pending_kpi_disputes ?? 0,
            href: '/admin/kpi/disputes',
            tone: 'danger',
        },
        {
            label: 'Bản ghi KPI chờ duyệt',
            count: data?.pending_queues.pending_kpi_approvals ?? 0,
            href: '/admin/kpi',
            tone: 'accent',
        },
        {
            label: 'Đơn xin nghỉ phép HV',
            count: data?.pending_queues.pending_absence_requests ?? 0,
            href: '/admin/schedule?drawer=absences',
            tone: 'success',
        },
    ]

    useRegisterPageContext(
        data
            ? {
                  page_name: 'Trung tâm vận hành ERP',
                  entity_type: 'admin_operations',
                  active_tab: month,
                  summary: `${formatPeriodLabel(month)}: hoàn thành buổi học ${data.session_metrics.completion_rate}%, chuyên cần TB ${data.attendance_overview.average_attendance_rate}%.`,
                  metrics: {
                      Tháng: month,
                      'Hoàn thành buổi học': `${data.session_metrics.completion_rate}%`,
                      'Chuyên cần TB': `${data.attendance_overview.average_attendance_rate}%`,
                      'Dạy thay chờ duyệt': String(
                          data.pending_queues.pending_substitutions
                      ),
                      'Khiếu nại KPI': String(
                          data.pending_queues.pending_kpi_disputes
                      ),
                      'KPI chờ duyệt': String(
                          data.pending_queues.pending_kpi_approvals
                      ),
                      'Đơn nghỉ phép HV': String(
                          data.pending_queues.pending_absence_requests
                      ),
                  },
              }
            : {
                  page_name: 'Trung tâm vận hành ERP',
                  entity_type: 'admin_operations',
                  active_tab: month,
              }
    )

    const chartAxisColor = isDark ? '#94a3b8' : '#475569'
    const chartGridColor = isDark
        ? 'rgba(148, 163, 184, 0.16)'
        : 'rgba(14, 52, 72, 0.08)'
    const chartTooltipStyle = {
        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : '#ffffff',
        border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(14, 52, 72, 0.14)'}`,
        borderRadius: 12,
        color: isDark ? '#f1f5f9' : '#0f172a',
        fontSize: 13,
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
    }

    const hasKpiChartData = Boolean(
        data?.kpi_distribution.buckets.some((b) => b.count > 0)
    )
    const hasWorkloadData = Boolean(data && data.teacher_workload.length > 0)

    return (
        <div className={s.page}>
            <AdminPageHeader
                title="Trung tâm Vận hành ERP"
                subtitle="Theo dõi chuỗi khép kín: Lịch học · Điểm danh · KPI · Bảng lương & Doanh thu"
                actions={
                    <div className={s.monthControl}>
                        <span className={s.monthLabel}>Kỳ báo cáo:</span>
                        <div className={s.monthSelectWrap}>
                            <SelectField
                                id="operations-month"
                                aria-label="Chọn kỳ báo cáo vận hành"
                                value={month}
                                onChange={(e) =>
                                    setSelectedMonth(e.target.value)
                                }
                                options={monthOptions}
                                placeholder=""
                                variant="glass"
                                uiSize="sm"
                                mode={cardMode}
                            />
                        </div>
                    </div>
                }
            />

            {isLoading && (
                <>
                    <AdminLoadingSkeleton variant="cards" rows={4} />
                    <AdminLoadingSkeleton variant="table" rows={5} />
                </>
            )}

            {error && (
                <Card variant="glass" mode={cardMode} className={s.errorCard}>
                    Không thể tải tổng quan vận hành. Vui lòng thử lại.
                </Card>
            )}

            {data && (
                <>
                    {/* 4 Summary Metrics using canonical StatCard */}
                    <div className={s.statsGrid}>
                        <StatCard
                            title="Hoàn thành buổi học"
                            value={`${data.session_metrics.completion_rate}%`}
                            subtitle={`${data.session_metrics.status_counts.completed ?? 0} / ${data.session_metrics.total_sessions} buổi · Hủy ${data.session_metrics.cancellation_rate}%`}
                        />
                        <StatCard
                            title="Chuyên cần trung bình"
                            value={`${data.attendance_overview.average_attendance_rate}%`}
                            subtitle={`${data.attendance_overview.low_attendance_students_count} HV vắng chạm ngưỡng cảnh báo`}
                        />
                        <StatCard
                            title="Quỹ lương tháng"
                            value={formatVND(
                                data.finance_payroll_comparison
                                    .total_payroll_cost
                            )}
                            subtitle={`Thu: ${formatVND(data.finance_payroll_comparison.total_tuition_revenue)}${data.finance_payroll_comparison.payroll_to_revenue_ratio != null ? ` (${data.finance_payroll_comparison.payroll_to_revenue_ratio}%)` : ''}`}
                        />
                        <StatCard
                            title="Điểm KPI trung bình"
                            value={
                                data.kpi_distribution.avg_score != null
                                    ? `${data.kpi_distribution.avg_score}%`
                                    : '—'
                            }
                            subtitle={`${data.kpi_distribution.period_name || 'Chưa có kỳ KPI'} (${data.kpi_distribution.total_records} bản ghi)`}
                        />
                    </div>

                    {/* Pending Queues */}
                    <div className={s.queuesGrid}>
                        {queueCards.map((q) => (
                            <button
                                key={q.label}
                                type="button"
                                onClick={() => navigate(q.href)}
                                className={`${s.queueBtn} ${
                                    q.count > 0 ? ACTIVE_CLASS[q.tone] : ''
                                }`}
                            >
                                <span className={s.queueLabel}>{q.label}</span>
                                <span className={s.queueRight}>
                                    <span
                                        className={`${s.queueCount} ${
                                            q.count > 0
                                                ? COUNT_CLASS[q.tone]
                                                : ''
                                        }`}
                                    >
                                        {q.count}
                                    </span>
                                    <ChevronRightIcon />
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Charts */}
                    <div className={s.chartsGrid}>
                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.sectionCard}
                        >
                            <h3 className={s.sectionTitle}>
                                Phân bổ điểm KPI toàn trung tâm
                            </h3>
                            {hasKpiChartData ? (
                                <div className={s.chartContainer}>
                                    <ResponsiveContainer>
                                        <BarChart
                                            data={data.kpi_distribution.buckets}
                                        >
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke={chartGridColor}
                                            />
                                            <XAxis
                                                dataKey="range"
                                                tick={{
                                                    fill: chartAxisColor,
                                                    fontSize: 12,
                                                }}
                                                axisLine={{
                                                    stroke: chartGridColor,
                                                }}
                                                tickLine={false}
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                tick={{
                                                    fill: chartAxisColor,
                                                    fontSize: 12,
                                                }}
                                                axisLine={{
                                                    stroke: chartGridColor,
                                                }}
                                                tickLine={false}
                                            />
                                            <Tooltip
                                                contentStyle={chartTooltipStyle}
                                                cursor={{
                                                    fill: isDark
                                                        ? 'rgba(148, 163, 184, 0.08)'
                                                        : 'rgba(14, 52, 72, 0.05)',
                                                }}
                                            />
                                            <Bar
                                                dataKey="count"
                                                name="Số nhân sự"
                                                fill={
                                                    isDark
                                                        ? '#4ba3c3'
                                                        : '#175676'
                                                }
                                                radius={[6, 6, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className={s.chartEmpty}>
                                    <EmptyState
                                        title="Chưa có dữ liệu KPI"
                                        description={`Chưa ghi nhận điểm KPI trong ${formatPeriodLabel(month)}.`}
                                    />
                                </div>
                            )}
                        </Card>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.sectionCard}
                        >
                            <h3 className={s.sectionTitle}>
                                Tải giảng dạy giáo viên (giờ dạy &amp; dạy thay)
                            </h3>
                            {hasWorkloadData ? (
                                <div className={s.chartContainer}>
                                    <ResponsiveContainer>
                                        <BarChart
                                            data={data.teacher_workload.slice(
                                                0,
                                                6
                                            )}
                                            margin={{
                                                top: 8,
                                                right: 16,
                                                left: -8,
                                                bottom: 4,
                                            }}
                                        >
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke={chartGridColor}
                                            />
                                            <XAxis
                                                dataKey="teacher_name"
                                                tickFormatter={(v: string) =>
                                                    v.length > 12
                                                        ? `${v.split(' ').slice(-2).join(' ')}`
                                                        : v
                                                }
                                                tick={{
                                                    fill: chartAxisColor,
                                                    fontSize: 11,
                                                }}
                                                axisLine={{
                                                    stroke: chartGridColor,
                                                }}
                                                tickLine={false}
                                                interval={0}
                                            />
                                            <YAxis
                                                tick={{
                                                    fill: chartAxisColor,
                                                    fontSize: 12,
                                                }}
                                                axisLine={{
                                                    stroke: chartGridColor,
                                                }}
                                                tickLine={false}
                                            />
                                            <Tooltip
                                                contentStyle={chartTooltipStyle}
                                                cursor={{
                                                    fill: isDark
                                                        ? 'rgba(148, 163, 184, 0.08)'
                                                        : 'rgba(14, 52, 72, 0.05)',
                                                }}
                                            />
                                            <Legend
                                                wrapperStyle={{
                                                    fontSize: 12,
                                                    color: chartAxisColor,
                                                }}
                                            />
                                            <Bar
                                                dataKey="regular_hours"
                                                name="Giờ chính"
                                                stackId="h"
                                                fill={
                                                    isDark
                                                        ? '#4ba3c3'
                                                        : '#175676'
                                                }
                                            />
                                            <Bar
                                                dataKey="substitute_hours"
                                                name="Dạy thay"
                                                stackId="h"
                                                fill={
                                                    isDark
                                                        ? '#6fb5cf'
                                                        : '#4ba3c3'
                                                }
                                                radius={[6, 6, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className={s.chartEmpty}>
                                    <EmptyState
                                        title="Chưa có dữ liệu tải giảng dạy"
                                        description={`Chưa ghi nhận giờ dạy trong ${formatPeriodLabel(month)}.`}
                                    />
                                </div>
                            )}
                        </Card>
                    </div>

                    {/* Alert Classes Table */}
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.tableCard}
                    >
                        <div className={s.tableCardHeader}>
                            <h3 className={s.tableCardTitle}>
                                Lớp học dưới ngưỡng chuyên cần (
                                {data.attendance_overview.alert_classes.length})
                            </h3>
                        </div>
                        {data.attendance_overview.alert_classes.length === 0 ? (
                            <div className={s.emptyTableWrap}>
                                <p className={s.emptyText}>
                                    Tất cả lớp học đều đạt ngưỡng chuyên cần tối
                                    thiểu (
                                    {data.attendance_overview.min_required_rate}
                                    %).
                                </p>
                            </div>
                        ) : (
                            <div className={s.tableScroll}>
                                <table className={s.table}>
                                    <thead>
                                        <tr>
                                            <th>Lớp học</th>
                                            <th className={s.thRight}>
                                                Chuyên cần
                                            </th>
                                            <th className={s.thRight}>
                                                Có mặt / Trễ
                                            </th>
                                            <th className={s.thRight}>Vắng</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.attendance_overview.alert_classes.map(
                                            (cls) => (
                                                <tr key={cls.class_id}>
                                                    <td
                                                        className={
                                                            s.classNameCell
                                                        }
                                                    >
                                                        {cls.class_name}
                                                    </td>
                                                    <td
                                                        className={
                                                            s.rateDangerCell
                                                        }
                                                    >
                                                        {cls.attendance_rate}%
                                                    </td>
                                                    <td className={s.tdRight}>
                                                        {cls.attended_count}
                                                    </td>
                                                    <td className={s.tdRight}>
                                                        {cls.absent_count}
                                                    </td>
                                                </tr>
                                            )
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                </>
            )}
        </div>
    )
}
