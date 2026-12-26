import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Card from '@/components/common/card/Card'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import Skeleton from '@/components/effect/Skeleton'
import { testApi } from '@/lib/test'
import type {
    CalibrationCriterionMetric,
    CalibrationRecordItem,
} from '@/types/test.types'
import s from './AiTeacherCalibrationPanel.module.css'

interface AiTeacherCalibrationPanelProps {
    mode: 'light' | 'dark'
}

type SkillFilter = 'all' | 'writing' | 'speaking'

function fmt(val: number | null | undefined, digits = 2): string {
    if (val === null || val === undefined || Number.isNaN(val)) return '—'
    return val.toFixed(digits)
}

function fmtSigned(val: number | null | undefined, digits = 2): string {
    if (val === null || val === undefined || Number.isNaN(val)) return '—'
    return `${val > 0 ? '+' : ''}${val.toFixed(digits)}`
}

function fmtPct(val: number | null | undefined): string {
    if (val === null || val === undefined || Number.isNaN(val)) return '—'
    return `${val.toFixed(1)}%`
}

function exportCalibrationCsv(records: CalibrationRecordItem[]) {
    const header = [
        'attempt_id',
        'test_title',
        'student_name',
        'skill',
        'question_type',
        'ai_band',
        'teacher_band',
        'delta_ai_minus_teacher',
        'ai_rubric_json',
        'teacher_rubric_json',
        'graded_at',
    ]
    const escape = (v: unknown) => {
        const str = String(v ?? '')
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`
        }
        return str
    }
    const rows = records.map((r) => [
        r.attempt_id,
        r.test_title,
        r.student_name,
        r.skill,
        r.question_type,
        r.ai_band.toFixed(1),
        r.teacher_band.toFixed(1),
        r.delta.toFixed(1),
        JSON.stringify(r.ai_rubric ?? {}),
        JSON.stringify(r.teacher_rubric ?? {}),
        r.graded_at ?? '',
    ])
    const csv =
        '\uFEFF' +
        [header, ...rows].map((row) => row.map(escape).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ai-vs-teacher-calibration-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
}

function ScatterPlotSvg({ records }: { records: CalibrationRecordItem[] }) {
    const size = 280
    const pad = 34
    const plot = size - pad * 2
    const toX = (band: number) => pad + (band / 9) * plot
    const toY = (band: number) => pad + plot - (band / 9) * plot
    const ticks = [0, 3, 4.5, 6, 7.5, 9]

    // Group overlapping points so bubble radius reflects density
    const grouped = useMemo(() => {
        const map = new Map<
            string,
            { ai: number; teacher: number; count: number; maxAbs: number }
        >()
        records.forEach((r) => {
            const key = `${r.ai_band}:${r.teacher_band}`
            const existing = map.get(key)
            if (existing) {
                existing.count += 1
            } else {
                map.set(key, {
                    ai: r.ai_band,
                    teacher: r.teacher_band,
                    count: 1,
                    maxAbs: Math.abs(r.delta),
                })
            }
        })
        return Array.from(map.values())
    }, [records])

    const corridorPoints = [
        `${toX(0)},${toY(0.5)}`,
        `${toX(8.5)},${toY(9)}`,
        `${toX(9)},${toY(9)}`,
        `${toX(9)},${toY(8.5)}`,
        `${toX(0.5)},${toY(0)}`,
        `${toX(0)},${toY(0)}`,
    ].join(' ')

    return (
        <svg
            viewBox={`0 0 ${size} ${size}`}
            className={s.scatterSvg}
            role="img"
            aria-label="Biểu đồ phân tán đối chiếu điểm AI và Giáo viên"
        >
            {/* Grid lines */}
            {ticks.map((t) => (
                <g key={t}>
                    <line
                        x1={toX(t)}
                        y1={pad}
                        x2={toX(t)}
                        y2={pad + plot}
                        className={s.gridLine}
                    />
                    <line
                        x1={pad}
                        y1={toY(t)}
                        x2={pad + plot}
                        y2={toY(t)}
                        className={s.gridLine}
                    />
                    <text
                        x={toX(t)}
                        y={pad + plot + 14}
                        textAnchor="middle"
                        className={s.axisTick}
                    >
                        {t}
                    </text>
                    <text
                        x={pad - 8}
                        y={toY(t) + 3}
                        textAnchor="end"
                        className={s.axisTick}
                    >
                        {t}
                    </text>
                </g>
            ))}

            {/* ±0.5 Band tolerance corridor */}
            <polygon points={corridorPoints} className={s.corridorBand} />

            {/* y = x ideal identity line */}
            <line
                x1={toX(0)}
                y1={toY(0)}
                x2={toX(9)}
                y2={toY(9)}
                className={s.identityLine}
            />

            {/* Data bubbles */}
            {grouped.map((g) => {
                const isWithinHalf = g.maxAbs <= 0.5 + 1e-6
                const r = Math.min(11, 3.5 + Math.sqrt(g.count) * 1.8)
                return (
                    <circle
                        key={`${g.ai}-${g.teacher}`}
                        cx={toX(g.ai)}
                        cy={toY(g.teacher)}
                        r={r}
                        className={isWithinHalf ? s.dotWithin : s.dotOutlier}
                    >
                        <title>{`AI: ${g.ai.toFixed(1)} · GV: ${g.teacher.toFixed(1)} (${g.count} bài)`}</title>
                    </circle>
                )
            })}

            <text
                x={pad + plot / 2}
                y={size - 4}
                textAnchor="middle"
                className={s.axisLabel}
            >
                AI Band Score
            </text>
            <text
                x={12}
                y={pad + plot / 2}
                textAnchor="middle"
                transform={`rotate(-90 12 ${pad + plot / 2})`}
                className={s.axisLabel}
            >
                Teacher Band Score
            </text>
        </svg>
    )
}

export default function AiTeacherCalibrationPanel({
    mode,
}: AiTeacherCalibrationPanelProps) {
    const navigate = useNavigate()
    const [skill, setSkill] = useState<SkillFilter>('all')

    const { data, isLoading, isError, error, refetch } = useQuery({
        queryKey: ['ai-teacher-calibration', skill],
        queryFn: () =>
            testApi.getAiTeacherCalibration(
                skill === 'all' ? undefined : { skill }
            ),
    })

    const overall = data?.overall
    const records = data?.records ?? []
    const outliers = data?.outliers ?? []
    const deltaDist = data?.delta_distribution ?? []
    const maxBucketCount = Math.max(1, ...deltaDist.map((d) => d.count))

    const criterionRows: {
        group: string
        rows: CalibrationCriterionMetric[]
    }[] = useMemo(() => {
        if (!data) return []
        const out: {
            group: string
            rows: CalibrationCriterionMetric[]
        }[] = []
        if (skill === 'all' || skill === 'writing') {
            out.push({
                group: 'Writing (4 tiêu chí)',
                rows: data.by_criterion.writing,
            })
        }
        if (skill === 'all' || skill === 'speaking') {
            out.push({
                group: 'Speaking (4 tiêu chí)',
                rows: data.by_criterion.speaking,
            })
        }
        return out
    }, [data, skill])

    if (isLoading) {
        return (
            <Card variant="glass" mode={mode} className={s.panelCard}>
                <Skeleton height={24} width={280} />
                <div className={s.skeletonGrid}>
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <Skeleton key={i} height={84} />
                    ))}
                </div>
            </Card>
        )
    }

    if (isError) {
        return (
            <Card variant="glass" mode={mode} className={s.panelCard}>
                <div className={s.emptyState}>
                    <p>
                        {error instanceof Error
                            ? error.message
                            : 'Không thể tải dữ liệu đối chiếu AI vs. Giáo viên.'}
                    </p>
                    <ButtonGhost size="sm" onClick={() => void refetch()}>
                        Thử tải lại
                    </ButtonGhost>
                </div>
            </Card>
        )
    }

    return (
        <div className={s.wrapper}>
            <Card variant="glass" mode={mode} className={s.panelCard}>
                <div className={s.toolbar}>
                    <div className={s.skillTabs} role="tablist">
                        {(
                            [
                                ['all', 'Tất cả kỹ năng'],
                                ['writing', 'Writing'],
                                ['speaking', 'Speaking'],
                            ] as [SkillFilter, string][]
                        ).map(([val, label]) => (
                            <button
                                key={val}
                                type="button"
                                role="tab"
                                aria-selected={skill === val}
                                className={`${s.skillBtn} ${skill === val ? s.skillBtnActive : ''}`}
                                onClick={() => setSkill(val)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <ButtonPrimary
                        size="sm"
                        variant="outline"
                        disabled={records.length === 0}
                        onClick={() => exportCalibrationCsv(records)}
                    >
                        Xuất CSV thực nghiệm
                    </ButtonPrimary>
                </div>

                {/* 6 KPI Summary Cards */}
                <div className={s.kpiGrid}>
                    <div className={s.kpiBox}>
                        <span className={s.kpiLabel}>Số mẫu đối chiếu (N)</span>
                        <span className={s.kpiValue}>
                            {overall?.sample_count ?? 0}
                        </span>
                    </div>
                    <div className={s.kpiBox}>
                        <span className={s.kpiLabel}>MAE (Band)</span>
                        <span className={s.kpiValue}>
                            {fmt(overall?.mae, 3)}
                        </span>
                    </div>
                    <div className={s.kpiBox}>
                        <span className={s.kpiLabel}>RMSE (Band)</span>
                        <span className={s.kpiValue}>
                            {fmt(overall?.rmse, 3)}
                        </span>
                    </div>
                    <div className={s.kpiBox}>
                        <span className={s.kpiLabel}>
                            Đồng thuận trong ±0.5 Band
                        </span>
                        <span className={`${s.kpiValue} ${s.kpiPrimary}`}>
                            {fmtPct(overall?.within_half_band_rate)}
                        </span>
                    </div>
                    <div className={s.kpiBox}>
                        <span className={s.kpiLabel}>Weighted Kappa (QWK)</span>
                        <span className={`${s.kpiValue} ${s.kpiPrimary}`}>
                            {fmt(overall?.qwk, 3)}
                        </span>
                    </div>
                    <div className={s.kpiBox}>
                        <span className={s.kpiLabel}>
                            Bias (AI − Giáo viên)
                        </span>
                        <span className={s.kpiValue}>
                            {fmtSigned(overall?.mean_signed_bias, 3)}
                        </span>
                    </div>
                </div>
            </Card>

            {(overall?.sample_count ?? 0) === 0 ? (
                <Card variant="glass" mode={mode} className={s.panelCard}>
                    <div className={s.emptyState}>
                        <h3 className={s.sectionTitle}>
                            Chưa có dữ liệu đối chiếu song song
                        </h3>
                        <p className={s.mutedText}>
                            Khi giáo viên chấm các bài Writing/Speaking đã có
                            điểm gợi ý từ AI, hệ thống sẽ tự động tổng hợp MAE,
                            RMSE, QWK, biểu đồ phân tán và danh sách bài lệch
                            điểm lớn tại đây để phục vụ đánh giá hệ thống.
                        </p>
                    </div>
                </Card>
            ) : (
                <>
                    {/* Scatter Plot + Delta Histogram */}
                    <div className={s.chartsGrid}>
                        <Card
                            variant="glass"
                            mode={mode}
                            className={s.panelCard}
                        >
                            <h2 className={s.sectionTitle}>
                                Tương quan AI Band vs. Teacher Band
                            </h2>
                            <p className={s.mutedText}>
                                Pearson r = {fmt(overall?.pearson_r, 3)} · Vùng
                                mờ thể hiện biên độ ±0.5 Band chuẩn IELTS
                            </p>
                            <div className={s.scatterWrap}>
                                <ScatterPlotSvg records={records} />
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={mode}
                            className={s.panelCard}
                        >
                            <h2 className={s.sectionTitle}>
                                Phân bố độ lệch (AI − Giáo viên)
                            </h2>
                            <p className={s.mutedText}>
                                Exact (0.0):{' '}
                                {fmtPct(overall?.exact_agreement_rate)} · Trong
                                ±1.0: {fmtPct(overall?.within_one_band_rate)}
                            </p>
                            <div className={s.histogram}>
                                {deltaDist.map((b) => {
                                    const pct = Math.round(
                                        (b.count / maxBucketCount) * 100
                                    )
                                    const isOk =
                                        b.bucket === '-0.5' ||
                                        b.bucket === '0.0' ||
                                        b.bucket === '+0.5'
                                    return (
                                        <div
                                            key={b.bucket}
                                            className={s.histRow}
                                        >
                                            <span className={s.histLabel}>
                                                {b.bucket}
                                            </span>
                                            <div className={s.histTrack}>
                                                <div
                                                    className={`${s.histFill} ${isOk ? s.histOk : s.histWarn}`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                            <span className={s.histCount}>
                                                {b.count}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                        </Card>
                    </div>

                    {/* Per-Criterion Breakdown Table */}
                    <Card variant="glass" mode={mode} className={s.panelCard}>
                        <h2 className={s.sectionTitle}>
                            Phân tích độ lệch theo từng tiêu chí Rubric
                        </h2>
                        {criterionRows.map((section) => (
                            <div key={section.group} className={s.tableGroup}>
                                <h3 className={s.groupHeading}>
                                    {section.group}
                                </h3>
                                <div className={s.tableScroll}>
                                    <table className={s.table}>
                                        <thead>
                                            <tr>
                                                <th>Tiêu chí</th>
                                                <th>N</th>
                                                <th>AI TB</th>
                                                <th>GV TB</th>
                                                <th>MAE</th>
                                                <th>Bias (AI−GV)</th>
                                                <th>±0.5 Band</th>
                                                <th>QWK</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {section.rows.map((r) => (
                                                <tr key={r.criterion_key}>
                                                    <td
                                                        className={s.cellStrong}
                                                    >
                                                        {r.label}
                                                    </td>
                                                    <td>{r.sample_count}</td>
                                                    <td>{fmt(r.ai_mean, 2)}</td>
                                                    <td>
                                                        {fmt(r.teacher_mean, 2)}
                                                    </td>
                                                    <td>{fmt(r.mae, 3)}</td>
                                                    <td>
                                                        {fmtSigned(
                                                            r.mean_signed_bias,
                                                            3
                                                        )}
                                                    </td>
                                                    <td>
                                                        {fmtPct(
                                                            r.within_half_band_rate
                                                        )}
                                                    </td>
                                                    <td>{fmt(r.qwk, 3)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ))}
                    </Card>

                    {/* Outliers Table */}
                    {outliers.length > 0 && (
                        <Card
                            variant="glass"
                            mode={mode}
                            className={s.panelCard}
                        >
                            <h2 className={s.sectionTitle}>
                                Các bài có độ lệch lớn (|AI − GV| ≥ 1.0 Band)
                            </h2>
                            <div className={s.tableScroll}>
                                <table className={s.table}>
                                    <thead>
                                        <tr>
                                            <th>Đề thi</th>
                                            <th>Học viên</th>
                                            <th>Kỹ năng</th>
                                            <th>AI Band</th>
                                            <th>GV Band</th>
                                            <th>Độ lệch</th>
                                            <th />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {outliers.map((o) => (
                                            <tr
                                                key={`${o.attempt_id}-${o.question_id}`}
                                            >
                                                <td className={s.cellStrong}>
                                                    {o.test_title}
                                                </td>
                                                <td>{o.student_name}</td>
                                                <td className={s.skillCap}>
                                                    {o.skill}
                                                </td>
                                                <td>{o.ai_band.toFixed(1)}</td>
                                                <td>
                                                    {o.teacher_band.toFixed(1)}
                                                </td>
                                                <td className={s.outlierDelta}>
                                                    {fmtSigned(o.delta, 1)}
                                                </td>
                                                <td>
                                                    <ButtonGhost
                                                        size="sm"
                                                        onClick={() =>
                                                            navigate(
                                                                `/teacher/grading/${o.test_id}/attempts/${o.attempt_id}`
                                                            )
                                                        }
                                                    >
                                                        Xem bài
                                                    </ButtonGhost>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    )}
                </>
            )}
        </div>
    )
}
