import React, { useMemo } from 'react'
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceDot,
    ReferenceLine,
} from 'recharts'
import { buildIccIifSeries, pCorrect } from '@/utils/irt'
import { CheckCircleIcon, XCircleIcon } from './AdaptiveIcons'
import styles from './ItemCharacteristicCurve.module.css'

export interface ItemCharacteristicCurveProps {
    title: string
    a: number // discrimination
    b: number // difficulty
    c: number // guessing
    isCorrect: boolean
    thetaFinal: number
}

export const ItemCharacteristicCurve: React.FC<
    ItemCharacteristicCurveProps
> = ({ title, a, b, c, isCorrect, thetaFinal }) => {
    const data = useMemo(() => buildIccIifSeries(a, b, c), [a, b, c])

    const studentP = useMemo(
        () => Number(pCorrect(thetaFinal, a, b, c).toFixed(3)),
        [a, b, c, thetaFinal]
    )

    const strokeColor = isCorrect ? '#16a34a' : '#d62839'

    return (
        <div className={styles.iccContainer}>
            <div className={styles.header}>
                <h4 className={styles.itemTitle}>{title}</h4>
                <span
                    className={`${styles.resultBadge} ${
                        isCorrect ? styles.correctBadge : styles.incorrectBadge
                    }`}
                >
                    {isCorrect ? (
                        <>
                            <CheckCircleIcon size={14} /> Đúng
                        </>
                    ) : (
                        <>
                            <XCircleIcon size={14} /> Sai
                        </>
                    )}
                </span>
            </div>

            <div className={styles.paramRow}>
                <span>
                    Mức độ khó (b):{' '}
                    <span className={styles.paramValue}>{b.toFixed(2)}</span>
                </span>
                <span>
                    Độ phân biệt (a):{' '}
                    <span className={styles.paramValue}>{a.toFixed(2)}</span>
                </span>
                <span>
                    Đoán mò (c):{' '}
                    <span className={styles.paramValue}>
                        {Math.round(c * 100)}%
                    </span>
                </span>
                <span>
                    Xác suất đúng:{' '}
                    <span className={styles.paramValue}>
                        {(studentP * 100).toFixed(1)}%
                    </span>
                </span>
            </div>

            <div style={{ width: '100%', height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                        data={data}
                        margin={{ top: 10, right: 20, left: -20, bottom: 5 }}
                    >
                        <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="var(--icc-grid-stroke, rgba(23, 86, 118, 0.14))"
                        />
                        <XAxis
                            dataKey="theta"
                            domain={[-4, 4]}
                            type="number"
                            tick={{
                                fontSize: 12,
                                fill: 'var(--color-text-secondary, #64748b)',
                            }}
                            tickCount={9}
                        />
                        <YAxis
                            domain={[0, 1]}
                            tick={{
                                fontSize: 12,
                                fill: 'var(--color-text-secondary, #64748b)',
                            }}
                            tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
                        />
                        <Tooltip
                            formatter={(value) => [
                                `${(Number(value) * 100).toFixed(1)}%`,
                                'Xác suất làm đúng',
                            ]}
                            labelFormatter={(label) => `Năng lực θ: ${label}`}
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
                            x={b}
                            stroke="var(--color-text-secondary, #94a3b8)"
                            strokeDasharray="3 3"
                            label={{
                                value: `b = ${b.toFixed(1)}`,
                                position: 'insideTopLeft',
                                fontSize: 12,
                                fill: 'var(--color-text-secondary, #64748b)',
                            }}
                        />
                        <Line
                            type="monotone"
                            dataKey="probability"
                            stroke="var(--icc-curve-stroke, #175676)"
                            strokeWidth={2.5}
                            dot={false}
                            isAnimationActive={false}
                        />
                        <ReferenceDot
                            x={Number(thetaFinal.toFixed(2))}
                            y={studentP}
                            r={6}
                            fill={strokeColor}
                            stroke="#ffffff"
                            strokeWidth={2}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    )
}
