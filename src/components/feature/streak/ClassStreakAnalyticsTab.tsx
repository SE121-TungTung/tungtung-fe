import React, { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts'
import Card from '@/components/common/card/Card'
import { UserAvatar } from '@/components/common/avatar'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import {
    getClassStreakAnalytics,
    remindClassStudents,
    toAvatarFrameProp,
} from '@/lib/streak'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import {
    ActivityColorIcon,
    ColorfulFlameIcon,
    TierBadgeIcon,
} from './StreakIcons'
import s from './ClassStreakAnalyticsTab.module.css'

interface ClassStreakAnalyticsTabProps {
    classId: string
}

const RISK_BADGE_MAP: Record<
    string,
    { label: string; variant: StatusBadgeVariant }
> = {
    safe: { label: 'Đã học hôm nay', variant: 'success' },
    warning: { label: 'Sắp đứt chuỗi', variant: 'warning' },
    inactive: { label: 'Chưa giữ chuỗi', variant: 'danger' },
}

export const ClassStreakAnalyticsTab: React.FC<
    ClassStreakAnalyticsTabProps
> = ({ classId }) => {
    const { alert: showAlert } = useDialog()
    const theme = useUIStore((state) => state.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [days, setDays] = useState<7 | 14 | 30>(14)
    const [searchQuery, setSearchQuery] = useState('')
    const [riskFilter, setRiskFilter] = useState<
        'all' | 'safe' | 'warning' | 'inactive'
    >('all')
    const [remindingId, setRemindingId] = useState<string | null>(null)

    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['class-streak-analytics', classId, days],
        queryFn: () => getClassStreakAnalytics(classId, days),
        enabled: Boolean(classId),
    })

    const bulkRemindMutation = useMutation({
        mutationFn: (studentIds?: string[]) =>
            remindClassStudents(
                classId,
                studentIds ? { student_ids: studentIds } : undefined
            ),
        onSuccess: (res) => {
            showAlert(
                `Đã gửi thông báo nhắc nhở tới ${res.notified_count} học viên.`,
                'Đã gửi nhắc nhở'
            )
            setRemindingId(null)
        },
        onError: (err: Error) => {
            showAlert(err.message || 'Không thể gửi thông báo nhắc nhở.', 'Lỗi')
            setRemindingId(null)
        },
    })

    const chartData = useMemo(() => {
        if (!data) return []
        return data.daily_trend.map((item) => ({
            dateLabel: item.date.slice(5),
            pronunciation: item.by_type.pronunciation || 0,
            flashcard: item.by_type.flashcard || 0,
            exam: item.by_type.exam || 0,
            class_attendance: item.by_type.class_attendance || 0,
            other:
                (item.by_type.adaptive_quiz || 0) +
                (item.by_type.mistake_retry || 0) +
                (item.by_type.pomodoro || 0),
            activeStudents: item.active_students,
        }))
    }, [data])

    const filteredStudents = useMemo(() => {
        if (!data) return []
        const q = searchQuery.trim().toLowerCase()
        return data.students.filter((st) => {
            if (riskFilter !== 'all' && st.risk_status !== riskFilter) {
                return false
            }
            if (q) {
                return (
                    st.full_name.toLowerCase().includes(q) ||
                    st.email.toLowerCase().includes(q)
                )
            }
            return true
        })
    }, [data, searchQuery, riskFilter])

    if (isLoading) {
        return (
            <div className={s.loadingState}>
                Đang tải dữ liệu chuỗi học tập của lớp...
            </div>
        )
    }

    if (isError || !data) {
        return (
            <div className={s.errorState}>
                <p>Không tải được thống kê chuỗi học tập của lớp.</p>
                <ButtonGhost onClick={() => void refetch()}>
                    Thử lại
                </ButtonGhost>
            </div>
        )
    }

    const maxActivityCount = Math.max(
        1,
        ...data.activity_breakdown.map((a) => a.total_count)
    )

    return (
        <div className={s.container}>
            {/* Toolbar */}
            <div className={s.toolbar}>
                <div className={s.periodGroup}>
                    {([7, 14, 30] as const).map((d) => (
                        <button
                            key={d}
                            type="button"
                            className={`${s.periodBtn} ${days === d ? s.periodBtnActive : ''}`}
                            onClick={() => setDays(d)}
                        >
                            {d} ngày
                        </button>
                    ))}
                </div>
                <ButtonPrimary
                    size="sm"
                    disabled={
                        bulkRemindMutation.isPending ||
                        data.summary.at_risk_count === 0
                    }
                    onClick={() => bulkRemindMutation.mutate(undefined)}
                >
                    {bulkRemindMutation.isPending && !remindingId
                        ? 'Đang gửi...'
                        : `Nhắc tất cả cần chú ý (${data.summary.at_risk_count})`}
                </ButtonPrimary>
            </div>

            {/* 4 KPI Cards */}
            <div className={s.kpiGrid}>
                <Card variant="glass" mode={cardMode} className={s.kpiCard}>
                    <span className={s.kpiLabel}>Tỷ lệ học hôm nay</span>
                    <strong className={s.kpiValue}>
                        {data.summary.active_today_rate}%
                    </strong>
                    <span className={s.kpiSub}>
                        {data.summary.active_today_count}/
                        {data.summary.total_students} học viên
                    </span>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.kpiCard}>
                    <span className={s.kpiLabel}>Chuỗi trung bình lớp</span>
                    <strong className={s.kpiValue}>
                        {data.summary.avg_streak} ngày
                    </strong>
                    <span className={s.kpiSub}>
                        {data.summary.keeping_streak_count} bạn đang giữ chuỗi
                    </span>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.kpiCard}>
                    <span className={s.kpiLabel}>Chuỗi cao nhất lớp</span>
                    <strong className={s.kpiValue}>
                        {data.summary.max_streak} ngày
                    </strong>
                    <span className={s.kpiSub}>Kỷ lục hiện tại</span>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.kpiCard}>
                    <span className={s.kpiLabel}>Cần nhắc nhở hôm nay</span>
                    <strong className={s.kpiValueDanger}>
                        {data.summary.at_risk_count}
                    </strong>
                    <span className={s.kpiSub}>
                        Chưa ghi nhận hoạt động hôm nay
                    </span>
                </Card>
            </div>

            {/* Charts Row */}
            <div className={s.chartsGrid}>
                <Card variant="glass" mode={cardMode} className={s.chartCard}>
                    <h3 className={s.cardHeading}>
                        Sơ đồ hoạt động học tập lớp ({days} ngày qua)
                    </h3>
                    <div className={s.chartWrap}>
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={chartData}>
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="rgba(148,163,184,0.22)"
                                />
                                <XAxis
                                    dataKey="dateLabel"
                                    tick={{ fontSize: 11 }}
                                />
                                <YAxis
                                    tick={{ fontSize: 11 }}
                                    allowDecimals={false}
                                />
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: 11 }} />
                                <Bar
                                    dataKey="class_attendance"
                                    name="Điểm danh lớp"
                                    stackId="a"
                                    fill="#175676"
                                />
                                <Bar
                                    dataKey="pronunciation"
                                    name="Phát âm"
                                    stackId="a"
                                    fill="#d62839"
                                />
                                <Bar
                                    dataKey="flashcard"
                                    name="Flashcard"
                                    stackId="a"
                                    fill="#4ba3c3"
                                />
                                <Bar
                                    dataKey="exam"
                                    name="Đề thi"
                                    stackId="a"
                                    fill="#16a34a"
                                />
                                <Bar
                                    dataKey="other"
                                    name="CAT / Tự học"
                                    stackId="a"
                                    fill="#f59e0b"
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.chartCard}>
                    <h3 className={s.cardHeading}>
                        Phân bố hoạt động &amp; Cấp độ chuỗi
                    </h3>
                    <div className={s.breakdownList}>
                        {data.activity_breakdown.map((item) => {
                            const pct = Math.round(
                                (item.total_count / maxActivityCount) * 100
                            )
                            return (
                                <div
                                    key={item.activity_type}
                                    className={s.breakdownRow}
                                >
                                    <div className={s.breakdownTop}>
                                        <span className={s.breakdownLabel}>
                                            <ActivityColorIcon
                                                type={item.activity_type}
                                                size={15}
                                            />
                                            <span>{item.label}</span>
                                        </span>
                                        <span className={s.breakdownVal}>
                                            {item.total_count} (
                                            {item.active_students} HV)
                                        </span>
                                    </div>
                                    <div className={s.barTrack}>
                                        <div
                                            className={s.barFill}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                </div>
                            )
                        })}
                    </div>

                    <div className={s.tierPillsWrap}>
                        {data.tier_distribution.map((td) => (
                            <span
                                key={td.tier_name}
                                className={s.tierDistPill}
                                style={{ borderColor: td.badge_color }}
                            >
                                <span
                                    className={s.tierDot}
                                    style={{ backgroundColor: td.badge_color }}
                                />
                                <span>{td.tier_name}:</span>
                                <strong>{td.student_count}</strong>
                            </span>
                        ))}
                    </div>
                </Card>
            </div>

            {/* Student Table */}
            <Card variant="glass" mode={cardMode} className={s.tableCard}>
                <div className={s.tableHeader}>
                    <h3 className={s.cardHeading}>
                        Chi tiết tiến độ học viên ({filteredStudents.length})
                    </h3>
                    <div className={s.tableControls}>
                        <input
                            type="text"
                            placeholder="Tìm tên hoặc email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className={s.searchInput}
                        />
                        <select
                            value={riskFilter}
                            onChange={(e) =>
                                setRiskFilter(
                                    e.target.value as
                                        'all' | 'safe' | 'warning' | 'inactive'
                                )
                            }
                            className={s.filterSelect}
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="safe">Đã học hôm nay</option>
                            <option value="warning">Sắp đứt chuỗi</option>
                            <option value="inactive">Chưa giữ chuỗi</option>
                        </select>
                    </div>
                </div>

                <div className={s.tableScroll}>
                    <table className={s.table}>
                        <thead>
                            <tr>
                                <th>Học viên</th>
                                <th>Chuỗi</th>
                                <th>Cấp độ</th>
                                <th>Hoạt động ({days}n)</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStudents.map((st) => {
                                const badgeInfo = RISK_BADGE_MAP[
                                    st.risk_status
                                ] || {
                                    label: st.risk_status,
                                    variant: 'neutral' as StatusBadgeVariant,
                                }
                                return (
                                    <tr key={st.student_id}>
                                        <td>
                                            <div className={s.studentCell}>
                                                <UserAvatar
                                                    userId={st.student_id}
                                                    src={st.avatar_url}
                                                    name={st.full_name}
                                                    size={34}
                                                    streakFrame={toAvatarFrameProp(
                                                        st.current_tier
                                                    )}
                                                />
                                                <div>
                                                    <div
                                                        className={
                                                            s.studentName
                                                        }
                                                    >
                                                        {st.full_name}
                                                    </div>
                                                    <div
                                                        className={
                                                            s.studentEmail
                                                        }
                                                    >
                                                        {st.email}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className={s.streakCell}>
                                                <ColorfulFlameIcon
                                                    size={16}
                                                    active={
                                                        st.current_streak > 0
                                                    }
                                                />
                                                <strong>
                                                    {st.current_streak}
                                                </strong>
                                                <span className={s.maxStreak}>
                                                    (max {st.longest_streak})
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            {st.current_tier ? (
                                                <span
                                                    className={s.tierCellBadge}
                                                    style={{
                                                        color: st.current_tier
                                                            .badge_color,
                                                    }}
                                                >
                                                    <TierBadgeIcon
                                                        iconKey={
                                                            st.current_tier
                                                                .badge_icon_key
                                                        }
                                                        color={
                                                            st.current_tier
                                                                .badge_color
                                                        }
                                                        imageUrl={
                                                            st.current_tier
                                                                .badge_image_url
                                                        }
                                                        size={15}
                                                    />
                                                    <span>
                                                        {st.current_tier.name}
                                                    </span>
                                                </span>
                                            ) : (
                                                <span className={s.mutedText}>
                                                    Chưa đạt mốc
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <div className={s.activityCell}>
                                                <strong>
                                                    {st.period_active_days} ngày
                                                    đạt
                                                </strong>
                                                <span className={s.mutedText}>
                                                    {st.period_total_activities}{' '}
                                                    lượt (PA:{' '}
                                                    {st.activity_counts
                                                        .pronunciation || 0}
                                                    , FC:{' '}
                                                    {st.activity_counts
                                                        .flashcard || 0}
                                                    , Đề:{' '}
                                                    {st.activity_counts.exam ||
                                                        0}
                                                    , Lớp:{' '}
                                                    {st.activity_counts
                                                        .class_attendance || 0}
                                                    )
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <StatusBadge
                                                variant={badgeInfo.variant}
                                                label={badgeInfo.label}
                                            />
                                        </td>
                                        <td>
                                            {!st.today_completed ? (
                                                <ButtonGhost
                                                    size="sm"
                                                    disabled={
                                                        bulkRemindMutation.isPending &&
                                                        remindingId ===
                                                            st.student_id
                                                    }
                                                    onClick={() => {
                                                        setRemindingId(
                                                            st.student_id
                                                        )
                                                        bulkRemindMutation.mutate(
                                                            [st.student_id]
                                                        )
                                                    }}
                                                >
                                                    Nhắc nhở
                                                </ButtonGhost>
                                            ) : (
                                                <span className={s.mutedText}>
                                                    Đã hoàn thành
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    )
}
