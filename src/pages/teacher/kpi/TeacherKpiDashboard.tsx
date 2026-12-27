import { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '@/stores/session.store'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    CartesianGrid,
} from 'recharts'
import {
    getSubstitutionRequests,
    acceptSubstitution,
    declineSubstitution,
} from '@/lib/substitutions'
import s from './TeacherKpiDashboard.module.css'
import Card from '@/components/common/card/Card'
import { KpiPeriodSelector } from '@/components/common/input/KpiPeriodSelector'
import { KpiBreakdownCard } from '@/components/common/card/KpiBreakdownCard'
import {
    useMyKpiRecord,
    useCreateKpiDispute,
    useMyKpiDisputes,
    useStaffKpiHistory,
    useKpiBenchmark,
    useMyKpiLivePreview,
} from '@/hooks/domain/useKpi'
import { EmptyState } from '@/components/common/state/EmptyState'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'

import KpiHistoryChart from './components/KpiHistoryChart'
import SubstitutionRequestsBanner from './components/SubstitutionRequestsBanner'
import KpiDisputesTable from './components/KpiDisputesTable'
import KpiDisputeModal from './components/KpiDisputeModal'

function useDisputeCountdown(approvedAt?: string | null) {
    const [remainingText, setRemainingText] = useState<string>('')
    const [isExpired, setIsExpired] = useState(false)

    useEffect(() => {
        if (!approvedAt) {
            setRemainingText('')
            setIsExpired(false)
            return
        }
        const deadline = new Date(approvedAt).getTime() + 48 * 60 * 60 * 1000
        const update = () => {
            const diff = deadline - Date.now()
            if (diff <= 0) {
                setIsExpired(true)
                setRemainingText('Đã hết hạn khiếu nại (48h)')
            } else {
                const hrs = Math.floor(diff / 3600000)
                const mins = Math.floor((diff % 3600000) / 60000)
                setIsExpired(false)
                setRemainingText(`Còn ${hrs}g ${mins}p để gửi khiếu nại`)
            }
        }
        update()
        const timer = setInterval(update, 60000)
        return () => clearInterval(timer)
    }, [approvedAt])

    return { remainingText, isExpired }
}

const formatVND = (v: number | null | undefined) =>
    v == null
        ? '—'
        : new Intl.NumberFormat('vi-VN', {
              style: 'currency',
              currency: 'VND',
              maximumFractionDigits: 0,
          }).format(v)

export default function TeacherKpiDashboard() {
    const { alert } = useDialog()
    const navigate = useNavigate()
    const [periodId, setPeriodId] = useState('')
    const [isDisputeOpen, setIsDisputeOpen] = useState(false)
    const user = useSession((store) => store.user)
    const queryClient = useQueryClient()

    const { data: myKpi, isLoading } = useMyKpiRecord(periodId || undefined)
    const { data: benchmark } = useKpiBenchmark(periodId || undefined)
    const { data: livePreview } = useMyKpiLivePreview(periodId || undefined)
    const { data: disputesData } = useMyKpiDisputes({ page: 1, limit: 100 })
    const {
        data: historyData,
        isLoading: isHistoryLoading,
        error: historyError,
    } = useStaffKpiHistory(user?.id)

    const { remainingText: disputeCountdown, isExpired: isDisputeExpired } =
        useDisputeCountdown(myKpi?.approved_at)

    const { data: subRequests } = useQuery({
        queryKey: ['substitutions', 'list'],
        queryFn: getSubstitutionRequests,
        enabled: Boolean(
            user?.id && (user.role === 'teacher' || user.role === 'ta')
        ),
    })

    const acceptMutation = useMutation({
        mutationFn: acceptSubstitution,
        onSuccess: () => {
            alert('Đã đồng ý nhận dạy thế thành công!', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Có lỗi xảy ra khi đồng ý.')
        },
    })

    const declineMutation = useMutation({
        mutationFn: declineSubstitution,
        onSuccess: () => {
            alert('Đã từ chối nhận dạy thế.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Có lỗi xảy ra khi từ chối.')
        },
    })

    const disputeMutation = useCreateKpiDispute()

    const handleDisputeSubmit = useCallback(
        (form: { reason: string; sub_reason: string }) => {
            if (!myKpi) return
            disputeMutation.mutate(
                {
                    kpi_record_id: myKpi.id,
                    reason: `[${form.sub_reason}] ${form.reason}`,
                },
                {
                    onSuccess: () => {
                        alert(
                            'Đã gửi khiếu nại thành công. Vui lòng chờ bộ phận Quản lý nhân sự phản hồi.'
                        )
                        setIsDisputeOpen(false)
                    },
                    onError: (e: Error) =>
                        alert(e.message || 'Lỗi gửi khiếu nại.'),
                }
            )
        },
        [myKpi, disputeMutation, alert]
    )

    const pendingIncomingRequests = (subRequests || []).filter((req) => {
        const isTargetedToMe =
            req.target_substitute_id === user?.id &&
            (req.status === 'PENDING' || req.status === 'ADMIN_ASSIGNED')
        const isOpenRequest =
            req.target_substitute_id === null &&
            req.status === 'PENDING' &&
            req.requesting_teacher_id !== user?.id
        return isTargetedToMe || isOpenRequest
    })

    const chartData = (benchmark?.metric_benchmarks || [])
        .filter((m) => m.my_score != null || m.center_avg_score != null)
        .map((m) => ({
            code: m.metric_code,
            ban: m.my_score != null ? Number((m.my_score * 100).toFixed(2)) : 0,
            trungBinh:
                m.center_avg_score != null
                    ? Number((m.center_avg_score * 100).toFixed(2))
                    : 0,
        }))

    return (
        <div className={s.pageContainer}>
            <main className={s.mainContent}>
                <div className={s.headerRow}>
                    <h1 className={s.pageTitle}>KPI của tôi</h1>
                    <KpiPeriodSelector
                        value={periodId}
                        onChange={setPeriodId}
                        label="Chọn kỳ xem dữ liệu"
                    />
                </div>

                {/* Live KPI Preview & Actionable Nudges */}
                {livePreview && (
                    <Card
                        variant="glass"
                        style={{ padding: '20px 24px', marginBottom: '16px' }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: 14,
                                flexWrap: 'wrap',
                                gap: 8,
                            }}
                        >
                            <h3 style={{ margin: 0, fontSize: 16 }}>
                                Dự tính KPI trực tiếp{' '}
                                {livePreview.period_name
                                    ? `— ${livePreview.period_name}`
                                    : ''}
                            </h3>
                            <span
                                style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    padding: '2px 10px',
                                    borderRadius: 999,
                                    background: '#e0f2fe',
                                    color: '#175676',
                                }}
                            >
                                Tự động tổng hợp thời gian thực
                            </span>
                        </div>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns:
                                    'repeat(auto-fit, minmax(150px, 1fr))',
                                gap: 12,
                                marginBottom:
                                    livePreview.nudges.length > 0 ? 14 : 0,
                            }}
                        >
                            <div style={statTileStyle}>
                                <div style={statLabelStyle}>
                                    Giờ dạy thực tế
                                </div>
                                <div style={statValueStyle}>
                                    {livePreview.teaching_hours}h
                                </div>
                                <div style={statSubStyle}>
                                    Chính: {livePreview.regular_hours}h · Thay:{' '}
                                    {livePreview.substitute_hours}h
                                </div>
                            </div>
                            <div style={statTileStyle}>
                                <div style={statLabelStyle}>
                                    Chuyên cần TB lớp
                                </div>
                                <div style={statValueStyle}>
                                    {livePreview.avg_attendance_rate != null
                                        ? `${livePreview.avg_attendance_rate}%`
                                        : '—'}
                                </div>
                            </div>
                            <div style={statTileStyle}>
                                <div style={statLabelStyle}>Bài chờ chấm</div>
                                <div
                                    style={{
                                        ...statValueStyle,
                                        color:
                                            livePreview.urgent_grading_count > 0
                                                ? '#d62839'
                                                : '#175676',
                                    }}
                                >
                                    {livePreview.pending_grading_count}
                                </div>
                                {livePreview.urgent_grading_count > 0 && (
                                    <div
                                        style={{
                                            ...statSubStyle,
                                            color: '#991b1b',
                                        }}
                                    >
                                        {livePreview.urgent_grading_count}{' '}
                                        sắp/quá hạn SLA
                                    </div>
                                )}
                            </div>
                            <div style={statTileStyle}>
                                <div style={statLabelStyle}>
                                    Thưởng KPI dự kiến
                                </div>
                                <div
                                    style={{
                                        ...statValueStyle,
                                        color: '#166534',
                                        fontSize: 18,
                                    }}
                                >
                                    {formatVND(
                                        livePreview.estimated_bonus_amount
                                    )}
                                </div>
                            </div>
                        </div>

                        {livePreview.nudges.length > 0 && (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                }}
                            >
                                {livePreview.nudges.map((n, i) => (
                                    <div
                                        key={i}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: 12,
                                            padding: '10px 14px',
                                            borderRadius: 10,
                                            background:
                                                n.severity === 'urgent'
                                                    ? '#fef2f2'
                                                    : n.severity === 'warning'
                                                      ? '#fefce8'
                                                      : '#f8fafc',
                                            border: `1px solid ${
                                                n.severity === 'urgent'
                                                    ? '#fecaca'
                                                    : n.severity === 'warning'
                                                      ? '#fde68a'
                                                      : '#e2e8f0'
                                            }`,
                                            fontSize: 13,
                                        }}
                                    >
                                        <div>
                                            <strong>{n.title}</strong>
                                            <div
                                                style={{
                                                    color: '#475569',
                                                    fontSize: 12.5,
                                                }}
                                            >
                                                {n.detail}
                                            </div>
                                        </div>
                                        {n.action_url && (
                                            <ButtonGhost
                                                size="sm"
                                                onClick={() =>
                                                    navigate(n.action_url!)
                                                }
                                            >
                                                Xem ngay
                                            </ButtonGhost>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                )}

                <SubstitutionRequestsBanner
                    requests={pendingIncomingRequests}
                    onAccept={(id) => acceptMutation.mutate(id)}
                    onDecline={(id) => declineMutation.mutate(id)}
                    isActionPending={
                        acceptMutation.isPending || declineMutation.isPending
                    }
                />

                {isLoading ? (
                    <div className={s.loadingState}>Đang tải dữ liệu...</div>
                ) : myKpi ? (
                    <div className={s.kpiContentGrid}>
                        <KpiBreakdownCard data={myKpi} readOnly={true} />

                        {myKpi.approval_status === 'APPROVED' && (
                            <div
                                className={s.disputeActionRow}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 12,
                                    flexWrap: 'wrap',
                                }}
                            >
                                <ButtonGhost
                                    disabled={isDisputeExpired}
                                    onClick={() => setIsDisputeOpen(true)}
                                >
                                    Gửi khiếu nại điểm KPI
                                </ButtonGhost>
                                {disputeCountdown && (
                                    <span
                                        style={{
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            color: isDisputeExpired
                                                ? '#991b1b'
                                                : '#175676',
                                        }}
                                    >
                                        {disputeCountdown}
                                    </span>
                                )}
                            </div>
                        )}

                        {/* Anonymous Center Benchmark */}
                        {benchmark && benchmark.sample_size > 0 && (
                            <Card
                                variant="outline"
                                style={{ padding: '20px 24px' }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        gap: 8,
                                        marginBottom: 14,
                                    }}
                                >
                                    <h3 style={{ margin: 0, fontSize: 16 }}>
                                        So sánh với Trung bình Trung tâm (Ẩn
                                        danh)
                                    </h3>
                                    <span
                                        style={{
                                            fontSize: 12,
                                            color: 'var(--color-text-secondary)',
                                        }}
                                    >
                                        Tổng hợp ẩn danh từ{' '}
                                        {benchmark.sample_size} nhân sự
                                    </span>
                                </div>

                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns:
                                            'repeat(auto-fit, minmax(140px, 1fr))',
                                        gap: 12,
                                        marginBottom: 16,
                                    }}
                                >
                                    <div style={statTileStyle}>
                                        <div style={statLabelStyle}>
                                            Điểm của bạn
                                        </div>
                                        <div style={statValueStyle}>
                                            {benchmark.my_score != null
                                                ? `${(benchmark.my_score * 100).toFixed(1)}%`
                                                : '—'}
                                        </div>
                                    </div>
                                    <div style={statTileStyle}>
                                        <div style={statLabelStyle}>
                                            TB toàn trung tâm
                                        </div>
                                        <div style={statValueStyle}>
                                            {benchmark.center_avg_score != null
                                                ? `${(benchmark.center_avg_score * 100).toFixed(1)}%`
                                                : '—'}
                                        </div>
                                    </div>
                                    <div style={statTileStyle}>
                                        <div style={statLabelStyle}>
                                            Trung vị trung tâm
                                        </div>
                                        <div style={statValueStyle}>
                                            {benchmark.center_median_score !=
                                            null
                                                ? `${(benchmark.center_median_score * 100).toFixed(1)}%`
                                                : '—'}
                                        </div>
                                    </div>
                                    <div style={statTileStyle}>
                                        <div style={statLabelStyle}>
                                            Phân vị của bạn
                                        </div>
                                        <div
                                            style={{
                                                ...statValueStyle,
                                                color: '#166534',
                                            }}
                                        >
                                            {benchmark.my_percentile != null
                                                ? `Top ${(100 - benchmark.my_percentile + 0.1).toFixed(0)}%`
                                                : '—'}
                                        </div>
                                    </div>
                                </div>

                                {chartData.length > 0 && (
                                    <div style={{ width: '100%', height: 240 }}>
                                        <ResponsiveContainer>
                                            <BarChart data={chartData}>
                                                <CartesianGrid strokeDasharray="3 3" />
                                                <XAxis dataKey="code" />
                                                <YAxis unit="%" />
                                                <Tooltip />
                                                <Legend />
                                                <Bar
                                                    dataKey="ban"
                                                    name="Bạn"
                                                    fill="#175676"
                                                    radius={[4, 4, 0, 0]}
                                                />
                                                <Bar
                                                    dataKey="trungBinh"
                                                    name="TB Trung tâm"
                                                    fill="#4ba3c3"
                                                    radius={[4, 4, 0, 0]}
                                                />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </Card>
                        )}

                        <KpiHistoryChart
                            history={historyData || []}
                            isLoading={isHistoryLoading}
                            error={historyError}
                        />
                    </div>
                ) : (
                    <EmptyState
                        title="Không có dữ liệu"
                        description={
                            periodId
                                ? 'Hệ thống chưa ghi nhận điểm KPI của bạn trong kỳ này.'
                                : 'Vui lòng chọn kỳ đánh giá.'
                        }
                    />
                )}

                <KpiDisputesTable disputes={disputesData?.data || []} />
            </main>

            <KpiDisputeModal
                isOpen={isDisputeOpen}
                onClose={() => setIsDisputeOpen(false)}
                myKpi={myKpi}
                onSubmit={handleDisputeSubmit}
                isSubmitting={disputeMutation.isPending}
            />
        </div>
    )
}

const statTileStyle: React.CSSProperties = {
    background: 'var(--color-surface-raised, #f8fafc)',
    border: '1px solid var(--color-border-soft, #e2e8f0)',
    borderRadius: 10,
    padding: '12px 14px',
}

const statLabelStyle: React.CSSProperties = {
    fontSize: 12,
    color: 'var(--color-text-secondary, #64748b)',
    marginBottom: 4,
}

const statValueStyle: React.CSSProperties = {
    fontSize: 22,
    fontWeight: 700,
    color: 'var(--color-brand-primary, #175676)',
}

const statSubStyle: React.CSSProperties = {
    fontSize: 11.5,
    color: 'var(--color-text-secondary, #64748b)',
    marginTop: 2,
}
