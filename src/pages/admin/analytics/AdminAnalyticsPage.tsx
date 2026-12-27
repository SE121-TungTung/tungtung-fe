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
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import Skeleton from '@/components/effect/Skeleton'
import {
    downloadCenterAnalyticsExcel,
    getCenterClassesComparison,
    getCenterOverview,
} from '@/lib/analytics'
import { useDialog } from '@/hooks/useDialog'
import s from './AdminAnalyticsPage.module.css'

export default function AdminAnalyticsPage() {
    const { alert } = useDialog()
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
        const kw = search.trim().toLowerCase()
        if (!kw) return classes
        return classes.filter(
            (c) =>
                c.class_name.toLowerCase().includes(kw) ||
                c.course_name.toLowerCase().includes(kw) ||
                c.teacher_name.toLowerCase().includes(kw)
        )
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
            <header className={s.header}>
                <div>
                    <h1 className={s.title}>
                        Báo cáo &amp; Thống kê Trung tâm
                    </h1>
                    <p className={s.subtitle}>
                        Theo dõi chỉ số từ vi mô (chuỗi học tập, điểm danh) đến
                        vĩ mô (tỷ lệ tham gia, phễu tuyển sinh, sức khỏe từng
                        lớp).
                    </p>
                </div>
                <div className={s.headerControls}>
                    <select
                        className={s.rangeSelect}
                        value={days}
                        onChange={(e) => setDays(Number(e.target.value))}
                    >
                        <option value={7}>7 ngày gần nhất</option>
                        <option value={30}>30 ngày gần nhất</option>
                        <option value={90}>90 ngày gần nhất</option>
                    </select>
                    <ButtonPrimary
                        size="sm"
                        loading={isExporting}
                        onClick={() => void handleExportExcel()}
                    >
                        Xuất báo cáo Excel
                    </ButtonPrimary>
                </div>
            </header>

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
                title="So sánh sức khỏe các lớp học"
                subtitle="Theo dõi sĩ số, tỷ lệ lấp đầy, chuyên cần, streak và học viên cần lưu ý"
            >
                <div className={s.tableToolbar}>
                    <input
                        className={s.searchInput}
                        placeholder="Lọc theo tên lớp, khóa học hoặc giảng viên..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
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
                                {filteredClasses.map((c) => (
                                    <tr key={c.class_id}>
                                        <td>
                                            <strong>{c.class_name}</strong>
                                        </td>
                                        <td>{c.course_name}</td>
                                        <td>{c.teacher_name}</td>
                                        <td>{c.status}</td>
                                        <td>
                                            {c.current_students}/
                                            {c.max_students} ({c.fill_rate}%)
                                        </td>
                                        <td>{c.avg_attendance_rate}%</td>
                                        <td>{c.avg_streak} ngày</td>
                                        <td>
                                            {c.avg_grade !== null
                                                ? c.avg_grade
                                                : '—'}
                                        </td>
                                        <td>
                                            <span
                                                className={
                                                    c.at_risk_count > 0
                                                        ? s.riskBadge
                                                        : s.okBadge
                                                }
                                            >
                                                {c.at_risk_count}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    )
}
