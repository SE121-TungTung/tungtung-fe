import { useState } from 'react'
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
import { useRegisterPageContext } from '@/stores/pageContext.store'
import { useUIStore } from '@/stores/ui.store'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import s from './AdminOperationsPage.module.css'

const formatVND = (v: number) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(v)

const currentMonthStr = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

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

export default function AdminOperationsPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const [month, setMonth] = useState(currentMonthStr)

    const { data, isLoading, error } = useQuery({
        queryKey: ['operations-overview', month],
        queryFn: () => getOperationsOverview(month),
    })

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
                  summary: `Tháng ${month}: hoàn thành buổi học ${data.session_metrics.completion_rate}%, chuyên cần TB ${data.attendance_overview.average_attendance_rate}%.`,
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

    return (
        <div className={s.page}>
            <AdminPageHeader
                title="Trung tâm Vận hành ERP"
                subtitle="Theo dõi chuỗi khép kín: Lịch học · Điểm danh · KPI · Bảng lương & Doanh thu"
                actions={
                    <label className={s.monthControl}>
                        Tháng:
                        <input
                            type="month"
                            value={month}
                            onChange={(e) => setMonth(e.target.value)}
                            className={s.monthInput}
                        />
                    </label>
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
                    {/* 4 Summary Metrics */}
                    <div className={s.metricsGrid}>
                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.metricCard}
                        >
                            <div className={s.metricLabel}>
                                Tỷ lệ hoàn thành buổi học
                            </div>
                            <div className={s.metricValue}>
                                {data.session_metrics.completion_rate}%
                            </div>
                            <div className={s.metricHint}>
                                {data.session_metrics.status_counts.completed ??
                                    0}{' '}
                                / {data.session_metrics.total_sessions} buổi ·
                                Hủy {data.session_metrics.cancellation_rate}%
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.metricCard}
                        >
                            <div className={s.metricLabel}>
                                Chuyên cần trung bình
                            </div>
                            <div
                                className={`${s.metricValue} ${
                                    data.attendance_overview
                                        .average_attendance_rate <
                                    data.attendance_overview.min_required_rate
                                        ? s.metricValueDanger
                                        : ''
                                }`}
                            >
                                {
                                    data.attendance_overview
                                        .average_attendance_rate
                                }
                                %
                            </div>
                            <div className={s.metricHint}>
                                {
                                    data.attendance_overview
                                        .low_attendance_students_count
                                }{' '}
                                HV vắng chạm ngưỡng cảnh báo
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.metricCard}
                        >
                            <div className={s.metricLabel}>
                                Quỹ lương / Doanh thu học phí
                            </div>
                            <div className={s.metricValueCompact}>
                                {formatVND(
                                    data.finance_payroll_comparison
                                        .total_payroll_cost
                                )}
                            </div>
                            <div className={s.metricHint}>
                                Thu:{' '}
                                {formatVND(
                                    data.finance_payroll_comparison
                                        .total_tuition_revenue
                                )}
                                {data.finance_payroll_comparison
                                    .payroll_to_revenue_ratio != null
                                    ? ` (${data.finance_payroll_comparison.payroll_to_revenue_ratio}%)`
                                    : ''}
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.metricCard}
                        >
                            <div className={s.metricLabel}>
                                Điểm KPI trung bình
                            </div>
                            <div className={s.metricValue}>
                                {data.kpi_distribution.avg_score != null
                                    ? `${data.kpi_distribution.avg_score}`
                                    : '—'}
                            </div>
                            <div className={s.metricHint}>
                                {data.kpi_distribution.period_name ||
                                    'Chưa có kỳ KPI'}{' '}
                                ({data.kpi_distribution.total_records} bản ghi)
                            </div>
                        </Card>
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
                                <span
                                    className={`${s.queueCount} ${
                                        q.count > 0 ? COUNT_CLASS[q.tone] : ''
                                    }`}
                                >
                                    {q.count}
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
                            <div className={s.chartContainer}>
                                <ResponsiveContainer>
                                    <BarChart
                                        data={data.kpi_distribution.buckets}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="range" />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Bar
                                            dataKey="count"
                                            name="Số nhân sự"
                                            fill={
                                                theme === 'dark'
                                                    ? '#4ba3c3'
                                                    : '#175676'
                                            }
                                            radius={[6, 6, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.sectionCard}
                        >
                            <h3 className={s.sectionTitle}>
                                Tải giảng dạy giáo viên (giờ dạy &amp; dạy thay)
                            </h3>
                            <div className={s.chartContainer}>
                                <ResponsiveContainer>
                                    <BarChart
                                        data={data.teacher_workload.slice(0, 8)}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="teacher_name" />
                                        <YAxis />
                                        <Tooltip />
                                        <Legend />
                                        <Bar
                                            dataKey="regular_hours"
                                            name="Giờ chính"
                                            stackId="h"
                                            fill={
                                                theme === 'dark'
                                                    ? '#4ba3c3'
                                                    : '#175676'
                                            }
                                        />
                                        <Bar
                                            dataKey="substitute_hours"
                                            name="Dạy thay"
                                            stackId="h"
                                            fill={
                                                theme === 'dark'
                                                    ? '#6fb5cf'
                                                    : '#4ba3c3'
                                            }
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>
                    </div>

                    {/* Alert Classes Table */}
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.sectionCard}
                    >
                        <h3 className={s.sectionTitle}>
                            Lớp học dưới ngưỡng chuyên cần (
                            {data.attendance_overview.alert_classes.length})
                        </h3>
                        {data.attendance_overview.alert_classes.length === 0 ? (
                            <p className={s.emptyText}>
                                Tất cả lớp học đều đạt ngưỡng chuyên cần tối
                                thiểu (
                                {data.attendance_overview.min_required_rate}
                                %).
                            </p>
                        ) : (
                            <div className={s.tableScroll}>
                                <table className={s.table}>
                                    <thead>
                                        <tr>
                                            <th>Lớp học</th>
                                            <th>Chuyên cần</th>
                                            <th>Có mặt / Trễ</th>
                                            <th>Vắng</th>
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
                                                    <td>
                                                        {cls.attended_count}
                                                    </td>
                                                    <td>{cls.absent_count}</td>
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
