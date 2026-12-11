import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    getDeckCards,
    createCard,
    updateCard,
    deleteCard,
    updateDeck,
    deleteDeck,
    type CardPayload,
} from '@/lib/flashcard'
import type { FlashcardDeck, Flashcard } from '@/types/flashcard'
import { DeckTopic, DeckLevel, WordType } from '@/types/flashcard'
import {
    XIcon,
    PlusIcon,
    TrashIcon,
    EditIcon,
    CheckCircleIcon,
    SettingsIcon,
    InboxIcon,
    SparklesIcon,
    SearchIcon,
} from './FlashcardIcons'
import { AudioButton } from './AudioButton'
import { AICardGenerator } from './AICardGenerator'
import Skeleton from '@/components/effect/Skeleton'
import styles from './ManageDeckModal.module.css'

interface ManageDeckModalProps {
    deck: FlashcardDeck | null
    isOpen: boolean
    onClose: () => void
    onUpdated?: () => void
}

type ModalTab = 'cards' | 'add' | 'ai' | 'settings'

export function ManageDeckModal({
    deck,
    isOpen,
    onClose,
    onUpdated,
}: ManageDeckModalProps) {
    const queryClient = useQueryClient()
    const [activeTab, setActiveTab] = useState<ModalTab>('cards')
    const [searchQuery, setSearchQuery] = useState('')
    const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<
        string | null
    >(null)
    const [confirmDeleteDeck, setConfirmDeleteDeck] = useState(false)

    // Form: Add / Edit Card
    const [editingCardId, setEditingCardId] = useState<string | null>(null)
    const [cardWord, setCardWord] = useState('')
    const [cardIpa, setCardIpa] = useState('')
    const [cardWordType, setCardWordType] = useState<string>('noun')
    const [cardDefVi, setCardDefVi] = useState('')
    const [cardDefEn, setCardDefEn] = useState('')
    const [cardExample, setCardExample] = useState('')
    const [cardError, setCardError] = useState<string | null>(null)
    const [cardSuccess, setCardSuccess] = useState<string | null>(null)

    // Form: Edit Deck
    const [deckTitle, setDeckTitle] = useState(deck?.title || '')
    const [deckDesc, setDeckDesc] = useState(deck?.description || '')
    const [deckTopic, setDeckTopic] = useState<string>(
        deck?.topicTag || 'ielts'
    )
    const [deckLevel, setDeckLevel] = useState<string>(
        deck?.level || 'beginner'
    )
    const [deckPublic, setDeckPublic] = useState(deck?.isPublic ?? true)
    const [deckError, setDeckError] = useState<string | null>(null)
    const [deckSuccess, setDeckSuccess] = useState<string | null>(null)

    // Sync state on open / deck change
    useEffect(() => {
        if (!isOpen || !deck) return
        setDeckTitle(deck.title || '')
        setDeckDesc(deck.description || '')
        setDeckTopic(deck.topicTag || 'ielts')
        setDeckLevel(deck.level || 'beginner')
        setDeckPublic(deck.isPublic ?? true)
        setDeckError(null)
        setDeckSuccess(null)
        setCardError(null)
        setCardSuccess(null)
        setEditingCardId(null)
        setConfirmDeleteCardId(null)
        setConfirmDeleteDeck(false)
        setSearchQuery('')
        setActiveTab('cards')
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, deck?.id])

    // Escape key + body scroll lock
    useEffect(() => {
        if (!isOpen) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => {
            document.body.style.overflow = prevOverflow
            window.removeEventListener('keydown', handleKeyDown)
        }
    }, [isOpen, onClose])

    const { data, isLoading } = useQuery({
        queryKey: ['deck-cards', deck?.id],
        queryFn: () =>
            deck ? getDeckCards(deck.id, 1, 200) : { cards: [], total: 0 },
        enabled: isOpen && !!deck?.id,
    })

    const cards = data?.cards ?? []

    const filteredCards = useMemo(() => {
        if (!searchQuery.trim()) return cards
        const q = searchQuery.toLowerCase()
        return cards.filter(
            (c) =>
                c.word.toLowerCase().includes(q) ||
                (c.definitionVi && c.definitionVi.toLowerCase().includes(q)) ||
                (c.definitionEn && c.definitionEn.toLowerCase().includes(q))
        )
    }, [cards, searchQuery])

    const createCardMutation = useMutation({
        mutationFn: (payload: CardPayload) => {
            if (!deck) throw new Error('No deck selected')
            return createCard(deck.id, payload)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['deck-cards', deck?.id],
            })
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            queryClient.invalidateQueries({
                queryKey: ['flashcards-due', deck?.id],
            })
            setCardSuccess('Đã thêm từ vựng vào bộ thẻ.')
            setCardError(null)
            resetCardForm()
            onUpdated?.()
        },
        onError: (err: Error) => {
            setCardError(err.message || 'Không thể thêm từ vựng.')
            setCardSuccess(null)
        },
    })

    const updateCardMutation = useMutation({
        mutationFn: ({
            cardId,
            payload,
        }: {
            cardId: string
            payload: Partial<CardPayload>
        }) => {
            if (!deck) throw new Error('No deck selected')
            return updateCard(deck.id, cardId, payload)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['deck-cards', deck?.id],
            })
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            setCardSuccess('Đã cập nhật từ vựng.')
            setCardError(null)
            setEditingCardId(null)
            resetCardForm()
            setActiveTab('cards')
            onUpdated?.()
        },
        onError: (err: Error) => {
            setCardError(err.message || 'Không thể cập nhật từ vựng.')
            setCardSuccess(null)
        },
    })

    const deleteCardMutation = useMutation({
        mutationFn: (cardId: string) => {
            if (!deck) throw new Error('No deck selected')
            return deleteCard(deck.id, cardId)
        },
        onSuccess: () => {
            setConfirmDeleteCardId(null)
            queryClient.invalidateQueries({
                queryKey: ['deck-cards', deck?.id],
            })
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            queryClient.invalidateQueries({
                queryKey: ['flashcards-due', deck?.id],
            })
            onUpdated?.()
        },
    })

    const updateDeckMutation = useMutation({
        mutationFn: (payload: {
            title: string
            description: string
            topic_tag: string
            level: string
            is_public: boolean
        }) => {
            if (!deck) throw new Error('No deck selected')
            return updateDeck(deck.id, payload)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            queryClient.invalidateQueries({
                queryKey: ['flashcard-deck-detail', deck?.id],
            })
            setDeckSuccess('Đã lưu thay đổi bộ thẻ.')
            setDeckError(null)
            onUpdated?.()
        },
        onError: (err: Error) => {
            setDeckError(err.message || 'Không thể cập nhật bộ thẻ.')
            setDeckSuccess(null)
        },
    })

    const deleteDeckMutation = useMutation({
        mutationFn: () => {
            if (!deck) throw new Error('No deck selected')
            return deleteDeck(deck.id)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            onUpdated?.()
            onClose()
        },
    })

    const resetCardForm = () => {
        setCardWord('')
        setCardIpa('')
        setCardWordType('noun')
        setCardDefVi('')
        setCardDefEn('')
        setCardExample('')
    }

    const handleStartEditCard = (card: Flashcard) => {
        setEditingCardId(card.id)
        setCardWord(card.word)
        setCardIpa(card.ipa || '')
        setCardWordType(card.wordType || 'noun')
        setCardDefVi(card.definitionVi || '')
        setCardDefEn(card.definitionEn || '')
        setCardExample(card.exampleSentence || '')
        setCardError(null)
        setCardSuccess(null)
        setActiveTab('add')
    }

    const handleCardSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!cardWord.trim()) {
            setCardError('Vui lòng nhập từ vựng.')
            return
        }
        if (!cardDefVi.trim() && !cardDefEn.trim()) {
            setCardError(
                'Vui lòng nhập ít nhất một định nghĩa (Tiếng Việt hoặc Tiếng Anh).'
            )
            return
        }

        const payload: CardPayload = {
            word: cardWord.trim(),
            ipa: cardIpa.trim() || null,
            word_type: cardWordType || null,
            definition_vi: cardDefVi.trim() || null,
            definition_en: cardDefEn.trim() || null,
            example_sentence: cardExample.trim() || null,
        }

        if (editingCardId) {
            await updateCardMutation.mutateAsync({
                cardId: editingCardId,
                payload,
            })
        } else {
            await createCardMutation.mutateAsync(payload)
        }
    }

    const handleDeckUpdateSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!deckTitle.trim()) {
            setDeckError('Tên bộ thẻ không được để trống.')
            return
        }
        await updateDeckMutation.mutateAsync({
            title: deckTitle.trim(),
            description: deckDesc.trim(),
            topic_tag: deckTopic,
            level: deckLevel,
            is_public: deckPublic,
        })
    }

    if (!isOpen || !deck) return null

    const modalNode = (
        <div
            className={styles.backdrop}
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-deck-title"
        >
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                {/* ── Clean Modal Header ─────────────────────────────────── */}
                <header className={styles.header}>
                    <div className={styles.titleBlock}>
                        <h2 id="manage-deck-title" className={styles.title}>
                            Quản lý bộ thẻ
                        </h2>
                        <span className={styles.deckSubtitle}>
                            {deck.title} · {cards.length} từ vựng
                        </span>
                    </div>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={onClose}
                        aria-label="Đóng hộp thoại"
                    >
                        <XIcon size={18} />
                    </button>
                </header>

                {/* ── Segmented Pill Tab Bar ─────────────────────────────── */}
                <div className={styles.tabsBar} role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'cards'}
                        className={`${styles.tabPill} ${activeTab === 'cards' ? styles.tabPillActive : ''}`}
                        onClick={() => {
                            setActiveTab('cards')
                            setEditingCardId(null)
                        }}
                    >
                        <span>Từ vựng</span>
                        <span className={styles.tabCount}>{cards.length}</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'add'}
                        className={`${styles.tabPill} ${activeTab === 'add' ? styles.tabPillActive : ''}`}
                        onClick={() => {
                            setActiveTab('add')
                            if (!editingCardId) resetCardForm()
                        }}
                    >
                        <PlusIcon size={14} />
                        <span>{editingCardId ? 'Sửa từ' : 'Thêm từ mới'}</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'ai'}
                        className={`${styles.tabPill} ${activeTab === 'ai' ? styles.tabPillActive : ''}`}
                        onClick={() => setActiveTab('ai')}
                    >
                        <SparklesIcon size={14} />
                        <span>Tạo bằng AI</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'settings'}
                        className={`${styles.tabPill} ${activeTab === 'settings' ? styles.tabPillActive : ''}`}
                        onClick={() => setActiveTab('settings')}
                    >
                        <SettingsIcon size={14} />
                        <span>Cài đặt</span>
                    </button>
                </div>

                {/* ── Modal Body ─────────────────────────────────────────── */}
                <div className={styles.body}>
                    {/* TAB 1: Vocabulary List */}
                    {activeTab === 'cards' && (
                        <div className={styles.cardsTab}>
                            {cardSuccess && (
                                <div className={styles.successBanner}>
                                    <CheckCircleIcon size={15} />
                                    <span>{cardSuccess}</span>
                                </div>
                            )}

                            <div className={styles.cardsTopBar}>
                                <div className={styles.searchWrap}>
                                    <SearchIcon
                                        size={14}
                                        className={styles.searchIcon}
                                    />
                                    <input
                                        type="text"
                                        className={styles.searchInput}
                                        placeholder="Tìm từ vựng hoặc định nghĩa..."
                                        value={searchQuery}
                                        onChange={(e) =>
                                            setSearchQuery(e.target.value)
                                        }
                                    />
                                </div>
                                <button
                                    type="button"
                                    className={styles.primaryBtn}
                                    onClick={() => {
                                        setEditingCardId(null)
                                        resetCardForm()
                                        setActiveTab('add')
                                    }}
                                >
                                    <PlusIcon size={15} />
                                    <span>Thêm từ</span>
                                </button>
                            </div>

                            {isLoading ? (
                                <div className={styles.skeletonList}>
                                    {[1, 2, 3].map((i) => (
                                        <Skeleton key={i} height="68px" />
                                    ))}
                                </div>
                            ) : filteredCards.length === 0 ? (
                                <div className={styles.emptyState}>
                                    <InboxIcon
                                        size={28}
                                        className={styles.emptyIcon}
                                    />
                                    <p className={styles.emptyText}>
                                        {searchQuery
                                            ? 'Không tìm thấy từ vựng phù hợp.'
                                            : 'Bộ thẻ này chưa có từ vựng nào.'}
                                    </p>
                                    {!searchQuery && (
                                        <div className={styles.emptyActions}>
                                            <button
                                                type="button"
                                                className={styles.primaryBtn}
                                                onClick={() => {
                                                    setEditingCardId(null)
                                                    resetCardForm()
                                                    setActiveTab('add')
                                                }}
                                            >
                                                <PlusIcon size={15} />
                                                <span>Thêm thủ công</span>
                                            </button>
                                            <button
                                                type="button"
                                                className={styles.secondaryBtn}
                                                onClick={() =>
                                                    setActiveTab('ai')
                                                }
                                            >
                                                <SparklesIcon size={15} />
                                                <span>Sinh nhanh bằng AI</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className={styles.cardsList}>
                                    {filteredCards.map((card, idx) => {
                                        const isConfirming =
                                            confirmDeleteCardId === card.id
                                        return (
                                            <div
                                                key={card.id}
                                                className={styles.cardRow}
                                            >
                                                <span className={styles.rowNum}>
                                                    {String(idx + 1).padStart(
                                                        2,
                                                        '0'
                                                    )}
                                                </span>

                                                <div
                                                    className={styles.cardInfo}
                                                >
                                                    <div
                                                        className={
                                                            styles.cardHeadline
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                styles.cardWord
                                                            }
                                                        >
                                                            {card.word}
                                                        </span>
                                                        {card.ipa && (
                                                            <span
                                                                className={
                                                                    styles.cardIpa
                                                                }
                                                            >
                                                                /
                                                                {card.ipa.replace(
                                                                    /^\/|\/$/g,
                                                                    ''
                                                                )}
                                                                /
                                                            </span>
                                                        )}
                                                        {card.wordType && (
                                                            <span
                                                                className={
                                                                    styles.cardType
                                                                }
                                                            >
                                                                {card.wordType}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p
                                                        className={
                                                            styles.cardDef
                                                        }
                                                    >
                                                        {card.definitionVi ||
                                                            card.definitionEn}
                                                    </p>
                                                    {card.exampleSentence && (
                                                        <p
                                                            className={
                                                                styles.cardExample
                                                            }
                                                        >
                                                            “
                                                            {
                                                                card.exampleSentence
                                                            }
                                                            ”
                                                        </p>
                                                    )}
                                                </div>

                                                <div
                                                    className={
                                                        styles.cardActions
                                                    }
                                                >
                                                    {isConfirming ? (
                                                        <div
                                                            className={
                                                                styles.inlineConfirm
                                                            }
                                                        >
                                                            <button
                                                                type="button"
                                                                className={
                                                                    styles.confirmDangerBtn
                                                                }
                                                                disabled={
                                                                    deleteCardMutation.isPending
                                                                }
                                                                onClick={() =>
                                                                    deleteCardMutation.mutate(
                                                                        card.id
                                                                    )
                                                                }
                                                            >
                                                                Xóa
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className={
                                                                    styles.confirmCancelBtn
                                                                }
                                                                onClick={() =>
                                                                    setConfirmDeleteCardId(
                                                                        null
                                                                    )
                                                                }
                                                            >
                                                                Hủy
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <AudioButton
                                                                audioUrl={
                                                                    card.audioUrl
                                                                }
                                                                word={card.word}
                                                                size="sm"
                                                            />
                                                            <button
                                                                type="button"
                                                                className={
                                                                    styles.iconBtn
                                                                }
                                                                onClick={() =>
                                                                    handleStartEditCard(
                                                                        card
                                                                    )
                                                                }
                                                                aria-label={`Sửa ${card.word}`}
                                                                title="Chỉnh sửa"
                                                            >
                                                                <EditIcon
                                                                    size={14}
                                                                />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                                                                onClick={() =>
                                                                    setConfirmDeleteCardId(
                                                                        card.id
                                                                    )
                                                                }
                                                                aria-label={`Xóa ${card.word}`}
                                                                title="Xóa từ"
                                                            >
                                                                <TrashIcon
                                                                    size={14}
                                                                />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 2: Add / Edit Card with Live Preview */}
                    {activeTab === 'add' && (
                        <form
                            onSubmit={handleCardSubmit}
                            className={styles.form}
                        >
                            {cardSuccess && (
                                <div className={styles.successBanner}>
                                    <CheckCircleIcon size={15} />
                                    <span>{cardSuccess}</span>
                                </div>
                            )}
                            {cardError && (
                                <div className={styles.errorBanner}>
                                    {cardError}
                                </div>
                            )}

                            {/* Live Mini Card Preview */}
                            <div className={styles.livePreview}>
                                <div className={styles.livePreviewLeft}>
                                    <span className={styles.previewTag}>
                                        {cardWordType || 'noun'}
                                    </span>
                                    <span className={styles.previewWord}>
                                        {cardWord.trim() || 'Từ vựng mới'}
                                    </span>
                                    {cardIpa.trim() && (
                                        <span className={styles.previewIpa}>
                                            /{cardIpa.replace(/^\/|\/$/g, '')}/
                                        </span>
                                    )}
                                </div>
                                <div className={styles.livePreviewRight}>
                                    {cardDefVi.trim() ||
                                        cardDefEn.trim() ||
                                        'Định nghĩa sẽ hiển thị tại đây...'}
                                </div>
                            </div>

                            <div className={styles.gridThree}>
                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Từ vựng{' '}
                                        <span className={styles.required}>
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="text"
                                        className={styles.input}
                                        placeholder="VD: resilient"
                                        value={cardWord}
                                        onChange={(e) =>
                                            setCardWord(e.target.value)
                                        }
                                        autoFocus
                                    />
                                </div>

                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Phiên âm IPA
                                    </label>
                                    <input
                                        type="text"
                                        className={styles.input}
                                        placeholder="rɪˈzɪl.i.ənt"
                                        value={cardIpa}
                                        onChange={(e) =>
                                            setCardIpa(e.target.value)
                                        }
                                    />
                                </div>

                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Từ loại
                                    </label>
                                    <select
                                        className={styles.select}
                                        value={cardWordType}
                                        onChange={(e) =>
                                            setCardWordType(e.target.value)
                                        }
                                    >
                                        <option value={WordType.NOUN}>
                                            Danh từ (noun)
                                        </option>
                                        <option value={WordType.VERB}>
                                            Động từ (verb)
                                        </option>
                                        <option value={WordType.ADJECTIVE}>
                                            Tính từ (adjective)
                                        </option>
                                        <option value={WordType.ADVERB}>
                                            Trạng từ (adverb)
                                        </option>
                                        <option value={WordType.PRONOUN}>
                                            Đại từ (pronoun)
                                        </option>
                                        <option value={WordType.PREPOSITION}>
                                            Giới từ (preposition)
                                        </option>
                                        <option value={WordType.CONJUNCTION}>
                                            Liên từ (conjunction)
                                        </option>
                                        <option value={WordType.INTERJECTION}>
                                            Thán từ (interjection)
                                        </option>
                                        <option value={WordType.PHRASE}>
                                            Cụm từ / Thành ngữ
                                        </option>
                                    </select>
                                </div>
                            </div>

                            <div className={styles.gridTwo}>
                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Nghĩa Tiếng Việt{' '}
                                        <span className={styles.required}>
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="text"
                                        className={styles.input}
                                        placeholder="VD: kiên cường, phục hồi nhanh"
                                        value={cardDefVi}
                                        onChange={(e) =>
                                            setCardDefVi(e.target.value)
                                        }
                                    />
                                </div>

                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Định nghĩa Tiếng Anh (tùy chọn)
                                    </label>
                                    <input
                                        type="text"
                                        className={styles.input}
                                        placeholder="able to recover quickly..."
                                        value={cardDefEn}
                                        onChange={(e) =>
                                            setCardDefEn(e.target.value)
                                        }
                                    />
                                </div>
                            </div>

                            <div className={styles.fieldGroup}>
                                <label className={styles.label}>
                                    Câu ví dụ minh họa
                                </label>
                                <textarea
                                    className={styles.textarea}
                                    placeholder="VD: The community remained resilient after the storm."
                                    value={cardExample}
                                    onChange={(e) =>
                                        setCardExample(e.target.value)
                                    }
                                />
                            </div>

                            <div className={styles.formFooter}>
                                {editingCardId && (
                                    <button
                                        type="button"
                                        className={styles.secondaryBtn}
                                        onClick={() => {
                                            setEditingCardId(null)
                                            resetCardForm()
                                            setActiveTab('cards')
                                        }}
                                    >
                                        Hủy chỉnh sửa
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    className={styles.primaryBtn}
                                    disabled={
                                        createCardMutation.isPending ||
                                        updateCardMutation.isPending
                                    }
                                >
                                    <PlusIcon size={15} />
                                    <span>
                                        {editingCardId
                                            ? updateCardMutation.isPending
                                                ? 'Đang lưu...'
                                                : 'Lưu thay đổi'
                                            : createCardMutation.isPending
                                              ? 'Đang thêm...'
                                              : 'Thêm vào bộ thẻ'}
                                    </span>
                                </button>
                            </div>
                        </form>
                    )}

                    {/* TAB 3: AI Generator */}
                    {activeTab === 'ai' && (
                        <AICardGenerator
                            deckId={deck.id}
                            existingWords={cards.map((c) => c.word)}
                            onAdded={(created, skipped) => {
                                queryClient.invalidateQueries({
                                    queryKey: ['deck-cards', deck.id],
                                })
                                queryClient.invalidateQueries({
                                    queryKey: ['flashcard-decks'],
                                })
                                queryClient.invalidateQueries({
                                    queryKey: ['flashcards-due', deck.id],
                                })
                                setCardSuccess(
                                    `Đã thêm ${created} thẻ${skipped ? `, bỏ qua ${skipped} thẻ trùng` : ''}.`
                                )
                                setActiveTab('cards')
                                onUpdated?.()
                            }}
                        />
                    )}

                    {/* TAB 4: Deck Settings */}
                    {activeTab === 'settings' && (
                        <div className={styles.settingsTab}>
                            <form
                                onSubmit={handleDeckUpdateSubmit}
                                className={styles.form}
                            >
                                {deckSuccess && (
                                    <div className={styles.successBanner}>
                                        <CheckCircleIcon size={15} />
                                        <span>{deckSuccess}</span>
                                    </div>
                                )}
                                {deckError && (
                                    <div className={styles.errorBanner}>
                                        {deckError}
                                    </div>
                                )}

                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Tên bộ thẻ
                                    </label>
                                    <input
                                        type="text"
                                        className={styles.input}
                                        value={deckTitle}
                                        onChange={(e) =>
                                            setDeckTitle(e.target.value)
                                        }
                                    />
                                </div>

                                <div className={styles.fieldGroup}>
                                    <label className={styles.label}>
                                        Mô tả
                                    </label>
                                    <textarea
                                        className={styles.textarea}
                                        value={deckDesc}
                                        onChange={(e) =>
                                            setDeckDesc(e.target.value)
                                        }
                                    />
                                </div>

                                <div className={styles.gridTwo}>
                                    <div className={styles.fieldGroup}>
                                        <label className={styles.label}>
                                            Chủ đề
                                        </label>
                                        <select
                                            className={styles.select}
                                            value={deckTopic}
                                            onChange={(e) =>
                                                setDeckTopic(e.target.value)
                                            }
                                        >
                                            <option value={DeckTopic.IELTS}>
                                                IELTS
                                            </option>
                                            <option value={DeckTopic.TOEIC}>
                                                TOEIC
                                            </option>
                                            <option value={DeckTopic.ACADEMIC}>
                                                Học thuật
                                            </option>
                                            <option value={DeckTopic.BUSINESS}>
                                                Kinh doanh
                                            </option>
                                            <option value={DeckTopic.GENERAL}>
                                                Tổng quát
                                            </option>
                                            <option value={DeckTopic.OTHER}>
                                                Khác
                                            </option>
                                        </select>
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.label}>
                                            Cấp độ
                                        </label>
                                        <select
                                            className={styles.select}
                                            value={deckLevel}
                                            onChange={(e) =>
                                                setDeckLevel(e.target.value)
                                            }
                                        >
                                            <option value={DeckLevel.BEGINNER}>
                                                Cơ bản
                                            </option>
                                            <option
                                                value={DeckLevel.INTERMEDIATE}
                                            >
                                                Trung cấp
                                            </option>
                                            <option value={DeckLevel.ADVANCED}>
                                                Nâng cao
                                            </option>
                                            <option value={DeckLevel.EXPERT}>
                                                Chuyên gia
                                            </option>
                                        </select>
                                    </div>
                                </div>

                                <div className={styles.switchRow}>
                                    <div className={styles.switchMeta}>
                                        <span className={styles.switchTitle}>
                                            Công khai bộ thẻ
                                        </span>
                                        <span className={styles.switchDesc}>
                                            Cho phép các học viên khác tìm thấy
                                            và ôn tập cùng bộ thẻ này.
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={deckPublic}
                                        className={`${styles.switchTrack} ${deckPublic ? styles.switchTrackOn : ''}`}
                                        onClick={() => setDeckPublic((v) => !v)}
                                    >
                                        <span className={styles.switchThumb} />
                                    </button>
                                </div>

                                <div className={styles.formFooter}>
                                    <button
                                        type="submit"
                                        className={styles.primaryBtn}
                                        disabled={updateDeckMutation.isPending}
                                    >
                                        {updateDeckMutation.isPending
                                            ? 'Đang lưu...'
                                            : 'Lưu thay đổi'}
                                    </button>
                                </div>
                            </form>

                            {/* Danger Zone with Inline 2-Step Confirmation */}
                            <div className={styles.dangerZone}>
                                <div>
                                    <div className={styles.dangerTitle}>
                                        Xóa bộ thẻ này
                                    </div>
                                    <p className={styles.dangerText}>
                                        Toàn bộ từ vựng trong bộ thẻ sẽ bị xóa
                                        khỏi danh sách học.
                                    </p>
                                </div>

                                {confirmDeleteDeck ? (
                                    <div className={styles.inlineConfirm}>
                                        <button
                                            type="button"
                                            className={styles.confirmCancelBtn}
                                            onClick={() =>
                                                setConfirmDeleteDeck(false)
                                            }
                                        >
                                            Hủy
                                        </button>
                                        <button
                                            type="button"
                                            className={styles.dangerBtn}
                                            disabled={
                                                deleteDeckMutation.isPending
                                            }
                                            onClick={() =>
                                                deleteDeckMutation.mutate()
                                            }
                                        >
                                            {deleteDeckMutation.isPending
                                                ? 'Đang xóa...'
                                                : 'Xác nhận xóa'}
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        className={styles.dangerOutlineBtn}
                                        onClick={() =>
                                            setConfirmDeleteDeck(true)
                                        }
                                    >
                                        <TrashIcon size={14} />
                                        <span>Xóa bộ thẻ</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )

    return createPortal(modalNode, document.body)
}
