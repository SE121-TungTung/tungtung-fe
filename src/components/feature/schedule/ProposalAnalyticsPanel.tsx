import { useMemo } from 'react'
import {
    ResponsiveContainer,
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts'
import InfoHint from '@/components/common/tooltip/InfoHint'
import { formatSolverStatus } from './scheduleColors'
import type { GARunDetailResponse } from '@/types/ga-schedule.types'
import s from './ProposalAnalyticsPanel.module.css'

interface ChartTooltipPayloadItem {
    value?: number | string
    name?: string
}

interface ChartGlassTooltipProps {
    active?: boolean
    label?: string | number
    payload?: ChartTooltipPayloadItem[]
    valueLabel: string
    formatLabel?: (label: string | number | undefined) => string
}

function ChartGlassTooltip({
    active,
    label,
    payload,
    valueLabel,
    formatLabel,
}: ChartGlassTooltipProps) {
    if (!active || !payload || payload.length === 0) return null
    const rawVal = payload[0]?.value
    const displayVal =
        typeof rawVal === 'number'
            ? rawVal.toFixed(2)
            : Number.isNaN(Number(rawVal))
              ? String(rawVal ?? '—')
              : Number(rawVal).toFixed(2)
    const displayLabel = formatLabel ? formatLabel(label) : String(label ?? '')

    return (
        <div className={s.chartTooltip}>
            {displayLabel && (
                <div className={s.chartTooltipLabel}>{displayLabel}</div>
            )}
            <div className={s.chartTooltipRow}>
                <span className={s.chartTooltipKey}>{valueLabel}</span>
                <strong className={s.chartTooltipVal}>{displayVal}</strong>
            </div>
        </div>
    )
}

interface ProposalAnalyticsPanelProps {
    runDetail: GARunDetailResponse
}

const PENALTY_LABELS: Record<string, string> = {
    p_consec: 'Dạy nhiều ca liên tiếp',
    p_gap: 'Khoảng trống giữa các ca',
    p_spread: 'Phân tán lịch trong tuần',
    p_compact: 'Độ gọn lịch học',
    p_pref: 'Khác giờ mong muốn',
    p_cap: 'Lãng phí chỗ ngồi phòng',
    p_stab: 'Thay đổi so với lịch cũ',
    p_load: 'Chênh lệch giờ dạy GV',
}

function fmtPct(val?: number | null): string {
    if (val === null || val === undefined || Number.isNaN(val)) return '—'
    return `${(val * 100).toFixed(1)}%`
}

function fmtNum(val?: number | null, digits = 2): string {
    if (val === null || val === undefined || Number.isNaN(val)) return '—'
    return val.toFixed(digits)
}

export default function ProposalAnalyticsPanel({
    runDetail,
}: ProposalAnalyticsPanelProps) {
    const traceData = useMemo(() => {
        const raw = runDetail.convergence_trace ?? []
        return raw.map((pt) => ({
            t: Number(pt.t ?? 0),
            z: Number(pt.z ?? 0),
            hard: Number(pt.hard ?? 0),
            source: pt.source ?? runDetail.algorithm_type ?? '',
        }))
    }, [runDetail.convergence_trace, runDetail.algorithm_type])

    const penaltyData = useMemo(() => {
        const pb = runDetail.penalty_breakdown
        if (!pb) return []
        return Object.keys(PENALTY_LABELS)
            .filter((k) => k in pb)
            .map((key) => ({
                key,
                label: PENALTY_LABELS[key],
                value: Number(pb[key] ?? 0),
            }))
    }, [runDetail.penalty_breakdown])

    const rm = runDetail.room_metrics
    const tel = runDetail.solver_telemetry

    return (
        <div className={s.container}>
            {/* Plain-Vietnamese KPI Cards with InfoHint */}
            <div className={s.kpiRow}>
                <div className={s.kpiCard}>
                    <span className={s.kpiLabelRow}>
                        <span className={s.kpiLabel}>
                            Tổng giờ phòng mở cửa
                        </span>
                        <InfoHint text="Tổng quỹ thời gian (tính theo phút) của tất cả phòng học khả dụng trong kỳ xếp lịch (mã kỹ thuật: A_room)." />
                    </span>
                    <span className={s.kpiValue}>
                        {rm
                            ? `${Math.round(rm.a_room).toLocaleString('vi-VN')} p`
                            : '—'}
                    </span>
                    <span className={s.kpiSub}>
                        Tổng thời lượng phòng khả dụng
                    </span>
                </div>

                <div className={s.kpiCard}>
                    <span className={s.kpiLabelRow}>
                        <span className={s.kpiLabel}>Tỷ lệ sử dụng phòng</span>
                        <InfoHint text="Phần trăm thời gian phòng học thực sự có lớp. Tỷ lệ càng cao nghĩa là khai thác phòng càng hiệu quả (mã kỹ thuật: U_room)." />
                    </span>
                    <span className={s.kpiValue}>{fmtPct(rm?.u_room)}</span>
                    <span className={s.kpiSub}>
                        Hiệu quả khai thác phòng học
                    </span>
                </div>

                <div className={s.kpiCard}>
                    <span className={s.kpiLabelRow}>
                        <span className={s.kpiLabel}>
                            Khoảng trống khó tận dụng
                        </span>
                        <InfoHint text="Tỷ lệ khoảng thời gian trống quá ngắn (nhỏ hơn 1 buổi học), khó xếp thêm lớp mới vào. Càng thấp càng tốt (mã kỹ thuật: F_room)." />
                    </span>
                    <span className={s.kpiValue}>{fmtPct(rm?.f_room)}</span>
                    <span className={s.kpiSub}>
                        Càng thấp càng dễ xếp thêm lớp
                    </span>
                </div>

                <div className={s.kpiCard}>
                    <span className={s.kpiLabelRow}>
                        <span className={s.kpiLabel}>Độ sát nghiệm tối ưu</span>
                        <InfoHint text="Khoảng cách giữa lịch hiện tại và lịch lý tưởng nhất có thể chứng minh được. 0% nghĩa là đã đạt tối ưu tuyệt đối (Optimality Gap)." />
                    </span>
                    <span className={s.kpiValue}>
                        {runDetail.optimality_gap != null
                            ? `${(runDetail.optimality_gap * 100).toFixed(2)}%`
                            : '—'}
                    </span>
                    <span className={s.kpiSub}>
                        {formatSolverStatus(
                            runDetail.solver_status ?? runDetail.status
                        )}
                    </span>
                </div>
            </div>

            {/* Charts */}
            <div className={s.chartsGrid}>
                <div className={s.chartCard}>
                    <div className={s.chartHeader}>
                        <span className={s.kpiLabelRow}>
                            <h4 className={s.chartTitle}>
                                Tiến trình cải thiện chất lượng lịch
                            </h4>
                            <InfoHint text="Cho biết điểm phạt giảm dần như thế nào theo thời gian chạy. Đường đi xuống nhanh nghĩa là bộ giải tìm ra lịch tốt sớm (Anytime Convergence Trace)." />
                        </span>
                        <span className={s.chartSub}>
                            Điểm càng thấp càng tốt
                        </span>
                    </div>
                    {traceData.length > 0 ? (
                        <>
                            <div className={s.chartBox}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={traceData}>
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            stroke="var(--glass-panel-ring)"
                                        />
                                        <XAxis
                                            dataKey="t"
                                            tickFormatter={(v) =>
                                                `${Number(v).toFixed(1)}s`
                                            }
                                            tick={{
                                                fontSize: 11,
                                                fontFamily:
                                                    'var(--primitive-font-sans)',
                                                fill: 'var(--color-text-muted)',
                                            }}
                                        />
                                        <YAxis
                                            tick={{
                                                fontSize: 11,
                                                fontFamily:
                                                    'var(--primitive-font-sans)',
                                                fill: 'var(--color-text-muted)',
                                            }}
                                        />
                                        <Tooltip
                                            wrapperStyle={{
                                                outline: 'none',
                                                zIndex: 50,
                                            }}
                                            cursor={{
                                                stroke: 'var(--color-brand-accent)',
                                                strokeDasharray: '3 3',
                                            }}
                                            content={
                                                <ChartGlassTooltip
                                                    valueLabel="Tổng điểm phạt"
                                                    formatLabel={(label) =>
                                                        `Thời điểm: ${fmtNum(Number(label), 2)}s`
                                                    }
                                                />
                                            }
                                        />
                                        <Line
                                            type="monotone"
                                            dataKey="z"
                                            stroke="var(--color-brand-primary)"
                                            strokeWidth={2}
                                            dot={{
                                                r: 3,
                                                fill: 'var(--color-brand-accent)',
                                            }}
                                            isAnimationActive={false}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                            <details className={s.a11yDetails}>
                                <summary>
                                    Xem bảng số liệu ({traceData.length} mốc)
                                </summary>
                                <table className={s.miniTable}>
                                    <thead>
                                        <tr>
                                            <th>Thời gian (s)</th>
                                            <th>Điểm phạt (Z)</th>
                                            <th>Xung đột</th>
                                            <th>Pha giải</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {traceData.map((pt, idx) => (
                                            <tr key={idx}>
                                                <td>{fmtNum(pt.t, 2)}</td>
                                                <td>{fmtNum(pt.z, 2)}</td>
                                                <td>{pt.hard}</td>
                                                <td>{pt.source}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </details>
                        </>
                    ) : (
                        <div className={s.emptyBox}>
                            Lần chạy này chưa ghi nhận tiến trình cải thiện.
                        </div>
                    )}
                </div>

                <div className={s.chartCard}>
                    <div className={s.chartHeader}>
                        <span className={s.kpiLabelRow}>
                            <h4 className={s.chartTitle}>
                                Điểm cần cải thiện theo từng tiêu chí
                            </h4>
                            <InfoHint text="Cho biết lịch này còn điểm trừ ở khâu nào (ví dụ: dạy liên tiếp, lệch giờ ưa thích, hay chưa tối ưu sức chứa phòng). Thanh càng ngắn càng tốt." />
                        </span>
                        <span className={s.chartSub}>
                            Thanh ngắn hơn là tốt
                        </span>
                    </div>
                    {penaltyData.length > 0 ? (
                        <>
                            <div className={s.chartBox}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={penaltyData}
                                        layout="vertical"
                                        margin={{ left: 12, right: 16 }}
                                    >
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            stroke="var(--glass-panel-ring)"
                                        />
                                        <XAxis
                                            type="number"
                                            tick={{
                                                fontSize: 11,
                                                fontFamily:
                                                    'var(--primitive-font-sans)',
                                                fill: 'var(--color-text-muted)',
                                            }}
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="label"
                                            width={165}
                                            tick={{
                                                fontSize: 11,
                                                fontFamily:
                                                    'var(--primitive-font-sans)',
                                                fill: 'var(--color-text-secondary)',
                                            }}
                                        />
                                        <Tooltip
                                            wrapperStyle={{
                                                outline: 'none',
                                                zIndex: 50,
                                            }}
                                            cursor={{
                                                fill: 'rgba(75, 163, 195, 0.12)',
                                            }}
                                            content={
                                                <ChartGlassTooltip valueLabel="Điểm trừ" />
                                            }
                                        />
                                        <Bar
                                            dataKey="value"
                                            fill="var(--color-brand-accent)"
                                            radius={[0, 6, 6, 0]}
                                            isAnimationActive={false}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <details className={s.a11yDetails}>
                                <summary>Xem bảng phân rã chi tiết</summary>
                                <table className={s.miniTable}>
                                    <thead>
                                        <tr>
                                            <th>Tiêu chí</th>
                                            <th>Điểm trừ</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {penaltyData.map((row) => (
                                            <tr key={row.key}>
                                                <td>{row.label}</td>
                                                <td>{fmtNum(row.value, 4)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </details>
                        </>
                    ) : (
                        <div className={s.emptyBox}>
                            Chưa có dữ liệu phân rã tiêu chí cho lần chạy này.
                        </div>
                    )}
                </div>
            </div>

            {/* Technical telemetry tucked neatly in collapsible panel */}
            <details className={s.techCollapsible}>
                <summary>
                    <span>Chi tiết kỹ thuật bộ giải (dành cho nghiên cứu)</span>
                </summary>
                <div className={s.diagStrip}>
                    <span className={s.diagChip}>
                        Nghiệm hợp lệ đầu tiên:{' '}
                        <strong>
                            {runDetail.time_to_first_feasible != null
                                ? `${fmtNum(runDetail.time_to_first_feasible)}s`
                                : '—'}
                        </strong>
                        <InfoHint text="Thời gian từ lúc bắt đầu chạy đến khi tìm ra lịch hợp lệ đầu tiên không vi phạm ràng buộc cứng." />
                    </span>
                    <span className={s.diagChip}>
                        Số lần gọi CP-SAT:{' '}
                        <strong>{runDetail.cpsat_call_count ?? '—'}</strong>
                        <InfoHint text="Với Hybrid Selective, đây là số vòng tinh chỉnh chọn lọc bằng CP-SAT." />
                    </span>
                    {tel?.n_bool_vars != null && (
                        <span className={s.diagChip}>
                            Biến nhị phân (Bool):{' '}
                            <strong>{tel.n_bool_vars}</strong>
                        </span>
                    )}
                    {tel?.n_intervals != null && (
                        <span className={s.diagChip}>
                            Biến khoảng (Intervals):{' '}
                            <strong>{tel.n_intervals}</strong>
                        </span>
                    )}
                    {tel?.hint_used != null && (
                        <span className={s.diagChip}>
                            Khởi tạo Warm-start:{' '}
                            <strong>{tel.hint_used ? 'Có' : 'Không'}</strong>
                            <InfoHint text="Sử dụng lời giải tốt từ GA làm gợi ý ban đầu cho CP-SAT." />
                        </span>
                    )}
                    {tel?.ga_stop_reason && (
                        <span className={s.diagChip}>
                            Lý do dừng GA: <strong>{tel.ga_stop_reason}</strong>
                        </span>
                    )}
                </div>
            </details>
        </div>
    )
}
