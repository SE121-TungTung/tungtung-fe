import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import type { Flashcard } from '@/types/flashcard'
import {
    recordFlashcardStudyActivity,
    submitImplicitReview,
} from '@/lib/flashcard'
import { AudioButton } from '../AudioButton'
import {
    EditWriteIcon,
    LightbulbIcon,
    CheckCircleIcon,
    XIcon,
    RotateCwIcon,
    ArrowRightIcon,
    TrophyIcon,
    WaveformIcon,
} from '../FlashcardIcons'
import { speakWord as speakWithTTS } from '@/utils/speech'
import styles from './WriteClozeMode.module.css'

interface WriteClozeModeProps {
    cards: Flashcard[]
    isCustomDeck?: boolean
}

type WriteSubMode = 'meaning' | 'cloze' | 'dictation'

function speakWord(word: string) {
    speakWithTTS(word, { lang: 'en-US', rate: 0.86 })
}

function normalizeAnswer(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function WriteClozeMode({
    cards,
    isCustomDeck = false,
}: WriteClozeModeProps) {
    const [subMode, setSubMode] = useState<WriteSubMode>('meaning')
    const [currentIdx, setCurrentIdx] = useState(0)
    const [typedValue, setTypedValue] = useState('')
    const [revealedChars, setRevealedChars] = useState(0)
    const [status, setStatus] = useState<'typing' | 'correct' | 'wrong'>(
        'typing'
    )
    const [score, setScore] = useState({ correct: 0, attempted: 0 })
    const [activityLogged, setActivityLogged] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const cardStartRef = useRef<number>(Date.now())

    const sessionCards = useMemo(() => {
        if (subMode === 'cloze') {
            const withExamples = cards.filter((c) => {
                if (!c.exampleSentence) return false
                const escaped = c.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                return new RegExp(`\\b${escaped}\\b`, 'i').test(
                    c.exampleSentence
                )
            })
            return withExamples.length > 0 ? withExamples : cards
        }
        return cards
    }, [cards, subMode])

    const currentCard = sessionCards[currentIdx]
    const isFinished =
        sessionCards.length > 0 && currentIdx >= sessionCards.length

    useEffect(() => {
        cardStartRef.current = Date.now()
        inputRef.current?.focus()
        if (subMode === 'dictation' && currentCard && status === 'typing') {
            speakWord(currentCard.word)
        }
    }, [currentIdx, subMode, currentCard, status])

    useEffect(() => {
        if (isFinished && !activityLogged && score.attempted > 0) {
            setActivityLogged(true)
            const pct = Math.round((score.correct / score.attempted) * 100)
            void recordFlashcardStudyActivity({
                mode: 'write',
                cards_practiced: score.attempted,
                score_pct: pct,
            }).catch(() => undefined)
        }
    }, [isFinished, activityLogged, score])

    const handleRestart = (newSubMode?: WriteSubMode) => {
        if (newSubMode) setSubMode(newSubMode)
        setCurrentIdx(0)
        setTypedValue('')
        setRevealedChars(0)
        setStatus('typing')
        setScore({ correct: 0, attempted: 0 })
        setActivityLogged(false)
    }

    const handleCheck = useCallback(
        (e?: React.FormEvent) => {
            e?.preventDefault()
            if (!currentCard || status !== 'typing') return
            const isMatch =
                normalizeAnswer(typedValue) ===
                normalizeAnswer(currentCard.word)

            setScore((prev) => ({
                correct: prev.correct + (isMatch ? 1 : 0),
                attempted: prev.attempted + 1,
            }))
            setStatus(isMatch ? 'correct' : 'wrong')
            if (!isCustomDeck) {
                void submitImplicitReview({
                    card_id: currentCard.id,
                    is_correct: isMatch,
                    response_ms: Math.max(
                        300,
                        Date.now() - cardStartRef.current
                    ),
                    hint_opened: revealedChars > 0,
                    mode: 'write',
                }).catch(() => undefined)
            }
            if (isMatch) {
                speakWord(currentCard.word)
            }
        },
        [currentCard, isCustomDeck, revealedChars, status, typedValue]
    )

    const handleNext = () => {
        setCurrentIdx((prev) => prev + 1)
        setTypedValue('')
        setRevealedChars(0)
        setStatus('typing')
    }

    const handleRevealHint = () => {
        if (!currentCard || status !== 'typing') return
        const target = currentCard.word
        const nextCount = Math.min(target.length, revealedChars + 1)
        setRevealedChars(nextCount)
        setTypedValue(target.slice(0, nextCount))
        inputRef.current?.focus()
    }

    if (cards.length === 0) {
        return (
            <div className={styles.emptyCard}>
                Chưa có từ vựng trong bộ thẻ để luyện gõ.
            </div>
        )
    }

    const renderMaskedSentence = (card: Flashcard) => {
        if (!card.exampleSentence) return null
        const escaped = card.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = new RegExp(`\\b${escaped}\\b`, 'i')
        return card.exampleSentence.replace(regex, '__________')
    }

    const renderCharacterDiff = (expected: string, actual: string) => {
        return expected.split('').map((char, idx) => {
            const actualChar = actual[idx]
            const match =
                actualChar && actualChar.toLowerCase() === char.toLowerCase()
            return (
                <span
                    key={idx}
                    className={match ? styles.charMatch : styles.charMiss}
                >
                    {char}
                </span>
            )
        })
    }

    return (
        <div className={styles.wrapper}>
            {/* Submode Switcher */}
            <div className={styles.toolbar}>
                <div className={styles.modeSwitch}>
                    <button
                        type="button"
                        className={`${styles.modeBtn} ${subMode === 'meaning' ? styles.modeBtnActive : ''}`}
                        onClick={() => handleRestart('meaning')}
                    >
                        <EditWriteIcon size={14} />
                        <span>Gõ từ theo nghĩa</span>
                    </button>
                    <button
                        type="button"
                        className={`${styles.modeBtn} ${subMode === 'cloze' ? styles.modeBtnActive : ''}`}
                        onClick={() => handleRestart('cloze')}
                    >
                        <span>Điền khuyết câu ví dụ</span>
                    </button>
                    <button
                        type="button"
                        className={`${styles.modeBtn} ${subMode === 'dictation' ? styles.modeBtnActive : ''}`}
                        onClick={() => handleRestart('dictation')}
                    >
                        <WaveformIcon size={14} />
                        <span>Nghe & Chép chính tả</span>
                    </button>
                </div>

                {!isFinished && (
                    <span className={styles.counterPill}>
                        {currentIdx + 1} / {sessionCards.length}
                    </span>
                )}
            </div>

            {isFinished ? (
                <div className={styles.summaryCard}>
                    <div className={styles.trophyCircle}>
                        <TrophyIcon size={32} />
                    </div>
                    <h3 className={styles.summaryTitle}>
                        Hoàn thành bài luyện gõ & điền khuyết!
                    </h3>
                    <p className={styles.summarySub}>
                        Độ chính xác:{' '}
                        <strong>
                            {score.correct} / {score.attempted}
                        </strong>{' '}
                        (
                        {Math.round(
                            (score.correct / Math.max(1, score.attempted)) * 100
                        )}
                        %)
                    </p>
                    <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => handleRestart()}
                    >
                        <RotateCwIcon size={15} />
                        <span>Luyện Lại Lượt Mới</span>
                    </button>
                </div>
            ) : currentCard ? (
                <div className={styles.stageCard}>
                    <div className={styles.promptSection}>
                        <div className={styles.promptTop}>
                            <div className={styles.tagRow}>
                                {currentCard.wordType && (
                                    <span className={styles.wordTypeTag}>
                                        {currentCard.wordType}
                                    </span>
                                )}
                                <span className={styles.letterCount}>
                                    {currentCard.word.length} ký tự
                                </span>
                            </div>
                            <AudioButton
                                audioUrl={currentCard.audioUrl}
                                word={currentCard.word}
                                size="sm"
                            />
                        </div>

                        {subMode === 'cloze' && currentCard.exampleSentence ? (
                            <div className={styles.clozeBox}>
                                <p className={styles.clozeSentence}>
                                    {renderMaskedSentence(currentCard)}
                                </p>
                                <span className={styles.clozeHint}>
                                    Gợi ý nghĩa:{' '}
                                    {currentCard.definitionVi ||
                                        currentCard.definitionEn}
                                </span>
                            </div>
                        ) : subMode === 'dictation' ? (
                            <div className={styles.dictationBox}>
                                <button
                                    type="button"
                                    className={styles.listenBigBtn}
                                    onClick={() => speakWord(currentCard.word)}
                                >
                                    <WaveformIcon size={20} />
                                    <span>Nghe lại phát âm</span>
                                </button>
                                <span className={styles.clozeHint}>
                                    Nghĩa:{' '}
                                    {currentCard.definitionVi ||
                                        currentCard.definitionEn}
                                </span>
                            </div>
                        ) : (
                            <div className={styles.meaningBox}>
                                <h3 className={styles.meaningPrompt}>
                                    {currentCard.definitionVi ||
                                        currentCard.definitionEn}
                                </h3>
                                {currentCard.definitionVi &&
                                    currentCard.definitionEn && (
                                        <p className={styles.meaningSub}>
                                            {currentCard.definitionEn}
                                        </p>
                                    )}
                            </div>
                        )}
                    </div>

                    <form className={styles.form} onSubmit={handleCheck}>
                        <div className={styles.inputRow}>
                            <input
                                ref={inputRef}
                                type="text"
                                className={`${styles.answerInput} ${
                                    status === 'correct'
                                        ? styles.inputCorrect
                                        : status === 'wrong'
                                          ? styles.inputWrong
                                          : ''
                                }`}
                                placeholder="Gõ từ vựng tiếng Anh vào đây..."
                                value={typedValue}
                                disabled={status !== 'typing'}
                                onChange={(e) => setTypedValue(e.target.value)}
                                autoComplete="off"
                                spellCheck={false}
                            />
                            {status === 'typing' && (
                                <button
                                    type="button"
                                    className={styles.hintBtn}
                                    onClick={handleRevealHint}
                                    title="Mở 1 chữ cái gợi ý"
                                >
                                    <LightbulbIcon size={15} />
                                    <span>Gợi ý chữ</span>
                                </button>
                            )}
                        </div>

                        {status === 'typing' ? (
                            <div className={styles.actionRow}>
                                <button
                                    type="button"
                                    className={styles.skipBtn}
                                    onClick={() => {
                                        setScore((prev) => ({
                                            correct: prev.correct,
                                            attempted: prev.attempted + 1,
                                        }))
                                        setStatus('wrong')
                                    }}
                                >
                                    Không nhớ (Xem đáp án)
                                </button>
                                <button
                                    type="submit"
                                    className={styles.primaryBtn}
                                    disabled={!typedValue.trim()}
                                >
                                    <span>Kiểm tra (Enter)</span>
                                </button>
                            </div>
                        ) : (
                            <div className={styles.resultBanner}>
                                <div className={styles.resultInfo}>
                                    <div
                                        className={`${styles.resultHeadline} ${status === 'correct' ? styles.okText : styles.errText}`}
                                    >
                                        {status === 'correct' ? (
                                            <CheckCircleIcon size={18} />
                                        ) : (
                                            <XIcon size={18} />
                                        )}
                                        <span>
                                            {status === 'correct'
                                                ? 'Chính xác tuyệt đối!'
                                                : 'So sánh từng ký tự:'}
                                        </span>
                                    </div>
                                    <div className={styles.diffWord}>
                                        {renderCharacterDiff(
                                            currentCard.word,
                                            typedValue
                                        )}
                                    </div>
                                    {currentCard.ipa && (
                                        <span className={styles.resultIpa}>
                                            /
                                            {currentCard.ipa.replace(
                                                /^\/|\/$/g,
                                                ''
                                            )}
                                            /
                                        </span>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    className={styles.primaryBtn}
                                    onClick={handleNext}
                                >
                                    <span>
                                        {currentIdx + 1 >= sessionCards.length
                                            ? 'Xem tổng kết'
                                            : 'Từ tiếp theo'}
                                    </span>
                                    <ArrowRightIcon size={15} />
                                </button>
                            </div>
                        )}
                    </form>
                </div>
            ) : null}
        </div>
    )
}
