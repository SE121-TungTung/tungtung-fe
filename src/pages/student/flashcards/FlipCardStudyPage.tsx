import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
    useParams,
    useNavigate,
    useSearchParams,
    Navigate,
} from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getDueCards,
    getDeckCards,
    getDeckDetail,
    getDeckList,
    prepareQuickCheck,
    completeQuickCheck,
} from '@/lib/flashcard'
import { getCustomDecks, starCard } from '@/lib/self-study'
import { FlipCard } from '@/components/flashcard/FlipCard'
import { QuickCheckModal } from '@/components/flashcard/QuickCheckModal'
import { DeckStudySidebar } from '@/components/flashcard/DeckStudySidebar'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Skeleton from '@/components/effect/Skeleton'
import {
    CheckCircleIcon,
    ArrowLeftIcon,
    SparklesIcon,
    RotateCwIcon,
    ShuffleIcon,
    StarIcon,
    StarFilledIcon,
    SwapHorizontalIcon,
    PlayIcon,
    PauseIcon,
    SidebarLeftIcon,
    LayersIcon,
    XIcon,
    ChevronDownIcon,
} from '@/components/flashcard/FlashcardIcons'
import { shuffleArray } from '@/components/flashcard/modes/quizGenerator'
import type {
    Flashcard,
    CardFaceOrientation,
    ExposureSignalInput,
    QuickCheckQuestion,
    QuickCheckAnswerInput,
    QuickCheckCompleteResponse,
} from '@/types/flashcard'
import styles from './FlipCardStudyPage.module.css'

const EXTERNAL_MODES = ['quiz', 'write', 'match', 'blitz'] as const

export default function FlipCardStudyPage() {
    const { deckId } = useParams<{ deckId: string }>()
    const [searchParams, setSearchParams] = useSearchParams()
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const legacyTab = searchParams.get('tab')
    const initialMode = searchParams.get('mode') === 'all' ? 'all' : 'due'
    const targetCardId = searchParams.get('card')

    const [studyMode, setStudyMode] = useState<'due' | 'all'>(initialMode)
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isDeckDrawerOpen, setIsDeckDrawerOpen] = useState(false)
    const [showMiniStrip, setShowMiniStrip] = useState(false)
    const [onlyStarred, setOnlyStarred] = useState(false)
    const [isShuffled, setIsShuffled] = useState(false)
    const [orientation, setOrientation] =
        useState<CardFaceOrientation>('term-first')
    const [isAutoPlaying, setIsAutoPlaying] = useState(false)
    const [loadedKey, setLoadedKey] = useState('')
    const [sessionCards, setSessionCards] = useState<Flashcard[]>([])

    const { data: deckDetail } = useQuery({
        queryKey: ['flashcard-deck-detail', deckId],
        queryFn: () => getDeckDetail(deckId!),
        enabled: !!deckId,
    })

    const { data: decksData } = useQuery({
        queryKey: ['flashcard-decks', 1],
        queryFn: () => getDeckList({ page: 1, limit: 50 }),
        enabled: isDeckDrawerOpen,
    })

    const { data: customDecksData } = useQuery({
        queryKey: ['custom-decks'],
        queryFn: getCustomDecks,
        enabled: isDeckDrawerOpen,
    })

    const { data: dueCards, isLoading: isLoadingDue } = useQuery({
        queryKey: ['flashcards-due', deckId],
        queryFn: () => getDueCards(deckId),
        refetchOnWindowFocus: false,
        enabled: !!deckId,
    })

    const { data: allCardsData, isLoading: isLoadingAll } = useQuery({
        queryKey: ['deck-cards', deckId],
        queryFn: () =>
            deckId ? getDeckCards(deckId, 1, 200) : { cards: [], total: 0 },
        refetchOnWindowFocus: false,
        enabled: !!deckId,
    })

    const allCards = useMemo(() => allCardsData?.cards ?? [], [allCardsData])

    // Reset state cleanly when deckId changes
    useEffect(() => {
        setCurrentIndex(0)
        setOnlyStarred(false)
        setIsShuffled(false)
        setIsAutoPlaying(false)
        setIsDeckDrawerOpen(false)
        setLoadedKey('')
        exposuresRef.current = {}
        setExposedCount(0)
        setQcOpen(false)
        setQcQuestions([])
        setQcTotalExposed(0)
        setQcResult(null)
    }, [deckId])

    // Hydrate session cards
    useEffect(() => {
        const expectedKey = `${deckId}:${studyMode}:${targetCardId ?? ''}`
        if (loadedKey === expectedKey) return

        if (studyMode === 'all' || targetCardId) {
            if (allCards.length > 0 || !isLoadingAll) {
                setSessionCards(allCards)
                if (targetCardId) {
                    const idx = allCards.findIndex((c) => c.id === targetCardId)
                    setCurrentIndex(idx >= 0 ? idx : 0)
                } else {
                    setCurrentIndex(0)
                }
                setLoadedKey(expectedKey)
            }
        } else if (dueCards !== undefined) {
            setSessionCards(dueCards)
            setCurrentIndex(0)
            setLoadedKey(expectedKey)
        }
    }, [
        deckId,
        studyMode,
        targetCardId,
        dueCards,
        allCards,
        isLoadingAll,
        loadedKey,
    ])

    const exposuresRef = useRef<Record<string, ExposureSignalInput>>({})
    const [exposedCount, setExposedCount] = useState(0)
    const [qcOpen, setQcOpen] = useState(false)
    const [qcQuestions, setQcQuestions] = useState<QuickCheckQuestion[]>([])
    const [qcTotalExposed, setQcTotalExposed] = useState(0)
    const [qcResult, setQcResult] = useState<QuickCheckCompleteResponse | null>(
        null
    )
    const [qcLoading, setQcLoading] = useState(false)

    const handleToggleStar = useCallback(
        async (cardId: string): Promise<boolean> => {
            const res = await starCard(cardId)
            const nextStar = res.is_starred
            setSessionCards((prev) =>
                prev.map((c) =>
                    c.id === cardId ? { ...c, isStarred: nextStar } : c
                )
            )
            queryClient.setQueryData<{ cards: Flashcard[]; total: number }>(
                ['deck-cards', deckId],
                (old) =>
                    old
                        ? {
                              ...old,
                              cards: old.cards.map((c) =>
                                  c.id === cardId
                                      ? { ...c, isStarred: nextStar }
                                      : c
                              ),
                          }
                        : old
            )
            return nextStar
        },
        [deckId, queryClient]
    )

    const activeCards = useMemo(() => {
        if (!onlyStarred) return sessionCards
        return sessionCards.filter((c) => c.isStarred)
    }, [onlyStarred, sessionCards])

    const starredCount = useMemo(
        () => sessionCards.filter((c) => c.isStarred).length,
        [sessionCards]
    )

    const openQuickCheck = useCallback(
        async (listOverride?: ExposureSignalInput[]) => {
            if (!deckId || qcLoading) return
            const list = listOverride ?? Object.values(exposuresRef.current)
            if (list.length === 0) return
            setQcLoading(true)
            setQcResult(null)
            try {
                const prep = await prepareQuickCheck(deckId, list)
                setQcQuestions(prep.questions)
                setQcTotalExposed(prep.total_exposed)
                setQcOpen(true)
            } catch {
                // Keep UI non-blocking if Quick Check cannot load
                setCurrentIndex(activeCards.length)
            } finally {
                setQcLoading(false)
            }
        },
        [activeCards.length, deckId, qcLoading]
    )

    const handleExposureAdvance = useCallback(
        (
            signal: ExposureSignalInput,
            direction: 'prev' | 'next' | 'finish'
        ) => {
            exposuresRef.current = {
                ...exposuresRef.current,
                [signal.card_id]: signal,
            }
            const nextList = Object.values(exposuresRef.current)
            setExposedCount(nextList.length)
            setIsAutoPlaying(false)

            if (direction === 'prev') {
                setCurrentIndex((i) => Math.max(0, i - 1))
                return
            }
            if (
                direction === 'finish' ||
                currentIndex + 1 >= activeCards.length
            ) {
                void openQuickCheck(nextList)
                return
            }
            setCurrentIndex((i) => Math.min(activeCards.length - 1, i + 1))
        },
        [activeCards.length, currentIndex, openQuickCheck]
    )

    const handleSubmitQuickCheck = useCallback(
        async (answers: QuickCheckAnswerInput[]) => {
            if (!deckId) return
            setQcLoading(true)
            try {
                const res = await completeQuickCheck(
                    deckId,
                    Object.values(exposuresRef.current),
                    answers
                )
                setQcResult(res)
                void queryClient.invalidateQueries({
                    queryKey: ['flashcards-due', deckId],
                })
                void queryClient.invalidateQueries({
                    queryKey: ['flashcard-decks'],
                })
                void queryClient.invalidateQueries({
                    queryKey: ['flashcards-stats'],
                })
            } finally {
                setQcLoading(false)
            }
        },
        [deckId, queryClient]
    )

    const handleSwitchStudyMode = (mode: 'due' | 'all') => {
        setStudyMode(mode)
        const nextParams = new URLSearchParams(searchParams)
        if (mode === 'all') nextParams.set('mode', 'all')
        else nextParams.delete('mode')
        nextParams.delete('card')
        setSearchParams(nextParams, { replace: true })
        const base = mode === 'all' ? allCards : (dueCards ?? [])
        setSessionCards(isShuffled ? shuffleArray(base) : base)
        setCurrentIndex(0)
        setLoadedKey(`${deckId}:${mode}:`)
    }

    const handleToggleShuffle = () => {
        const next = !isShuffled
        setIsShuffled(next)
        if (next) {
            setSessionCards((prev) => shuffleArray(prev))
        } else {
            const base = studyMode === 'all' ? allCards : (dueCards ?? [])
            setSessionCards(base)
        }
        setCurrentIndex(0)
    }

    // Legacy ?tab=quiz|write|match|blitz redirects cleanly to dedicated mode route
    if (
        legacyTab &&
        (EXTERNAL_MODES as readonly string[]).includes(legacyTab) &&
        deckId
    ) {
        return (
            <Navigate
                to={`/student/flashcards/${deckId}/${legacyTab}`}
                replace
            />
        )
    }

    const isLoading =
        (studyMode === 'all' || !!targetCardId ? isLoadingAll : isLoadingDue) ||
        !loadedKey

    const currentCard = activeCards[currentIndex]
    const total = activeCards.length
    const progressPercent =
        total > 0
            ? Math.min(
                  100,
                  Math.round(
                      ((currentCard ? currentIndex + 1 : total) / total) * 100
                  )
              )
            : 100

    return (
        <div className={styles.focusPage}>
            {/* ── Ultra-Clean Single Top Bar ──────────────────────────────── */}
            <header className={styles.topBar}>
                <div className={styles.topLeft}>
                    <button
                        type="button"
                        className={styles.backBtn}
                        onClick={() =>
                            navigate(`/student/flashcards/${deckId}`)
                        }
                    >
                        <ArrowLeftIcon size={16} />
                        <span className={styles.deckName}>
                            {deckDetail?.title || 'Chi tiết bộ thẻ'}
                        </span>
                    </button>

                    <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => setIsDeckDrawerOpen(true)}
                        title="Chuyển nhanh bộ thẻ khác"
                        aria-label="Mở danh sách chuyển bộ thẻ"
                    >
                        <SidebarLeftIcon size={16} />
                    </button>
                </div>

                <div className={styles.topCenter}>
                    <span className={styles.counterText}>
                        {total > 0 && currentCard
                            ? `${currentIndex + 1} / ${total}`
                            : `${total} / ${total}`}
                    </span>
                </div>

                <div className={styles.topRight}>
                    {exposedCount >= 3 && (
                        <button
                            type="button"
                            className={styles.modeSwitchPill}
                            disabled={qcLoading}
                            onClick={() => void openQuickCheck()}
                        >
                            <SparklesIcon size={13} />
                            <span>Kiểm tra nhanh ({exposedCount})</span>
                        </button>
                    )}
                    <button
                        type="button"
                        className={styles.modeSwitchPill}
                        onClick={() =>
                            handleSwitchStudyMode(
                                studyMode === 'all' ? 'due' : 'all'
                            )
                        }
                        title="Chuyển giữa thẻ đến hạn FSRS và toàn bộ thẻ"
                    >
                        <LayersIcon size={13} />
                        <span>
                            {studyMode === 'all'
                                ? `Tất cả (${allCards.length})`
                                : 'Lịch FSRS'}
                        </span>
                    </button>

                    {starredCount > 0 && (
                        <button
                            type="button"
                            className={`${styles.iconActionBtn} ${onlyStarred ? styles.iconActionStarActive : ''}`}
                            onClick={() => {
                                setOnlyStarred((v) => !v)
                                setCurrentIndex(0)
                            }}
                            title={`Chỉ học thẻ gắn sao (${starredCount})`}
                            aria-pressed={onlyStarred}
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
                        onClick={handleToggleShuffle}
                        title="Trộn thứ tự thẻ"
                        aria-pressed={isShuffled}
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
                        title={
                            orientation === 'term-first'
                                ? 'Đang hiện: Từ trước (Bấm để đảo Nghĩa trước)'
                                : 'Đang hiện: Nghĩa trước (Bấm để đảo Từ trước)'
                        }
                    >
                        <SwapHorizontalIcon size={15} />
                    </button>

                    <button
                        type="button"
                        className={`${styles.iconActionBtn} ${isAutoPlaying ? styles.iconActionActive : ''}`}
                        onClick={() => setIsAutoPlaying((v) => !v)}
                        title={
                            isAutoPlaying
                                ? 'Dừng tự động phát'
                                : 'Tự động phát & lật thẻ'
                        }
                        aria-pressed={isAutoPlaying}
                    >
                        {isAutoPlaying ? (
                            <PauseIcon size={14} />
                        ) : (
                            <PlayIcon size={14} />
                        )}
                    </button>
                </div>
            </header>

            {/* ── Single Slim Progress Line ───────────────────────────────── */}
            <div className={styles.slimProgressTrack}>
                <div
                    className={styles.slimProgressFill}
                    style={{ width: `${progressPercent}%` }}
                />
            </div>

            {/* ── Spacious Anti-Fatigue Center Stage ──────────────────────── */}
            <main className={styles.zenStage}>
                {isLoading ? (
                    <div className={styles.skeletonWrap}>
                        <Skeleton height="420px" />
                    </div>
                ) : !currentCard ? (
                    <div className={styles.completedCard}>
                        <div className={styles.completedIcon}>
                            {total === 0 ? (
                                <SparklesIcon size={32} />
                            ) : (
                                <CheckCircleIcon size={32} />
                            )}
                        </div>
                        <h2 className={styles.completedTitle}>
                            {total === 0
                                ? 'Hôm nay chưa có thẻ đến hạn'
                                : 'Hoàn thành phiên Flashcard'}
                        </h2>
                        <p className={styles.completedDesc}>
                            {total === 0
                                ? 'Các thẻ trong bộ này đã ôn đúng lịch FSRS. Bạn có thể ôn tự do tất cả thẻ hoặc chuyển sang chế độ luyện tập khác.'
                                : `Bạn đã hoàn tất ${total} thẻ trong lượt học này.`}
                        </p>
                        <div className={styles.completedActions}>
                            {total > 0 && (
                                <ButtonPrimary
                                    onClick={() => {
                                        setCurrentIndex(0)
                                        setIsAutoPlaying(false)
                                        exposuresRef.current = {}
                                        setExposedCount(0)
                                        setQcOpen(false)
                                        setQcResult(null)
                                    }}
                                >
                                    <RotateCwIcon size={15} />
                                    <span>Học lại lượt này</span>
                                </ButtonPrimary>
                            )}
                            {studyMode !== 'all' && allCards.length > 0 && (
                                <ButtonPrimary
                                    onClick={() => handleSwitchStudyMode('all')}
                                >
                                    <SparklesIcon size={15} />
                                    <span>
                                        Ôn tất cả ({allCards.length} từ)
                                    </span>
                                </ButtonPrimary>
                            )}
                            <ButtonGhost
                                onClick={() =>
                                    navigate(`/student/flashcards/${deckId}`)
                                }
                            >
                                <span>Chọn chế độ khác</span>
                            </ButtonGhost>
                        </div>
                    </div>
                ) : (
                    <FlipCard
                        card={currentCard}
                        index={currentIndex}
                        total={total}
                        exposureMode
                        onExposureAdvance={handleExposureAdvance}
                        isLastCard={currentIndex >= total - 1}
                        onToggleStar={handleToggleStar}
                        orientation={orientation}
                        isAutoPlaying={isAutoPlaying}
                        onToggleAutoPlay={() => setIsAutoPlaying((v) => !v)}
                        onPrev={() =>
                            setCurrentIndex((i) => Math.max(0, i - 1))
                        }
                        onNext={() =>
                            setCurrentIndex((i) => Math.min(total - 1, i + 1))
                        }
                        canPrev={currentIndex > 0}
                        canNext={currentIndex < total - 1}
                    />
                )}
            </main>

            {/* ── Optional Collapsible Bottom Mini Preview Strip ──────────── */}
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
                            {activeCards.map((card, idx) => (
                                <button
                                    key={card.id}
                                    type="button"
                                    className={`${styles.miniPill} ${idx === currentIndex ? styles.miniPillActive : ''}`}
                                    onClick={() => setCurrentIndex(idx)}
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

            <QuickCheckModal
                isOpen={qcOpen}
                questions={qcQuestions}
                totalExposed={qcTotalExposed}
                result={qcResult}
                isSubmitting={qcLoading}
                onSubmitAnswers={handleSubmitQuickCheck}
                onClose={() => setQcOpen(false)}
                onFinishSession={() => {
                    setQcOpen(false)
                    setCurrentIndex(activeCards.length)
                }}
            />

            {/* ── Portaled Slide-Over Deck Switcher Drawer (Opaque High Contrast) */}
            {isDeckDrawerOpen &&
                createPortal(
                    <div
                        className={styles.drawerOverlay}
                        onClick={() => setIsDeckDrawerOpen(false)}
                    >
                        <div
                            className={styles.drawerPanel}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className={styles.drawerCloseRow}>
                                <span className={styles.drawerTitle}>
                                    Chuyển nhanh bộ thẻ
                                </span>
                                <button
                                    type="button"
                                    className={styles.iconActionBtn}
                                    onClick={() => setIsDeckDrawerOpen(false)}
                                    aria-label="Đóng"
                                >
                                    <XIcon size={16} />
                                </button>
                            </div>
                            <DeckStudySidebar
                                decks={decksData?.decks ?? []}
                                customDecks={customDecksData?.items ?? []}
                                activeDeckId={deckId}
                                isCollapsed={false}
                                onToggleCollapse={() =>
                                    setIsDeckDrawerOpen(false)
                                }
                                onSelectDeck={(nextId) => {
                                    setIsDeckDrawerOpen(false)
                                    navigate(
                                        `/student/flashcards/${nextId}/study`
                                    )
                                }}
                            />
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    )
}
