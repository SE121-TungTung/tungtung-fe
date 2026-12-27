import { useMemo } from 'react'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import type { GARunDetailResponse } from '@/types/ga-schedule.types'
import { ALGO_SHORT_LABEL } from './scheduleColors'
import s from './ScheduleComparePanel.module.css'

export interface CompareCandidate {
    runId: string
    data?: GARunDetailResponse
    isLoading: boolean
}

export interface ScheduleComparePanelProps {
    candidates: CompareCandidate[]
    bestRunId: string | null
    isApplying: boolean
    onSelectRun?: (runId: string) => void
    onApplyRun: (runId: string) => void
    onRemoveRun?: (runId: string) => void
    onClearAll?: () => void
}

const PLAN_LETTERS = ['A', 'B', 'C', 'D', 'E']
const PLAN_COLORS = ['#175676', '#ba324f', '#0f766e', '#b45309', '#6d28d9']

function clamp01(val: number): number {
    if (!Number.isFinite(val)) return 0
    return Math.max(0, Math.min(1, val))
}

function toPct(val: number | null | undefined): number | null {
    if (val == null || !Number.isFinite(Number(val))) return null
    return Math.round(clamp01(Number(val)) * 100)
}

function penaltyToScorePct(val: number | null | undefined): number | null {
    if (val == null || !Number.isFinite(Number(val))) return null
    return Math.round((1 - clamp01(Number(val))) * 100)
}

function formatDateRangeShort(start?: string, end?: string): string {
    if (!start || !end) return '—'
    const fmt = (iso: string) => {
        const parts = iso.slice(0, 10).split('-')
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso
    }
    return `${fmt(start)} – ${fmt(end)}`
}

interface OperationalStats {
    totalSessions: number
    uniqueRooms: number
    uniqueTeachers: number
    minTeacherHours: number
    maxTeacherHours: number
    morningPct: number
    afternoonPct: number
    eveningPct: number
}

function computeOperationalStats(
    data?: GARunDetailResponse
): OperationalStats | null {
    const sessions = data?.sessions
    if (!sessions || sessions.length === 0) return null

    const rooms = new Set<string>()
    const teacherMinutes = new Map<string, number>()
    let morning = 0
    let afternoon = 0
    let evening = 0

    for (const sess of sessions) {
        if (sess.room_id) rooms.add(sess.room_id)
        const sParts = (sess.start_time || '00:00').slice(0, 5).split(':')
        const eParts = (sess.end_time || '00:00').slice(0, 5).split(':')
        const sMin = Number(sParts[0]) * 60 + Number(sParts[1])
        const eMin = Number(eParts[0]) * 60 + Number(eParts[1])
        const dur = Math.max(0, eMin - sMin)
        if (sess.teacher_id) {
            teacherMinutes.set(
                sess.teacher_id,
                (teacherMinutes.get(sess.teacher_id) ?? 0) + dur
            )
        }
        if (sMin < 12 * 60) morning += 1
        else if (sMin < 17 * 60 + 30) afternoon += 1
        else evening += 1
    }

    const hoursList = Array.from(teacherMinutes.values()).map(
        (m) => Math.round((m / 60) * 10) / 10
    )
    const total = sessions.length
    return {
        totalSessions: total,
        uniqueRooms: rooms.size,
        uniqueTeachers: teacherMinutes.size,
        minTeacherHours: hoursList.length > 0 ? Math.min(...hoursList) : 0,
        maxTeacherHours: hoursList.length > 0 ? Math.max(...hoursList) : 0,
        morningPct: Math.round((morning / total) * 100),
        afternoonPct: Math.round((afternoon / total) * 100),
        eveningPct: Math.round((evening / total) * 100),
    }
}

function computeQualityScore(data?: GARunDetailResponse): number | null {
    const pb = data?.penalty_breakdown
    if (!pb) return null
    const parts = [
        penaltyToScorePct(pb.p_consec),
        penaltyToScorePct(pb.p_compact),
        penaltyToScorePct(pb.p_pref),
        penaltyToScorePct(pb.p_cap),
        penaltyToScorePct(pb.p_load),
    ].filter((x): x is number => x !== null)
    if (parts.length === 0) return null
    return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length)
}

interface CriterionDef {
    key: string
    label: string
    desc: string
    getScore: (d?: GARunDetailResponse) => number | null
}

const CRITERIA: CriterionDef[] = [
    {
        key: 'consec',
        label: 'Không dạy liên tiếp quá dài',
        desc: 'Giáo viên có thời gian nghỉ giữa các ca',
        getScore: (d) => penaltyToScorePct(d?.penalty_breakdown?.p_consec),
    },
    {
        key: 'compact',
        label: 'Lịch học gọn theo ngày',
        desc: 'Giảm khoảng trống chờ giữa các buổi',
        getScore: (d) => penaltyToScorePct(d?.penalty_breakdown?.p_compact),
    },
    {
        key: 'pref',
        label: 'Khớp buổi học ưu tiên',
        desc: 'Đúng khung Sáng / Chiều / Tối mong muốn',
        getScore: (d) => penaltyToScorePct(d?.penalty_breakdown?.p_pref),
    },
    {
        key: 'cap',
        label: 'Phòng học vừa sĩ số',
        desc: 'Tránh lãng phí ghế trống ở phòng lớn',
        getScore: (d) => penaltyToScorePct(d?.penalty_breakdown?.p_cap),
    },
    {
        key: 'load',
        label: 'Cân bằng tải giảng dạy',
        desc: 'Chia đều số giờ dạy giữa các giáo viên',
        getScore: (d) => penaltyToScorePct(d?.penalty_breakdown?.p_load),
    },
    {
        key: 'u_room',
        label: 'Hiệu suất sử dụng phòng',
        desc: 'Tỷ lệ lấp đầy giờ hoạt động của phòng học',
        getScore: (d) => toPct(d?.room_metrics?.u_room),
    },
]

function computeSessionDiff(
    a?: GARunDetailResponse,
    b?: GARunDetailResponse
): { changed: number; total: number; pct: number } | null {
    if (!a?.sessions?.length || !b?.sessions?.length) return null
    const sigSet = (d: GARunDetailResponse) =>
        new Set(
            d.sessions.map(
                (x) =>
                    `${x.class_id}|${x.session_date}|${x.start_time?.slice(0, 5)}|${x.room_id ?? ''}|${x.teacher_id}`
            )
        )
    const setA = sigSet(a)
    const setB = sigSet(b)
    let diffCount = 0
    for (const sig of setA) {
        if (!setB.has(sig)) diffCount += 1
    }
    const total = Math.max(setA.size, setB.size)
    if (total === 0) return null
    return {
        changed: diffCount,
        total,
        pct: Math.round((diffCount / total) * 100),
    }
}

export default function ScheduleComparePanel({
    candidates,
    bestRunId,
    isApplying,
    onSelectRun,
    onApplyRun,
    onRemoveRun,
    onClearAll,
}: ScheduleComparePanelProps) {
    const enriched = useMemo(
        () =>
            candidates.map((c, idx) => ({
                ...c,
                letter: PLAN_LETTERS[idx] ?? `#${idx + 1}`,
                color: PLAN_COLORS[idx % PLAN_COLORS.length],
                qualityScore: computeQualityScore(c.data),
                ops: computeOperationalStats(c.data),
                modeLabel:
                    c.data?.config?.scheduling_mode === 'flexible'
                        ? 'Linh hoạt'
                        : 'Ca cố định',
                algoLabel:
                    ALGO_SHORT_LABEL[c.data?.algorithm_type ?? ''] ||
                    c.data?.algorithm_type ||
                    'Thuật toán',
            })),
        [candidates]
    )

    const hasContextMismatch = useMemo(() => {
        const loaded = enriched.filter((c) => Boolean(c.data))
        if (loaded.length < 2) return false
        const ref = loaded[0].data!
        return loaded.some(
            (c) =>
                c.data!.start_date !== ref.start_date ||
                c.data!.end_date !== ref.end_date ||
                (c.data!.config?.scheduling_mode ?? 'fixed_slot') !==
                    (ref.config?.scheduling_mode ?? 'fixed_slot')
        )
    }, [enriched])

    const sessionDiff = useMemo(() => {
        if (enriched.length !== 2) return null
        return computeSessionDiff(enriched[0].data, enriched[1].data)
    }, [enriched])

    const verdict = useMemo(() => {
        const loaded = enriched.filter((c) => Boolean(c.data))
        if (loaded.length < 2) return null
        const best = loaded.find((c) => c.runId === bestRunId) ?? loaded[0]
        const other = loaded.find((c) => c.runId !== best.runId) ?? loaded[1]

        const strengths: string[] = []
        for (const cr of CRITERIA) {
            const sb = cr.getScore(best.data)
            const so = cr.getScore(other.data)
            if (sb != null && so != null && sb > so) {
                strengths.push(cr.label.toLocaleLowerCase('vi'))
            }
        }
        const topStrengths = strengths.slice(0, 2)
        const bestScore = best.qualityScore
        const otherScore = other.qualityScore
        const scoreDelta =
            bestScore != null && otherScore != null
                ? bestScore - otherScore
                : null

        const conflictSummary =
            (best.data?.hard_violations ?? 0) === 0
                ? '0 xung đột'
                : `${best.data?.hard_violations} xung đột`

        let desc = `${conflictSummary}`
        if (bestScore != null) {
            desc += `, điểm chất lượng ${bestScore}/100`
            if (scoreDelta != null && scoreDelta > 0) {
                desc += ` (cao hơn ${other.letter} +${scoreDelta} điểm)`
            }
        }
        if (topStrengths.length > 0) {
            desc += ` — nổi bật hơn ở ${topStrengths.join(' và ')}.`
        } else {
            desc += '.'
        }
        return {
            title: `Khuyến nghị: Phương án ${best.letter} (${best.algoLabel})`,
            desc,
        }
    }, [enriched, bestRunId])

    if (candidates.length === 0) {
        return (
            <div className={s.panel}>
                <div className={s.emptyBox}>
                    Chưa có phương án nào được chọn để so sánh.
                </div>
            </div>
        )
    }

    return (
        <div className={s.panel}>
            {/* Top verdict + clear */}
            <div className={s.topBar}>
                {verdict ? (
                    <div className={s.verdictBanner} role="status">
                        <p className={s.verdictTitle}>{verdict.title}</p>
                        <p className={s.verdictText}>{verdict.desc}</p>
                    </div>
                ) : (
                    <p className={s.sectionHint}>
                        Chọn thêm phương án từ hàng đợi để đối chiếu trực quan.
                    </p>
                )}
                {onClearAll && (
                    <ButtonGhost onClick={onClearAll}>
                        Xóa danh sách
                    </ButtonGhost>
                )}
            </div>

            {hasContextMismatch && (
                <div className={s.contextNote} role="note">
                    Lưu ý: Các phương án đang chọn có khác biệt về kỳ lập lịch
                    hoặc chế độ khung giờ — hãy cân nhắc trước khi đối chiếu
                    trực tiếp điểm số.
                </div>
            )}

            {/* Side-by-side summary header */}
            <div className={s.summaryGrid}>
                {enriched.map((item) => {
                    const d = item.data
                    const isBest = item.runId === bestRunId
                    const hardV = d?.hard_violations
                    const canApply =
                        Boolean(d) && d?.status === 'completed' && hardV === 0
                    const rawZ =
                        d?.penalty_breakdown?.z_core != null
                            ? Number(d.penalty_breakdown.z_core).toFixed(3)
                            : d?.soft_score != null
                              ? String(d.soft_score)
                              : null

                    return (
                        <div key={item.runId} className={s.planCol}>
                            <div className={s.planHead}>
                                <div className={s.planIdentity}>
                                    <span
                                        className={s.planDot}
                                        style={{ background: item.color }}
                                        aria-hidden="true"
                                    />
                                    <span className={s.planLetter}>
                                        Phương án {item.letter}
                                    </span>
                                    <span className={s.planAlgo}>
                                        {item.isLoading
                                            ? 'Đang tải...'
                                            : item.algoLabel}
                                    </span>
                                    <span className={s.planId}>
                                        #{item.runId.slice(-6)}
                                    </span>
                                </div>
                                {isBest && (
                                    <span className={s.bestBadge}>
                                        Khuyến nghị
                                    </span>
                                )}
                            </div>

                            <div className={s.scoreRow}>
                                <StyledTooltip
                                    content={
                                        rawZ
                                            ? `Quy đổi trung bình từ các tiêu chí chất lượng (điểm phạt gốc: ${rawZ} — càng thấp càng tốt).`
                                            : 'Điểm chất lượng tổng hợp từ các tiêu chí tối ưu.'
                                    }
                                >
                                    <span>
                                        <span className={s.scoreValue}>
                                            {item.qualityScore ?? '—'}
                                        </span>
                                        <span className={s.scoreDenom}>
                                            /100
                                        </span>
                                    </span>
                                </StyledTooltip>

                                {hardV != null && (
                                    <span
                                        className={`${s.conflictPill} ${hardV === 0 ? s.conflictZero : s.conflictBad}`}
                                    >
                                        {hardV === 0
                                            ? '0 xung đột'
                                            : `${hardV} xung đột`}
                                    </span>
                                )}
                            </div>

                            <div className={s.planMetaLine}>
                                <span>{item.modeLabel}</span>
                                <span>·</span>
                                <span>
                                    {formatDateRangeShort(
                                        d?.start_date,
                                        d?.end_date
                                    )}
                                </span>
                                <span>·</span>
                                <span>
                                    {d?.runtime != null
                                        ? `${d.runtime.toFixed(1)}s`
                                        : '—'}
                                </span>
                            </div>

                            <div className={s.planActions}>
                                {onSelectRun && (
                                    <button
                                        type="button"
                                        className={s.btnSecondary}
                                        onClick={() => onSelectRun(item.runId)}
                                    >
                                        Xem lịch
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className={s.btnApply}
                                    disabled={!canApply || isApplying}
                                    onClick={() => onApplyRun(item.runId)}
                                >
                                    {d?.status === 'applied'
                                        ? 'Đã áp dụng'
                                        : 'Áp dụng'}
                                </button>
                                {onRemoveRun && (
                                    <button
                                        type="button"
                                        className={s.btnSecondary}
                                        onClick={() => onRemoveRun(item.runId)}
                                    >
                                        Gỡ
                                    </button>
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Visual criteria bars */}
            <section className={s.section}>
                <div className={s.sectionHeader}>
                    <h3 className={s.sectionTitle}>
                        So sánh trực quan theo tiêu chí chất lượng
                    </h3>
                    <span className={s.sectionHint}>
                        Thang 0–100% (thanh càng dài càng tốt)
                    </span>
                </div>

                <div className={s.criteriaList}>
                    {CRITERIA.map((cr) => {
                        const scores = enriched.map((item) => ({
                            letter: item.letter,
                            color: item.color,
                            score: cr.getScore(item.data),
                        }))
                        const validScores = scores.filter(
                            (
                                x
                            ): x is {
                                letter: string
                                color: string
                                score: number
                            } => x.score !== null
                        )
                        if (validScores.length === 0) return null

                        const maxScore = Math.max(
                            ...validScores.map((x) => x.score)
                        )
                        const minScore = Math.min(
                            ...validScores.map((x) => x.score)
                        )
                        const leaders = validScores.filter(
                            (x) => x.score === maxScore
                        )
                        const delta = maxScore - minScore
                        const winnerLabel =
                            validScores.length < 2
                                ? null
                                : leaders.length > 1 || delta === 0
                                  ? { text: 'Ngang nhau', color: null }
                                  : {
                                        text: `${leaders[0].letter} tốt hơn +${delta}%`,
                                        color: leaders[0].color,
                                    }

                        return (
                            <div key={cr.key} className={s.criterionRow}>
                                <div className={s.criterionHead}>
                                    <div className={s.criterionTitleWrap}>
                                        <span className={s.criterionName}>
                                            {cr.label}
                                        </span>
                                        <span className={s.criterionDesc}>
                                            {cr.desc}
                                        </span>
                                    </div>
                                    {winnerLabel && (
                                        <span
                                            className={`${s.winnerPill} ${!winnerLabel.color ? s.winnerTie : ''}`}
                                            style={
                                                winnerLabel.color
                                                    ? {
                                                          background: `${winnerLabel.color}1a`,
                                                          color: winnerLabel.color,
                                                      }
                                                    : undefined
                                            }
                                        >
                                            {winnerLabel.text}
                                        </span>
                                    )}
                                </div>

                                <div className={s.barsStack}>
                                    {scores.map((sc) => (
                                        <div
                                            key={sc.letter}
                                            className={s.barLine}
                                        >
                                            <span className={s.barTag}>
                                                {sc.letter}
                                            </span>
                                            <div className={s.barTrack}>
                                                <div
                                                    className={s.barFill}
                                                    style={{
                                                        width: `${sc.score ?? 0}%`,
                                                        background: sc.color,
                                                    }}
                                                />
                                            </div>
                                            <span className={s.barPct}>
                                                {sc.score != null
                                                    ? `${sc.score}%`
                                                    : '—'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </section>

            {/* Operational impact */}
            <section className={s.section}>
                <div className={s.sectionHeader}>
                    <h3 className={s.sectionTitle}>
                        Tác động vận hành thực tế
                    </h3>
                </div>

                <div className={s.tableScroll}>
                    <table className={s.opsTable}>
                        <thead>
                            <tr>
                                <th>Chỉ số</th>
                                {enriched.map((item) => (
                                    <th key={item.runId}>
                                        Phương án {item.letter}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className={s.opsLabel}>
                                    Tổng số buổi được xếp
                                </td>
                                {enriched.map((item) => (
                                    <td key={item.runId} className={s.opsVal}>
                                        {item.ops?.totalSessions ??
                                            item.data?.total_sessions ??
                                            '—'}{' '}
                                        buổi
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className={s.opsLabel}>
                                    Số phòng học sử dụng
                                </td>
                                {enriched.map((item) => (
                                    <td key={item.runId} className={s.opsVal}>
                                        {item.ops
                                            ? `${item.ops.uniqueRooms} phòng`
                                            : '—'}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className={s.opsLabel}>
                                    Giờ dạy giáo viên (thấp nhất – cao nhất)
                                </td>
                                {enriched.map((item) => (
                                    <td key={item.runId} className={s.opsVal}>
                                        {item.ops
                                            ? `${item.ops.minTeacherHours}g – ${item.ops.maxTeacherHours}g (${item.ops.uniqueTeachers} GV)`
                                            : '—'}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className={s.opsLabel}>
                                    Phân bổ Sáng / Chiều / Tối
                                </td>
                                {enriched.map((item) => (
                                    <td key={item.runId} className={s.opsVal}>
                                        {item.ops
                                            ? `${item.ops.morningPct}% / ${item.ops.afternoonPct}% / ${item.ops.eveningPct}%`
                                            : '—'}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className={s.opsLabel}>
                                    Thời gian xử lý của hệ thống
                                </td>
                                {enriched.map((item) => (
                                    <td key={item.runId} className={s.opsVal}>
                                        {item.data?.runtime != null
                                            ? `${item.data.runtime.toFixed(1)} giây`
                                            : '—'}
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>

                {sessionDiff && (
                    <div className={s.diffBanner}>
                        Mức độ khác biệt giữa A và B:{' '}
                        <strong>
                            {sessionDiff.changed}/{sessionDiff.total} buổi (
                            {sessionDiff.pct}%)
                        </strong>{' '}
                        khác về giờ học, phòng học hoặc giáo viên phụ trách.
                    </div>
                )}
            </section>
        </div>
    )
}
