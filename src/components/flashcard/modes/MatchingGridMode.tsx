import { useState, useEffect, useCallback, useRef } from 'react'
import {
    recordFlashcardStudyActivity,
    submitImplicitReview,
} from '@/lib/flashcard'
import {
    GridMatchIcon,
    TrophyIcon,
    RotateCwIcon,
    FlameIcon,
} from '@/components/flashcard/FlashcardIcons'
import type { Flashcard } from '@/types/flashcard'
import { shuffleArray } from './quizGenerator'
import styles from './MatchingGridMode.module.css'

interface MatchingGridModeProps {
    deckId: string
    cards: Flashcard[]
    isCustomDeck?: boolean
    onExitToFlip?: () => void
}

interface MatchTile {
    uid: string
    cardId: string
    side: 'word' | 'meaning'
    text: string
}

export function MatchingGridMode({
    deckId,
    cards,
    isCustomDeck = false,
    onExitToFlip,
}: MatchingGridModeProps) {
    const [pairCount, setPairCount] = useState<6 | 8>(6)
    const [tiles, setTiles] = useState<MatchTile[]>([])
    const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set())
    const [selectedUids, setSelectedUids] = useState<string[]>([])
    const [mismatchUids, setMismatchUids] = useState<string[]>([])
    const [elapsedMs, setElapsedMs] = useState(0)
    const [penaltyMs, setPenaltyMs] = useState(0)
    const [combo, setCombo] = useState(0)
    const [isCompleted, setIsCompleted] = useState(false)
    const [bestTimeMs, setBestTimeMs] = useState<number | null>(null)
    const [isNewRecord, setIsNewRecord] = useState(false)

    const startTimeRef = useRef<number>(Date.now())

    const storageKey = `tungtung:flashcard:match_best:${deckId}:${pairCount}`

    const startRound = useCallback(
        (targetPairs: 6 | 8) => {
            const usable = cards.filter(
                (c) => c.word.trim() && (c.definitionVi || c.definitionEn)
            )
            const picked = shuffleArray(usable).slice(
                0,
                Math.min(targetPairs, usable.length)
            )
            const generated: MatchTile[] = []
            picked.forEach((c) => {
                generated.push({
                    uid: `w-${c.id}`,
                    cardId: c.id,
                    side: 'word',
                    text: c.word,
                })
                generated.push({
                    uid: `m-${c.id}`,
                    cardId: c.id,
                    side: 'meaning',
                    text: c.definitionVi || c.definitionEn || c.word,
                })
            })
            setTiles(shuffleArray(generated))
            setMatchedIds(new Set())
            setSelectedUids([])
            setMismatchUids([])
            setElapsedMs(0)
            setPenaltyMs(0)
            setCombo(0)
            setIsCompleted(false)
            setIsNewRecord(false)
            startTimeRef.current = Date.now()
            try {
                const saved = localStorage.getItem(
                    `tungtung:flashcard:match_best:${deckId}:${targetPairs}`
                )
                setBestTimeMs(saved ? Number(saved) : null)
            } catch {
                setBestTimeMs(null)
            }
        },
        [cards, deckId]
    )

    useEffect(() => {
        startRound(pairCount)
    }, [pairCount, startRound])

    useEffect(() => {
        if (isCompleted || tiles.length === 0) return
        const timer = setInterval(() => {
            setElapsedMs(Date.now() - startTimeRef.current)
        }, 100)
        return () => clearInterval(timer)
    }, [isCompleted, tiles.length])

    const handleSelectTile = (tile: MatchTile) => {
        if (
            isCompleted ||
            matchedIds.has(tile.cardId) ||
            mismatchUids.length > 0
        ) {
            return
        }
        if (selectedUids.includes(tile.uid)) {
            setSelectedUids([])
            return
        }

        if (selectedUids.length === 0) {
            setSelectedUids([tile.uid])
            return
        }

        const firstTile = tiles.find((t) => t.uid === selectedUids[0])
        if (!firstTile) {
            setSelectedUids([tile.uid])
            return
        }

        if (firstTile.cardId === tile.cardId && firstTile.side !== tile.side) {
            const nextMatched = new Set(matchedIds)
            nextMatched.add(tile.cardId)
            setMatchedIds(nextMatched)
            setSelectedUids([])
            setCombo((c) => c + 1)
            if (!isCustomDeck) {
                void submitImplicitReview({
                    card_id: tile.cardId,
                    is_correct: true,
                    response_ms: 2500,
                    hint_opened: false,
                    mode: 'match',
                }).catch(() => undefined)
            }

            const totalPairsInRound = tiles.length / 2
            if (nextMatched.size === totalPairsInRound) {
                const finalMs = Date.now() - startTimeRef.current + penaltyMs
                setElapsedMs(Date.now() - startTimeRef.current)
                setIsCompleted(true)
                if (bestTimeMs === null || finalMs < bestTimeMs) {
                    setBestTimeMs(finalMs)
                    setIsNewRecord(true)
                    try {
                        localStorage.setItem(storageKey, String(finalMs))
                    } catch {
                        // ignore storage quota errors
                    }
                }
                void recordFlashcardStudyActivity({
                    mode: 'match',
                    cards_practiced: totalPairsInRound,
                    score_pct: 100,
                }).catch(() => undefined)
            }
        } else {
            if (!isCustomDeck) {
                void submitImplicitReview({
                    card_id: firstTile.cardId,
                    is_correct: false,
                    response_ms: 4000,
                    hint_opened: false,
                    mode: 'match',
                }).catch(() => undefined)
            }
            setMismatchUids([firstTile.uid, tile.uid])
            setSelectedUids([])
            setCombo(0)
            setPenaltyMs((p) => p + 500)
            setTimeout(() => {
                setMismatchUids([])
            }, 420)
        }
    }

    if (cards.length < 2) {
        return (
            <div className={styles.emptyBox}>
                Cần tối thiểu 2 thẻ trong bộ để chơi Ghép Thẻ.
            </div>
        )
    }

    const totalDisplaySec = ((elapsedMs + penaltyMs) / 1000).toFixed(1)

    return (
        <div className={styles.container}>
            <div className={styles.hudBar}>
                <div className={styles.hudLeft}>
                    <span className={styles.timerChip}>
                        <GridMatchIcon size={14} />
                        <strong>{totalDisplaySec}s</strong>
                    </span>
                    {penaltyMs > 0 && (
                        <span className={styles.penaltyChip}>
                            +{(penaltyMs / 1000).toFixed(1)}s phạt
                        </span>
                    )}
                    {combo >= 2 && (
                        <span className={styles.comboChip}>
                            <FlameIcon size={13} />
                            <span>Combo x{combo}</span>
                        </span>
                    )}
                    {bestTimeMs !== null && (
                        <span className={styles.bestChip}>
                            <TrophyIcon size={13} />
                            <span>
                                Kỷ lục: {(bestTimeMs / 1000).toFixed(1)}s
                            </span>
                        </span>
                    )}
                </div>

                <div className={styles.hudRight}>
                    <button
                        type="button"
                        className={`${styles.sizeBtn} ${pairCount === 6 ? styles.sizeBtnActive : ''}`}
                        onClick={() => setPairCount(6)}
                    >
                        12 ô (6 cặp)
                    </button>
                    {cards.length >= 8 && (
                        <button
                            type="button"
                            className={`${styles.sizeBtn} ${pairCount === 8 ? styles.sizeBtnActive : ''}`}
                            onClick={() => setPairCount(8)}
                        >
                            16 ô (8 cặp)
                        </button>
                    )}
                    <button
                        type="button"
                        className={styles.resetBtn}
                        onClick={() => startRound(pairCount)}
                    >
                        <RotateCwIcon size={14} />
                        <span>Đổi cặp từ</span>
                    </button>
                </div>
            </div>

            {isCompleted ? (
                <div className={styles.winCard}>
                    <div className={styles.winIcon}>
                        <TrophyIcon size={36} />
                    </div>
                    {isNewRecord && (
                        <span className={styles.recordBadge}>
                            Kỷ lục tốc độ mới!
                        </span>
                    )}
                    <h3>Hoàn thành bảng ghép trong {totalDisplaySec} giây</h3>
                    <p>
                        Bạn đã nối chính xác toàn bộ {tiles.length / 2} cặp từ
                        vựng và định nghĩa.
                    </p>
                    <div className={styles.winActions}>
                        <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={() => startRound(pairCount)}
                        >
                            <RotateCwIcon size={15} />
                            <span>Chơi vòng mới</span>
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
            ) : (
                <div
                    className={`${styles.grid} ${pairCount === 6 ? styles.grid4x3 : styles.grid4x4}`}
                >
                    {tiles.map((tile) => {
                        const isMatched = matchedIds.has(tile.cardId)
                        const isSelected = selectedUids.includes(tile.uid)
                        const isMismatch = mismatchUids.includes(tile.uid)
                        return (
                            <button
                                key={tile.uid}
                                type="button"
                                disabled={isMatched}
                                className={`${styles.tile} ${
                                    tile.side === 'word'
                                        ? styles.tileWord
                                        : styles.tileMeaning
                                } ${isSelected ? styles.tileSelected : ''} ${
                                    isMismatch ? styles.tileMismatch : ''
                                } ${isMatched ? styles.tileMatched : ''}`}
                                onClick={() => handleSelectTile(tile)}
                            >
                                <span className={styles.tileTag}>
                                    {tile.side === 'word' ? 'TERM' : 'MEANING'}
                                </span>
                                <span className={styles.tileText}>
                                    {tile.text}
                                </span>
                            </button>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
