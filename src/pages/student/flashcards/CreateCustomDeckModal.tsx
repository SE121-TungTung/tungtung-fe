import { useRef, useState } from 'react'
import styles from './CreateCustomDeckModal.module.css'
import { createCustomDeck, type CustomCardDraft } from '@/lib/self-study'

interface Props {
    onClose: () => void
    onCreated: () => void
}

const emptyCard = (): CustomCardDraft => ({
    word: '',
    definition_vi: '',
    definition_en: '',
    example_sentence: '',
})

export default function CreateCustomDeckModal({ onClose, onCreated }: Props) {
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [cards, setCards] = useState<CustomCardDraft[]>([emptyCard()])
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const cardListRef = useRef<HTMLDivElement>(null)

    const addRow = () => {
        setCards((current) => [...current, emptyCard()])
        window.setTimeout(
            () =>
                cardListRef.current
                    ?.querySelector<HTMLInputElement>(
                        `[aria-label="Thuật ngữ ${cards.length + 1}"]`
                    )
                    ?.focus(),
            0
        )
    }

    const updateCard = (
        index: number,
        key: keyof CustomCardDraft,
        value: string
    ) => {
        setCards((current) =>
            current.map((card, i) =>
                i === index ? { ...card, [key]: value } : card
            )
        )
    }
    const speak = (word: string) => {
        if (!word.trim() || !('speechSynthesis' in window)) return
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(word)
        utterance.lang = 'en-US'
        window.speechSynthesis.speak(utterance)
    }
    const save = async () => {
        const validCards = cards.filter((card) => card.word.trim())
        if (!title.trim() || validCards.length === 0) {
            setError('Hãy nhập tên bộ thẻ và ít nhất một thuật ngữ.')
            return
        }
        setSaving(true)
        setError('')
        try {
            await createCustomDeck({
                title: title.trim(),
                description: description.trim() || undefined,
                cards: validCards,
            })
            onCreated()
            onClose()
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Không thể tạo bộ thẻ.'
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <div
            className={styles.backdrop}
            role="presentation"
            onMouseDown={(event) =>
                event.target === event.currentTarget && onClose()
            }
        >
            <section
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-labelledby="custom-deck-title"
            >
                <header className={styles.header}>
                    <div>
                        <p className={styles.eyebrow}>THƯ VIỆN CỦA BẠN</p>
                        <h2 id="custom-deck-title">Tạo bộ thẻ nhanh</h2>
                    </div>
                    <button
                        className={styles.close}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        ×
                    </button>
                </header>
                <label className={styles.field}>
                    Tên bộ thẻ
                    <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        maxLength={255}
                        placeholder="Ví dụ: Academic words — Unit 1"
                        autoFocus
                    />
                </label>
                <label className={styles.field}>
                    Mô tả
                    <textarea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        rows={2}
                        placeholder="Ghi chú ngắn về bộ thẻ"
                    />
                </label>
                <div className={styles.cardsHeader}>
                    <div>
                        <h3>Thẻ từ vựng</h3>
                        <p>
                            Nhấn Enter ở ô thuật ngữ hoặc ví dụ để thêm hàng
                            mới.
                        </p>
                    </div>
                    <button type="button" onClick={addRow}>
                        ＋ Thêm hàng
                    </button>
                </div>
                <div className={styles.cardList} ref={cardListRef}>
                    {cards.map((card, index) => (
                        <div className={styles.cardRow} key={index}>
                            <span className={styles.rowNumber}>
                                {index + 1}
                            </span>
                            <input
                                aria-label={`Thuật ngữ ${index + 1}`}
                                placeholder="Thuật ngữ"
                                value={card.word}
                                onChange={(event) =>
                                    updateCard(
                                        index,
                                        'word',
                                        event.target.value
                                    )
                                }
                                onKeyDown={(event) =>
                                    event.key === 'Enter' &&
                                    (event.preventDefault(), addRow())
                                }
                            />
                            <input
                                aria-label={`Nghĩa tiếng Việt ${index + 1}`}
                                placeholder="Nghĩa tiếng Việt"
                                value={card.definition_vi}
                                onChange={(event) =>
                                    updateCard(
                                        index,
                                        'definition_vi',
                                        event.target.value
                                    )
                                }
                            />
                            <input
                                aria-label={`Định nghĩa tiếng Anh ${index + 1}`}
                                placeholder="Definition (optional)"
                                value={card.definition_en}
                                onChange={(event) =>
                                    updateCard(
                                        index,
                                        'definition_en',
                                        event.target.value
                                    )
                                }
                            />
                            <input
                                aria-label={`Câu ví dụ ${index + 1}`}
                                placeholder="Câu ví dụ"
                                value={card.example_sentence}
                                onChange={(event) =>
                                    updateCard(
                                        index,
                                        'example_sentence',
                                        event.target.value
                                    )
                                }
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        event.preventDefault()
                                        addRow()
                                    }
                                    if (
                                        event.key === 'Tab' &&
                                        !event.shiftKey &&
                                        index === cards.length - 1
                                    ) {
                                        event.preventDefault()
                                        addRow()
                                    }
                                }}
                            />
                            <button
                                type="button"
                                className={styles.speak}
                                onClick={() => speak(card.word)}
                                aria-label={`Nghe phát âm ${card.word || 'thuật ngữ'}`}
                            >
                                🔊
                            </button>
                            <button
                                type="button"
                                className={styles.remove}
                                onClick={() =>
                                    setCards((current) =>
                                        current.length > 1
                                            ? current.filter(
                                                  (_, i) => i !== index
                                              )
                                            : [emptyCard()]
                                    )
                                }
                                aria-label={`Xóa hàng ${index + 1}`}
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>
                {error && (
                    <p className={styles.error} role="alert">
                        {error}
                    </p>
                )}
                <footer className={styles.footer}>
                    <button className={styles.cancel} onClick={onClose}>
                        Hủy
                    </button>
                    <button
                        className={styles.submit}
                        onClick={() => void save()}
                        disabled={saving}
                    >
                        {saving
                            ? 'Đang lưu…'
                            : `Tạo bộ thẻ (${cards.filter((card) => card.word.trim()).length})`}
                    </button>
                </footer>
            </section>
        </div>
    )
}
