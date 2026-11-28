import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import styles from './FlipCardStudyPage.module.css'
import { FlipCard } from '@/components/flashcard/FlipCard'
import { getDueCards, submitReview, getDeckDetail } from '@/lib/flashcard'
import { starCard } from '@/lib/self-study'
import {
    type Flashcard,
    type FlashcardDeck,
    FSRSRating,
    type FlashcardReview,
} from '@/types/flashcard'

// ── Session Summary Screen ────────────────────────────────────────────────────
interface SessionSummaryProps {
    total: number
    ratingCounts: Record<FSRSRating, number>
    onRestart: () => void
    onExit: () => void
    duration: number // seconds
}

function SessionSummary({
    total,
    ratingCounts,
    onRestart,
    onExit,
    duration,
}: SessionSummaryProps) {
    const minutes = Math.floor(duration / 60)
    const seconds = duration % 60
    const score =
        total > 0
            ? Math.round(
                  ((ratingCounts[FSRSRating.GOOD] +
                      ratingCounts[FSRSRating.EASY]) /
                      total) *
                      100
              )
            : 0

    const colors = [
        {
            label: 'Again',
            count: ratingCounts[FSRSRating.AGAIN],
            color: '#d62839',
        },
        {
            label: 'Hard',
            count: ratingCounts[FSRSRating.HARD],
            color: '#ea580c',
        },
        {
            label: 'Good',
            count: ratingCounts[FSRSRating.GOOD],
            color: '#16a34a',
        },
        {
            label: 'Easy',
            count: ratingCounts[FSRSRating.EASY],
            color: '#175676',
        },
    ]

    return (
        <div className={styles.summaryScreen}>
            <div className={styles.summaryCard}>
                {/* Trophy / score */}
                <div className={styles.summaryIcon}>
                    {score >= 80 ? 'Xuất sắc' : score >= 60 ? 'Tốt' : 'Cố gắng'}
                </div>
                <h2 className={styles.summaryTitle}>Hoàn thành phiên ôn!</h2>
                <p className={styles.summarySubtitle}>
                    Bạn đã ôn <strong>{total}</strong> thẻ trong{' '}
                    <strong>
                        {minutes > 0 ? `${minutes}m ` : ''}
                        {seconds}s
                    </strong>
                </p>

                {/* Score ring */}
                <div
                    className={styles.scoreRing}
                    aria-label={`Điểm nhớ: ${score}%`}
                >
                    <svg
                        viewBox="0 0 100 100"
                        className={styles.scoreCircle}
                        aria-hidden="true"
                    >
                        <circle
                            cx="50"
                            cy="50"
                            r="42"
                            fill="none"
                            stroke="var(--color-border-soft)"
                            strokeWidth="8"
                        />
                        <circle
                            cx="50"
                            cy="50"
                            r="42"
                            fill="none"
                            stroke={
                                score >= 80
                                    ? '#16a34a'
                                    : score >= 60
                                      ? '#ea580c'
                                      : '#d62839'
                            }
                            strokeWidth="8"
                            strokeDasharray={`${(2 * Math.PI * 42 * score) / 100} ${2 * Math.PI * 42}`}
                            strokeLinecap="round"
                            transform="rotate(-90 50 50)"
                        />
                    </svg>
                    <div className={styles.scoreText}>
                        <span className={styles.scoreValue}>{score}%</span>
                        <span className={styles.scoreLabel}>Nhớ được</span>
                    </div>
                </div>

                {/* Rating breakdown bar */}
                <div className={styles.breakdownBar}>
                    {colors.map(({ label, count, color }) =>
                        count > 0 ? (
                            <div
                                key={label}
                                className={styles.breakdownSegment}
                                style={{ flex: count, background: color }}
                                title={`${label}: ${count}`}
                            />
                        ) : null
                    )}
                </div>

                {/* Counts */}
                <div className={styles.counts}>
                    {colors.map(({ label, count, color }) => (
                        <div key={label} className={styles.countItem}>
                            <div
                                className={styles.countDot}
                                style={{ background: color }}
                            />
                            <span className={styles.countLabel}>{label}</span>
                            <span
                                className={styles.countValue}
                                style={{ color }}
                            >
                                {count}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Actions */}
                <div className={styles.summaryActions}>
                    <button className={styles.exitBtn} onClick={onExit}>
                        ← Về danh sách
                    </button>
                    {ratingCounts[FSRSRating.AGAIN] > 0 && (
                        <button
                            className={styles.restartBtn}
                            onClick={onRestart}
                        >
                            Ôn lại {ratingCounts[FSRSRating.AGAIN]} thẻ khó
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}

// ── Main Study Page ───────────────────────────────────────────────────────────
export default function FlipCardStudyPage() {
    const { deckId } = useParams<{ deckId: string }>()
    const navigate = useNavigate()

    const [deck, setDeck] = useState<FlashcardDeck | null>(null)
    const [queue, setQueue] = useState<Flashcard[]>([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [sessionDone, setSessionDone] = useState(false)
    const [starredOnly, setStarredOnly] = useState(false)
    const [ratingCounts, setRatingCounts] = useState<
        Record<FSRSRating, number>
    >({
        [FSRSRating.AGAIN]: 0,
        [FSRSRating.HARD]: 0,
        [FSRSRating.GOOD]: 0,
        [FSRSRating.EASY]: 0,
    })

    // For estimated intervals from last review
    const [lastReview, setLastReview] = useState<FlashcardReview | null>(null)

    // Session timer
    const startTimeRef = useRef(Date.now())
    const [elapsed, setElapsed] = useState(0)

    // Load cards on mount
    const loadSession = useCallback(async () => {
        if (!deckId) return
        setIsLoading(true)
        setError(null)
        try {
            const [dueCards, deckInfo] = await Promise.all([
                getDueCards(deckId, 50),
                getDeckDetail(deckId),
            ])
            const visibleCards = starredOnly
                ? dueCards.filter((card) => card.isStarred)
                : dueCards
            if (visibleCards.length === 0) {
                setQueue([])
                setSessionDone(true)
            } else {
                setQueue(visibleCards)
                setCurrentIndex(0)
            }
            setDeck(deckInfo)
            setRatingCounts({
                [FSRSRating.AGAIN]: 0,
                [FSRSRating.HARD]: 0,
                [FSRSRating.GOOD]: 0,
                [FSRSRating.EASY]: 0,
            })
            startTimeRef.current = Date.now()
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Không thể tải thẻ ôn tập'
            )
        } finally {
            setIsLoading(false)
        }
    }, [deckId, starredOnly])

    useEffect(() => {
        void loadSession()
    }, [loadSession])

    // Tick timer while studying
    useEffect(() => {
        if (sessionDone || isLoading) return
        const interval = setInterval(() => {
            setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000))
        }, 1000)
        return () => clearInterval(interval)
    }, [sessionDone, isLoading])

    const handleRate = useCallback(
        async (cardId: string, rating: FSRSRating) => {
            // Submit to backend
            const review = await submitReview({ card_id: cardId, rating })
            setLastReview(review)

            // Update rating counts
            setRatingCounts((prev) => ({
                ...prev,
                [rating]: prev[rating] + 1,
            }))

            // Advance to next card (small delay so rated state shows)
            setTimeout(() => {
                const nextIndex = currentIndex + 1
                if (nextIndex >= queue.length) {
                    setElapsed(
                        Math.floor((Date.now() - startTimeRef.current) / 1000)
                    )
                    setSessionDone(true)
                } else {
                    setCurrentIndex(nextIndex)
                    setLastReview(null)
                }
            }, 350)
        },
        [currentIndex, queue.length]
    )

    const handleToggleStar = useCallback(async (cardId: string) => {
        const result = await starCard(cardId)
        setQueue((current) =>
            current.map((card) =>
                card.id === cardId
                    ? { ...card, isStarred: result.is_starred }
                    : card
            )
        )
        return result.is_starred
    }, [])

    const handleRestart = useCallback(() => {
        void loadSession()
        setSessionDone(false)
    }, [loadSession])

    const handleExit = useCallback(() => {
        navigate('/student/flashcards')
    }, [navigate])

    const handleFinishEarly = useCallback(() => {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000))
        setSessionDone(true)
    }, [])

    // ── Render ────────────────────────────────────────────────────────────────
    if (isLoading) {
        return (
            <div className={styles.loadingScreen}>
                <div className={styles.loadingSpinner} />
                <p>Đang tải thẻ ôn tập...</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className={styles.errorScreen}>
                <p className={styles.errorMsg}>⚠️ {error}</p>
                <button
                    onClick={() => void loadSession()}
                    className={styles.retryBtn}
                >
                    Thử lại
                </button>
                <button onClick={handleExit} className={styles.exitBtn}>
                    Về danh sách
                </button>
            </div>
        )
    }

    if (sessionDone) {
        if (queue.length === 0 && starredOnly) {
            return (
                <div className={styles.emptyStarred}>
                    <h2>Chưa có thẻ gắn sao cần ôn</h2>
                    <p>Gắn sao thẻ khó nhớ để tạo danh sách ôn riêng.</p>
                    <button
                        onClick={() => {
                            setStarredOnly(false)
                            setSessionDone(false)
                        }}
                        className={styles.retryBtn}
                    >
                        Xem tất cả thẻ
                    </button>
                    <button onClick={handleExit} className={styles.exitBtn}>
                        Về danh sách
                    </button>
                </div>
            )
        }
        return (
            <SessionSummary
                total={queue.length}
                ratingCounts={ratingCounts}
                onRestart={handleRestart}
                onExit={handleExit}
                duration={elapsed}
            />
        )
    }

    const currentCard = queue[currentIndex]

    return (
        <div className={styles.studyPage}>
            {/* Top bar */}
            <header className={styles.topBar}>
                <button
                    className={styles.backBtn}
                    onClick={handleExit}
                    aria-label="Quay lại"
                >
                    ← Thoát
                </button>
                <div className={styles.deckName}>{deck?.title ?? 'Ôn tập'}</div>
                <button
                    className={styles.starFilter}
                    aria-pressed={starredOnly}
                    onClick={() => {
                        setStarredOnly((value) => !value)
                        setSessionDone(false)
                    }}
                >
                    {starredOnly ? '★ Chỉ thẻ gắn sao' : '☆ Tất cả thẻ'}
                </button>
                <div className={styles.timer}>
                    Thời gian ôn tập:{' '}
                    {Math.floor(elapsed / 60)
                        .toString()
                        .padStart(2, '0')}
                    :{(elapsed % 60).toString().padStart(2, '0')}
                    <button
                        className={styles.finishEarlyBtn}
                        onClick={handleFinishEarly}
                        style={{
                            marginLeft: '1rem',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '4px',
                            background: '#3b82f6',
                            color: 'white',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.875rem',
                        }}
                        title="Kết thúc sớm và xem kết quả"
                    >
                        Hoàn thành sớm
                    </button>
                </div>
            </header>

            <div className={styles.shortcutHint} aria-hidden="true">
                Hướng dẫn thao tác bằng bàn phím:
                <span className={styles.kbKey}>Space</span> Xem đáp án
                &nbsp;·&nbsp;
                <span className={styles.kbKey}>1</span> Học lại &nbsp;·&nbsp;
                <span className={styles.kbKey}>2</span> Khó nhớ &nbsp;·&nbsp;
                <span className={styles.kbKey}>3</span> Nhớ tốt &nbsp;·&nbsp;
                <span className={styles.kbKey}>4</span> Quá dễ
            </div>

            {/* Card */}
            <div className={styles.cardArea}>
                {currentCard && (
                    <FlipCard
                        key={currentCard.id}
                        card={currentCard}
                        onRate={handleRate}
                        index={currentIndex + 1}
                        total={queue.length}
                        onToggleStar={handleToggleStar}
                        estimatedIntervals={
                            lastReview
                                ? {
                                      [FSRSRating.AGAIN]: 0,
                                      [FSRSRating.HARD]: 1,
                                      [FSRSRating.GOOD]:
                                          lastReview.intervalDays,
                                      [FSRSRating.EASY]: Math.round(
                                          lastReview.intervalDays * 2.5
                                      ),
                                  }
                                : undefined
                        }
                    />
                )}
            </div>
        </div>
    )
}
