import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './DeckListPage.module.css'
import { getDeckList, getStats } from '@/lib/flashcard'
import {
    cloneCustomDeck,
    getCustomDecks,
    type CustomDeck,
} from '@/lib/self-study'
import CreateCustomDeckModal from './CreateCustomDeckModal'
import {
    type FlashcardDeck,
    type FlashcardStats,
    DeckTopic,
    DeckLevel,
    DECK_LEVEL_LABELS,
    DECK_TOPIC_LABELS,
} from '@/types/flashcard'

// ── Skeleton loader ───────────────────────────────────────────────────────────
function DeckSkeleton() {
    return (
        <div className={styles.skeletonCard} aria-hidden="true">
            <div className={`${styles.skEl} ${styles.skCover}`} />
            <div className={styles.skContent}>
                <div className={`${styles.skEl} ${styles.skTitle}`} />
                <div className={`${styles.skEl} ${styles.skDesc}`} />
                <div className={styles.skMeta}>
                    <div className={`${styles.skEl} ${styles.skBadge}`} />
                    <div className={`${styles.skEl} ${styles.skBadge}`} />
                </div>
                <div className={`${styles.skEl} ${styles.skProgress}`} />
            </div>
        </div>
    )
}

// ── Deck Card ─────────────────────────────────────────────────────────────────
function DeckCard({
    deck,
    onClick,
    onClone,
    cloning,
}: {
    deck: FlashcardDeck
    onClick: () => void
    onClone?: () => void
    cloning?: boolean
}) {
    const masteryRate =
        deck.cardCount > 0
            ? Math.round(
                  ((deck.cardCount - deck.dueTodayCount) / deck.cardCount) * 100
              )
            : 0

    const hasDue = deck.dueTodayCount > 0

    return (
        <article
            className={`${styles.deckCard} ${hasDue ? styles.hasDue : ''}`}
            onClick={onClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick()}
            aria-label={`Deck ${deck.title} — ${deck.dueTodayCount} thẻ cần ôn`}
        >
            {/* Cover */}
            <div className={styles.cover}>
                {deck.coverImageUrl ? (
                    <img
                        src={deck.coverImageUrl}
                        alt={deck.title}
                        loading="lazy"
                    />
                ) : (
                    <div className={styles.coverPlaceholder}>
                        <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533zM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103z" />
                        </svg>
                    </div>
                )}
                {/* Due today badge */}
                {hasDue && (
                    <div
                        className={styles.dueBadge}
                        aria-label={`${deck.dueTodayCount} thẻ cần ôn hôm nay`}
                    >
                        {deck.dueTodayCount > 99 ? '99+' : deck.dueTodayCount}
                    </div>
                )}
            </div>

            {/* Content */}
            <div className={styles.content}>
                {/* Header row */}
                <div className={styles.cardHeader}>
                    <h3 className={styles.title}>{deck.title}</h3>
                    <div className={styles.badges}>
                        {deck.level && (
                            <span
                                className={`${styles.badge} ${styles[`level_${deck.level}`]}`}
                            >
                                {DECK_LEVEL_LABELS[deck.level]}
                            </span>
                        )}
                        {deck.topicTag && (
                            <span
                                className={`${styles.badge} ${styles.topicBadge}`}
                            >
                                {DECK_TOPIC_LABELS[deck.topicTag]}
                            </span>
                        )}
                    </div>
                </div>

                {deck.description && (
                    <p className={styles.description}>{deck.description}</p>
                )}

                {/* Stats */}
                <div className={styles.stats}>
                    <span className={styles.statItem}>
                        <svg
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M9 4.804A7.968 7.968 0 0 0 5.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 0 1 5.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0 1 14.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0 0 14.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 1 1-2 0V4.804z" />
                        </svg>
                        {deck.cardCount} thẻ
                    </span>
                    {hasDue && (
                        <span className={styles.dueText}>
                            {deck.dueTodayCount} thẻ cần ôn hôm nay
                        </span>
                    )}
                </div>

                {/* Mastery progress */}
                <div className={styles.progressSection}>
                    <div className={styles.progressLabel}>
                        <span>Đã thuộc</span>
                        <span>{masteryRate}%</span>
                    </div>
                    <div className={styles.progressTrack}>
                        <div
                            className={styles.progressValue}
                            style={{ width: `${masteryRate}%` }}
                        />
                    </div>
                </div>

                {/* CTA */}
                {deck.isPublic && onClone && (
                    <button
                        className={styles.cloneBtn}
                        onClick={(event) => {
                            event.stopPropagation()
                            onClone()
                        }}
                        disabled={cloning}
                    >
                        {cloning ? 'Đang sao chép…' : '＋ Sao chép bộ thẻ'}
                    </button>
                )}
                <button
                    className={`${styles.ctaBtn} ${hasDue ? styles.ctaActive : styles.ctaIdle}`}
                    onClick={(e) => {
                        e.stopPropagation()
                        onClick()
                    }}
                    disabled={!hasDue}
                    aria-disabled={!hasDue}
                >
                    {hasDue ? (
                        <>
                            <svg
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                aria-hidden="true"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM9.555 7.168A1 1 0 0 0 8 8v4a1 1 0 0 0 1.555.832l3-2a1 1 0 0 0 0-1.664l-3-2z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            Ôn ngay ({deck.dueTodayCount})
                        </>
                    ) : (
                        'Đã ôn xong hôm nay ✓'
                    )}
                </button>
            </div>
        </article>
    )
}

// ── Stats Bar ─────────────────────────────────────────────────────────────────
function StatsBar({ stats }: { stats: FlashcardStats }) {
    return (
        <div className={styles.statsBar}>
            <div className={styles.statTile}>
                <div className={styles.statValue}>{stats.streakDays}</div>
                <div className={styles.statLabel}>Streak ngày</div>
            </div>
            <div className={styles.statTile}>
                <div className={styles.statValue}>{stats.dueToday}</div>
                <div className={styles.statLabel}>Cần ôn hôm nay</div>
            </div>
            <div className={styles.statTile}>
                <div className={styles.statValue}>{stats.totalMastered}</div>
                <div className={styles.statLabel}>Đã thuộc</div>
            </div>
            <div className={styles.statTile}>
                <div className={styles.statValue}>{stats.totalReviews}</div>
                <div className={styles.statLabel}>Tổng lần ôn</div>
            </div>
        </div>
    )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function DeckListPage() {
    const navigate = useNavigate()
    const [decks, setDecks] = useState<FlashcardDeck[]>([])
    const [customDecks, setCustomDecks] = useState<CustomDeck[]>([])
    const [stats, setStats] = useState<FlashcardStats | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Filter state
    const [topicFilter, setTopicFilter] = useState<DeckTopic | ''>('')
    const [levelFilter, setLevelFilter] = useState<DeckLevel | ''>('')
    const [showCreate, setShowCreate] = useState(false)
    const [cloningId, setCloningId] = useState<string | null>(null)
    const [actionError, setActionError] = useState('')

    const loadData = useCallback(async () => {
        setIsLoading(true)
        setError(null)
        try {
            const [deckData, statsData, personalDeckData] = await Promise.all([
                getDeckList({
                    page: 1,
                    limit: 50,
                    topic_tag: topicFilter || undefined,
                    level: levelFilter || undefined,
                }),
                getStats().catch(() => null), // Stats is optional, don't block on failure
                getCustomDecks().catch(() => ({
                    items: [],
                    total: 0,
                    page: 1,
                    size: 100,
                    total_pages: 0,
                })),
            ])
            setDecks(deckData.decks)
            setCustomDecks(personalDeckData.items)
            setStats(statsData)
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Không thể tải dữ liệu'
            )
        } finally {
            setIsLoading(false)
        }
    }, [topicFilter, levelFilter])

    useEffect(() => {
        void loadData()
    }, [loadData])

    const handleStudyDeck = (deckId: string) => {
        navigate(`/student/flashcards/${deckId}/stats`)
    }

    const handleClone = async (deckId: string) => {
        setCloningId(deckId)
        setActionError('')
        try {
            await cloneCustomDeck(deckId)
            await loadData()
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : 'Không thể sao chép bộ thẻ'
            )
        } finally {
            setCloningId(null)
        }
    }

    return (
        <main className={styles.page}>
            {/* Page header */}
            <header className={styles.header}>
                <div className={styles.headerText}>
                    <h1 className={styles.pageTitle}>Flashcard</h1>
                    <p className={styles.pageSubtitle}>
                        Ôn từ vựng mỗi ngày với thuật toán ghi nhớ thông minh
                        FSRS
                    </p>
                </div>
                <button
                    className={styles.createDeckBtn}
                    onClick={() => setShowCreate(true)}
                >
                    ＋ Tạo bộ thẻ
                </button>
            </header>

            {actionError && (
                <div className={styles.errorBanner} role="alert">
                    {actionError}
                </div>
            )}

            {customDecks.length > 0 && (
                <section className={styles.personalSection}>
                    <header>
                        <div>
                            <h2>Bộ thẻ của tôi</h2>
                            <p>
                                {customDecks.length} bộ thẻ cá nhân và đã sao
                                chép
                            </p>
                        </div>
                    </header>
                    <div className={styles.personalGrid}>
                        {customDecks.map((deck) => (
                            <article
                                className={styles.personalCard}
                                key={deck.id}
                            >
                                <span className={styles.personalIcon}>▤</span>
                                <div>
                                    <h3>{deck.title}</h3>
                                    <p>
                                        {deck.card_count} thẻ{' '}
                                        {deck.source_deck_id
                                            ? '· đã sao chép'
                                            : '· của bạn'}
                                    </p>
                                </div>
                                <button
                                    onClick={() =>
                                        navigate(
                                            `/student/flashcards/custom/${deck.id}/study`
                                        )
                                    }
                                >
                                    Ôn bộ thẻ →
                                </button>
                            </article>
                        ))}
                    </div>
                </section>
            )}

            {/* Stats bar */}
            {stats && !isLoading && <StatsBar stats={stats} />}

            {/* Filters */}
            <div
                className={styles.filters}
                role="group"
                aria-label="Bộ lọc deck"
            >
                <select
                    id="topic-filter"
                    className={styles.select}
                    value={topicFilter}
                    onChange={(e) =>
                        setTopicFilter(e.target.value as DeckTopic | '')
                    }
                    aria-label="Lọc theo chủ đề"
                >
                    <option value="">Tất cả chủ đề</option>
                    {Object.values(DeckTopic).map((t) => (
                        <option key={t} value={t}>
                            {DECK_TOPIC_LABELS[t]}
                        </option>
                    ))}
                </select>

                <select
                    id="level-filter"
                    className={styles.select}
                    value={levelFilter}
                    onChange={(e) =>
                        setLevelFilter(e.target.value as DeckLevel | '')
                    }
                    aria-label="Lọc theo trình độ"
                >
                    <option value="">Tất cả trình độ</option>
                    {Object.values(DeckLevel).map((l) => (
                        <option key={l} value={l}>
                            {DECK_LEVEL_LABELS[l]}
                        </option>
                    ))}
                </select>

                <button
                    className={styles.refreshBtn}
                    onClick={() => void loadData()}
                    aria-label="Làm mới"
                    title="Làm mới"
                >
                    <svg
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                        width="16"
                        height="16"
                    >
                        <path
                            fillRule="evenodd"
                            d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.389zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219z"
                            clipRule="evenodd"
                        />
                    </svg>
                </button>
            </div>

            {/* Error */}
            {error && (
                <div className={styles.errorBanner} role="alert">
                    ⚠️ {error}
                    <button
                        onClick={() => void loadData()}
                        className={styles.retryBtn}
                    >
                        Thử lại
                    </button>
                </div>
            )}

            {/* Grid */}
            <section
                className={styles.grid}
                aria-label="Danh sách flashcard decks"
            >
                {isLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                        <DeckSkeleton key={i} />
                    ))
                ) : decks.length === 0 ? (
                    <div className={styles.empty}>
                        <h3>Chưa có deck nào</h3>
                        <p>Deck thẻ học sẽ được giáo viên thêm vào đây.</p>
                    </div>
                ) : (
                    decks.map((deck) => (
                        <DeckCard
                            key={deck.id}
                            deck={deck}
                            onClick={() => handleStudyDeck(deck.id)}
                            onClone={() => void handleClone(deck.id)}
                            cloning={cloningId === deck.id}
                        />
                    ))
                )}
            </section>
            {showCreate && (
                <CreateCustomDeckModal
                    onClose={() => setShowCreate(false)}
                    onCreated={() => void loadData()}
                />
            )}
        </main>
    )
}
