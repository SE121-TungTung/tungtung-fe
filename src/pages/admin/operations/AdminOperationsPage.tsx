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
import Card from '@/components/common/card/Card'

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

export default function AdminOperationsPage() {
    const navigate = useNavigate()
    const [month, setMonth] = useState(currentMonthStr)

    const { data, isLoading, error } = useQuery({
        queryKey: ['operations-overview', month],
        queryFn: () => getOperationsOverview(month),
    })

    const queueCards = [
        {
            label: 'Yêu cầu dạy thay chờ duyệt',
            count: data?.pending_queues.pending_substitutions ?? 0,
            href: '/admin/schedule?drawer=substitutions',
            accent: '#175676',
        },
        {
            label: 'Khiếu nại KPI & Lương',
            count: data?.pending_queues.pending_kpi_disputes ?? 0,
            href: '/admin/kpi/disputes',
            accent: '#d62839',
        },
        {
            label: 'Bản ghi KPI chờ duyệt',
            count: data?.pending_queues.pending_kpi_approvals ?? 0,
            href: '/admin/kpi',
            accent: '#4ba3c3',
        },
        {
            label: 'Đơn xin nghỉ phép HV',
            count: data?.pending_queues.pending_absence_requests ?? 0,
            href: '/admin/schedule?drawer=absences',
            accent: '#0f766e',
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
        <div
            style={{
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                maxWidth: 1280,
                margin: '0 auto',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                }}
            >
                <div>
                    <h1
                        style={{
                            margin: 0,
                            fontSize: 24,
                            fontWeight: 700,
                            color: '#175676',
                        }}
                    >
                        Trung tâm Vận hành ERP
                    </h1>
                    <p
                        style={{
                            margin: '4px 0 0',
                            fontSize: 13.5,
                            color: '#64748b',
                        }}
                    >
                        Theo dõi chuỗi khép kín: Lịch học · Điểm danh · KPI ·
                        Bảng lương &amp; Doanh thu
                    </p>
                </div>
                <label
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: '#334155',
                    }}
                >
                    Tháng:
                    <input
                        type="month"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                        style={{
                            padding: '7px 12px',
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            fontSize: 13.5,
                        }}
                    />
                </label>
            </div>

            {isLoading && (
                <Card
                    variant="outline"
                    style={{ padding: 32, textAlign: 'center' }}
                >
                    Đang tải dữ liệu vận hành...
                </Card>
            )}

            {error && (
                <Card
                    variant="outline"
                    style={{
                        padding: 20,
                        color: '#991b1b',
                        borderColor: '#fecaca',
                        background: '#fef2f2',
                    }}
                >
                    Không thể tải tổng quan vận hành. Vui lòng thử lại.
                </Card>
            )}

            {data && (
                <>
                    {/* 4 Summary Metrics */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: 14,
                        }}
                    >
                        <Card variant="glass" style={{ padding: 18 }}>
                            <div style={{ fontSize: 12.5, color: '#64748b' }}>
                                Tỷ lệ hoàn thành buổi học
                            </div>
                            <div
                                style={{
                                    fontSize: 28,
                                    fontWeight: 700,
                                    color: '#175676',
                                    marginTop: 4,
                                }}
                            >
                                {data.session_metrics.completion_rate}%
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                                {data.session_metrics.status_counts.completed ??
                                    0}{' '}
                                / {data.session_metrics.total_sessions} buổi ·
                                Hủy {data.session_metrics.cancellation_rate}%
                            </div>
                        </Card>

                        <Card variant="glass" style={{ padding: 18 }}>
                            <div style={{ fontSize: 12.5, color: '#64748b' }}>
                                Chuyên cần trung bình
                            </div>
                            <div
                                style={{
                                    fontSize: 28,
                                    fontWeight: 700,
                                    color:
                                        data.attendance_overview
                                            .average_attendance_rate <
                                        data.attendance_overview
                                            .min_required_rate
                                            ? '#d62839'
                                            : '#175676',
                                    marginTop: 4,
                                }}
                            >
                                {
                                    data.attendance_overview
                                        .average_attendance_rate
                                }
                                %
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                                {
                                    data.attendance_overview
                                        .low_attendance_students_count
                                }{' '}
                                HV vắng chạm ngưỡng cảnh báo
                            </div>
                        </Card>

                        <Card variant="glass" style={{ padding: 18 }}>
                            <div style={{ fontSize: 12.5, color: '#64748b' }}>
                                Quỹ lương / Doanh thu học phí
                            </div>
                            <div
                                style={{
                                    fontSize: 20,
                                    fontWeight: 700,
                                    color: '#175676',
                                    marginTop: 6,
                                }}
                            >
                                {formatVND(
                                    data.finance_payroll_comparison
                                        .total_payroll_cost
                                )}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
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

                        <Card variant="glass" style={{ padding: 18 }}>
                            <div style={{ fontSize: 12.5, color: '#64748b' }}>
                                Điểm KPI trung bình
                            </div>
                            <div
                                style={{
                                    fontSize: 28,
                                    fontWeight: 700,
                                    color: '#175676',
                                    marginTop: 4,
                                }}
                            >
                                {data.kpi_distribution.avg_score != null
                                    ? `${data.kpi_distribution.avg_score}`
                                    : '—'}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                                {data.kpi_distribution.period_name ||
                                    'Chưa có kỳ KPI'}{' '}
                                ({data.kpi_distribution.total_records} bản ghi)
                            </div>
                        </Card>
                    </div>

                    {/* Pending Queues */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: 12,
                        }}
                    >
                        {queueCards.map((q) => (
                            <button
                                key={q.label}
                                type="button"
                                onClick={() => navigate(q.href)}
                                style={{
                                    textAlign: 'left',
                                    borderRadius: 12,
                                    padding: '14px 16px',
                                    border: `1px solid ${q.count > 0 ? q.accent : '#e2e8f0'}`,
                                    background: '#fff',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 10,
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: 13,
                                        fontWeight: 600,
                                        color: '#334155',
                                    }}
                                >
                                    {q.label}
                                </span>
                                <span
                                    style={{
                                        fontSize: 22,
                                        fontWeight: 700,
                                        color:
                                            q.count > 0 ? q.accent : '#94a3b8',
                                    }}
                                >
                                    {q.count}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Charts */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(360px, 1fr))',
                            gap: 16,
                        }}
                    >
                        <Card variant="outline" style={{ padding: 20 }}>
                            <h3
                                style={{
                                    margin: '0 0 14px',
                                    fontSize: 15,
                                    fontWeight: 700,
                                    color: '#175676',
                                }}
                            >
                                Phân bổ điểm KPI toàn trung tâm
                            </h3>
                            <div style={{ width: '100%', height: 240 }}>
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
                                            fill="#175676"
                                            radius={[6, 6, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>

                        <Card variant="outline" style={{ padding: 20 }}>
                            <h3
                                style={{
                                    margin: '0 0 14px',
                                    fontSize: 15,
                                    fontWeight: 700,
                                    color: '#175676',
                                }}
                            >
                                Tải giảng dạy giáo viên (giờ dạy &amp; dạy thay)
                            </h3>
                            <div style={{ width: '100%', height: 240 }}>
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
                                            fill="#175676"
                                        />
                                        <Bar
                                            dataKey="substitute_hours"
                                            name="Dạy thay"
                                            stackId="h"
                                            fill="#4ba3c3"
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>
                    </div>

                    {/* Alert Classes Table */}
                    <Card variant="outline" style={{ padding: 20 }}>
                        <h3
                            style={{
                                margin: '0 0 12px',
                                fontSize: 15,
                                fontWeight: 700,
                                color: '#175676',
                            }}
                        >
                            Lớp học dưới ngưỡng chuyên cần (
                            {data.attendance_overview.alert_classes.length})
                        </h3>
                        {data.attendance_overview.alert_classes.length === 0 ? (
                            <p
                                style={{
                                    margin: 0,
                                    fontSize: 13.5,
                                    color: '#64748b',
                                }}
                            >
                                Tất cả lớp học đều đạt ngưỡng chuyên cần tối
                                thiểu (
                                {data.attendance_overview.min_required_rate}
                                %).
                            </p>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table
                                    style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: 13.5,
                                    }}
                                >
                                    <thead>
                                        <tr
                                            style={{
                                                borderBottom:
                                                    '1px solid #e2e8f0',
                                                textAlign: 'left',
                                            }}
                                        >
                                            <th style={{ padding: '8px 10px' }}>
                                                Lớp học
                                            </th>
                                            <th style={{ padding: '8px 10px' }}>
                                                Chuyên cần
                                            </th>
                                            <th style={{ padding: '8px 10px' }}>
                                                Có mặt / Trễ
                                            </th>
                                            <th style={{ padding: '8px 10px' }}>
                                                Vắng
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.attendance_overview.alert_classes.map(
                                            (cls) => (
                                                <tr
                                                    key={cls.class_id}
                                                    style={{
                                                        borderBottom:
                                                            '1px solid #f1f5f9',
                                                    }}
                                                >
                                                    <td
                                                        style={{
                                                            padding: '8px 10px',
                                                            fontWeight: 600,
                                                        }}
                                                    >
                                                        {cls.class_name}
                                                    </td>
                                                    <td
                                                        style={{
                                                            padding: '8px 10px',
                                                            color: '#d62839',
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        {cls.attendance_rate}%
                                                    </td>
                                                    <td
                                                        style={{
                                                            padding: '8px 10px',
                                                        }}
                                                    >
                                                        {cls.attended_count}
                                                    </td>
                                                    <td
                                                        style={{
                                                            padding: '8px 10px',
                                                        }}
                                                    >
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
