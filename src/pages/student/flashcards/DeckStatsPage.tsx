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
                badge="Theo dõi trí nhớ"
                badgeIcon={<SparklesIcon size={13} />}
                title="Tiến độ ghi nhớ"
                gradientTitle="Từ vựng Flashcard"
                description="Xem số từ bạn đã nhớ, lịch nhắc ôn hằng ngày và nhịp học đều đặn."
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
                            ? 'Ôn ngay trước khi từ bắt đầu mờ đi'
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

            {/* ── Plain-Vietnamese Schedule Strip ─────────────────────────── */}
            <section className={styles.insightStrip}>
                <div className={styles.insightInfo}>
                    <div className={styles.insightTitleRow}>
                        <LayersIcon size={16} className={styles.iconPrimary} />
                        <h2 className={styles.insightTitle}>
                            Lịch ôn tự động giãn dần
                        </h2>
                    </div>
                    <p className={styles.insightDesc}>
                        Những từ bạn đã nhớ vẫn sẽ được nhắc ôn lại sau khoảng
                        thời gian giãn dần (1, 4, 11, 28 ngày...) để ghi nhớ lâu
                        dài.
                    </p>
                </div>

                <div className={styles.insightMetrics}>
                    <div className={styles.metricBlock}>
                        <span className={styles.metricLabel}>Mục tiêu nhớ</span>
                        <span className={styles.metricValue}>90%</span>
                    </div>
                    <div className={styles.metricDivider} aria-hidden="true" />
                    <div className={styles.metricBlock}>
                        <span className={styles.metricLabel}>Tỷ lệ đã nhớ</span>
                        <span className={styles.metricValue}>
                            {masteryRate}%
                        </span>
                    </div>
                    <div className={styles.metricDivider} aria-hidden="true" />
                    <div className={styles.metricBlock}>
                        <span className={styles.metricLabel}>Nhắc ôn</span>
                        <span className={styles.metricValueText}>
                            08:00 & 20:00
                        </span>
                    </div>
                </div>
            </section>

            {/* ── Heatmap (Student-facing) ────────────────────────────────── */}
            {stats?.heatmap && stats.heatmap.length > 0 && (
                <section className={styles.chartsGrid}>
                    <StudyHeatmap data={stats.heatmap} />
                </section>
            )}

            {/* ── Collapsible Technical FSRS Panel (For Staff / Jury) ─────── */}
            <details className={styles.algoDetails}>
                <summary className={styles.algoSummary}>
                    Phân tích thuật toán (FSRS v4)
                </summary>
                <div className={styles.algoBody}>
                    <div className={styles.algoMeta}>
                        Chấm trực tiếp (quiz):{' '}
                        <strong>{stats?.quizGradedCount ?? 0}</strong> thẻ · Suy
                        luận hành vi:{' '}
                        <strong>{stats?.inferredCount ?? 0}</strong> thẻ · Cần
                        ôn sớm: <strong>{stats?.requeueCount ?? 0}</strong> thẻ
                        · Stability trung bình (S):{' '}
                        <strong>
                            {(stats?.avgStability ?? 0).toFixed(2)} ngày
                        </strong>
                    </div>
                    <ForgettingCurveChart
                        stability={Math.max(1, stats?.avgStability || 4.14)}
                        dueDateDaysFromNow={dueToday > 0 ? 0 : 3}
                    />
                </div>
            </details>
        </div>
    )
}
