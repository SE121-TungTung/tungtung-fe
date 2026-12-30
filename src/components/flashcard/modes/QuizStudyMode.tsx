import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import type { Flashcard, AIStudyQuizQuestion } from '@/types/flashcard'
import {
    generateAIStudyQuiz,
    recordFlashcardStudyActivity,
    submitImplicitReview,
} from '@/lib/flashcard'
import { AudioButton } from '../AudioButton'
import {
    BrainQuizIcon,
    SparklesIcon,
    CheckCircleIcon,
    XIcon,
    RotateCwIcon,
    TrophyIcon,
    LightbulbIcon,
    StarFilledIcon,
    ArrowRightIcon,
} from '../FlashcardIcons'
import styles from './QuizStudyMode.module.css'

interface QuizStudyModeProps {
    deckId: string
    cards: Flashcard[]
    isCustomDeck?: boolean
    onToggleStar?: (cardId: string) => Promise<boolean>
}

const FALLBACK_WORDS = [
    'collaborate',
    'sustainable',
    'perspective',
    'analyze',
    'efficient',
    'significant',
]

const FALLBACK_MEANINGS = [
    'phân tích chi tiết',
    'phát triển bền vững',
    'góc nhìn đa chiều',
    'cộng tác hiệu quả',
]

function shuffleList<T>(items: T[]): T[] {
    const arr = [...items]
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
}

function buildLocalQuestions(
    cards: Flashcard[],
    count: number
): AIStudyQuizQuestion[] {
    if (cards.length === 0) return []
    const pool = shuffleList(cards)
    const targetCount = Math.min(count, Math.max(pool.length * 2, 3), 15)
    const allWords = cards.map((c) => c.word.trim()).filter(Boolean)
    const allMeanings = cards
        .map((c) => (c.definitionVi || c.definitionEn || '').trim())
        .filter(Boolean)

    const result: AIStudyQuizQuestion[] = []
    for (let i = 0; i < targetCount; i++) {
        const card = pool[i % pool.length]
        const meaning = (
            card.definitionVi ||
            card.definitionEn ||
            card.word
        ).trim()
        const escaped = card.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const wordRegex = new RegExp(`\\b${escaped}\\b`, 'i')
        const hasCloze = Boolean(
            card.exampleSentence && wordRegex.test(card.exampleSentence)
        )

        let questionType: AIStudyQuizQuestion['question_type'] =
            'definition_match'
        let prompt = ''
        let correctAnswer = card.word
        let distractorPool: string[] = []

        if (hasCloze && card.exampleSentence && i % 2 === 0) {
            questionType = 'cloze_sentence'
            const masked = card.exampleSentence.replace(wordRegex, '_____')
            prompt = `Điền từ vựng thích hợp vào chỗ trống:\n"${masked}"`
            correctAnswer = card.word
            distractorPool = [
                ...allWords.filter(
                    (w) => w.toLowerCase() !== card.word.toLowerCase()
                ),
                ...FALLBACK_WORDS,
            ]
        } else if (i % 2 === 1 || allMeanings.length < 2) {
            questionType = 'definition_match'
            prompt = `Từ vựng tiếng Anh nào mang nghĩa: "${meaning}"?`
            correctAnswer = card.word
            distractorPool = [
                ...allWords.filter(
                    (w) => w.toLowerCase() !== card.word.toLowerCase()
                ),
                ...FALLBACK_WORDS,
            ]
        } else {
            questionType = 'contextual_mcq'
            prompt = `Chọn nghĩa phù hợp nhất cho từ "${card.word}":`
            correctAnswer = meaning
            distractorPool = [
                ...allMeanings.filter(
                    (m) => m.toLowerCase() !== meaning.toLowerCase()
                ),
                ...FALLBACK_MEANINGS,
            ]
        }

        const distractors: string[] = []
        for (const item of shuffleList(distractorPool)) {
            if (
                item.toLowerCase() !== correctAnswer.toLowerCase() &&
                !distractors.some((d) => d.toLowerCase() === item.toLowerCase())
            ) {
                distractors.push(item)
            }
            if (distractors.length === 3) break
        }
        while (distractors.length < 3) {
            distractors.push(`Lựa chọn ${distractors.length + 1}`)
        }

        const options = shuffleList([correctAnswer, ...distractors])
        const correctIndex = options.indexOf(correctAnswer)

        result.push({
            id: `local-${i + 1}-${card.id}`,
            card_id: card.id,
            word: card.word,
            question_type: questionType,
            prompt,
            options,
            correct_index: correctIndex,
            explanation_vi: `"${card.word}" có nghĩa là: ${meaning}.`,
            memory_tip: card.ipa
                ? `Phát âm: /${card.ipa.replace(/^\/|\/$/g, '')}/`
                : null,
        })
    }
    return result
}

const QUESTION_TYPE_LABELS: Record<
    AIStudyQuizQuestion['question_type'],
    string
> = {
    contextual_mcq: 'Ngữ nghĩa trong ngữ cảnh',
    cloze_sentence: 'Điền khuyết câu ví dụ',
    definition_match: 'Khớp định nghĩa',
    synonym_usage: 'Từ đồng nghĩa & Cách dùng',
}

export function QuizStudyMode({
    deckId,
    cards,
    isCustomDeck = false,
    onToggleStar,
}: QuizStudyModeProps) {
    const [quizMode, setQuizMode] = useState<'local' | 'ai'>('local')
    const [questionCount, setQuestionCount] = useState<number>(8)
    const [questions, setQuestions] = useState<AIStudyQuizQuestion[]>([])
    const [sourceUsed, setSourceUsed] = useState<'ai' | 'smart_local'>(
        'smart_local'
    )
    const [isGenerating, setIsGenerating] = useState(false)
    const [currentIdx, setCurrentIdx] = useState(0)
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
    const [answers, setAnswers] = useState<
        Array<{
            question: AIStudyQuizQuestion
            chosen: number
            isCorrect: boolean
        }>
    >([])
    const [activityLogged, setActivityLogged] = useState(false)
    const [starringWrong, setStarringWrong] = useState(false)

    const cardMap = useMemo(() => {
        const map = new Map<string, Flashcard>()
        for (const c of cards) map.set(c.id, c)
        return map
    }, [cards])

    const startQuiz = useCallback(
        async (mode: 'local' | 'ai', count: number) => {
            setCurrentIdx(0)
            setSelectedIdx(null)
            setAnswers([])
            setActivityLogged(false)

            if (mode === 'local' || isCustomDeck) {
                setQuestions(buildLocalQuestions(cards, count))
                setSourceUsed('smart_local')
                return
            }

            setIsGenerating(true)
            try {
                const cardIds = cards.slice(0, 30).map((c) => c.id)
                const res = await generateAIStudyQuiz(deckId, {
                    question_count: count,
                    card_ids: cardIds.length > 0 ? cardIds : undefined,
                    use_ai: true,
                })
                if (res.questions && res.questions.length > 0) {
                    setQuestions(res.questions)
                    setSourceUsed(res.source)
                } else {
                    setQuestions(buildLocalQuestions(cards, count))
                    setSourceUsed('smart_local')
                }
            } catch {
                setQuestions(buildLocalQuestions(cards, count))
                setSourceUsed('smart_local')
            } finally {
                setIsGenerating(false)
            }
        },
        [cards, deckId, isCustomDeck]
    )

    useEffect(() => {
        if (cards.length > 0) {
            void startQuiz(quizMode, questionCount)
        }
    }, [deckId, cards.length])

    const activeQuestion = questions[currentIdx]
    const isFinished =
        !isGenerating && questions.length > 0 && currentIdx >= questions.length

    useEffect(() => {
        if (isFinished && !activityLogged && answers.length > 0) {
            setActivityLogged(true)
            const correctCount = answers.filter((a) => a.isCorrect).length
            const scorePct = Math.round((correctCount / answers.length) * 100)
            void recordFlashcardStudyActivity({
                mode: 'quiz',
                cards_practiced: answers.length,
                score_pct: scorePct,
            }).catch(() => undefined)
        }
    }, [isFinished, activityLogged, answers])

    const questionStartedAtRef = useRef<number>(Date.now())

    useEffect(() => {
        questionStartedAtRef.current = Date.now()
    }, [currentIdx, questions.length])

    const handleSelectOption = useCallback(
        (optIdx: number) => {
            if (!activeQuestion || selectedIdx !== null) return
            setSelectedIdx(optIdx)
            const isCorrect = optIdx === activeQuestion.correct_index
            setAnswers((prev) => [
                ...prev,
                { question: activeQuestion, chosen: optIdx, isCorrect },
            ])
            if (!isCustomDeck && activeQuestion.card_id) {
                const responseMs = Math.max(
                    300,
                    Date.now() - questionStartedAtRef.current
                )
                void submitImplicitReview({
                    card_id: activeQuestion.card_id,
                    is_correct: isCorrect,
                    response_ms: responseMs,
                    hint_opened: false,
                    mode: 'quiz',
                }).catch(() => undefined)
            }
        },
        [activeQuestion, isCustomDeck, selectedIdx]
    )

    const handleNext = useCallback(() => {
        if (selectedIdx === null) return
        setSelectedIdx(null)
        setCurrentIdx((prev) => prev + 1)
    }, [selectedIdx])

    // Keyboard 1-4 and Enter
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const active = document.activeElement as HTMLElement | null
            if (
                active &&
                ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)
            ) {
                return
            }
            if (isFinished || isGenerating || !activeQuestion) return
            if (selectedIdx === null && ['1', '2', '3', '4'].includes(e.key)) {
                const idx = Number(e.key) - 1
                if (idx >= 0 && idx < activeQuestion.options.length) {
                    e.preventDefault()
                    handleSelectOption(idx)
                }
            } else if (
                selectedIdx !== null &&
                (e.key === 'Enter' || e.code === 'Space')
            ) {
                e.preventDefault()
                handleNext()
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [
        activeQuestion,
        handleNext,
        handleSelectOption,
        isFinished,
        isGenerating,
        selectedIdx,
    ])

    const wrongItems = useMemo(
        () => answers.filter((a) => !a.isCorrect),
        [answers]
    )

    const handleStarWrongCards = async () => {
        if (!onToggleStar || starringWrong) return
        setStarringWrong(true)
        try {
            const uniqueWrongIds = Array.from(
                new Set(wrongItems.map((w) => w.question.card_id))
            )
            for (const cid of uniqueWrongIds) {
                const card = cardMap.get(cid)
                if (card && !card.isStarred) {
                    await onToggleStar(cid)
                }
            }
        } finally {
            setStarringWrong(false)
        }
    }

    if (cards.length === 0) {
        return (
            <div className={styles.emptyCard}>
                Bộ thẻ chưa có từ vựng để tạo bài trắc nghiệm.
            </div>
        )
    }

    const activeCard = activeQuestion
        ? cardMap.get(activeQuestion.card_id)
        : undefined

    return (
        <div className={styles.wrapper}>
            {/* Quiz Mode Toolbar */}
            <div className={styles.toolbar}>
                <div className={styles.sourceSwitch}>
                    <button
                        type="button"
                        className={`${styles.sourceBtn} ${quizMode === 'local' ? styles.sourceBtnActive : ''}`}
                        onClick={() => {
                            setQuizMode('local')
                            void startQuiz('local', questionCount)
                        }}
                    >
                        <BrainQuizIcon size={15} />
                        <span>Quiz Nhanh</span>
                    </button>
                    {!isCustomDeck && (
                        <button
                            type="button"
                            className={`${styles.sourceBtn} ${quizMode === 'ai' ? styles.sourceBtnActive : ''}`}
                            onClick={() => {
                                setQuizMode('ai')
                                void startQuiz('ai', questionCount)
                            }}
                        >
                            <SparklesIcon size={15} />
                            <span>Quiz Ngữ Cảnh AI</span>
                        </button>
                    )}
                </div>

                <div className={styles.rightToolbar}>
                    <div className={styles.countSelectGroup}>
                        {[5, 8, 12].map((n) => (
                            <button
                                key={n}
                                type="button"
                                className={`${styles.countPill} ${questionCount === n ? styles.countPillActive : ''}`}
                                onClick={() => {
                                    setQuestionCount(n)
                                    void startQuiz(quizMode, n)
                                }}
                            >
                                {n} câu
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        className={styles.regenBtn}
                        disabled={isGenerating}
                        onClick={() => void startQuiz(quizMode, questionCount)}
                    >
                        <RotateCwIcon size={14} />
                        <span>Đổi bộ câu mới</span>
                    </button>
                </div>
            </div>

            {/* Loading State */}
            {isGenerating ? (
                <div className={styles.loadingCard}>
                    <div className={styles.spinner} />
                    <strong>
                        AI đang biên soạn câu hỏi ngữ cảnh từ bộ thẻ...
                    </strong>
                    <span>
                        Hệ thống sẽ tự động chuẩn bị các lựa chọn sát nghĩa
                        nhất.
                    </span>
                </div>
            ) : isFinished ? (
                /* Summary Screen */
                <div className={styles.summaryCard}>
                    <div className={styles.trophyCircle}>
                        <TrophyIcon size={32} />
                    </div>
                    <h3 className={styles.summaryTitle}>
                        Hoàn thành bài kiểm tra!
                    </h3>
                    <p className={styles.summarySub}>
                        Bạn trả lời đúng{' '}
                        <strong>
                            {answers.filter((a) => a.isCorrect).length} /{' '}
                            {answers.length}
                        </strong>{' '}
                        câu (
                        {Math.round(
                            (answers.filter((a) => a.isCorrect).length /
                                Math.max(1, answers.length)) *
                                100
                        )}
                        %) • Nguồn:{' '}
                        {sourceUsed === 'ai' ? 'Gemini AI' : 'Smart Local'}
                    </p>

                    {wrongItems.length > 0 && (
                        <div className={styles.wrongBox}>
                            <div className={styles.wrongHeader}>
                                <span>
                                    Từ vựng cần ôn lại ({wrongItems.length})
                                </span>
                                {onToggleStar && (
                                    <button
                                        type="button"
                                        className={styles.starAllBtn}
                                        disabled={starringWrong}
                                        onClick={() =>
                                            void handleStarWrongCards()
                                        }
                                    >
                                        <StarFilledIcon size={13} />
                                        <span>Gắn sao các từ sai</span>
                                    </button>
                                )}
                            </div>
                            <div className={styles.wrongList}>
                                {wrongItems.map((item) => (
                                    <div
                                        key={item.question.id}
                                        className={styles.wrongRow}
                                    >
                                        <strong>{item.question.word}</strong>
                                        <span>
                                            {item.question.explanation_vi}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className={styles.summaryActions}>
                        <button
                            type="button"
                            className={styles.primaryActionBtn}
                            onClick={() =>
                                void startQuiz(quizMode, questionCount)
                            }
                        >
                            <RotateCwIcon size={15} />
                            <span>Làm Lượt Mới</span>
                        </button>
                    </div>
                </div>
            ) : activeQuestion ? (
                /* Active Landscape Quiz Card */
                <div className={styles.quizCard}>
                    <div className={styles.quizTop}>
                        <div className={styles.quizMetaLeft}>
                            <span className={styles.qTypeBadge}>
                                {
                                    QUESTION_TYPE_LABELS[
                                        activeQuestion.question_type
                                    ]
                                }
                            </span>
                            {sourceUsed === 'ai' && (
                                <span className={styles.aiTag}>
                                    <SparklesIcon size={12} />
                                    <span>AI</span>
                                </span>
                            )}
                        </div>

                        <div className={styles.quizMetaRight}>
                            {activeCard && (
                                <AudioButton
                                    audioUrl={activeCard.audioUrl}
                                    word={activeCard.word}
                                    size="sm"
                                />
                            )}
                            <span className={styles.qCounter}>
                                {currentIdx + 1} / {questions.length}
                            </span>
                        </div>
                    </div>

                    <div className={styles.progressTrack}>
                        <div
                            className={styles.progressFill}
                            style={{
                                width: `${((currentIdx + (selectedIdx !== null ? 1 : 0)) / questions.length) * 100}%`,
                            }}
                        />
                    </div>

                    <div className={styles.promptBlock}>
                        <p className={styles.promptText}>
                            {activeQuestion.prompt}
                        </p>
                    </div>

                    {/* 2x2 Landscape Grid Options */}
                    <div className={styles.optionsGrid}>
                        {activeQuestion.options.map((option, idx) => {
                            const isSelected = selectedIdx === idx
                            const isCorrect =
                                idx === activeQuestion.correct_index
                            const revealed = selectedIdx !== null

                            let stateClass = ''
                            if (revealed) {
                                if (isCorrect) stateClass = styles.optionCorrect
                                else if (isSelected)
                                    stateClass = styles.optionWrong
                                else stateClass = styles.optionMuted
                            }

                            return (
                                <button
                                    key={`${activeQuestion.id}-${idx}`}
                                    type="button"
                                    disabled={revealed}
                                    className={`${styles.optionBtn} ${stateClass}`}
                                    onClick={() => handleSelectOption(idx)}
                                >
                                    <span className={styles.optionKey}>
                                        {idx + 1}
                                    </span>
                                    <span className={styles.optionLabel}>
                                        {option}
                                    </span>
                                    {revealed && isCorrect && (
                                        <CheckCircleIcon
                                            size={18}
                                            className={styles.statusIconOk}
                                        />
                                    )}
                                    {revealed && isSelected && !isCorrect && (
                                        <XIcon
                                            size={18}
                                            className={styles.statusIconNo}
                                        />
                                    )}
                                </button>
                            )
                        })}
                    </div>

                    {selectedIdx !== null && (
                        <div className={styles.feedbackBar}>
                            <div className={styles.feedbackText}>
                                <div className={styles.feedbackHeadline}>
                                    <LightbulbIcon size={15} />
                                    <span>
                                        {selectedIdx ===
                                        activeQuestion.correct_index
                                            ? 'Chính xác!'
                                            : 'Chưa đúng rồi!'}
                                    </span>
                                </div>
                                <p>{activeQuestion.explanation_vi}</p>
                                {activeQuestion.memory_tip && (
                                    <small>{activeQuestion.memory_tip}</small>
                                )}
                            </div>
                            <button
                                type="button"
                                className={styles.nextBtn}
                                onClick={handleNext}
                            >
                                <span>
                                    {currentIdx + 1 >= questions.length
                                        ? 'Xem tổng kết'
                                        : 'Câu tiếp theo'}
                                </span>
                                <ArrowRightIcon size={15} />
                            </button>
                        </div>
                    )}
                </div>
            ) : null}
        </div>
    )
}
