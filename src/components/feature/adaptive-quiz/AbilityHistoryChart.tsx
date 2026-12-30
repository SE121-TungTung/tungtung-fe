import React, { useMemo } from 'react'
import {
    ResponsiveContainer,
    ComposedChart,
    LineChart,
    Line,
    Area,
    Scatter,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ReferenceLine,
} from 'recharts'
import {
    transformAbilityHistory,
    type AbilityChartPoint,
    type AbilityPointInput,
} from '@/utils/irt'
import styles from './AbilityHistoryChart.module.css'

export interface AbilityHistoryChartProps {
    history: AbilityPointInput[]
    targetSE?: number
}

export const AbilityHistoryChart: React.FC<AbilityHistoryChartProps> = ({
    history,
    targetSE = 0.3,
}) => {
    const data: AbilityChartPoint[] = useMemo(
        () => transformAbilityHistory(history),
        [history]
    )

    const hasDifficultyPoints = data.some((p) => p.itemB !== null)

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem',
            }}
        >
            {/* Chart 1: Ability convergence θ̂ ± SE + item difficulty b */}
            <div className={styles.chartWrapper}>
                <div className={styles.chartHeader}>
                    <h3 className={styles.chartTitle}>
                        Đường Hội Tụ Năng Lực (θ̂) &amp; Độ Khó Câu Hỏi (b)
                    </h3>
                    <div className={styles.chartLegend}>
                        <div className={styles.legendItem}>
                            <div
                                className={styles.legendIndicator}
                                style={{
                                    background:
                                        'var(--chart-primary-stroke, #175676)',
                                }}
                            />
                            <span>Năng lực θ̂</span>
                        </div>
                        <div className={styles.legendItem}>
                            <div
                                className={styles.legendIndicator}
                                style={{
                                    background: 'rgba(23, 86, 118, 0.16)',
                                    border: '1px dashed rgba(23, 86, 118, 0.45)',
                                }}
                            />
                            <span>Khoảng ±SE</span>
                        </div>
                        {hasDifficultyPoints && (
                            <>
                                <div className={styles.legendItem}>
                                    <div
                                        className={styles.legendIndicator}
                                        style={{
                                            background: '#16a34a',
                                            borderRadius: '999px',
                                        }}
                                    />
                                    <span>Độ khó b (Đúng)</span>
                                </div>
                                <div className={styles.legendItem}>
                                    <div
                                        className={styles.legendIndicator}
                                        style={{
                                            background: '#d62839',
                                            borderRadius: '999px',
                                        }}
                                    />
                                    <span>Độ khó b (Sai)</span>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                            data={data}
                            margin={{ top: 12, right: 20, left: 4, bottom: 8 }}
                        >
                            <CartesianGrid
                                vertical={false}
                                strokeDasharray="3 3"
                                stroke="var(--chart-grid-stroke, rgba(23, 86, 118, 0.14))"
                            />
                            <XAxis
                                dataKey="itemLabel"
                                axisLine={false}
                                tickLine={false}
                                tickMargin={10}
                                tick={{
                                    fontSize: 12,
                                    fill: 'var(--color-text-secondary, #64748b)',
                                }}
                            />
                            <YAxis
                                domain={[-3.5, 3.5]}
                                ticks={[-3, -1.5, 0, 1.5, 3]}
                                allowDataOverflow={true}
                                axisLine={false}
                                tickLine={false}
                                width={44}
                                tickFormatter={(val: number) =>
                                    val > 0
                                        ? `+${val.toFixed(1)}`
                                        : val.toFixed(1)
                                }
                                tick={{
                                    fontSize: 12,
                                    fill: 'var(--color-text-secondary, #64748b)',
                                }}
                            />
                            <ReferenceLine
                                y={0}
                                stroke="var(--color-border-medium, #cbd5e1)"
                                strokeDasharray="4 4"
                            />
                            <Tooltip
                                content={({ active, payload }) => {
                                    if (!active || !payload || !payload.length)
                                        return null
                                    const point = payload[0]
                                        .payload as AbilityChartPoint
                                    return (
                                        <div
                                            style={{
                                                background:
                                                    'var(--surface-elevated, #ffffff)',
                                                border: '1px solid var(--glass-panel-border, #e2e8f0)',
                                                borderRadius: 10,
                                                padding: '0.75rem 0.875rem',
                                                boxShadow:
                                                    'var(--surface-elevated-shadow)',
                                                fontSize: 12,
                                            }}
                                        >
                                            <p
                                                style={{
                                                    margin: '0 0 6px 0',
                                                    fontWeight: 600,
                                                    color: 'var(--color-text-primary, #0f172a)',
                                                }}
                                            >
                                                Câu #{point.itemIndex}
                                                {point.skillArea && (
                                                    <span
                                                        style={{
                                                            marginLeft: 6,
                                                            color: '#64748b',
                                                            textTransform:
                                                                'capitalize',
                                                        }}
                                                    >
                                                        · {point.skillArea}
                                                    </span>
                                                )}
                                                {point.isCorrect !==
                                                    undefined && (
                                                    <span
                                                        style={{
                                                            marginLeft: 8,
                                                            color: point.isCorrect
                                                                ? '#16a34a'
                                                                : '#d62839',
                                                        }}
                                                    >
                                                        (
                                                        {point.isCorrect
                                                            ? 'Đúng'
                                                            : 'Sai'}
                                                        )
                                                    </span>
                                                )}
                                            </p>
                                            <p
                                                style={{
                                                    margin: '0 0 3px 0',
                                                    color: 'var(--color-brand-primary, #175676)',
                                                    fontVariantNumeric:
                                                        'tabular-nums',
                                                }}
                                            >
                                                Năng lực θ̂:{' '}
                                                <strong>
                                                    {point.theta >= 0
                                                        ? `+${point.theta.toFixed(2)}`
                                                        : point.theta.toFixed(
                                                              2
                                                          )}
                                                </strong>
                                            </p>
                                            {point.itemB !== null && (
                                                <p
                                                    style={{
                                                        margin: '0 0 3px 0',
                                                        color: '#334155',
                                                        fontVariantNumeric:
                                                            'tabular-nums',
                                                    }}
                                                >
                                                    Độ khó câu (b):{' '}
                                                    <strong>
                                                        {point.itemB >= 0
                                                            ? `+${point.itemB.toFixed(2)}`
                                                            : point.itemB.toFixed(
                                                                  2
                                                              )}
                                                    </strong>
                                                </p>
                                            )}
                                            <p
                                                style={{
                                                    margin: '0 0 3px 0',
                                                    color: 'var(--color-text-secondary, #64748b)',
                                                    fontVariantNumeric:
                                                        'tabular-nums',
                                                }}
                                            >
                                                Sai số SE:{' '}
                                                <strong>
                                                    &plusmn;
                                                    {point.se.toFixed(2)}
                                                </strong>
                                            </p>
                                            <p
                                                style={{
                                                    margin: 0,
                                                    color: 'var(--color-text-tertiary, #94a3b8)',
                                                    fontVariantNumeric:
                                                        'tabular-nums',
                                                }}
                                            >
                                                Khoảng tin cậy: [
                                                {point.thetaLower.toFixed(2)},{' '}
                                                {point.thetaUpper.toFixed(2)}]
                                            </p>
                                        </div>
                                    )
                                }}
                            />
                            <Area
                                type="monotone"
                                dataKey="thetaBand"
                                stroke="var(--chart-primary-stroke, #175676)"
                                strokeOpacity={0.35}
                                strokeWidth={1}
                                strokeDasharray="3 3"
                                fill="var(--chart-primary-stroke, #175676)"
                                fillOpacity={0.14}
                                isAnimationActive={false}
                            />
                            <Line
                                type="monotone"
                                dataKey="theta"
                                stroke="var(--chart-primary-stroke, #175676)"
                                strokeWidth={2.5}
                                dot={{
                                    r: 4,
                                    fill: 'var(--chart-primary-stroke, #175676)',
                                    strokeWidth: 2,
                                    stroke: 'var(--surface-elevated, #ffffff)',
                                }}
                                activeDot={{ r: 6 }}
                                isAnimationActive={false}
                            />
                            {hasDifficultyPoints && (
                                <>
                                    <Scatter
                                        dataKey="itemBCorrect"
                                        fill="#16a34a"
                                        isAnimationActive={false}
                                    />
                                    <Scatter
                                        dataKey="itemBWrong"
                                        fill="#d62839"
                                        isAnimationActive={false}
                                    />
                                </>
                            )}
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Chart 2: Standard Error SE(θ̂) convergence toward stopping threshold */}
            <div className={styles.chartWrapper}>
                <div className={styles.chartHeader}>
                    <h3 className={styles.chartTitle}>
                        Giảm Sai Số Chuẩn SE(θ̂) Qua Từng Câu Hỏi
                    </h3>
                    <div className={styles.chartLegend}>
                        <div className={styles.legendItem}>
                            <div
                                className={styles.legendIndicator}
                                style={{
                                    background:
                                        'var(--color-brand-accent, #4ba3c3)',
                                }}
                            />
                            <span>Sai số chuẩn SE</span>
                        </div>
                        <div className={styles.legendItem}>
                            <div
                                className={styles.legendIndicator}
                                style={{ background: '#d62839' }}
                            />
                            <span>Ngưỡng dừng ({targetSE.toFixed(2)})</span>
                        </div>
                    </div>
                </div>

                <div style={{ width: '100%', height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                            data={data}
                            margin={{ top: 12, right: 20, left: 4, bottom: 8 }}
                        >
                            <CartesianGrid
                                vertical={false}
                                strokeDasharray="3 3"
                                stroke="var(--chart-grid-stroke, rgba(23, 86, 118, 0.14))"
                            />
                            <XAxis
                                dataKey="itemLabel"
                                axisLine={false}
                                tickLine={false}
                                tickMargin={10}
                                tick={{
                                    fontSize: 12,
                                    fill: 'var(--color-text-secondary, #64748b)',
                                }}
                            />
                            <YAxis
                                domain={[0, 1.2]}
                                ticks={[0, 0.3, 0.6, 0.9, 1.2]}
                                axisLine={false}
                                tickLine={false}
                                width={44}
                                tickFormatter={(val: number) => val.toFixed(1)}
                                tick={{
                                    fontSize: 12,
                                    fill: 'var(--color-text-secondary, #64748b)',
                                }}
                            />
                            <Tooltip
                                formatter={(value) => [
                                    Number(value).toFixed(3),
                                    'Sai số chuẩn SE',
                                ]}
                                contentStyle={{
                                    borderRadius: 10,
                                    fontSize: 12,
                                    background: 'var(--surface-elevated)',
                                    color: 'var(--color-text-primary)',
                                    border: '1px solid var(--glass-panel-border)',
                                    boxShadow: 'var(--surface-elevated-shadow)',
                                }}
                            />
                            <ReferenceLine
                                y={targetSE}
                                stroke="var(--chart-danger-stroke, #d62839)"
                                strokeDasharray="5 4"
                                strokeWidth={1.5}
                                label={{
                                    value: 'Ngưỡng dừng',
                                    position: 'insideTopRight',
                                    fill: 'var(--chart-danger-stroke, #d62839)',
                                    fontSize: 12,
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey="se"
                                stroke="var(--chart-accent-stroke, #4ba3c3)"
                                strokeWidth={2.5}
                                dot={{
                                    r: 4,
                                    fill: 'var(--chart-accent-stroke, #4ba3c3)',
                                    strokeWidth: 2,
                                    stroke: 'var(--surface-elevated, #ffffff)',
                                }}
                                activeDot={{ r: 6 }}
                                isAnimationActive={false}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    )
}
