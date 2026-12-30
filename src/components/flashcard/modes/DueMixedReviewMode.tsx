import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AudioButton } from '@/components/flashcard/AudioButton'
import { ForgettingCurveChart } from '@/components/flashcard/ForgettingCurveChart'
import {
    CheckCircleIcon,
    LightbulbIcon,
} from '@/components/flashcard/FlashcardIcons'
import { submitImplicitReview } from '@/lib/flashcard'
import { buildDueMixedQuestions, formatNextReviewVi } from '@/utils/fsrsDisplay'
import type { Flashcard, FlashcardReview } from '@/types/flashcard'
import styles from './DueMixedReviewMode.module.css'

interface DueMixedReviewModeProps {
    deckId: string
    dueCards: Flashcard[]
    distractorPool: Flashcard[]
    onOpenFlipStudy: () => void
    onBackToDeck: () => void
}

interface ReviewRecordItem {
    card: Flashcard
    isCorrect: boolean
    review: FlashcardReview | null
}

const TYPE_LABEL: Record<string, string> = {
    meaning_mcq: 'Chọn nghĩa',
    audio_mcq: 'Nghe chọn từ',
    typing_cloze: 'Điền / gõ từ',
}

export function DueMixedReviewMode({
    deckId,
    dueCards,
    distractorPool,
    onOpenFlipStudy,
    onBackToDeck,
}: DueMixedReviewModeProps) {
    const queryClient = useQueryClient()
    const questions = useMemo(
        () => buildDueMixedQuestions(dueCards, distractorPool),
        [dueCards, distractorPool]
    )
    const [index, setIndex] = useState(0)
    const [pickedOption, setPickedOption] = useState<number | null>(null)
    const [typedValue, setTypedValue] = useState('')
    const [hintOpened, setHintOpened] = useState(false)
    const [lastOutcome, setLastOutcome] = useState<{
        isCorrect: boolean
        message: string
    } | null>(null)
    const [records, setRecords] = useState<ReviewRecordItem[]>([])
    const [isFinished, setIsFinished] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const startRef = useRef<number>(Date.now())

    const submitOutcome = async (isCorrect: boolean) => {
        const q = questions[index]
        if (!q || isSubmitting) return
        setIsSubmitting(true)
        const responseMs = Math.max(300, Date.now() - startRef.current)
        let saved: FlashcardReview | null = null
        try {
            saved = await submitImplicitReview({
                card_id: q.card.id,
                is_correct: isCorrect,
                response_ms: responseMs,
                hint_opened: hintOpened,
                mode: 'review',
            })
        } catch {
            saved = null
        } finally {
            setIsSubmitting(false)
        }
        const scheduleMsg = saved
            ? saved.nextReviewLabelVi ||
              formatNextReviewVi(
                  saved.dueDate,
                  saved.intervalDays,
                  saved.shortTermRequeue
              )
            : isCorrect
              ? 'Đã ghi nhận câu trả lời đúng.'
              : 'Từ này sẽ được nhắc ôn lại sớm.'
        setLastOutcome({
            isCorrect,
            message: isCorrect
                ? `Chính xác! ${scheduleMsg}`
                : `Chưa đúng. Đáp án: "${q.card.word}" — ${q.card.definitionVi || q.card.definitionEn || ''}. ${scheduleMsg}`,
        })
        setRecords((prev) => [
            ...prev,
            { card: q.card, isCorrect, review: saved },
        ])
    }

    const handleNext = () => {
        if (index + 1 >= questions.length) {
            setIsFinished(true)
            void queryClient.invalidateQueries({
                queryKey: ['flashcards-due', deckId],
            })
            void queryClient.invalidateQueries({
                queryKey: ['flashcard-decks'],
            })
            void queryClient.invalidateQueries({
                queryKey: ['flashcards-stats'],
            })
            return
        }
        setIndex((i) => i + 1)
        setPickedOption(null)
        setTypedValue('')
        setHintOpened(false)
        setLastOutcome(null)
        startRef.current = Date.now()
    }

    if (isFinished) {
        const correctCount = records.filter((r) => r.isCorrect).length
        const stabilities = records
            .map((r) => r.review?.stability ?? 0)
            .filter((s) => s > 0)
        const avgStability =
            stabilities.length > 0
                ? stabilities.reduce((a, b) => a + b, 0) / stabilities.length
                : 4.14
        const intervals = records
            .map((r) => r.review?.intervalDays ?? 0)
            .filter((d) => d > 0)
        const minDueDays = intervals.length > 0 ? Math.min(...intervals) : 1

        return (
            <div className={styles.wrap}>
                <div className={styles.card}>
                    <span className={styles.typePill}>Hoàn thành phiên ôn</span>
                    <h2 className={styles.prompt}>
                        Bạn đã ôn xong {records.length} thẻ đến hạn (
                        {correctCount}/{records.length} câu đúng)
                    </h2>
                    <p
                        style={{
                            margin: 0,
                            color: 'var(--color-text-secondary, #475569)',
                        }}
                    >
                        Lịch ôn tiếp theo của từng từ đã được tự động điều chỉnh
                        — những từ đã nhớ vẫn sẽ được nhắc ôn lại sau một khoảng
                        giãn dần.
                    </p>
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                        }}
                    >
                        {records.map((r) => (
                            <div key={r.card.id} className={styles.feedbackBox}>
                                <strong>{r.card.word}</strong>:{' '}
                                {r.review?.nextReviewLabelVi ||
                                    formatNextReviewVi(
                                        r.review?.dueDate,
                                        r.review?.intervalDays,
                                        r.review?.shortTermRequeue
                                    )}
                            </div>
                        ))}
                    </div>

                    <details className={styles.algoDetails}>
                        <summary className={styles.algoSummary}>
                            Phân tích thuật toán (FSRS v4)
                        </summary>
                        <div style={{ marginTop: 12 }}>
                            <ForgettingCurveChart
                                stability={avgStability}
                                dueDateDaysFromNow={minDueDays}
                            />
                        </div>
                    </details>

                    <div className={styles.actions}>
                        <button
                            type="button"
                            className={styles.hintBtn}
                            onClick={onOpenFlipStudy}
                        >
                            Lật thẻ làm quen thêm
                        </button>
                        <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={onBackToDeck}
                        >
                            Quay lại bộ thẻ
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if (questions.length === 0) {
        return (
            <div className={styles.emptyWrap}>
                <CheckCircleIcon size={40} />
                <h2>Bạn đã hoàn thành hết thẻ đến hạn hôm nay</h2>
                <p>
                    Hệ thống sẽ gửi nhắc nhở vào 08:00 và 20:00 khi có từ sắp
                    quên.
                </p>
                <div
                    className={styles.actions}
                    style={{ justifyContent: 'center', marginTop: 16 }}
                >
                    <button
                        type="button"
                        className={styles.hintBtn}
                        onClick={onBackToDeck}
                    >
                        Quay lại bộ thẻ
                    </button>
                    <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={onOpenFlipStudy}
                    >
                        Lật thẻ làm quen từ mới
                    </button>
                </div>
            </div>
        )
    }

    const current = questions[index]
    const pct = Math.round(((index + 1) / questions.length) * 100)

    return (
        <div className={styles.wrap}>
            <div className={styles.progressRow}>
                <span>
                    Câu {index + 1} / {questions.length}
                </span>
                <span>Ôn bằng câu hỏi trộn dạng (không cần tự chấm)</span>
            </div>
            <div className={styles.progressBar}>
                <div
                    className={styles.progressFill}
                    style={{ width: `${pct}%` }}
                />
            </div>

            <div className={styles.card}>
                <span className={styles.typePill}>
                    {TYPE_LABEL[current.type] || 'Câu hỏi ôn tập'}
                </span>

                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                    }}
                >
                    <h2 className={styles.prompt}>{current.prompt}</h2>
                    {(current.type === 'audio_mcq' ||
                        current.card.audioUrl) && (
                        <AudioButton
                            audioUrl={current.card.audioUrl}
                            word={current.card.word}
                            size="md"
                            autoPlay={current.type === 'audio_mcq'}
                        />
                    )}
                </div>

                {hintOpened && (
                    <div className={styles.feedbackBox}>
                        Gợi ý:{' '}
                        {current.type === 'typing_cloze'
                            ? `${current.card.word.slice(0, 2)}... (${current.card.word.length} ký tự)`
                            : current.card.exampleSentence ||
                              current.card.definitionEn ||
                              current.card.ipa ||
                              'Hãy lắng nghe và liên hệ ngữ cảnh.'}
                    </div>
                )}

                {current.type === 'typing_cloze' ? (
                    <form
                        className={styles.typingForm}
                        onSubmit={(e) => {
                            e.preventDefault()
                            if (lastOutcome || !typedValue.trim()) return
                            const ok =
                                typedValue.trim().toLowerCase() ===
                                current.expectedText.trim().toLowerCase()
                            void submitOutcome(ok)
                        }}
                    >
                        <input
                            type="text"
                            className={styles.textInput}
                            value={typedValue}
                            disabled={!!lastOutcome || isSubmitting}
                            onChange={(e) => setTypedValue(e.target.value)}
                            placeholder="Nhập từ vựng tiếng Anh..."
                            autoFocus
                        />
                        <button
                            type="submit"
                            className={styles.primaryBtn}
                            disabled={
                                !!lastOutcome ||
                                isSubmitting ||
                                !typedValue.trim()
                            }
                        >
                            Kiểm tra
                        </button>
                    </form>
                ) : (
                    <div className={styles.options}>
                        {current.options.map((opt, idx) => {
                            let cls = styles.optionBtn
                            if (lastOutcome) {
                                if (idx === current.correctIndex)
                                    cls += ` ${styles.optionCorrect}`
                                else if (pickedOption === idx)
                                    cls += ` ${styles.optionWrong}`
                            }
                            return (
                                <button
                                    key={`${current.id}-${idx}`}
                                    type="button"
                                    className={cls}
                                    disabled={!!lastOutcome || isSubmitting}
                                    onClick={() => {
                                        setPickedOption(idx)
                                        void submitOutcome(
                                            idx === current.correctIndex
                                        )
                                    }}
                                >
                                    {String.fromCharCode(65 + idx)}. {opt}
                                </button>
                            )
                        })}
                    </div>
                )}

                {lastOutcome && (
                    <div
                        role="status"
                        className={`${styles.feedbackBox} ${
                            lastOutcome.isCorrect
                                ? styles.feedbackOk
                                : styles.feedbackBad
                        }`}
                    >
                        {lastOutcome.message}
                    </div>
                )}

                <div className={styles.actions}>
                    {!lastOutcome ? (
                        <button
                            type="button"
                            className={styles.hintBtn}
                            onClick={() => setHintOpened(true)}
                            disabled={hintOpened}
                        >
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                }}
                            >
                                <LightbulbIcon size={14} />
                                {hintOpened ? 'Đã mở gợi ý' : 'Xem gợi ý'}
                            </span>
                        </button>
                    ) : (
                        <span />
                    )}
                    {lastOutcome && (
                        <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={handleNext}
                        >
                            {index + 1 >= questions.length
                                ? 'Xem tổng kết'
                                : 'Câu tiếp theo'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
