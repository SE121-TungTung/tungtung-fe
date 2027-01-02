import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import InputField from '@/components/common/input/InputField'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import Skeleton from '@/components/effect/Skeleton'
import { useUIStore } from '@/stores/ui.store'
import {
    downloadCenterAnalyticsExcel,
    getCenterClassesComparison,
    getCenterOverview,
} from '@/lib/analytics'
import { useDialog } from '@/hooks/useDialog'
import s from './AdminAnalyticsPage.module.css'

const CLASS_STATUS_META: Record<
    string,
    { label: string; variant: StatusBadgeVariant }
> = {
    active: { label: 'Đang học', variant: 'success' },
    ongoing: { label: 'Đang học', variant: 'success' },
    open: { label: 'Mở đăng ký', variant: 'info' },
    scheduled: { label: 'Đã lên lịch', variant: 'info' },
    completed: { label: 'Hoàn thành', variant: 'neutral' },
    cancelled: { label: 'Đã hủy', variant: 'danger' },
    postponed: { label: 'Dời ngày', variant: 'warning' },
    draft: { label: 'Nháp', variant: 'neutral' },
}

export default function AdminAnalyticsPage() {
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const [days, setDays] = useState(30)
    const [search, setSearch] = useState('')
    const [isExporting, setIsExporting] = useState(false)

    const { data: overview, isLoading: overviewLoading } = useQuery({
        queryKey: ['center-analytics-overview', days],
        queryFn: () => getCenterOverview(days),
    })

    const { data: classes = [], isLoading: classesLoading } = useQuery({
        queryKey: ['center-analytics-classes'],
        queryFn: getCenterClassesComparison,
    })

    const filteredClasses = useMemo(() => {
        const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
        if (tokens.length === 0) return classes
        return classes.filter((c) => {
            const haystack =
                `${c.class_name} ${c.course_name} ${c.teacher_name}`.toLowerCase()
            return tokens.every((tok) => haystack.includes(tok))
        })
    }, [classes, search])

    const handleExportExcel = async () => {
        setIsExporting(true)
        try {
            await downloadCenterAnalyticsExcel(days)
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể xuất báo cáo Excel.',
                'Thất bại'
            )
        } finally {
            setIsExporting(false)
        }
    }

    const kpi = overview?.kpi
    const act = overview?.activity_summary

    return (
        <div className={s.page}>
            <AdminPageHeader
                title="Báo cáo & Thống kê Trung tâm"
                subtitle="Theo dõi chỉ số từ vi mô (chuỗi học tập, điểm danh) đến vĩ mô (tỷ lệ tham gia, phễu tuyển sinh, sức khỏe từng lớp)."
                actions={
                    <>
                        <SegmentedControl
                            variant="glass"
                            size="sm"
                            mode={cardMode}
                            value={String(days)}
                            onChange={(val) => setDays(Number(val))}
                            items={[
                                { label: '7 ngày', value: '7' },
                                { label: '30 ngày', value: '30' },
                                { label: '90 ngày', value: '90' },
                            ]}
                        />
                        <ButtonPrimary
                            size="sm"
                            loading={isExporting}
                            onClick={() => void handleExportExcel()}
                        >
                            Xuất báo cáo Excel
                        </ButtonPrimary>
                    </>
                }
            />

            {overviewLoading ? (
                <Skeleton height={110} variant="rect" count={2} />
            ) : kpi ? (
                <>
                    <section className={s.kpiGrid}>
                        <div className={s.kpiCard}>
                            <span className={s.kpiLabel}>
                                Học viên đang học
                            </span>
                            <span className={`${s.kpiValue} ${s.kpiAccent}`}>
                                {kpi.active_students}
                            </span>
                        </div>
                        <div className={s.kpiCard}>
                            <span className={s.kpiLabel}>Lớp hoạt động</span>
                            <span className={s.kpiValue}>
                                {kpi.active_classes}
                            </span>
                        </div>
                        <div className={s.kpiCard}>
                            <span className={s.kpiLabel}>Chuyên cần TB</span>
                            <span className={`${s.kpiValue} ${s.kpiAccent}`}>
                                {kpi.avg_attendance_rate}%
                            </span>
                        </div>
                        <div className={s.kpiCard}>
                            <span className={s.kpiLabel}>
                                Tỷ lệ tham gia tuần
                            </span>
                            <span className={s.kpiValue}>
                                {kpi.participation_rate}%
                            </span>
                        </div>
                        <div className={s.kpiCard}>
                            <span className={s.kpiLabel}>
                                Chuỗi học TB (ngày)
                            </span>
                            <span className={s.kpiValue}>{kpi.avg_streak}</span>
                        </div>
                        <div className={s.kpiCard}>
                            <span className={s.kpiLabel}>Học viên At-Risk</span>
                            <span className={`${s.kpiValue} ${s.kpiDanger}`}>
                                {kpi.at_risk_students_count}
                            </span>
                        </div>
                    </section>

                    <section className={s.chartsGrid}>
                        <Card
                            variant="glass"
                            mode={cardMode}
                            title="Phễu chuyển đổi Tuyển sinh & Đào tạo"
                            subtitle="Số lượng từ tiếp nhận Leads tới hoàn thành khóa học"
                        >
                            <div className={s.chartBox}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={overview.enrollment_funnel}
                                        layout="vertical"
                                        margin={{ left: 24, right: 16 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis
                                            type="number"
                                            allowDecimals={false}
                                        />
                                        <YAxis
                                            dataKey="stage"
                                            type="category"
                                            width={140}
                                            fontSize={12}
                                        />
                                        <Tooltip />
                                        <Bar
                                            dataKey="count"
                                            name="Số lượng"
                                            fill="#175676"
                                            radius={[0, 6, 6, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            title="Phân bố Chuỗi học tập (Streak)"
                            subtitle="Toàn bộ học viên đang theo học"
                        >
                            <div className={s.chartBox}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={overview.streak_distribution}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="bucket" fontSize={12} />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Bar
                                            dataKey="count"
                                            name="Học viên"
                                            fill="#4ba3c3"
                                            radius={[6, 6, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>
                    </section>

                    {act && (
                        <Card
                            variant="glass"
                            mode={cardMode}
                            title={`Hoạt động học tập & vận hành (${days} ngày gần nhất)`}
                            subtitle={`Chứng chỉ đã cấp toàn hệ thống: ${kpi.certificates_issued}`}
                        >
                            <div className={s.activityGrid}>
                                <div className={s.activityItem}>
                                    <div className={s.activityLabel}>
                                        Bài thi đã nộp
                                    </div>
                                    <div className={s.activityValue}>
                                        {act.tests_submitted}
                                    </div>
                                </div>
                                <div className={s.activityItem}>
                                    <div className={s.activityLabel}>
                                        Lượt ôn Flashcard
                                    </div>
                                    <div className={s.activityValue}>
                                        {act.flashcard_reviews}
                                    </div>
                                </div>
                                <div className={s.activityItem}>
                                    <div className={s.activityLabel}>
                                        Lượt luyện phát âm
                                    </div>
                                    <div className={s.activityValue}>
                                        {act.pronunciation_practices}
                                    </div>
                                </div>
                                <div className={s.activityItem}>
                                    <div className={s.activityLabel}>
                                        Yêu cầu dạy thay
                                    </div>
                                    <div className={s.activityValue}>
                                        {act.substitutions_count}
                                    </div>
                                </div>
                            </div>
                        </Card>
                    )}
                </>
            ) : null}

            <Card
                variant="glass"
                mode={cardMode}
                title="So sánh sức khỏe các lớp học"
                subtitle="Theo dõi sĩ số, tỷ lệ lấp đầy, chuyên cần, streak và học viên cần lưu ý"
            >
                <div className={s.tableToolbar}>
                    <div className={s.searchFieldWrap}>
                        <InputField
                            id="analytics-class-search"
                            label="Tìm kiếm"
                            placeholder="Tìm theo tên lớp, khóa học hoặc giảng viên..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            mode={cardMode}
                            fullWidth
                        />
                    </div>
                </div>

                {classesLoading ? (
                    <Skeleton height={44} variant="rect" count={4} />
                ) : filteredClasses.length === 0 ? (
                    <div className={s.emptyText}>
                        Không tìm thấy lớp học nào.
                    </div>
                ) : (
                    <div className={s.tableWrap}>
                        <table className={s.table}>
                            <thead>
                                <tr>
                                    <th>Lớp học</th>
                                    <th>Khóa học</th>
                                    <th>Giảng viên</th>
                                    <th>Trạng thái</th>
                                    <th>Sĩ số / Lấp đầy</th>
                                    <th>Chuyên cần TB</th>
                                    <th>Streak TB</th>
                                    <th>Điểm TB</th>
                                    <th>At-Risk</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredClasses.map((c) => {
                                    const statusInfo = CLASS_STATUS_META[
                                        c.status?.toLowerCase()
                                    ] ?? {
                                        label: c.status,
                                        variant:
                                            'neutral' as StatusBadgeVariant,
                                    }
                                    return (
                                        <tr key={c.class_id}>
                                            <td>
                                                <strong>{c.class_name}</strong>
                                            </td>
                                            <td>{c.course_name}</td>
                                            <td>{c.teacher_name}</td>
                                            <td>
                                                <StatusBadge
                                                    size="sm"
                                                    variant={statusInfo.variant}
                                                    label={statusInfo.label}
                                                />
                                            </td>
                                            <td>
                                                {c.current_students}/
                                                {c.max_students} ({c.fill_rate}
                                                %)
                                            </td>
                                            <td>{c.avg_attendance_rate}%</td>
                                            <td>{c.avg_streak} ngày</td>
                                            <td>
                                                {c.avg_grade !== null
                                                    ? c.avg_grade
                                                    : '—'}
                                            </td>
                                            <td>
                                                <StatusBadge
                                                    size="sm"
                                                    dot={false}
                                                    variant={
                                                        c.at_risk_count > 0
                                                            ? 'danger'
                                                            : 'info'
                                                    }
                                                    label={String(
                                                        c.at_risk_count
                                                    )}
                                                />
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    )
}
