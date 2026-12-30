import { useCallback, useEffect, useRef, useState } from 'react'
import {
    createRetrySession,
    getMistakes,
    resolveMistake,
    type Mistake,
    type MistakeList,
    type RetrySession,
} from '@/lib/self-study'
import {
    createFlashcardFromMistake,
    submitImplicitReview,
} from '@/lib/flashcard'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import styles from './StudentMistakesPage.module.css'

const SKILLS = [
    { value: '', label: 'Tất cả' },
    { value: 'listening', label: 'Listening' },
    { value: 'reading', label: 'Reading' },
    { value: 'vocabulary', label: 'Vocabulary' },
    { value: 'grammar', label: 'Grammar' },
    { value: 'writing', label: 'Writing' },
    { value: 'speaking', label: 'Speaking' },
]
const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    })

export default function StudentMistakesPage() {
    const [data, setData] = useState<MistakeList | null>(null)
    const [unresolved, setUnresolved] = useState(0)
    const [resolved, setResolved] = useState(0)
    const [skill, setSkill] = useState('')
    const [status, setStatus] = useState<'unresolved' | 'resolved' | 'all'>(
        'unresolved'
    )
    const [page, setPage] = useState(1)
    const [selected, setSelected] = useState<Mistake | null>(null)
    const [retry, setRetry] = useState<RetrySession | null>(null)
    const [retrySummary, setRetrySummary] = useState(false)
    const [retryIndex, setRetryIndex] = useState(0)
    const [answer, setAnswer] = useState<number | null>(null)
    const [result, setResult] = useState<'correct' | 'incorrect' | null>(null)
    const [corrected, setCorrected] = useState(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [savingCardId, setSavingCardId] = useState<string | null>(null)
    const [savedCardMap, setSavedCardMap] = useState<Record<string, string>>({})
    const retryStartedAtRef = useRef<number>(Date.now())

    const handleSaveToFlashcard = async (mistake: Mistake) => {
        if (savingCardId) return
        setSavingCardId(mistake.id)
        try {
            const res = await createFlashcardFromMistake({
                mistake_id: mistake.id,
            })
            setSavedCardMap((prev) => ({ ...prev, [mistake.id]: res.deck_id }))
            setData((prev) =>
                prev
                    ? {
                          ...prev,
                          items: prev.items.map((item) =>
                              item.id === mistake.id
                                  ? { ...item, flashcard_id: res.card_id }
                                  : item
                          ),
                      }
                    : prev
            )
            setSelected((prev) =>
                prev && prev.id === mistake.id
                    ? { ...prev, flashcard_id: res.card_id }
                    : prev
            )
            setError('')
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu câu sai thành Flashcard'
            )
        } finally {
            setSavingCardId(null)
        }
    }

    const load = useCallback(async () => {
        setLoading(true)
        try {
            const resolvedFilter =
                status === 'all' ? undefined : status === 'resolved'
            const [list, open, done] = await Promise.all([
                getMistakes({
                    skill: skill || undefined,
                    is_resolved: resolvedFilter,
                    page,
                    size: 20,
                }),
                getMistakes({ is_resolved: false, page: 1, size: 1 }),
                getMistakes({ is_resolved: true, page: 1, size: 1 }),
            ])
            setData(list)
            setUnresolved(open.total)
            setResolved(done.total)
            setError('')
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải sổ tay lỗi sai'
            )
        } finally {
            setLoading(false)
        }
    }, [page, skill, status])
    useEffect(() => {
        void load()
    }, [load])

    const startRetry = async () => {
        try {
            const session = await createRetrySession()
            setRetry(session)
            setRetrySummary(false)
            setRetryIndex(0)
            setAnswer(null)
            setResult(null)
            setCorrected(0)
            retryStartedAtRef.current = Date.now()
            setError('')
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể bắt đầu phiên luyện'
            )
        }
    }
    const checkAnswer = async () => {
        const question = retry?.questions[retryIndex]
        if (!question || answer === null || result) return
        const isCorrect = answer === question.correct_index
        const matchedMistake = data?.items.find(
            (m) => m.id === question.mistake_id
        )
        if (matchedMistake?.flashcard_id) {
            void submitImplicitReview({
                card_id: matchedMistake.flashcard_id,
                is_correct: isCorrect,
                response_ms: Math.max(
                    300,
                    Date.now() - retryStartedAtRef.current
                ),
                hint_opened: false,
                mode: 'mistake_retry',
            }).catch(() => undefined)
        }
        if (isCorrect) {
            try {
                await resolveMistake(question.mistake_id)
                setResult('correct')
                setCorrected((value) => value + 1)
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : 'Không thể cập nhật trạng thái câu hỏi'
                )
            }
        } else setResult('incorrect')
    }
    const nextQuestion = () => {
        if (!retry) return
        if (retryIndex + 1 >= retry.questions.length) {
            setRetry(null)
            setRetrySummary(true)
            void load()
            return
        }
        setRetryIndex((value) => value + 1)
        setAnswer(null)
        setResult(null)
        retryStartedAtRef.current = Date.now()
    }

    if (retry) {
        const question = retry.questions[retryIndex]
        if (!question) return null
        return (
            <main className={styles.drillPage}>
                <header className={styles.drillHeader}>
                    <button
                        onClick={() => {
                            setRetry(null)
                            void load()
                        }}
                    >
                        ← Thoát luyện
                    </button>
                    <span>
                        Luyện câu {retryIndex + 1} / {retry.total_questions}
                    </span>
                    <span>Đã sửa: {corrected}</span>
                </header>
                {question.passage_text && (
                    <article className={styles.passage}>
                        <h2>Ngữ cảnh</h2>
                        <p>{question.passage_text}</p>
                    </article>
                )}
                <section className={styles.questionCard}>
                    <p className={styles.eyebrow}>RE-TRY DRILL</p>
                    <h1>{question.question_text}</h1>
                    <div
                        className={styles.options}
                        role="radiogroup"
                        aria-label="Chọn đáp án"
                    >
                        {question.options.map((option, index) => (
                            <button
                                key={`${index}-${option}`}
                                className={`${styles.option} ${answer === index ? styles.optionSelected : ''} ${result && index === question.correct_index ? styles.optionCorrect : ''} ${result === 'incorrect' && answer === index ? styles.optionWrong : ''}`}
                                onClick={() => !result && setAnswer(index)}
                                aria-pressed={answer === index}
                            >
                                {String.fromCharCode(65 + index)}. {option}
                            </button>
                        ))}
                    </div>
                    {result && (
                        <div
                            className={
                                result === 'correct'
                                    ? styles.success
                                    : styles.feedback
                            }
                            role="status"
                        >
                            <strong>
                                {result === 'correct'
                                    ? 'Chính xác — câu này đã được đánh dấu thành thạo.'
                                    : 'Chưa đúng. Hãy xem lại đáp án và lời giải.'}
                            </strong>
                            <p>
                                {question.explanation ||
                                    'Đáp án đúng đã được đánh dấu màu xanh.'}
                            </p>
                            {question.grammar_tip && (
                                <p>{question.grammar_tip}</p>
                            )}
                        </div>
                    )}
                    <footer className={styles.drillActions}>
                        {!result ? (
                            <button
                                className={styles.primary}
                                disabled={answer === null}
                                onClick={() => void checkAnswer()}
                            >
                                Kiểm tra ngay
                            </button>
                        ) : (
                            <button
                                className={styles.primary}
                                onClick={nextQuestion}
                            >
                                {retryIndex + 1 === retry.total_questions
                                    ? 'Xem tổng kết'
                                    : 'Câu tiếp theo →'}
                            </button>
                        )}
                    </footer>
                </section>
            </main>
        )
    }

    if (retrySummary)
        return (
            <main className={styles.summary}>
                <div>
                    <svg
                        width="40"
                        height="40"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        style={{
                            color: 'var(--color-brand-primary)',
                            marginBottom: 8,
                        }}
                    >
                        <circle cx="12" cy="12" r="10" />
                        <path d="M9 12l2 2 4-4" />
                    </svg>
                    <h1>Hoàn thành phiên luyện</h1>
                    <p>
                        Bạn vừa khắc phục <strong>{corrected}</strong> câu sai.
                    </p>
                    <button
                        className={styles.primary}
                        onClick={() => {
                            setRetrySummary(false)
                            void load()
                        }}
                    >
                        Về sổ tay lỗi sai
                    </button>
                </div>
            </main>
        )

    const completion =
        unresolved + resolved
            ? Math.round((resolved / (unresolved + resolved)) * 100)
            : 0
    return (
        <main className={styles.page}>
            <StudentPageHeader
                badge="Tự học có chủ đích"
                title="Sổ tay"
                gradientTitle="lỗi sai"
                description="Xem lại câu hỏi, hiểu rõ đáp án và luyện lại đến khi thành thạo."
                actions={
                    <button
                        className={styles.primary}
                        disabled={unresolved === 0}
                        onClick={() => void startRetry()}
                    >
                        Luyện tập câu sai ngay ({unresolved})
                    </button>
                }
            />
            <section className={styles.stats}>
                <article>
                    <span>Tổng câu sai</span>
                    <strong>{unresolved + resolved}</strong>
                </article>
                <article>
                    <span>Đã khắc phục</span>
                    <strong>{resolved}</strong>
                </article>
                <article>
                    <span>Tỉ lệ hoàn thành</span>
                    <strong>{completion}%</strong>
                    <div className={styles.progress}>
                        <i style={{ width: `${completion}%` }} />
                    </div>
                </article>
            </section>
            {error && (
                <div className={styles.error} role="alert">
                    {error}
                </div>
            )}
            <section className={styles.panel}>
                <div className={styles.filters}>
                    <div
                        className={styles.skillTabs}
                        role="tablist"
                        aria-label="Lọc kỹ năng"
                    >
                        {SKILLS.map((item) => (
                            <button
                                key={item.value || 'all'}
                                className={
                                    skill === item.value ? styles.activeTab : ''
                                }
                                onClick={() => {
                                    setSkill(item.value)
                                    setPage(1)
                                }}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                    <select
                        aria-label="Lọc trạng thái"
                        value={status}
                        onChange={(event) => {
                            setStatus(event.target.value as typeof status)
                            setPage(1)
                        }}
                    >
                        <option value="unresolved">Cần sửa ngay</option>
                        <option value="resolved">Đã thành thạo</option>
                        <option value="all">Tất cả trạng thái</option>
                    </select>
                </div>
                {loading ? (
                    <p className={styles.empty}>Đang tải câu hỏi…</p>
                ) : data?.items.length ? (
                    <div className={styles.list}>
                        {data.items.map((mistake) => (
                            <article
                                key={mistake.id}
                                className={styles.mistakeCard}
                            >
                                <div className={styles.mistakeTop}>
                                    <span className={styles.skill}>
                                        {mistake.skill}
                                    </span>
                                    <span
                                        className={
                                            mistake.is_resolved
                                                ? styles.resolved
                                                : styles.open
                                        }
                                    >
                                        {mistake.is_resolved
                                            ? 'Đã thành thạo'
                                            : 'Cần ôn lại'}
                                    </span>
                                    <time>
                                        {formatDate(mistake.created_at)}
                                    </time>
                                </div>
                                <h2>{mistake.question_text}</h2>
                                <p className={styles.answerPreview}>
                                    Bạn chọn:{' '}
                                    <strong>
                                        {mistake.selected_answer ||
                                            'Chưa trả lời'}
                                    </strong>
                                </p>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        flexWrap: 'wrap',
                                        marginTop: 8,
                                    }}
                                >
                                    <button
                                        type="button"
                                        className={styles.detailBtn}
                                        onClick={() => setSelected(mistake)}
                                    >
                                        Xem phân tích →
                                    </button>
                                    {mistake.flashcard_id ||
                                    savedCardMap[mistake.id] ? (
                                        <span
                                            style={{
                                                fontSize: '0.78rem',
                                                fontWeight: 600,
                                                padding: '4px 10px',
                                                borderRadius: 999,
                                                color: '#166534',
                                                background:
                                                    'rgba(22, 163, 74, 0.12)',
                                            }}
                                        >
                                            Đã lưu Flashcard
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            className={styles.detailBtn}
                                            disabled={
                                                savingCardId === mistake.id
                                            }
                                            onClick={() =>
                                                void handleSaveToFlashcard(
                                                    mistake
                                                )
                                            }
                                            style={{
                                                color: 'var(--color-brand-primary, #175676)',
                                                borderColor:
                                                    'var(--color-brand-primary, #175676)',
                                            }}
                                        >
                                            {savingCardId === mistake.id
                                                ? 'Đang lưu...'
                                                : 'Lưu thành Flashcard ôn tập'}
                                        </button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                ) : (
                    <p className={styles.empty}>
                        Chưa có câu sai trong danh mục này.
                    </p>
                )}
                {data && data.total_pages > 1 && (
                    <div className={styles.pagination}>
                        <button
                            disabled={page <= 1}
                            onClick={() => setPage((value) => value - 1)}
                        >
                            ← Trước
                        </button>
                        <span>
                            Trang {page} / {data.total_pages}
                        </span>
                        <button
                            disabled={page >= data.total_pages}
                            onClick={() => setPage((value) => value + 1)}
                        >
                            Tiếp →
                        </button>
                    </div>
                )}
            </section>
            {selected && (
                <div
                    className={styles.modalBackdrop}
                    onMouseDown={(event) =>
                        event.target === event.currentTarget &&
                        setSelected(null)
                    }
                >
                    <section
                        className={styles.detailModal}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="mistake-detail-title"
                    >
                        <button
                            className={styles.modalClose}
                            onClick={() => setSelected(null)}
                            aria-label="Đóng"
                        >
                            ×
                        </button>
                        <p className={styles.eyebrow}>
                            {selected.skill} · {formatDate(selected.created_at)}
                        </p>
                        <h2 id="mistake-detail-title">Phân tích câu hỏi</h2>
                        {selected.passage_text && (
                            <div className={styles.passage}>
                                <h3>Đoạn văn / ngữ cảnh</h3>
                                <p>{selected.passage_text}</p>
                            </div>
                        )}
                        <h3>{selected.question_text}</h3>
                        <div className={styles.comparison}>
                            <div className={styles.wrongAnswer}>
                                <span>✕ Bạn đã chọn</span>
                                <strong>
                                    {selected.selected_answer || 'Chưa trả lời'}
                                </strong>
                            </div>
                            <div className={styles.correctAnswer}>
                                <span>✓ Đáp án chính xác</span>
                                <strong>{selected.correct_answer}</strong>
                            </div>
                        </div>
                        {selected.explanation && (
                            <div className={styles.explanation}>
                                <h3>Vì sao đáp án đúng?</h3>
                                <p>{selected.explanation}</p>
                            </div>
                        )}
                        {selected.grammar_tip && (
                            <div className={styles.explanation}>
                                <h3>Ghi nhớ</h3>
                                <p>{selected.grammar_tip}</p>
                            </div>
                        )}
                        <div
                            style={{
                                display: 'flex',
                                gap: 10,
                                flexWrap: 'wrap',
                            }}
                        >
                            {selected.flashcard_id ||
                            savedCardMap[selected.id] ? (
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        padding: '8px 14px',
                                        borderRadius: 10,
                                        fontSize: '0.85rem',
                                        fontWeight: 600,
                                        color: '#166534',
                                        background: 'rgba(22, 163, 74, 0.12)',
                                    }}
                                >
                                    Đã lưu Flashcard
                                </span>
                            ) : (
                                <button
                                    type="button"
                                    className={styles.detailBtn}
                                    disabled={savingCardId === selected.id}
                                    onClick={() =>
                                        void handleSaveToFlashcard(selected)
                                    }
                                >
                                    {savingCardId === selected.id
                                        ? 'Đang lưu...'
                                        : 'Lưu thành Flashcard ôn tập'}
                                </button>
                            )}
                            <button
                                className={styles.primary}
                                onClick={() => setSelected(null)}
                            >
                                Đã hiểu
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </main>
    )
}
