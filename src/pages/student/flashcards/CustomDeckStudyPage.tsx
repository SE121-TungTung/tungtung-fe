import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
    getCustomDeck,
    markCustomCardReviewed,
    starCard,
    type CustomDeck,
} from '@/lib/self-study'
import { FlipCard } from '@/components/flashcard/FlipCard'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Skeleton from '@/components/effect/Skeleton'
import {
    ArrowLeftIcon,
    CheckCircleIcon,
    RotateCwIcon,
    ShuffleIcon,
    SwapHorizontalIcon,
    StarIcon,
    StarFilledIcon,
    ChevronDownIcon,
} from '@/components/flashcard/FlashcardIcons'
import { shuffleArray } from '@/components/flashcard/modes/quizGenerator'
import type { Flashcard, CardFaceOrientation } from '@/types/flashcard'
import styles from './FlipCardStudyPage.module.css'

export default function CustomDeckStudyPage() {
    const { deckId } = useParams<{ deckId: string }>()
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const targetCardId = searchParams.get('card')

    const [deck, setDeck] = useState<CustomDeck | null>(null)
    const [index, setIndex] = useState(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [onlyStarred, setOnlyStarred] = useState(false)
    const [isShuffled, setIsShuffled] = useState(false)
    const [showMiniStrip, setShowMiniStrip] = useState(false)
    const [orientation, setOrientation] =
        useState<CardFaceOrientation>('term-first')

    const load = useCallback(async () => {
        if (!deckId) return
        setLoading(true)
        try {
            const loaded = await getCustomDeck(deckId)
            setDeck(loaded)
            if (targetCardId && loaded.cards) {
                const idx = loaded.cards.findIndex((c) => c.id === targetCardId)
                setIndex(idx >= 0 ? idx : 0)
            } else {
                setIndex(0)
            }
            setError('')
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Không thể tải bộ thẻ'
            )
        } finally {
            setLoading(false)
        }
    }, [deckId, targetCardId])

    useEffect(() => {
        void load()
    }, [load])

    const allMappedCards: Flashcard[] = useMemo(
        () =>
            (deck?.cards ?? []).map((c) => ({
                id: c.id,
                deckId: c.deck_id,
                word: c.word,
                ipa: null,
                wordType: null,
                definitionEn: c.definition_en,
                definitionVi: c.definition_vi,
                exampleSentence: c.example_sentence,
                audioUrl: c.audio_url,
                sourceVocabularyId: null,
                createdAt: c.created_at,
                updatedAt: null,
                reviewState: null,
                dueDate: null,
                stability: null,
                difficulty: null,
                isStarred: c.is_starred,
            })),
        [deck]
    )

    const sessionCards = useMemo(() => {
        const filtered = onlyStarred
            ? allMappedCards.filter((c) => c.isStarred)
            : allMappedCards
        return isShuffled ? shuffleArray(filtered) : filtered
    }, [allMappedCards, onlyStarred, isShuffled])

    const handleToggleStar = useCallback(
        async (cardId: string): Promise<boolean> => {
            const res = await starCard(cardId)
            setDeck((prev) =>
                prev
                    ? {
                          ...prev,
                          cards: prev.cards?.map((c) =>
                              c.id === cardId
                                  ? { ...c, is_starred: res.is_starred }
                                  : c
                          ),
                      }
                    : prev
            )
            return res.is_starred
        },
        []
    )

    const handleCustomAdvance = useCallback(async (cardId: string) => {
        await markCustomCardReviewed(cardId)
        setIndex((v) => v + 1)
    }, [])

    if (loading) {
        return (
            <div className={styles.focusPage}>
                <div className={styles.zenStage}>
                    <div className={styles.skeletonWrap}>
                        <Skeleton height="420px" />
                    </div>
                </div>
            </div>
        )
    }

    if (error || !deck) {
        return (
            <div className={styles.focusPage}>
                <div className={styles.zenStage}>
                    <div className={styles.completedCard} role="alert">
                        <h2 className={styles.completedTitle}>
                            {error || 'Không tìm thấy bộ thẻ'}
                        </h2>
                        <div className={styles.completedActions}>
                            <ButtonPrimary onClick={() => void load()}>
                                Thử lại
                            </ButtonPrimary>
                            <ButtonGhost
                                onClick={() => navigate('/student/flashcards')}
                            >
                                Về thư viện
                            </ButtonGhost>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    const current = sessionCards[index]
    const total = sessionCards.length
    const starredCount = allMappedCards.filter((c) => c.isStarred).length
    const progressPct =
        total > 0
            ? Math.min(
                  100,
                  Math.round(((current ? index + 1 : total) / total) * 100)
              )
            : 100

    return (
        <div className={styles.focusPage}>
            <header className={styles.topBar}>
                <div className={styles.topLeft}>
                    <button
                        type="button"
                        className={styles.backBtn}
                        onClick={() =>
                            navigate(`/student/flashcards/custom/${deckId}`)
                        }
                    >
                        <ArrowLeftIcon size={16} />
                        <span className={styles.deckName}>{deck.title}</span>
                    </button>
                </div>

                <div className={styles.topCenter}>
                    <span className={styles.counterText}>
                        {total > 0 && current
                            ? `${index + 1} / ${total}`
                            : `${total} / ${total}`}
                    </span>
                </div>

                <div className={styles.topRight}>
                    {starredCount > 0 && (
                        <button
                            type="button"
                            className={`${styles.iconActionBtn} ${onlyStarred ? styles.iconActionStarActive : ''}`}
                            onClick={() => {
                                setOnlyStarred((v) => !v)
                                setIndex(0)
                            }}
                            title={`Chỉ học thẻ gắn sao (${starredCount})`}
                        >
                            {onlyStarred ? (
                                <StarFilledIcon size={15} />
                            ) : (
                                <StarIcon size={15} />
                            )}
                        </button>
                    )}

                    <button
                        type="button"
                        className={`${styles.iconActionBtn} ${isShuffled ? styles.iconActionActive : ''}`}
                        onClick={() => {
                            setIsShuffled((v) => !v)
                            setIndex(0)
                        }}
                        title="Trộn thứ tự thẻ"
                    >
                        <ShuffleIcon size={15} />
                    </button>

                    <button
                        type="button"
                        className={`${styles.iconActionBtn} ${orientation === 'def-first' ? styles.iconActionActive : ''}`}
                        onClick={() =>
                            setOrientation((prev) =>
                                prev === 'term-first'
                                    ? 'def-first'
                                    : 'term-first'
                            )
                        }
                        title="Đảo mặt hiển thị trước"
                    >
                        <SwapHorizontalIcon size={15} />
                    </button>
                </div>
            </header>

            <div className={styles.slimProgressTrack}>
                <div
                    className={styles.slimProgressFill}
                    style={{ width: `${progressPct}%` }}
                />
            </div>

            <main className={styles.zenStage}>
                {!current ? (
                    <div className={styles.completedCard}>
                        <div className={styles.completedIcon}>
                            <CheckCircleIcon size={32} />
                        </div>
                        <h2 className={styles.completedTitle}>
                            Hoàn thành phiên học
                        </h2>
                        <p className={styles.completedDesc}>
                            Bạn đã ôn {total} thẻ trong bộ “{deck.title}”.
                        </p>
                        <div className={styles.completedActions}>
                            <ButtonPrimary onClick={() => setIndex(0)}>
                                <RotateCwIcon size={15} />
                                <span>Học lại</span>
                            </ButtonPrimary>
                            <ButtonGhost
                                onClick={() =>
                                    navigate(
                                        `/student/flashcards/custom/${deckId}`
                                    )
                                }
                            >
                                <span>Chọn chế độ khác</span>
                            </ButtonGhost>
                        </div>
                    </div>
                ) : (
                    <FlipCard
                        card={current}
                        index={index}
                        total={total}
                        onToggleStar={handleToggleStar}
                        orientation={orientation}
                        onPrev={() => setIndex((v) => Math.max(0, v - 1))}
                        onNext={() =>
                            setIndex((v) => Math.min(total - 1, v + 1))
                        }
                        canPrev={index > 0}
                        canNext={index < total - 1}
                        isCustomCard
                        onCustomReview={handleCustomAdvance}
                        isLastCard={index + 1 === total}
                    />
                )}
            </main>

            {total > 1 && (
                <footer className={styles.bottomDock}>
                    <button
                        type="button"
                        className={styles.stripToggleBtn}
                        onClick={() => setShowMiniStrip((v) => !v)}
                        aria-expanded={showMiniStrip}
                    >
                        <span>
                            {showMiniStrip
                                ? 'Ẩn dải xem trước'
                                : `Xem nhanh ${total} thẻ trong phiên`}
                        </span>
                        <ChevronDownIcon
                            size={14}
                            className={
                                showMiniStrip
                                    ? styles.chevronUp
                                    : styles.chevronDown
                            }
                        />
                    </button>

                    {showMiniStrip && (
                        <div className={styles.miniStripRow}>
                            {sessionCards.map((card, idx) => (
                                <button
                                    key={card.id}
                                    type="button"
                                    className={`${styles.miniPill} ${idx === index ? styles.miniPillActive : ''}`}
                                    onClick={() => setIndex(idx)}
                                >
                                    <span className={styles.miniPillNum}>
                                        {idx + 1}
                                    </span>
                                    <span className={styles.miniPillWord}>
                                        {card.word}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </footer>
            )}
        </div>
    )
}
