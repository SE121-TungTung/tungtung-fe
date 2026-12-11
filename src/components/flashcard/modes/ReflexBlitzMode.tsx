import { useState, useEffect, useCallback, useRef } from 'react'
import { recordFlashcardStudyActivity } from '@/lib/flashcard'
import {
    ZapBlitzIcon,
    CheckCircleIcon,
    XIcon,
    FlameIcon,
    TrophyIcon,
    RotateCwIcon,
} from '@/components/flashcard/FlashcardIcons'
import type { Flashcard } from '@/types/flashcard'
import styles from './ReflexBlitzMode.module.css'

interface ReflexBlitzModeProps {
    deckId: string
    cards: Flashcard[]
    onExitToFlip?: () => void
}

interface BlitzRound {
    card: Flashcard
    shownMeaning: string
    isTrueMatch: boolean
}

const ROUND_DURATION_SEC = 45

function createRound(cards: Flashcard[]): BlitzRound | null {
    const valid = cards.filter(
        (c) => c.word.trim() && (c.definitionVi || c.definitionEn)
    )
    if (valid.length === 0) return null
    const card = valid[Math.floor(Math.random() * valid.length)]
    const trueMeaning = (card.definitionVi || card.definitionEn || '').trim()
    const shouldMatch = valid.length === 1 || Math.random() >= 0.48
    if (shouldMatch) {
        return { card, shownMeaning: trueMeaning, isTrueMatch: true }
    }
    const others = valid.filter((c) => c.id !== card.id)
    const decoy = others[Math.floor(Math.random() * others.length)]
    const decoyMeaning = (
        decoy.definitionVi ||
        decoy.definitionEn ||
        decoy.word
    ).trim()
    return {
        card,
        shownMeaning: decoyMeaning,
        isTrueMatch: decoyMeaning.toLowerCase() === trueMeaning.toLowerCase(),
    }
}

export function ReflexBlitzMode({
    deckId,
    cards,
    onExitToFlip,
}: ReflexBlitzModeProps) {
    const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready')
    const [secondsLeft, setSecondsLeft] = useState(ROUND_DURATION_SEC)
    const [currentRound, setCurrentRound] = useState<BlitzRound | null>(null)
    const [score, setScore] = useState(0)
    const [streak, setStreak] = useState(0)
    const [answered, setAnswered] = useState(0)
    const [correctTotal, setCorrectTotal] = useState(0)
    const [flashFeedback, setFlashFeedback] = useState<'hit' | 'miss' | null>(
        null
    )
    const [bestScore, setBestScore] = useState<number>(0)
    const loggedRef = useRef(false)

    const bestStorageKey = `tungtung:flashcard:blitz_best:${deckId}`

    useEffect(() => {
        try {
            const saved = localStorage.getItem(bestStorageKey)
            if (saved) setBestScore(Number(saved) || 0)
        } catch {
            // ignore
        }
    }, [bestStorageKey])

    const startGame = useCallback(() => {
        setSecondsLeft(ROUND_DURATION_SEC)
        setScore(0)
        setStreak(0)
        setAnswered(0)
        setCorrectTotal(0)
        setFlashFeedback(null)
        loggedRef.current = false
        setCurrentRound(createRound(cards))
        setPhase('playing')
    }, [cards])

    useEffect(() => {
        if (phase !== 'playing') return
        if (secondsLeft <= 0) {
            setPhase('done')
            return
        }
        const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
        return () => clearTimeout(timer)
    }, [phase, secondsLeft])

    useEffect(() => {
        if (phase !== 'done' || loggedRef.current) return
        loggedRef.current = true
        if (score > bestScore) {
            setBestScore(score)
            try {
                localStorage.setItem(bestStorageKey, String(score))
            } catch {
                // ignore
            }
        }
        if (answered > 0) {
            void recordFlashcardStudyActivity({
                mode: 'blitz',
                cards_practiced: Math.max(1, answered),
                score_pct: Math.round((correctTotal / answered) * 100),
            }).catch(() => undefined)
        }
    }, [answered, bestScore, bestStorageKey, correctTotal, phase, score])

    const handleJudge = useCallback(
        (userSaysTrue: boolean) => {
            if (phase !== 'playing' || !currentRound) return
            const isCorrect = userSaysTrue === currentRound.isTrueMatch
            setAnswered((v) => v + 1)
            if (isCorrect) {
                const nextStreak = streak + 1
                setStreak(nextStreak)
                setCorrectTotal((v) => v + 1)
                setScore((s) => s + 10 + Math.min(20, nextStreak * 2))
                setFlashFeedback('hit')
            } else {
                setStreak(0)
                setFlashFeedback('miss')
            }
            setTimeout(() => setFlashFeedback(null), 220)
            setCurrentRound(createRound(cards))
        },
        [cards, currentRound, phase, streak]
    )

    useEffect(() => {
        if (phase !== 'playing') return
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' || e.key === '1') {
                e.preventDefault()
                handleJudge(false)
            } else if (e.key === 'ArrowRight' || e.key === '2') {
                e.preventDefault()
                handleJudge(true)
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [handleJudge, phase])

    if (cards.length < 2) {
        return (
            <div className={styles.emptyBox}>
                Cần tối thiểu 2 thẻ để chơi Phản xạ nhanh 45s.
            </div>
        )
    }

    return (
        <div className={styles.container}>
            {phase === 'ready' && (
                <div className={styles.readyCard}>
                    <div className={styles.iconCircle}>
                        <ZapBlitzIcon size={32} />
                    </div>
                    <h3>Phản Xạ Nhanh 45 Giây</h3>
                    <p>
                        Kiểm tra phản xạ đọc hiểu trong tích tắc: bấm{' '}
                        <strong>Đúng (Phím →)</strong> nếu từ và nghĩa khớp
                        nhau, hoặc <strong>Sai (Phím ←)</strong> nếu không khớp.
                    </p>
                    {bestScore > 0 && (
                        <span className={styles.bestTag}>
                            <TrophyIcon size={14} />
                            <span>Kỷ lục bộ thẻ: {bestScore} điểm</span>
                        </span>
                    )}
                    <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={startGame}
                    >
                        <ZapBlitzIcon size={16} />
                        <span>Bắt đầu ngay</span>
                    </button>
                </div>
            )}

            {phase === 'playing' && currentRound && (
                <div
                    className={`${styles.playCard} ${
                        flashFeedback === 'hit'
                            ? styles.flashHit
                            : flashFeedback === 'miss'
                              ? styles.flashMiss
                              : ''
                    }`}
                >
                    <div className={styles.hudRow}>
                        <span className={styles.timerBadge}>
                            {secondsLeft}s
                        </span>
                        <div className={styles.hudStats}>
                            {streak >= 2 && (
                                <span className={styles.streakBadge}>
                                    <FlameIcon size={13} />
                                    <span>Chuỗi {streak}</span>
                                </span>
                            )}
                            <span className={styles.scoreBadge}>
                                {score} điểm
                            </span>
                        </div>
                    </div>

                    <div className={styles.timeBarTrack}>
                        <div
                            className={styles.timeBarFill}
                            style={{
                                width: `${(secondsLeft / ROUND_DURATION_SEC) * 100}%`,
                            }}
                        />
                    </div>

                    <div className={styles.pairStage}>
                        <span className={styles.pairLabel}>TỪ VỰNG</span>
                        <h3 className={styles.pairWord}>
                            {currentRound.card.word}
                        </h3>
                        <div className={styles.divider}>
                            khớp với nghĩa này?
                        </div>
                        <p className={styles.pairMeaning}>
                            {currentRound.shownMeaning}
                        </p>
                    </div>

                    <div className={styles.judgeActions}>
                        <button
                            type="button"
                            className={`${styles.judgeBtn} ${styles.judgeFalse}`}
                            onClick={() => handleJudge(false)}
                        >
                            <XIcon size={18} />
                            <span>Sai (←)</span>
                        </button>
                        <button
                            type="button"
                            className={`${styles.judgeBtn} ${styles.judgeTrue}`}
                            onClick={() => handleJudge(true)}
                        >
                            <CheckCircleIcon size={18} />
                            <span>Đúng (→)</span>
                        </button>
                    </div>
                </div>
            )}

            {phase === 'done' && (
                <div className={styles.readyCard}>
                    <div className={styles.iconCircle}>
                        <TrophyIcon size={32} />
                    </div>
                    <h3>Hết giờ! Bạn ghi được {score} điểm</h3>
                    <p>
                        Trả lời đúng{' '}
                        <strong>
                            {correctTotal} / {answered}
                        </strong>{' '}
                        lượt phản xạ. Kỷ lục hiện tại:{' '}
                        <strong>{bestScore} điểm</strong>.
                    </p>
                    <div className={styles.doneActions}>
                        <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={startGame}
                        >
                            <RotateCwIcon size={15} />
                            <span>Chơi lại 45s</span>
                        </button>
                        {onExitToFlip && (
                            <button
                                type="button"
                                className={styles.secondaryBtn}
                                onClick={onExitToFlip}
                            >
                                Về Lật thẻ
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
