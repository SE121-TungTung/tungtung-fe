import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getStats } from '@/lib/flashcard'
import Skeleton from '@/components/effect/Skeleton'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import { StudyHeatmap } from '@/components/flashcard/StudyHeatmap'
import { ForgettingCurveChart } from '@/components/flashcard/ForgettingCurveChart'
import { StreakBadge } from '@/components/flashcard/StreakBadge'
import {
    SparklesIcon,
    RotateCwIcon,
    CheckCircleIcon,
    FlameIcon,
    ArrowLeftIcon,
    ArrowRightIcon,
    LayersIcon,
} from '@/components/flashcard/FlashcardIcons'
import styles from './DeckStatsPage.module.css'

export default function DeckStatsPage() {
    const navigate = useNavigate()

    const { data: stats, isLoading } = useQuery({
        queryKey: ['flashcards-stats'],
        queryFn: getStats,
    })

    if (isLoading) {
        return (
            <div className={styles.container}>
                <Skeleton height="130px" />
                <div className={styles.kpiGrid}>
                    {[1, 2, 3, 4].map((i) => (
                        <Skeleton key={i} height="128px" />
                    ))}
                </div>
                <Skeleton height="280px" />
            </div>
        )
    }

    const totalReviews = stats?.totalReviews ?? 0
    const totalMastered = stats?.totalMastered ?? 0
    const dueToday = stats?.dueToday ?? 0
    const streakDays = stats?.streakDays ?? 0
    const masteryRate =
        totalReviews > 0
            ? Math.min(100, Math.round((totalMastered / totalReviews) * 100))
            : 0

    return (
        <div className={styles.container}>
            {/* ── Unified Student Hero Header ─────────────────────────────── */}
            <StudentPageHeader
                badge="Phân tích tiến độ FSRS"
                badgeIcon={<SparklesIcon size={13} />}
                title="Thống kê"
                gradientTitle="Ghi nhớ Flashcard"
                description="Theo dõi hiệu suất ôn tập, biểu đồ đường cong quên lãng và nhịp học từ vựng hằng ngày."
                actions={
                    <>
                        <button
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={() => navigate('/student/flashcards')}
                        >
                            <ArrowLeftIcon size={15} />
                            <span>Thư viện bộ thẻ</span>
                        </button>
                        <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={() => navigate('/student/flashcards')}
                        >
                            <span>Bắt đầu ôn tập</span>
                            <ArrowRightIcon size={15} />
                        </button>
                    </>
                }
            />

            {/* ── Clean 4-Column Glass KPI Grid ───────────────────────────── */}
            <section className={styles.kpiGrid} aria-label="Chỉ số tổng quan">
                <article className={styles.kpiCard}>
                    <div className={styles.kpiTop}>
                        <span className={styles.kpiLabel}>Tổng lượt ôn</span>
                        <RotateCwIcon
                            size={16}
                            className={styles.iconPrimary}
                        />
                    </div>
                    <div className={styles.kpiValue}>{totalReviews}</div>
                    <p className={styles.kpiSub}>
                        Lượt đánh giá trí nhớ toàn thời gian
                    </p>
                </article>

                <article className={styles.kpiCard}>
                    <div className={styles.kpiTop}>
                        <span className={styles.kpiLabel}>Đã ghi nhớ sâu</span>
                        <CheckCircleIcon
                            size={16}
                            className={styles.iconSuccess}
                        />
                    </div>
                    <div
                        className={`${styles.kpiValue} ${styles.valueSuccess}`}
                    >
                        {totalMastered}
                    </div>
                    <p className={styles.kpiSub}>
                        Thẻ đạt chu kỳ ổn định trên 21 ngày
                    </p>
                </article>

                <article className={styles.kpiCard}>
                    <div className={styles.kpiTop}>
                        <span className={styles.kpiLabel}>Cần ôn hôm nay</span>
                        <FlameIcon size={16} className={styles.iconSecondary} />
                    </div>
                    <div
                        className={`${styles.kpiValue} ${dueToday > 0 ? styles.valueSecondary : ''}`}
                    >
                        {dueToday}
                    </div>
                    <p className={styles.kpiSub}>
                        {dueToday > 0
                            ? 'Ôn ngay để giữ xác suất nhớ trên 90%'
                            : 'Đã hoàn thành hết thẻ đến hạn hôm nay'}
                    </p>
                </article>

                <article className={styles.kpiCard}>
                    <div className={styles.kpiTop}>
                        <span className={styles.kpiLabel}>Chuỗi ngày học</span>
                        <SparklesIcon size={16} className={styles.iconAccent} />
                    </div>
                    <div className={styles.streakSlot}>
                        <StreakBadge streakDays={streakDays} />
                    </div>
                    <p className={styles.kpiSub}>
                        Duy trì ôn mỗi ngày để củng cố phản xạ
                    </p>
                </article>
            </section>

            {/* ── Refined FSRS Insight Strip ──────────────────────────────── */}
            <section className={styles.insightStrip}>
                <div className={styles.insightInfo}>
                    <div className={styles.insightTitleRow}>
                        <LayersIcon size={16} className={styles.iconPrimary} />
                        <h2 className={styles.insightTitle}>
                            Thuật toán lặp lại ngắt quãng FSRS
                        </h2>
                    </div>
                    <p className={styles.insightDesc}>
                        Hệ thống tự động ước lượng đường cong trí nhớ từng thẻ
                        và nhắc bạn ôn lại đúng thời điểm sắp quên.
                    </p>
                </div>

                <div className={styles.insightMetrics}>
                    <div className={styles.metricBlock}>
                        <span className={styles.metricLabel}>Mục tiêu nhớ</span>
                        <span className={styles.metricValue}>90%</span>
                    </div>
                    <div className={styles.metricDivider} aria-hidden="true" />
                    <div className={styles.metricBlock}>
                        <span className={styles.metricLabel}>
                            Tỷ lệ thuộc sâu
                        </span>
                        <span className={styles.metricValue}>
                            {masteryRate}%
                        </span>
                    </div>
                    <div className={styles.metricDivider} aria-hidden="true" />
                    <div className={styles.metricBlock}>
                        <span className={styles.metricLabel}>Chu kỳ ôn</span>
                        <span className={styles.metricValueText}>Tự động</span>
                    </div>
                </div>
            </section>

            {/* ── Charts Section ──────────────────────────────────────────── */}
            <section className={styles.chartsGrid}>
                {stats?.heatmap && stats.heatmap.length > 0 && (
                    <StudyHeatmap data={stats.heatmap} />
                )}

                <ForgettingCurveChart
                    stability={7}
                    dueDateDaysFromNow={dueToday > 0 ? 0 : 3}
                />
            </section>
        </div>
    )
}
