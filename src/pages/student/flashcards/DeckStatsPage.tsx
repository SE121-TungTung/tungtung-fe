import { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import styles from './DeckStatsPage.module.css'
import { getDeckDetail, getStats, getDeckCards } from '@/lib/flashcard'
import type {
    FlashcardDeck,
    FlashcardStats,
    Flashcard,
} from '@/types/flashcard'
import { FSRSState } from '@/types/flashcard'
import { ForgettingCurveChart } from '@/components/flashcard/ForgettingCurveChart'
import { StudyHeatmap } from '@/components/flashcard/StudyHeatmap'
import { StreakBadge } from '@/components/flashcard/StreakBadge'
import SaveWordModal from '@/components/feature/exams/SaveWordModal'

const STATUS_LABELS: Record<string, string> = {
    [FSRSState.NEW]: 'Thẻ Mới',
    [FSRSState.LEARNING]: 'Đang học',
    [FSRSState.REVIEW]: 'Đã thuộc',
    [FSRSState.RELEARNING]: 'Đang học lại',
}

export default function DeckStatsPage() {
    const { deckId } = useParams<{ deckId: string }>()
    const navigate = useNavigate()
    const [deck, setDeck] = useState<FlashcardDeck | null>(null)
    const [stats, setStats] = useState<FlashcardStats | null>(null)
    const [loading, setLoading] = useState(true)

    // Cards list state
    const [cards, setCards] = useState<Flashcard[]>([])
    const [totalCards, setTotalCards] = useState(0)
    const [page, setPage] = useState(1)
    const [loadingCards, setLoadingCards] = useState(false)
    const limit = 20

    // Add card modal
    const [showAddModal, setShowAddModal] = useState(false)

    const loadData = useCallback(async () => {
        if (!deckId) return
        try {
            const [deckData, statsData] = await Promise.all([
                getDeckDetail(deckId),
                getStats().catch(() => null),
            ])
            setDeck(deckData)
            setStats(statsData)
        } catch (error) {
            console.error('Lỗi khi tải dữ liệu thống kê:', error)
        } finally {
            setLoading(false)
        }
    }, [deckId])

    const loadCards = useCallback(
        async (pageNum: number) => {
            if (!deckId) return
            setLoadingCards(true)
            try {
                const res = await getDeckCards(deckId, pageNum, limit)
                setCards(res.cards)
                setTotalCards(res.total)
            } catch (error) {
                console.error('Lỗi khi tải danh sách thẻ:', error)
            } finally {
                setLoadingCards(false)
            }
        },
        [deckId]
    )

    useEffect(() => {
        loadData()
    }, [loadData])

    useEffect(() => {
        loadCards(page)
    }, [loadCards, page])

    if (loading) {
        return <div className={styles.loading}>Đang tải thống kê...</div>
    }

    if (!deck || !stats) {
        return <div className={styles.error}>Không tìm thấy dữ liệu</div>
    }

    const averageStability = (stats.averageRetention ?? 0) > 0 ? 5 : 2

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div className={styles.headerTitle}>
                    <Link
                        to="/student/flashcards"
                        className={styles.backButton}
                    >
                        &larr; Quay lại
                    </Link>
                    <h1>{deck.title}</h1>
                </div>
                <div className={styles.headerActions}>
                    <button
                        className={`${styles.studyBtn} ${deck.dueTodayCount > 0 ? styles.studyBtnActive : ''}`}
                        disabled={deck.dueTodayCount === 0}
                        onClick={() =>
                            navigate(`/student/flashcards/${deck.id}/study`)
                        }
                    >
                        {deck.dueTodayCount > 0
                            ? `Ôn ngay (${deck.dueTodayCount})`
                            : 'Đã ôn xong ✓'}
                    </button>
                    <StreakBadge streakDays={stats.streakDays} />
                </div>
            </div>

            <div className={styles.summaryGrid}>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>Thẻ đã thuộc</span>
                    <span className={styles.statValue}>
                        {stats.totalMastered}
                    </span>
                </div>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>Tổng lượt ôn tập</span>
                    <span className={styles.statValue}>
                        {stats.totalReviewed ?? stats.totalReviews}
                    </span>
                </div>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>
                        Tỷ lệ nhớ trung bình
                    </span>
                    <span className={styles.statValue}>
                        {((stats.averageRetention ?? 0.85) * 100).toFixed(1)}%
                    </span>
                </div>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>
                        Số lần quên (Lapses)
                    </span>
                    <span className={styles.statValue}>
                        {stats.lapsesCount ?? 0}
                    </span>
                </div>
            </div>

            <div className={styles.chartsGrid}>
                <div className={styles.chartCol}>
                    <ForgettingCurveChart
                        stability={averageStability}
                        dueDateDaysFromNow={3}
                    />
                </div>
            </div>

            <div className={styles.heatmapSection}>
                <StudyHeatmap data={stats.heatmap || []} />
            </div>

            <div className={styles.cardListSection}>
                <div className={styles.cardListHeader}>
                    <h2>Danh sách thẻ ({totalCards})</h2>
                    <button
                        className={styles.addCardBtn}
                        onClick={() => setShowAddModal(true)}
                    >
                        + Thêm thẻ mới
                    </button>
                </div>

                {loadingCards ? (
                    <div className={styles.loadingCards}>
                        Đang tải danh sách thẻ...
                    </div>
                ) : cards.length === 0 ? (
                    <div className={styles.emptyCards}>
                        Chưa có thẻ nào trong bộ này.
                    </div>
                ) : (
                    <div className={styles.tableWrapper}>
                        <table className={styles.cardsTable}>
                            <thead>
                                <tr>
                                    <th>Từ vựng</th>
                                    <th>Phiên âm</th>
                                    <th>Nghĩa (VI)</th>
                                    <th>Trạng thái</th>
                                </tr>
                            </thead>
                            <tbody>
                                {cards.map((card) => {
                                    const stateStr = card.reviewState
                                        ? STATUS_LABELS[card.reviewState]
                                        : STATUS_LABELS[FSRSState.NEW]
                                    return (
                                        <tr key={card.id}>
                                            <td className={styles.tdWord}>
                                                <strong>{card.word}</strong>
                                                {card.wordType && (
                                                    <span
                                                        className={
                                                            styles.wordType
                                                        }
                                                    >
                                                        {card.wordType}
                                                    </span>
                                                )}
                                            </td>
                                            <td>{card.ipa || '-'}</td>
                                            <td>
                                                {card.definitionVi ||
                                                    card.definitionEn ||
                                                    '-'}
                                            </td>
                                            <td>
                                                <span
                                                    className={`${styles.statusBadge} ${styles['status_' + (card.reviewState || 'new')]}`}
                                                >
                                                    {stateStr}
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>

                        {totalCards > limit && (
                            <div className={styles.pagination}>
                                <button
                                    disabled={page === 1}
                                    onClick={() => setPage((p) => p - 1)}
                                >
                                    Trước
                                </button>
                                <span>
                                    Trang {page} /{' '}
                                    {Math.ceil(totalCards / limit)}
                                </span>
                                <button
                                    disabled={
                                        page >= Math.ceil(totalCards / limit)
                                    }
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    Sau
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {showAddModal && (
                <SaveWordModal
                    initialWord=""
                    onClose={() => setShowAddModal(false)}
                    onSuccess={() => {
                        setShowAddModal(false)
                        loadCards(page)
                        loadData() // refresh stats & due count
                    }}
                />
            )}
        </div>
    )
}
