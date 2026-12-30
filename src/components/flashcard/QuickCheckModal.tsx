import { useEffect, useRef, useState } from 'react'
import { AudioButton } from './AudioButton'
import { ForgettingCurveChart } from './ForgettingCurveChart'
import { CheckCircleIcon, XIcon } from './FlashcardIcons'
import type {
    QuickCheckAnswerInput,
    QuickCheckCompleteResponse,
    QuickCheckQuestion,
} from '@/types/flashcard'
import styles from './QuickCheckModal.module.css'

interface QuickCheckModalProps {
    isOpen: boolean
    questions: QuickCheckQuestion[]
    totalExposed: number
    result: QuickCheckCompleteResponse | null
    isSubmitting: boolean
    onSubmitAnswers: (answers: QuickCheckAnswerInput[]) => void | Promise<void>
    onClose: () => void
    onFinishSession: () => void
}

export function QuickCheckModal({
    isOpen,
    questions,
    totalExposed,
    result,
    isSubmitting,
    onSubmitAnswers,
    onClose,
    onFinishSession,
}: QuickCheckModalProps) {
    const [qIdx, setQIdx] = useState(0)
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
    const [answers, setAnswers] = useState<QuickCheckAnswerInput[]>([])
    const startRef = useRef<number>(Date.now())
    const advanceTimerRef = useRef<number | null>(null)

    useEffect(() => {
        return () => {
            if (advanceTimerRef.current !== null) {
                window.clearTimeout(advanceTimerRef.current)
                advanceTimerRef.current = null
            }
        }
    }, [])

    useEffect(() => {
        if (!isOpen && advanceTimerRef.current !== null) {
            window.clearTimeout(advanceTimerRef.current)
            advanceTimerRef.current = null
        }
        if (isOpen && !result) {
            setQIdx(0)
            setSelectedIdx(null)
            setAnswers([])
            startRef.current = Date.now()
        }
    }, [isOpen, questions, result])

    if (!isOpen) return null

    const currentQ = questions[qIdx]
    const allOutcomes = result
        ? [...result.asked_results, ...result.inferred_results]
        : []

    const handleChooseOption = (optionIndex: number) => {
        if (!currentQ || selectedIdx !== null || isSubmitting) return
        const responseMs = Math.max(250, Date.now() - startRef.current)
        const isCorrect = optionIndex === currentQ.correct_index
        setSelectedIdx(optionIndex)
        const nextAnswers: QuickCheckAnswerInput[] = [
            ...answers,
            {
                card_id: currentQ.card_id,
                is_correct: isCorrect,
                response_ms: responseMs,
                hint_opened: false,
            },
        ]
        setAnswers(nextAnswers)

        if (advanceTimerRef.current !== null) {
            window.clearTimeout(advanceTimerRef.current)
        }
        advanceTimerRef.current = window.setTimeout(() => {
            advanceTimerRef.current = null
            if (qIdx + 1 >= questions.length) {
                void onSubmitAnswers(nextAnswers)
            } else {
                setQIdx((prev) => prev + 1)
                setSelectedIdx(null)
                startRef.current = Date.now()
            }
        }, 550)
    }

    const progressPct =
        questions.length > 0
            ? Math.round(
                  ((result ? questions.length : qIdx + 1) / questions.length) *
                      100
              )
            : 100

    return (
        <div
            className={styles.backdrop}
            role="presentation"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && result) onClose()
            }}
        >
            <div
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-label="Kiểm tra nhanh cuối phiên"
            >
                <div className={styles.header}>
                    <div>
                        <span className={styles.eyebrow}>
                            {result
                                ? 'Hoàn thành kiểm tra nhanh'
                                : 'Kiểm tra nhanh (~30 giây)'}
                        </span>
                        <h2 className={styles.title}>
                            {result
                                ? 'Lịch ôn đã được tự động sắp xếp'
                                : `Chỉ hỏi ${questions.length} / ${totalExposed} thẻ vừa xem`}
                        </h2>
                        <p className={styles.subtitle}>
                            {result
                                ? 'Không cần tự chấm từng thẻ. Hệ thống tự lên lịch nhắc bạn trước khi sắp quên.'
                                : 'Bạn chỉ cần trả lời vài câu đại diện — các từ còn lại hệ thống sẽ tự suy luận an toàn.'}
                        </p>
                    </div>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        <XIcon size={16} />
                    </button>
                </div>

                {!result ? (
                    <>
                        <div className={styles.progressTrack}>
                            <div
                                className={styles.progressFill}
                                style={{ width: `${progressPct}%` }}
                            />
                        </div>

                        {currentQ ? (
                            <div className={styles.questionCard}>
                                <div className={styles.promptRow}>
                                    <p className={styles.promptText}>
                                        Câu {qIdx + 1}/{questions.length}:{' '}
                                        {currentQ.prompt}
                                    </p>
                                    {currentQ.question_type === 'audio_mcq' && (
                                        <AudioButton
                                            audioUrl={currentQ.audio_url}
                                            word={currentQ.word}
                                            size="md"
                                            autoPlay
                                        />
                                    )}
                                </div>

                                <div className={styles.optionsGrid}>
                                    {currentQ.options.map((opt, idx) => {
                                        const isPicked = selectedIdx === idx
                                        const isCorrect =
                                            idx === currentQ.correct_index
                                        let cls = styles.optionBtn
                                        if (selectedIdx !== null) {
                                            if (isCorrect)
                                                cls += ` ${styles.optionCorrect}`
                                            else if (isPicked)
                                                cls += ` ${styles.optionWrong}`
                                        }
                                        return (
                                            <button
                                                key={`${currentQ.card_id}-${idx}`}
                                                type="button"
                                                className={cls}
                                                disabled={
                                                    selectedIdx !== null ||
                                                    isSubmitting
                                                }
                                                onClick={() =>
                                                    handleChooseOption(idx)
                                                }
                                            >
                                                {String.fromCharCode(65 + idx)}.{' '}
                                                {opt}
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        ) : null}

                        {isSubmitting && (
                            <p className={styles.subtitle}>
                                Đang phân tích phiên học và xếp lịch ôn tự
                                động...
                            </p>
                        )}
                    </>
                ) : (
                    <>
                        <div className={styles.summaryStrip}>
                            <div className={styles.statBox}>
                                <span className={styles.statLabel}>
                                    Đã kiểm tra trực tiếp
                                </span>
                                <span className={styles.statVal}>
                                    {result.asked_count} từ
                                </span>
                            </div>
                            <div className={styles.statBox}>
                                <span className={styles.statLabel}>
                                    Tự động xếp lịch
                                </span>
                                <span className={styles.statVal}>
                                    {result.inferred_count} từ
                                </span>
                            </div>
                            <div className={styles.statBox}>
                                <span className={styles.statLabel}>
                                    Cần ôn lại sớm
                                </span>
                                <span className={styles.statVal}>
                                    {result.requeued_count} từ
                                </span>
                            </div>
                        </div>

                        <div className={styles.outcomeList}>
                            {allOutcomes.map((item) => (
                                <div
                                    key={item.card_id}
                                    className={styles.outcomeRow}
                                >
                                    <div className={styles.outcomeMain}>
                                        <span className={styles.outcomeWord}>
                                            {item.word}
                                        </span>
                                        <span
                                            className={styles.outcomeSchedule}
                                        >
                                            {item.next_review_label_vi}
                                            {item.retention_pct !== null
                                                ? ` · Độ nhớ hiện tại ~${item.retention_pct}%`
                                                : ''}
                                        </span>
                                    </div>
                                    <span
                                        className={
                                            item.short_term_requeue
                                                ? styles.badgeRequeue
                                                : styles.badgeSafe
                                        }
                                    >
                                        {item.status_label_vi}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <details className={styles.algoDetails}>
                            <summary className={styles.algoSummary}>
                                Phân tích thuật toán (FSRS v4)
                            </summary>
                            <div className={styles.algoBody}>
                                <p className={styles.algoMeta}>
                                    Hiệu chỉnh phiên (session_offset):{' '}
                                    <strong>
                                        {result.session_offset.toFixed(3)}
                                    </strong>{' '}
                                    · Độ bền trí nhớ trung bình (S):{' '}
                                    <strong>
                                        {result.avg_stability.toFixed(2)} ngày
                                    </strong>
                                </p>
                                <ForgettingCurveChart
                                    stability={Math.max(
                                        1,
                                        result.avg_stability || 4.14
                                    )}
                                    dueDateDaysFromNow={
                                        result.next_due_days ?? 1
                                    }
                                />
                                <div className={styles.algoTableWrap}>
                                    <table className={styles.algoTable}>
                                        <thead>
                                            <tr>
                                                <th>Từ</th>
                                                <th>Nguồn chấm</th>
                                                <th>Xác suất (p)</th>
                                                <th>Mức</th>
                                                <th>S (ngày)</th>
                                                <th>D</th>
                                                <th>Lần ôn sau</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {allOutcomes.map((item) => (
                                                <tr
                                                    key={`algo-${item.card_id}`}
                                                >
                                                    <td>{item.word}</td>
                                                    <td>
                                                        {item.grading_source ===
                                                        'quiz'
                                                            ? 'Kiểm tra trực tiếp'
                                                            : 'Suy luận hành vi'}
                                                    </td>
                                                    <td>
                                                        {item.predicted_prob !==
                                                        null
                                                            ? `${Math.round(item.predicted_prob * 100)}%`
                                                            : '—'}
                                                    </td>
                                                    <td>
                                                        {item.rating ??
                                                            'requeue'}
                                                    </td>
                                                    <td>
                                                        {item.stability.toFixed(
                                                            2
                                                        )}
                                                    </td>
                                                    <td>
                                                        {item.difficulty.toFixed(
                                                            2
                                                        )}
                                                    </td>
                                                    <td>
                                                        {item.short_term_requeue
                                                            ? 'Phiên tới'
                                                            : `${item.interval_days} ngày`}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </details>

                        <div className={styles.footer}>
                            <button
                                type="button"
                                className={styles.primaryBtn}
                                onClick={onFinishSession}
                            >
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                    }}
                                >
                                    <CheckCircleIcon size={16} />
                                    Hoàn tất phiên học
                                </span>
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
