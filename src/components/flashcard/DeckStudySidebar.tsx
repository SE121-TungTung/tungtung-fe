import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { FlashcardDeck } from '@/types/flashcard'
import { DECK_TOPIC_LABELS } from '@/types/flashcard'
import type { CustomDeck } from '@/lib/self-study'
import {
    LayersIcon,
    SearchIcon,
    SidebarLeftIcon,
    FlameIcon,
    BookOpenIcon,
} from './FlashcardIcons'
import styles from './DeckStudySidebar.module.css'

interface DeckStudySidebarProps {
    decks: FlashcardDeck[]
    customDecks?: CustomDeck[]
    activeDeckId?: string
    isCustomActive?: boolean
    isCollapsed: boolean
    onToggleCollapse: () => void
    onSelectDeck?: (deckId: string) => void
}

export function DeckStudySidebar({
    decks,
    customDecks = [],
    activeDeckId,
    isCustomActive = false,
    isCollapsed,
    onToggleCollapse,
    onSelectDeck,
}: DeckStudySidebarProps) {
    const navigate = useNavigate()
    const [search, setSearch] = useState('')
    const [filter, setFilter] = useState<'all' | 'due' | 'custom'>('all')

    const filteredSystemDecks = useMemo(() => {
        if (filter === 'custom') return []
        const q = search.trim().toLowerCase()
        return decks.filter((d) => {
            if (filter === 'due' && d.dueTodayCount <= 0) return false
            if (!q) return true
            return (
                d.title.toLowerCase().includes(q) ||
                (d.topicTag && d.topicTag.toLowerCase().includes(q))
            )
        })
    }, [decks, filter, search])

    const filteredCustomDecks = useMemo(() => {
        if (filter === 'due') return []
        const q = search.trim().toLowerCase()
        return customDecks.filter(
            (d) => !q || d.title.toLowerCase().includes(q)
        )
    }, [customDecks, filter, search])

    if (isCollapsed) {
        return (
            <aside
                className={styles.collapsedRail}
                aria-label="Thanh bộ thẻ thu gọn"
            >
                <button
                    type="button"
                    className={styles.collapseToggleBtn}
                    onClick={onToggleCollapse}
                    title="Mở thanh chuyển bộ thẻ"
                    aria-label="Mở thanh chuyển bộ thẻ"
                >
                    <SidebarLeftIcon size={18} />
                </button>
                <div className={styles.railMiniList}>
                    {decks.slice(0, 7).map((deck, idx) => {
                        const isActive =
                            !isCustomActive && deck.id === activeDeckId
                        return (
                            <button
                                key={deck.id}
                                type="button"
                                className={`${styles.railMiniDot} ${isActive ? styles.railMiniDotActive : ''}`}
                                onClick={() =>
                                    onSelectDeck
                                        ? onSelectDeck(deck.id)
                                        : navigate(
                                              `/student/flashcards/${deck.id}/study`
                                          )
                                }
                                title={`${deck.title} (${deck.cardCount} thẻ)`}
                            >
                                {idx + 1}
                            </button>
                        )
                    })}
                </div>
            </aside>
        )
    }

    return (
        <aside className={styles.sidebar} aria-label="Điều hướng bộ thẻ">
            <div className={styles.sidebarHeader}>
                <div className={styles.sidebarTitleGroup}>
                    <LayersIcon size={16} />
                    <span>Chuyển bộ thẻ</span>
                </div>
                <button
                    type="button"
                    className={styles.collapseToggleBtn}
                    onClick={onToggleCollapse}
                    title="Thu gọn để tập trung (Zen Mode)"
                    aria-label="Thu gọn thanh bộ thẻ"
                >
                    <SidebarLeftIcon size={16} />
                </button>
            </div>

            <div className={styles.searchBox}>
                <SearchIcon size={14} className={styles.searchIcon} />
                <input
                    type="text"
                    className={styles.searchInput}
                    placeholder="Tìm nhanh bộ thẻ..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            <div className={styles.filterPills}>
                <button
                    type="button"
                    className={`${styles.filterPill} ${filter === 'all' ? styles.filterPillActive : ''}`}
                    onClick={() => setFilter('all')}
                >
                    Tất cả
                </button>
                <button
                    type="button"
                    className={`${styles.filterPill} ${filter === 'due' ? styles.filterPillActive : ''}`}
                    onClick={() => setFilter('due')}
                >
                    Cần ôn
                </button>
                {customDecks.length > 0 && (
                    <button
                        type="button"
                        className={`${styles.filterPill} ${filter === 'custom' ? styles.filterPillActive : ''}`}
                        onClick={() => setFilter('custom')}
                    >
                        Của tôi
                    </button>
                )}
            </div>

            <div className={styles.deckList}>
                {filteredSystemDecks.map((deck) => {
                    const isActive = !isCustomActive && deck.id === activeDeckId
                    const topicLabel = deck.topicTag
                        ? DECK_TOPIC_LABELS[deck.topicTag] || deck.topicTag
                        : 'Từ vựng'

                    return (
                        <button
                            key={deck.id}
                            type="button"
                            className={`${styles.deckItem} ${isActive ? styles.deckItemActive : ''}`}
                            onClick={() =>
                                onSelectDeck
                                    ? onSelectDeck(deck.id)
                                    : navigate(
                                          `/student/flashcards/${deck.id}/study`
                                      )
                            }
                        >
                            <div className={styles.deckItemTop}>
                                <span className={styles.deckTopicTag}>
                                    {topicLabel}
                                </span>
                                {deck.dueTodayCount > 0 && (
                                    <span className={styles.dueCountPill}>
                                        <FlameIcon size={11} />
                                        <span>{deck.dueTodayCount}</span>
                                    </span>
                                )}
                            </div>
                            <span className={styles.deckItemTitle}>
                                {deck.title}
                            </span>
                            <span className={styles.deckItemMeta}>
                                <BookOpenIcon size={12} />
                                <span>{deck.cardCount} thẻ</span>
                            </span>
                        </button>
                    )
                })}

                {filteredCustomDecks.length > 0 && (
                    <div className={styles.customGroupLabel}>
                        Bộ thẻ tự tạo ({filteredCustomDecks.length})
                    </div>
                )}

                {filteredCustomDecks.map((deck) => {
                    const isActive = isCustomActive && deck.id === activeDeckId
                    return (
                        <button
                            key={deck.id}
                            type="button"
                            className={`${styles.deckItem} ${isActive ? styles.deckItemActive : ''}`}
                            onClick={() =>
                                navigate(
                                    `/student/flashcards/custom/${deck.id}/study`
                                )
                            }
                        >
                            <div className={styles.deckItemTop}>
                                <span className={styles.deckTopicTagCustom}>
                                    Cá nhân
                                </span>
                            </div>
                            <span className={styles.deckItemTitle}>
                                {deck.title}
                            </span>
                            <span className={styles.deckItemMeta}>
                                <BookOpenIcon size={12} />
                                <span>{deck.card_count} thẻ</span>
                            </span>
                        </button>
                    )
                })}

                {filteredSystemDecks.length === 0 &&
                    filteredCustomDecks.length === 0 && (
                        <div className={styles.emptyList}>
                            Không có bộ thẻ phù hợp.
                        </div>
                    )}
            </div>
        </aside>
    )
}
