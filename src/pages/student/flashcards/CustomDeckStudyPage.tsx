import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
    getCustomDeck,
    markCustomCardReviewed,
    starCard,
    type CustomDeck,
} from '@/lib/self-study'
import styles from './CustomDeckStudyPage.module.css'

export default function CustomDeckStudyPage() {
    const { deckId } = useParams()
    const navigate = useNavigate()
    const [deck, setDeck] = useState<CustomDeck | null>(null)
    const [index, setIndex] = useState(0)
    const [flipped, setFlipped] = useState(false)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async () => {
        if (!deckId) return
        setLoading(true)
        try {
            setDeck(await getCustomDeck(deckId))
            setIndex(0)
            setFlipped(false)
            setError('')
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Không thể tải bộ thẻ'
            )
        } finally {
            setLoading(false)
        }
    }, [deckId])
    useEffect(() => {
        void load()
    }, [load])

    const current = deck?.cards?.[index]
    const toggleStar = async () => {
        if (!current || !deck) return
        const result = await starCard(current.id)
        setDeck({
            ...deck,
            cards: deck.cards?.map((card) =>
                card.id === current.id
                    ? { ...card, is_starred: result.is_starred }
                    : card
            ),
        })
    }
    const advance = async () => {
        if (!current || !deck) return
        await markCustomCardReviewed(current.id)
        setFlipped(false)
        setIndex((value) => value + 1)
    }

    if (loading) return <main className={styles.center}>Đang tải bộ thẻ…</main>
    if (error)
        return (
            <main className={styles.center} role="alert">
                {error}
                <button onClick={() => void load()}>Thử lại</button>
            </main>
        )
    if (!deck || !current)
        return (
            <main className={styles.center}>
                <div className={styles.complete}>
                    <span>🎉</span>
                    <h1>Hoàn thành phiên học</h1>
                    <p>
                        Bạn đã ôn {deck?.cards?.length ?? 0} thẻ trong bộ “
                        {deck?.title}”.
                    </p>
                    <button onClick={() => navigate('/student/flashcards')}>
                        Về thư viện
                    </button>
                </div>
            </main>
        )

    return (
        <main className={styles.page}>
            <header className={styles.header}>
                <button onClick={() => navigate('/student/flashcards')}>
                    ← Thư viện
                </button>
                <div>
                    <strong>{deck.title}</strong>
                    <span>
                        {index + 1} / {deck.cards?.length}
                    </span>
                </div>
                <button
                    className={
                        current.is_starred ? styles.starred : styles.star
                    }
                    onClick={() => void toggleStar()}
                    aria-pressed={current.is_starred}
                >
                    {current.is_starred ? '★' : '☆'}
                </button>
            </header>
            <button
                className={`${styles.card} ${flipped ? styles.flipped : ''}`}
                onClick={() => setFlipped((value) => !value)}
                aria-label={
                    flipped ? 'Mặt sau của thẻ' : 'Lật thẻ để xem nghĩa'
                }
            >
                <span className={styles.hint}>
                    {flipped ? 'ĐỊNH NGHĨA' : 'THUẬT NGỮ'}
                </span>
                <strong>
                    {flipped
                        ? current.definition_vi ||
                          current.definition_en ||
                          'Chưa có định nghĩa'
                        : current.word}
                </strong>
                {flipped && current.example_sentence && (
                    <em>{current.example_sentence}</em>
                )}
                {!flipped && <small>Nhấn để lật thẻ</small>}
            </button>
            <div className={styles.actions}>
                <button
                    disabled={index === 0}
                    onClick={() => {
                        setIndex((value) => Math.max(0, value - 1))
                        setFlipped(false)
                    }}
                >
                    Trước
                </button>
                <button className={styles.next} onClick={() => void advance()}>
                    {index + 1 === deck.cards?.length
                        ? 'Hoàn thành'
                        : 'Đã ôn — thẻ tiếp theo'}
                </button>
            </div>
        </main>
    )
}
