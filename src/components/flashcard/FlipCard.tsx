import { useState, useEffect, useCallback, useRef, Fragment } from 'react'
import styles from './FlipCard.module.css'
import { AudioButton } from './AudioButton'
import { RatingBar } from './RatingBar'
import { PronunciationLinkBar } from './PronunciationLinkBar'
import {
    RotateCwIcon,
    ArrowLeftIcon,
    ArrowRightIcon,
    XIcon,
    CheckCircleIcon,
    StarIcon,
    StarFilledIcon,
    SparklesIcon,
    QuoteMarksIcon,
    LightbulbIcon,
    PlayIcon,
    PauseIcon,
} from './FlashcardIcons'
import { getAICardInsight } from '@/lib/flashcard'
import {
    type Flashcard,
    type AICardInsight,
    type CardFaceOrientation,
    type ExposureSignalInput,
    FSRSRating,
    FSRSState,
} from '@/types/flashcard'

type CardPhase = 'idle' | 'flipped' | 'rated'
type BackTab = 'definition' | 'context' | 'ai'

export interface FlipCardProps {
    card: Flashcard
    onRate?: (cardId: string, rating: FSRSRating) => void | Promise<void>
    /** Progress: current card index (0-based) */
    index: number
    /** Total cards in session */
    total: number
    /** Estimated intervals from backend for next review */
    estimatedIntervals?: Partial<Record<FSRSRating, number>>
    onToggleStar?: (cardId: string) => Promise<boolean>
    orientation?: CardFaceOrientation
    isAutoPlaying?: boolean
    onToggleAutoPlay?: () => void
    onPrev?: () => void
    onNext?: () => void
    canPrev?: boolean
    canNext?: boolean
    /** Custom deck linear review callback (when onRate is omitted) */
    onCustomReview?: (cardId: string) => void | Promise<void>
    /** Phase 3: exposure-only mode — never renders Again/Hard/Good/Easy rating buttons */
    exposureMode?: boolean
    onExposureAdvance?: (
        signal: ExposureSignalInput,
        direction: 'prev' | 'next' | 'finish'
    ) => void
    isLastCard?: boolean
    isCustomCard?: boolean
}

const SWIPE_THRESHOLD = 85

const FSRS_STATE_LABEL: Record<string, string> = {
    [FSRSState.NEW]: 'Thẻ mới',
    [FSRSState.LEARNING]: 'Đang học',
    [FSRSState.RELEARNING]: 'Ôn lại',
    [FSRSState.REVIEW]: 'Đã thuộc',
}

import { speakWord } from '@/utils/speech'

function speakText(text: string, rate = 0.9, onEnd?: () => void) {
    speakWord(text, { lang: 'en-US', rate, onEnd })
}

function highlightTargetWord(sentence: string, word: string) {
    const cleanWord = word.trim()
    if (!cleanWord) return sentence
    const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(\\b${escaped}\\w*\\b)`, 'gi')
    const parts = sentence.split(regex)
    if (parts.length <= 1) return sentence
    return parts.map((part, idx) =>
        idx % 2 === 1 ? (
            <mark key={idx} className={styles.highlightWord}>
                {part}
            </mark>
        ) : (
            <Fragment key={idx}>{part}</Fragment>
        )
    )
}

function buildLocalFallbackInsight(card: Flashcard): AICardInsight {
    const wt = card.wordType || 'từ vựng'
    const cleanIpa = card.ipa ? `/${card.ipa.replace(/^\/|\/$/g, '')}/` : ''
    const meaning = card.definitionVi || card.definitionEn || card.word
    return {
        card_id: card.id,
        word: card.word,
        memory_tip_vi: `Đọc chậm ${cleanIpa || card.word} kết hợp nghĩa "${meaning}" (${wt}) và đặt một câu gắn với tình huống quen thuộc.`,
        synonyms: card.wordType ? [card.wordType] : [],
        collocations: [`use ${card.word}`],
        source: 'smart_local',
    }
}

export function FlipCard({
    card,
    onRate,
    estimatedIntervals,
    onToggleStar,
    orientation = 'term-first',
    isAutoPlaying = false,
    onToggleAutoPlay,
    onPrev,
    onNext,
    canPrev = false,
    canNext = false,
    onCustomReview,
    exposureMode = false,
    onExposureAdvance,
    isLastCard = false,
    isCustomCard = false,
}: FlipCardProps) {
    const [phase, setPhase] = useState<CardPhase>('idle')
    const [activeBackTab, setActiveBackTab] = useState<BackTab>('definition')
    const [showFrontHint, setShowFrontHint] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isStarred, setIsStarred] = useState(card.isStarred)
    const [isSavingStar, setIsSavingStar] = useState(false)
    const [swipeExit, setSwipeExit] = useState<'left' | 'right' | null>(null)
    const [isPlayingSentence, setIsPlayingSentence] = useState(false)
    const [slowSentence, setSlowSentence] = useState(false)

    // Phase 3 silent exposure telemetry refs (never updates FSRS directly)
    const mountTimeRef = useRef<number>(Date.now())
    const dwellMsRef = useRef<number>(0)
    const audioReplaysRef = useRef<number>(0)
    const hintOpenedRef = useRef<boolean>(false)
    const wentBackRef = useRef<boolean>(false)

    const [insightCache, setInsightCache] = useState<
        Record<string, AICardInsight>
    >({})
    const [isLoadingInsight, setIsLoadingInsight] = useState(false)

    const cardRef = useRef<HTMLDivElement>(null)
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
    const [isDragging, setIsDragging] = useState(false)
    const dragStartRef = useRef<{ x: number; y: number } | null>(null)
    const hasDraggedPastClickRef = useRef(false)

    useEffect(() => {
        setPhase('idle')
        setActiveBackTab('definition')
        setShowFrontHint(false)
        setIsSubmitting(false)
        setDragOffset({ x: 0, y: 0 })
        setIsDragging(false)
        setSwipeExit(null)
        setIsStarred(card.isStarred)
        setIsPlayingSentence(false)
        mountTimeRef.current = Date.now()
        dwellMsRef.current = 0
        audioReplaysRef.current = 0
        hintOpenedRef.current = false
        wentBackRef.current = false
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel()
        }
    }, [card.id, card.isStarred])

    useEffect(() => {
        cardRef.current?.focus()
    }, [card.id])

    // Auto-play slideshow
    useEffect(() => {
        if (!isAutoPlaying || isSubmitting) return

        if (phase === 'idle') {
            if (orientation === 'term-first') {
                speakText(card.word, 0.88)
            }
            const flipTimer = window.setTimeout(() => setPhase('flipped'), 2600)
            return () => window.clearTimeout(flipTimer)
        }

        if (phase === 'flipped') {
            const nextTimer = window.setTimeout(() => {
                if (onNext && canNext) {
                    onNext()
                } else {
                    onToggleAutoPlay?.()
                }
            }, 3400)
            return () => window.clearTimeout(nextTimer)
        }
    }, [
        isAutoPlaying,
        phase,
        card.id,
        card.word,
        orientation,
        onNext,
        canNext,
        onToggleAutoPlay,
        isSubmitting,
    ])

    const toggleStar = useCallback(
        async (event?: React.MouseEvent<HTMLButtonElement>) => {
            event?.stopPropagation()
            if (!onToggleStar || isSavingStar) return
            setIsSavingStar(true)
            try {
                setIsStarred(await onToggleStar(card.id))
            } finally {
                setIsSavingStar(false)
            }
        },
        [card.id, isSavingStar, onToggleStar]
    )

    const buildExposureSignal = useCallback((): ExposureSignalInput => {
        const currentDwell =
            dwellMsRef.current > 0
                ? dwellMsRef.current
                : Math.max(0, Date.now() - mountTimeRef.current)
        return {
            card_id: card.id,
            dwell_ms: Math.min(300000, currentDwell),
            audio_replays: audioReplaysRef.current,
            hint_opened: hintOpenedRef.current,
            went_back: wentBackRef.current,
        }
    }, [card.id])

    const handleFlip = useCallback(() => {
        if (isDragging || isSubmitting) return
        setPhase((prev) => {
            if (prev === 'idle' && dwellMsRef.current === 0) {
                dwellMsRef.current = Math.max(
                    100,
                    Date.now() - mountTimeRef.current
                )
            }
            return prev === 'idle' ? 'flipped' : 'idle'
        })
    }, [isDragging, isSubmitting])

    const handleExposureNav = useCallback(
        (direction: 'prev' | 'next' | 'finish') => {
            if (direction === 'prev') wentBackRef.current = true
            const signal = buildExposureSignal()
            if (onExposureAdvance) {
                onExposureAdvance(signal, direction)
            } else if (direction === 'prev' && onPrev && canPrev) {
                onPrev()
            } else if (direction === 'next' && onNext && canNext) {
                onNext()
            }
        },
        [
            buildExposureSignal,
            canNext,
            canPrev,
            onExposureAdvance,
            onNext,
            onPrev,
        ]
    )

    const handleRate = useCallback(
        async (rating: FSRSRating) => {
            if (isSubmitting) return
            if (!onRate) {
                if (onCustomReview) {
                    setIsSubmitting(true)
                    try {
                        await onCustomReview(card.id)
                    } finally {
                        setIsSubmitting(false)
                    }
                } else if (onNext && canNext) {
                    onNext()
                }
                return
            }
            setIsSubmitting(true)
            setPhase('rated')
            try {
                await onRate(card.id, rating)
            } finally {
                setIsSubmitting(false)
            }
        },
        [isSubmitting, onRate, onCustomReview, card.id, onNext, canNext]
    )

    const handleLoadInsight = useCallback(
        async (e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            if (insightCache[card.id] || isLoadingInsight) return
            if (isCustomCard) {
                setInsightCache((prev) => ({
                    ...prev,
                    [card.id]: buildLocalFallbackInsight(card),
                }))
                return
            }
            setIsLoadingInsight(true)
            try {
                const res = await getAICardInsight(card.id)
                setInsightCache((prev) => ({ ...prev, [card.id]: res }))
            } catch {
                setInsightCache((prev) => ({
                    ...prev,
                    [card.id]: buildLocalFallbackInsight(card),
                }))
            } finally {
                setIsLoadingInsight(false)
            }
        },
        [card, insightCache, isCustomCard, isLoadingInsight]
    )

    const handlePlayExampleSentence = useCallback(
        (e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            if (!card.exampleSentence) return
            if (isPlayingSentence) {
                window.speechSynthesis?.cancel()
                setIsPlayingSentence(false)
                return
            }
            setIsPlayingSentence(true)
            speakText(card.exampleSentence, slowSentence ? 0.72 : 0.92, () =>
                setIsPlayingSentence(false)
            )
        },
        [card.exampleSentence, isPlayingSentence, slowSentence]
    )

    // Pointer Swipe Handlers
    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (
            (e.target as HTMLElement).closest(
                'button, a, input, [role="tab"], [data-no-flip="true"]'
            )
        ) {
            return
        }
        dragStartRef.current = { x: e.clientX, y: e.clientY }
        hasDraggedPastClickRef.current = false
        setIsDragging(true)
        try {
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        } catch {
            // ignore
        }
    }

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragStartRef.current || !isDragging) return
        const dx = e.clientX - dragStartRef.current.x
        const dy = e.clientY - dragStartRef.current.y
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
            hasDraggedPastClickRef.current = true
        }
        setDragOffset({ x: dx, y: dy })
    }

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDragging) return
        try {
            ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
        } catch {
            // ignore
        }

        const dx = dragOffset.x
        setIsDragging(false)
        dragStartRef.current = null

        if (exposureMode) {
            setDragOffset({ x: 0, y: 0 })
            if (dx < -SWIPE_THRESHOLD && canNext) {
                handleExposureNav(isLastCard ? 'finish' : 'next')
            } else if (dx > SWIPE_THRESHOLD && canPrev) {
                handleExposureNav('prev')
            } else if (!hasDraggedPastClickRef.current || Math.abs(dx) < 12) {
                handleFlip()
            }
        } else if (onRate && dx < -SWIPE_THRESHOLD) {
            setSwipeExit('left')
            window.setTimeout(() => void handleRate(FSRSRating.AGAIN), 170)
        } else if (onRate && dx > SWIPE_THRESHOLD) {
            setSwipeExit('right')
            window.setTimeout(() => void handleRate(FSRSRating.GOOD), 170)
        } else {
            setDragOffset({ x: 0, y: 0 })
            if (!hasDraggedPastClickRef.current || Math.abs(dx) < 12) {
                handleFlip()
            }
        }
    }

    // Keyboard shortcuts
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const activeElem = document.activeElement as HTMLElement | null
            if (
                activeElem &&
                ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElem.tagName)
            ) {
                return
            }
            if (isSubmitting) return

            if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault()
                handleFlip()
                return
            }

            if (e.key === 's' || e.key === 'S') {
                if (onToggleStar) {
                    e.preventDefault()
                    void toggleStar()
                }
                return
            }

            if (e.key === 'a' || e.key === 'A') {
                e.preventDefault()
                speakText(card.word, 0.88)
                return
            }

            if (
                e.key === 'ArrowLeft' &&
                phase === 'idle' &&
                onPrev &&
                canPrev
            ) {
                e.preventDefault()
                if (exposureMode) handleExposureNav('prev')
                else onPrev()
                return
            }

            if (
                e.key === 'ArrowRight' &&
                phase === 'idle' &&
                onNext &&
                canNext
            ) {
                e.preventDefault()
                if (exposureMode) handleExposureNav('next')
                else onNext()
                return
            }

            if (!exposureMode && onRate && phase === 'flipped') {
                const ratingMap: Record<string, FSRSRating> = {
                    '1': FSRSRating.AGAIN,
                    '2': FSRSRating.HARD,
                    '3': FSRSRating.GOOD,
                    '4': FSRSRating.EASY,
                }
                if (e.key in ratingMap) {
                    e.preventDefault()
                    void handleRate(ratingMap[e.key])
                }
            }
            if (exposureMode && phase === 'flipped' && e.key === 'ArrowRight') {
                e.preventDefault()
                handleExposureNav(isLastCard ? 'finish' : 'next')
            }
            if (
                exposureMode &&
                phase === 'flipped' &&
                e.key === 'ArrowLeft' &&
                canPrev
            ) {
                e.preventDefault()
                handleExposureNav('prev')
            }
        }

        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [
        card.word,
        canNext,
        canPrev,
        exposureMode,
        handleExposureNav,
        handleFlip,
        handleRate,
        isLastCard,
        isSubmitting,
        onNext,
        onPrev,
        onRate,
        onToggleStar,
        phase,
        toggleStar,
    ])

    const isFlipped = phase === 'flipped' || phase === 'rated'
    const cardTransform = isDragging
        ? `translate3d(${dragOffset.x}px, ${dragOffset.y * 0.18}px, 0) rotate(${dragOffset.x * 0.04}deg) ${isFlipped ? 'rotateY(180deg)' : ''}`
        : isFlipped
          ? 'rotateY(180deg)'
          : 'none'

    const stampAgainOpacity =
        swipeExit === 'left'
            ? 1
            : !exposureMode && onRate
              ? Math.min(1, Math.max(0, -dragOffset.x / 70))
              : 0
    const stampGoodOpacity =
        swipeExit === 'right'
            ? 1
            : !exposureMode && onRate
              ? Math.min(1, Math.max(0, dragOffset.x / 70))
              : 0

    const cleanIpa = card.ipa ? `/${card.ipa.replace(/^\/|\/$/g, '')}/` : null
    const stateLabel =
        card.statusLabelVi ||
        FSRS_STATE_LABEL[card.reviewState || FSRSState.NEW] ||
        'Thẻ mới'
    const hintText = `${card.word.slice(0, Math.min(2, card.word.length))}${'•'.repeat(Math.max(1, card.word.length - 2))} (${card.word.length} ký tự)`
    const currentInsight = insightCache[card.id]

    const renderStarBtn = () =>
        onToggleStar ? (
            <button
                type="button"
                className={`${styles.iconBtn} ${isStarred ? styles.starredBtn : ''}`}
                aria-label={isStarred ? 'Bỏ gắn sao' : 'Gắn sao từ khó'}
                aria-pressed={isStarred}
                disabled={isSavingStar}
                onClick={(e) => void toggleStar(e)}
                title={isStarred ? 'Bỏ gắn sao (S)' : 'Gắn sao (S)'}
            >
                {isStarred ? (
                    <StarFilledIcon size={17} />
                ) : (
                    <StarIcon size={17} />
                )}
            </button>
        ) : null

    return (
        <div className={styles.wrapper}>
            {/* ── Pure Landscape 3D Card ──────────────────────────────────── */}
            <div
                ref={cardRef}
                className={`${styles.scene} ${isFlipped ? styles.flipped : ''} ${isDragging ? styles.dragging : ''}`}
                role="button"
                tabIndex={0}
                aria-label={
                    phase === 'idle'
                        ? 'Nhấn Space hoặc chạm để lật thẻ'
                        : 'Mặt sau thẻ — đánh giá mức độ nhớ'
                }
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
            >
                {!exposureMode && onRate && (
                    <>
                        <div
                            className={`${styles.swipeStamp} ${styles.swipeStampAgain}`}
                            style={{ opacity: stampAgainOpacity }}
                        >
                            <XIcon size={16} />
                            <span>Quên</span>
                        </div>
                        <div
                            className={`${styles.swipeStamp} ${styles.swipeStampGood}`}
                            style={{ opacity: stampGoodOpacity }}
                        >
                            <CheckCircleIcon size={16} />
                            <span>Đã nhớ</span>
                        </div>
                    </>
                )}

                <div
                    className={`${styles.card} ${isDragging ? styles.noTransition : ''} ${
                        swipeExit === 'left'
                            ? styles.cardSwipingLeft
                            : swipeExit === 'right'
                              ? styles.cardSwipingRight
                              : ''
                    }`}
                    style={{ transform: swipeExit ? undefined : cardTransform }}
                >
                    {/* ── FRONT FACE (Minimal Dictionary Aesthetic) ───────── */}
                    <div
                        className={`${styles.face} ${styles.front}`}
                        aria-hidden={isFlipped}
                    >
                        <div className={styles.faceHeader}>
                            <div className={styles.metaCluster}>
                                {card.wordType && (
                                    <span className={styles.wordTypeLabel}>
                                        {card.wordType}
                                    </span>
                                )}
                                {!isCustomCard && (
                                    <span className={styles.stateDotLabel}>
                                        <span
                                            className={`${styles.stateDot} ${
                                                card.reviewState ===
                                                FSRSState.REVIEW
                                                    ? styles.dotMastered
                                                    : card.reviewState ===
                                                            FSRSState.LEARNING ||
                                                        card.reviewState ===
                                                            FSRSState.RELEARNING
                                                      ? styles.dotLearning
                                                      : styles.dotNew
                                            }`}
                                        />
                                        <span>{stateLabel}</span>
                                    </span>
                                )}
                            </div>

                            <div className={styles.toolCluster}>
                                <AudioButton
                                    audioUrl={card.audioUrl}
                                    word={card.word}
                                    size="sm"
                                    onUserPlay={() => {
                                        audioReplaysRef.current += 1
                                    }}
                                />
                                {renderStarBtn()}
                            </div>
                        </div>

                        <div className={styles.frontBody}>
                            {orientation === 'term-first' ? (
                                <>
                                    <h2 className={styles.word}>{card.word}</h2>
                                    {cleanIpa && (
                                        <span className={styles.ipa}>
                                            {cleanIpa}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <>
                                    <h2 className={styles.meaningFront}>
                                        {card.definitionVi ||
                                            card.definitionEn ||
                                            'Chưa có định nghĩa'}
                                    </h2>
                                    {card.definitionVi && card.definitionEn && (
                                        <p className={styles.meaningFrontSub}>
                                            {card.definitionEn}
                                        </p>
                                    )}
                                </>
                            )}

                            {!showFrontHint ? (
                                <button
                                    type="button"
                                    className={styles.hintLink}
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        hintOpenedRef.current = true
                                        setShowFrontHint(true)
                                    }}
                                >
                                    <LightbulbIcon size={13} />
                                    <span>Hiện gợi ý</span>
                                </button>
                            ) : (
                                <span
                                    className={styles.hintReveal}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    {orientation === 'term-first'
                                        ? card.definitionVi ||
                                          card.definitionEn ||
                                          hintText
                                        : hintText}
                                </span>
                            )}
                        </div>

                        <div className={styles.frontFooter}>
                            <span className={styles.whisperHint}>
                                Chạm vào thẻ hoặc nhấn Space để lật
                            </span>
                        </div>
                    </div>

                    {/* ── BACK FACE (Restrained Pill Tabs) ─────────────────── */}
                    <div
                        className={`${styles.face} ${styles.back}`}
                        aria-hidden={!isFlipped}
                    >
                        <div className={styles.backHeader}>
                            <div className={styles.backWordMeta}>
                                <span className={styles.backWord}>
                                    {card.word}
                                </span>
                                {cleanIpa && (
                                    <span className={styles.backIpa}>
                                        {cleanIpa}
                                    </span>
                                )}
                                {card.wordType && (
                                    <span className={styles.wordTypeLabel}>
                                        {card.wordType}
                                    </span>
                                )}
                            </div>
                            <div className={styles.toolCluster}>
                                <AudioButton
                                    audioUrl={card.audioUrl}
                                    word={card.word}
                                    size="sm"
                                    autoPlay={
                                        isFlipped &&
                                        !isAutoPlaying &&
                                        orientation === 'term-first'
                                    }
                                    onUserPlay={() => {
                                        audioReplaysRef.current += 1
                                    }}
                                />
                                {renderStarBtn()}
                            </div>
                        </div>

                        {/* Clean Pill Tabs (Reference Image 1) */}
                        <div
                            className={styles.tabTrack}
                            role="tablist"
                            aria-label="Nội dung thẻ"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeBackTab === 'definition'}
                                className={`${styles.tabBtn} ${activeBackTab === 'definition' ? styles.tabBtnActive : ''}`}
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setActiveBackTab('definition')
                                }}
                            >
                                Định nghĩa
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeBackTab === 'context'}
                                className={`${styles.tabBtn} ${activeBackTab === 'context' ? styles.tabBtnActive : ''}`}
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setActiveBackTab('context')
                                }}
                            >
                                Ví dụ
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeBackTab === 'ai'}
                                className={`${styles.tabBtn} ${activeBackTab === 'ai' ? styles.tabBtnActive : ''}`}
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setActiveBackTab('ai')
                                }}
                            >
                                Mẹo AI & Phát âm
                            </button>
                        </div>

                        <div className={styles.backBody} data-no-flip="true">
                            {activeBackTab === 'definition' && (
                                <div className={styles.defStage}>
                                    {card.definitionVi && (
                                        <p className={styles.defPrimary}>
                                            {card.definitionVi}
                                        </p>
                                    )}
                                    {card.definitionEn && (
                                        <p
                                            className={
                                                card.definitionVi
                                                    ? styles.defSecondary
                                                    : styles.defPrimary
                                            }
                                        >
                                            {card.definitionEn}
                                        </p>
                                    )}
                                    {card.exampleSentence && (
                                        <p className={styles.defInlineExample}>
                                            “
                                            {highlightTargetWord(
                                                card.exampleSentence,
                                                card.word
                                            )}
                                            ”
                                        </p>
                                    )}
                                </div>
                            )}

                            {activeBackTab === 'context' && (
                                <div className={styles.contextStage}>
                                    {card.exampleSentence ? (
                                        <>
                                            <div className={styles.quoteBlock}>
                                                <QuoteMarksIcon
                                                    size={18}
                                                    className={styles.quoteIcon}
                                                />
                                                <p className={styles.quoteText}>
                                                    {highlightTargetWord(
                                                        card.exampleSentence,
                                                        card.word
                                                    )}
                                                </p>
                                            </div>
                                            <div
                                                className={styles.audioPillRow}
                                            >
                                                <button
                                                    type="button"
                                                    className={
                                                        styles.audioPillBtn
                                                    }
                                                    onClick={
                                                        handlePlayExampleSentence
                                                    }
                                                >
                                                    {isPlayingSentence ? (
                                                        <PauseIcon size={13} />
                                                    ) : (
                                                        <PlayIcon size={13} />
                                                    )}
                                                    <span>
                                                        {isPlayingSentence
                                                            ? 'Dừng đọc'
                                                            : 'Nghe cả câu'}
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    className={styles.speedBtn}
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setSlowSentence(
                                                            (v) => !v
                                                        )
                                                    }}
                                                >
                                                    {slowSentence
                                                        ? '0.7x'
                                                        : '1.0x'}
                                                </button>
                                            </div>
                                        </>
                                    ) : (
                                        <p className={styles.emptyTabText}>
                                            Thẻ này chưa có câu ví dụ minh họa.
                                        </p>
                                    )}
                                </div>
                            )}

                            {activeBackTab === 'ai' && (
                                <div className={styles.aiStage}>
                                    {!currentInsight && !isLoadingInsight ? (
                                        <button
                                            type="button"
                                            className={styles.aiFetchBtn}
                                            onClick={(e) =>
                                                void handleLoadInsight(e)
                                            }
                                        >
                                            <SparklesIcon size={14} />
                                            <span>
                                                Tạo mẹo nhớ & Collocations bằng
                                                AI
                                            </span>
                                        </button>
                                    ) : isLoadingInsight ? (
                                        <div className={styles.aiLoading}>
                                            <span className={styles.spinner} />
                                            <span>Đang phân tích...</span>
                                        </div>
                                    ) : currentInsight ? (
                                        <div className={styles.aiContent}>
                                            <p className={styles.aiTipText}>
                                                {currentInsight.memory_tip_vi}
                                            </p>
                                            <div className={styles.aiTags}>
                                                {currentInsight.synonyms.map(
                                                    (s) => (
                                                        <span
                                                            key={s}
                                                            className={
                                                                styles.aiTag
                                                            }
                                                        >
                                                            {s}
                                                        </span>
                                                    )
                                                )}
                                                {currentInsight.collocations.map(
                                                    (c) => (
                                                        <span
                                                            key={c}
                                                            className={
                                                                styles.aiTagAccent
                                                            }
                                                        >
                                                            {c}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                        </div>
                                    ) : null}

                                    {isFlipped && !isCustomCard && (
                                        <div className={styles.pronunWrap}>
                                            <PronunciationLinkBar card={card} />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Single Clean Action Dock (No Duplicate Controls) ────────── */}
            <div className={styles.actionDock}>
                {!isFlipped ? (
                    <div className={styles.idleControls}>
                        <button
                            type="button"
                            className={styles.navCircleBtn}
                            disabled={!canPrev}
                            onClick={() =>
                                exposureMode
                                    ? handleExposureNav('prev')
                                    : onPrev?.()
                            }
                            aria-label="Thẻ trước"
                            title="Thẻ trước (←)"
                        >
                            <ArrowLeftIcon size={17} />
                        </button>

                        <button
                            type="button"
                            className={styles.flipMainBtn}
                            onClick={handleFlip}
                        >
                            <RotateCwIcon size={15} />
                            <span>Lật thẻ</span>
                            <kbd className={styles.kbd}>Space</kbd>
                        </button>

                        <button
                            type="button"
                            className={styles.navCircleBtn}
                            disabled={!canNext}
                            onClick={() =>
                                exposureMode
                                    ? handleExposureNav('next')
                                    : onNext?.()
                            }
                            aria-label="Thẻ tiếp theo"
                            title="Thẻ tiếp theo (→)"
                        >
                            <ArrowRightIcon size={17} />
                        </button>
                    </div>
                ) : exposureMode ? (
                    <div className={styles.idleControls}>
                        <button
                            type="button"
                            className={styles.navCircleBtn}
                            disabled={!canPrev}
                            onClick={() => handleExposureNav('prev')}
                            aria-label="Thẻ trước"
                            title="Thẻ trước (←)"
                        >
                            <ArrowLeftIcon size={17} />
                        </button>

                        <button
                            type="button"
                            className={styles.primaryContinueBtn}
                            disabled={isSubmitting}
                            onClick={() =>
                                handleExposureNav(
                                    isLastCard ? 'finish' : 'next'
                                )
                            }
                        >
                            <CheckCircleIcon size={16} />
                            <span>
                                {isLastCard
                                    ? 'Hoàn thành & Kiểm tra nhanh'
                                    : 'Thẻ tiếp theo'}
                            </span>
                        </button>

                        <button
                            type="button"
                            className={styles.navCircleBtn}
                            disabled={!canNext}
                            onClick={() => handleExposureNav('next')}
                            aria-label="Thẻ tiếp theo"
                            title="Thẻ tiếp theo (→)"
                        >
                            <ArrowRightIcon size={17} />
                        </button>
                    </div>
                ) : onRate ? (
                    <div className={styles.ratingWrap}>
                        <RatingBar
                            onRate={handleRate}
                            disabled={phase !== 'flipped' || isSubmitting}
                            estimatedIntervals={estimatedIntervals}
                        />
                    </div>
                ) : onCustomReview ? (
                    <div className={styles.idleControls}>
                        <button
                            type="button"
                            className={styles.navCircleBtn}
                            disabled={!canPrev}
                            onClick={onPrev}
                            aria-label="Thẻ trước"
                        >
                            <ArrowLeftIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className={styles.primaryContinueBtn}
                            disabled={isSubmitting}
                            onClick={() => {
                                setIsSubmitting(true)
                                void Promise.resolve(
                                    onCustomReview(card.id)
                                ).finally(() => setIsSubmitting(false))
                            }}
                        >
                            <CheckCircleIcon size={16} />
                            <span>
                                {isLastCard
                                    ? 'Hoàn thành lượt ôn'
                                    : 'Đã nhớ — Thẻ tiếp theo'}
                            </span>
                        </button>
                        <button
                            type="button"
                            className={styles.navCircleBtn}
                            disabled={!canNext}
                            onClick={onNext}
                            aria-label="Thẻ tiếp theo"
                        >
                            <ArrowRightIcon size={17} />
                        </button>
                    </div>
                ) : null}

                {phase === 'rated' && (
                    <div className={styles.savingRow}>
                        <span className={styles.spinner} />
                        <span>Đang lưu tiến độ...</span>
                    </div>
                )}
            </div>
        </div>
    )
}
