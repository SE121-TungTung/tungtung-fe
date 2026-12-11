import { useMemo, useState } from 'react'
import type { Flashcard } from '@/types/flashcard'
import { AudioButton } from './AudioButton'
import { PronunciationLinkBar } from './PronunciationLinkBar'
import {
    BookOpenIcon,
    SearchIcon,
    StarIcon,
    StarFilledIcon,
    ChevronDownIcon,
} from './FlashcardIcons'
import styles from './CardPreviewList.module.css'

interface CardPreviewListProps {
    cards: Flashcard[]
    activeCardId?: string
    onSelectCard?: (cardId: string) => void
    onToggleStar?: (cardId: string) => Promise<boolean>
    showPronunciationLinks?: boolean
}

export function CardPreviewList({
    cards,
    activeCardId,
    onSelectCard,
    onToggleStar,
    showPronunciationLinks = true,
}: CardPreviewListProps) {
    const [searchQuery, setSearchQuery] = useState('')
    const [onlyStarred, setOnlyStarred] = useState(false)
    const [isExpanded, setIsExpanded] = useState(true)

    const filteredCards = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return cards.filter((card) => {
            if (onlyStarred && !card.isStarred) return false
            if (!q) return true
            return (
                card.word.toLowerCase().includes(q) ||
                (card.definitionVi &&
                    card.definitionVi.toLowerCase().includes(q)) ||
                (card.definitionEn &&
                    card.definitionEn.toLowerCase().includes(q))
            )
        })
    }, [cards, searchQuery, onlyStarred])

    if (cards.length === 0) return null

    const starredCount = cards.filter((c) => c.isStarred).length

    return (
        <section
            className={styles.section}
            aria-label="Xem trước danh sách thẻ"
        >
            {/* Horizontal mini-card strip for instant jumping */}
            <div className={styles.stripHeader}>
                <span className={styles.stripLabel}>
                    <BookOpenIcon size={14} />
                    <span>Xem nhanh thẻ trong phiên ({cards.length})</span>
                </span>
                {starredCount > 0 && (
                    <span className={styles.starredSummary}>
                        <StarFilledIcon size={12} />
                        <span>{starredCount} từ gắn sao</span>
                    </span>
                )}
            </div>

            <div className={styles.miniStrip}>
                {cards.map((card, idx) => {
                    const isActive = card.id === activeCardId
                    return (
                        <button
                            key={card.id}
                            type="button"
                            className={`${styles.miniCardPill} ${isActive ? styles.miniCardPillActive : ''}`}
                            onClick={() => onSelectCard?.(card.id)}
                        >
                            <div className={styles.miniCardTop}>
                                <span className={styles.miniCardIndex}>
                                    #{idx + 1}
                                </span>
                                {card.isStarred && (
                                    <span className={styles.miniStarBadge}>
                                        <StarFilledIcon size={11} />
                                    </span>
                                )}
                            </div>
                            <strong className={styles.miniCardWord}>
                                {card.word}
                            </strong>
                            <span className={styles.miniCardMeaning}>
                                {card.definitionVi || card.definitionEn || '—'}
                            </span>
                        </button>
                    )
                })}
            </div>

            {/* Expandable Full Vocabulary List */}
            <div className={styles.tableCard}>
                <div className={styles.tableHeader}>
                    <button
                        type="button"
                        className={styles.expandBtn}
                        onClick={() => setIsExpanded((v) => !v)}
                        aria-expanded={isExpanded}
                    >
                        <ChevronDownIcon
                            size={16}
                            className={
                                isExpanded
                                    ? styles.chevronOpen
                                    : styles.chevronClosed
                            }
                        />
                        <span>
                            Danh sách từ vựng đầy đủ ({filteredCards.length})
                        </span>
                    </button>

                    <div className={styles.tableFilters}>
                        <button
                            type="button"
                            className={`${styles.starFilterBtn} ${onlyStarred ? styles.starFilterBtnActive : ''}`}
                            onClick={() => setOnlyStarred((v) => !v)}
                        >
                            {onlyStarred ? (
                                <StarFilledIcon size={13} />
                            ) : (
                                <StarIcon size={13} />
                            )}
                            <span>Đã gắn sao ({starredCount})</span>
                        </button>

                        <div className={styles.searchWrap}>
                            <SearchIcon
                                size={14}
                                className={styles.searchIcon}
                            />
                            <input
                                type="text"
                                className={styles.searchInput}
                                placeholder="Tìm từ hoặc nghĩa..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {isExpanded && (
                    <div className={styles.rowsWrap}>
                        {filteredCards.length === 0 ? (
                            <div className={styles.emptyRows}>
                                Không tìm thấy từ vựng phù hợp bộ lọc.
                            </div>
                        ) : (
                            filteredCards.map((card) => {
                                const isActive = card.id === activeCardId
                                return (
                                    <div
                                        key={card.id}
                                        className={`${styles.wordRow} ${isActive ? styles.wordRowActive : ''}`}
                                        onClick={() => onSelectCard?.(card.id)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                onSelectCard?.(card.id)
                                            }
                                        }}
                                    >
                                        <div className={styles.wordMain}>
                                            <div
                                                className={styles.wordHeadline}
                                            >
                                                <span
                                                    className={styles.wordText}
                                                >
                                                    {card.word}
                                                </span>
                                                {card.ipa && (
                                                    <span
                                                        className={
                                                            styles.wordIpa
                                                        }
                                                    >
                                                        /
                                                        {card.ipa.replace(
                                                            /^\/|\/$/g,
                                                            ''
                                                        )}
                                                        /
                                                    </span>
                                                )}
                                                {card.wordType && (
                                                    <span
                                                        className={
                                                            styles.wordType
                                                        }
                                                    >
                                                        {card.wordType}
                                                    </span>
                                                )}
                                            </div>
                                            <p className={styles.wordDef}>
                                                {card.definitionVi ||
                                                    card.definitionEn ||
                                                    '—'}
                                            </p>
                                            {card.exampleSentence && (
                                                <p
                                                    className={
                                                        styles.wordExample
                                                    }
                                                >
                                                    “{card.exampleSentence}”
                                                </p>
                                            )}
                                        </div>

                                        <div
                                            className={styles.wordActions}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {onToggleStar && (
                                                <button
                                                    type="button"
                                                    className={`${styles.rowStarBtn} ${card.isStarred ? styles.rowStarBtnActive : ''}`}
                                                    onClick={() =>
                                                        void onToggleStar(
                                                            card.id
                                                        )
                                                    }
                                                    aria-label={`Gắn sao ${card.word}`}
                                                >
                                                    {card.isStarred ? (
                                                        <StarFilledIcon
                                                            size={15}
                                                        />
                                                    ) : (
                                                        <StarIcon size={15} />
                                                    )}
                                                </button>
                                            )}
                                            <AudioButton
                                                audioUrl={card.audioUrl}
                                                word={card.word}
                                                size="sm"
                                            />
                                            {showPronunciationLinks && (
                                                <PronunciationLinkBar
                                                    card={card}
                                                />
                                            )}
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                )}
            </div>
        </section>
    )
}
