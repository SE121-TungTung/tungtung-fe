import { useMemo, useState, useCallback } from 'react'
import { useParams, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getDeckDetail, getDeckCards } from '@/lib/flashcard'
import { getCustomDeck, starCard, type CustomDeck } from '@/lib/self-study'
import { AudioButton } from '@/components/flashcard/AudioButton'
import { PronunciationLinkBar } from '@/components/flashcard/PronunciationLinkBar'
import { ManageDeckModal } from '@/components/flashcard/ManageDeckModal'
import Skeleton from '@/components/effect/Skeleton'
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    LayersIcon,
    BrainQuizIcon,
    EditWriteIcon,
    GridMatchIcon,
    ZapBlitzIcon,
    StarIcon,
    StarFilledIcon,
    SearchIcon,
    SettingsIcon,
    BarChartIcon,
} from '@/components/flashcard/FlashcardIcons'
import {
    type Flashcard,
    DECK_LEVEL_LABELS,
    DECK_TOPIC_LABELS,
} from '@/types/flashcard'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { isAdminRole, usesSidebarNav } from '@/config/navigation.config'
import type { Role } from '@/types/auth'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import InputField from '@/components/common/input/InputField'
import styles from './DeckDetailHubPage.module.css'

interface DeckDetailHubPageProps {
    isCustom?: boolean
}

export default function DeckDetailHubPage({
    isCustom = false,
}: DeckDetailHubPageProps) {
    const { deckId } = useParams<{ deckId: string }>()
    const location = useLocation()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const currentUserId = useSession((s) => s.user?.id)
    const userRole = useSession((s) => s.user?.role as string | undefined)
    const theme = useUIStore((s) => s.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const isAdmin = isAdminRole(userRole as Role | undefined)
    const isSidebarLayout = usesSidebarNav(userRole as Role | undefined)
    const flashcardsBasePath = isAdmin
        ? '/admin/flashcards'
        : '/student/flashcards'
    const isModerator =
        !!userRole &&
        ['teacher', 'ta', 'center_admin', 'system_admin'].includes(userRole)

    const [searchQuery, setSearchQuery] = useState('')
    const [onlyStarred, setOnlyStarred] = useState(false)
    const [isManaging, setIsManaging] = useState(false)
    const [starOverrides, setStarOverrides] = useState<Record<string, boolean>>(
        {}
    )

    const { data: systemDeck, isLoading: isLoadingSystemDeck } = useQuery({
        queryKey: ['flashcard-deck-detail', deckId],
        queryFn: () => getDeckDetail(deckId!),
        enabled: !!deckId && !isCustom,
    })

    const { data: systemCardsData, isLoading: isLoadingSystemCards } = useQuery(
        {
            queryKey: ['deck-cards', deckId],
            queryFn: () => getDeckCards(deckId!, 1, 200),
            enabled: !!deckId && !isCustom,
            refetchOnWindowFocus: false,
        }
    )

    const { data: customDeck, isLoading: isLoadingCustom } = useQuery<
        CustomDeck | undefined
    >({
        queryKey: ['custom-deck-detail', deckId],
        queryFn: () => getCustomDeck(deckId!),
        enabled: !!deckId && isCustom,
    })

    const cards: Flashcard[] = useMemo(() => {
        const raw: Flashcard[] = isCustom
            ? (customDeck?.cards ?? []).map((c) => ({
                  id: c.id,
                  deckId: c.deck_id,
                  word: c.word,
                  ipa: null,
                  wordType: null,
                  definitionEn: c.definition_en,
                  definitionVi: c.definition_vi,
                  exampleSentence: c.example_sentence,
                  audioUrl: c.audio_url,
                  sourceVocabularyId: null,
                  createdAt: c.created_at,
                  updatedAt: null,
                  reviewState: null,
                  dueDate: null,
                  stability: null,
                  difficulty: null,
                  isStarred: c.is_starred,
              }))
            : (systemCardsData?.cards ?? [])

        return raw.map((c) =>
            c.id in starOverrides ? { ...c, isStarred: starOverrides[c.id] } : c
        )
    }, [customDeck, isCustom, starOverrides, systemCardsData])

    const handleToggleStar = useCallback(async (cardId: string) => {
        const res = await starCard(cardId)
        setStarOverrides((prev) => ({ ...prev, [cardId]: res.is_starred }))
    }, [])

    const starredCount = useMemo(
        () => cards.filter((c) => c.isStarred).length,
        [cards]
    )

    const filteredCards = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return cards.filter((c) => {
            if (onlyStarred && !c.isStarred) return false
            if (!q) return true
            return (
                c.word.toLowerCase().includes(q) ||
                (c.definitionVi && c.definitionVi.toLowerCase().includes(q)) ||
                (c.definitionEn && c.definitionEn.toLowerCase().includes(q))
            )
        })
    }, [cards, onlyStarred, searchQuery])

    const isLoading = isCustom
        ? isLoadingCustom
        : isLoadingSystemDeck || isLoadingSystemCards

    const basePath = isCustom
        ? `/student/flashcards/custom/${deckId}`
        : `${flashcardsBasePath}/${deckId}`

    const title = isCustom ? customDeck?.title : systemDeck?.title
    const description = isCustom
        ? customDeck?.description
        : systemDeck?.description
    const dueCount = !isCustom ? (systemDeck?.dueTodayCount ?? 0) : 0
    const canManage =
        !isCustom &&
        !!systemDeck &&
        (systemDeck.createdBy === currentUserId || isModerator)

    const topicLabel =
        !isCustom && systemDeck?.topicTag
            ? DECK_TOPIC_LABELS[systemDeck.topicTag] || systemDeck.topicTag
            : isCustom
              ? 'Bộ thẻ cá nhân'
              : null
    const levelLabel =
        !isCustom && systemDeck?.level
            ? DECK_LEVEL_LABELS[systemDeck.level] || systemDeck.level
            : null

    if (
        isAdmin &&
        !isCustom &&
        location.pathname.startsWith('/student/flashcards')
    ) {
        return (
            <Navigate
                to={location.pathname.replace(
                    '/student/flashcards',
                    '/admin/flashcards'
                )}
                replace
            />
        )
    }

    if (isLoading) {
        return (
            <div className={isSidebarLayout ? styles.adminPage : styles.page}>
                <Skeleton height="120px" />
                <Skeleton height="160px" />
                <Skeleton height="320px" />
            </div>
        )
    }

    const studyModes = [
        ...(!isCustom && dueCount > 0
            ? [
                  {
                      key: 'review',
                      title: 'Ôn thẻ đến hạn',
                      desc: `${dueCount} từ sắp quên — hỏi trộn dạng`,
                      icon: <BrainQuizIcon size={19} />,
                      path: `${basePath}/review`,
                      primary: true,
                  },
              ]
            : []),
        {
            key: 'study',
            title:
                dueCount > 0 && !isCustom ? 'Lật thẻ làm quen' : 'Thẻ ghi nhớ',
            desc: 'Lật xem nhanh + kiểm tra cuối phiên',
            icon: <LayersIcon size={19} />,
            path: `${basePath}/study`,
            primary: isCustom || dueCount === 0,
        },
        {
            key: 'quiz',
            title: isCustom ? 'Trắc nghiệm' : 'Trắc nghiệm AI',
            desc: '4 đáp án ngữ cảnh & điền khuyết',
            icon: <BrainQuizIcon size={19} />,
            path: `${basePath}/quiz`,
            primary: false,
        },
        {
            key: 'write',
            title: 'Gõ & Điền chữ',
            desc: 'Luyện chính tả, cloze & nghe chép',
            icon: <EditWriteIcon size={19} />,
            path: `${basePath}/write`,
            primary: false,
        },
        {
            key: 'match',
            title: 'Ghép thẻ',
            desc: 'Nối cặp từ – nghĩa tính giờ kỷ lục',
            icon: <GridMatchIcon size={19} />,
            path: `${basePath}/match`,
            primary: false,
        },
        {
            key: 'blitz',
            title: 'Phản xạ 45s',
            desc: 'Đúng / Sai tốc độ cao ghi combo',
            icon: <ZapBlitzIcon size={19} />,
            path: `${basePath}/blitz`,
            primary: false,
        },
    ]

    return (
        <div className={isSidebarLayout ? styles.adminPage : styles.page}>
            {isSidebarLayout ? (
                <AdminPageHeader
                    title={title || 'Chi tiết bộ thẻ'}
                    subtitle={[
                        topicLabel,
                        levelLabel,
                        `${cards.length} từ vựng`,
                        description,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    breadcrumbs={[{ label: title || 'Chi tiết bộ thẻ' }]}
                    actions={
                        canManage ? (
                            <ButtonPrimary onClick={() => setIsManaging(true)}>
                                Quản lý bộ thẻ
                            </ButtonPrimary>
                        ) : undefined
                    }
                />
            ) : (
                <StudentPageHeader
                    topLeft={
                        <button
                            type="button"
                            className={styles.backLink}
                            onClick={() => navigate('/student/flashcards')}
                        >
                            <ArrowLeftIcon size={16} />
                            <span>Thư viện bộ thẻ</span>
                        </button>
                    }
                    topRight={
                        <div className={styles.topActions}>
                            {!isCustom && !isModerator && (
                                <button
                                    type="button"
                                    className={styles.ghostBtn}
                                    onClick={() =>
                                        navigate(
                                            `/student/flashcards/${deckId}/stats`
                                        )
                                    }
                                >
                                    <BarChartIcon size={15} />
                                    <span>Thống kê</span>
                                </button>
                            )}
                            {canManage && (
                                <button
                                    type="button"
                                    className={styles.ghostBtn}
                                    onClick={() => setIsManaging(true)}
                                >
                                    <SettingsIcon size={15} />
                                    <span>Quản lý bộ thẻ</span>
                                </button>
                            )}
                        </div>
                    }
                    badge={[
                        topicLabel,
                        levelLabel,
                        `${cards.length} từ vựng`,
                        starredCount > 0 ? `${starredCount} gắn sao` : null,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    title={title || 'Bộ thẻ từ vựng'}
                    description={description || undefined}
                />
            )}

            {/* ── Study Mode Routing Grid (students only — study routes 403 for moderators/admins) ── */}
            {!isModerator && (
                <section
                    className={styles.modesSection}
                    aria-label="Chọn chế độ học"
                >
                    <div className={styles.sectionHeader}>
                        <h2 className={styles.sectionTitle}>
                            Chế độ luyện tập
                        </h2>
                        {cards.length > 0 && !isCustom && dueCount === 0 && (
                            <button
                                type="button"
                                className={styles.textLink}
                                onClick={() =>
                                    navigate(`${basePath}/study?mode=all`)
                                }
                            >
                                <span>Ôn tự do tất cả {cards.length} thẻ</span>
                                <ArrowRightIcon size={14} />
                            </button>
                        )}
                    </div>

                    <div className={styles.modesGrid}>
                        {studyModes.map((mode) => (
                            <button
                                key={mode.key}
                                type="button"
                                disabled={cards.length === 0}
                                className={`${styles.modeCard} ${mode.primary ? styles.modeCardPrimary : ''}`}
                                onClick={() => navigate(mode.path)}
                            >
                                <div className={styles.modeCardTop}>
                                    <span className={styles.modeIcon}>
                                        {mode.icon}
                                    </span>
                                    <ArrowRightIcon
                                        size={15}
                                        className={styles.modeArrow}
                                    />
                                </div>
                                <div className={styles.modeCardText}>
                                    <span className={styles.modeTitle}>
                                        {mode.title}
                                    </span>
                                    <span className={styles.modeDesc}>
                                        {mode.desc}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {/* ── Vocabulary List inside Hub (kept outside focus mode) ─────── */}
            <section className={styles.vocabSection}>
                <div className={styles.vocabHeader}>
                    <h2 className={styles.sectionTitle}>
                        Từ vựng trong bộ ({filteredCards.length})
                    </h2>

                    <div className={styles.vocabControls}>
                        {!isModerator && (
                            <button
                                type="button"
                                className={`${styles.filterChip} ${onlyStarred ? styles.filterChipActive : ''}`}
                                onClick={() => setOnlyStarred((v) => !v)}
                            >
                                {onlyStarred ? (
                                    <StarFilledIcon size={13} />
                                ) : (
                                    <StarIcon size={13} />
                                )}
                                <span>Gắn sao ({starredCount})</span>
                            </button>
                        )}

                        {isSidebarLayout ? (
                            <div className={styles.adminSearchWrap}>
                                <InputField
                                    id="deck-vocab-search"
                                    label=""
                                    aria-label="Tìm từ hoặc nghĩa"
                                    placeholder="Tìm từ hoặc nghĩa..."
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                    uiSize="sm"
                                    mode={cardMode}
                                    fullWidth
                                />
                            </div>
                        ) : (
                            <div className={styles.searchWrap}>
                                <SearchIcon
                                    size={14}
                                    className={styles.searchIcon}
                                />
                                <input
                                    type="text"
                                    className={styles.searchInput}
                                    placeholder="Tìm từ hoặc nghĩa..."
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                />
                            </div>
                        )}
                    </div>
                </div>

                {filteredCards.length === 0 ? (
                    <div className={styles.emptyBox}>
                        {cards.length === 0
                            ? 'Bộ thẻ chưa có từ vựng nào.'
                            : 'Không tìm thấy từ vựng phù hợp.'}
                    </div>
                ) : (
                    <div className={styles.vocabList}>
                        {filteredCards.map((card, idx) => (
                            <div key={card.id} className={styles.vocabRow}>
                                {isModerator ? (
                                    <div className={styles.vocabTermCol}>
                                        <span className={styles.rowIdx}>
                                            {String(idx + 1).padStart(2, '0')}
                                        </span>
                                        <div className={styles.termMeta}>
                                            <span className={styles.termWord}>
                                                {card.word}
                                            </span>
                                            <div className={styles.termSubRow}>
                                                {card.ipa && (
                                                    <span
                                                        className={
                                                            styles.termIpa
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
                                                            styles.termType
                                                        }
                                                    >
                                                        {card.wordType}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        className={styles.vocabTermCol}
                                        onClick={() =>
                                            navigate(
                                                `${basePath}/study?mode=all&card=${card.id}`
                                            )
                                        }
                                        title="Mở trực tiếp thẻ này"
                                    >
                                        <span className={styles.rowIdx}>
                                            {String(idx + 1).padStart(2, '0')}
                                        </span>
                                        <div className={styles.termMeta}>
                                            <span className={styles.termWord}>
                                                {card.word}
                                            </span>
                                            <div className={styles.termSubRow}>
                                                {card.ipa && (
                                                    <span
                                                        className={
                                                            styles.termIpa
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
                                                            styles.termType
                                                        }
                                                    >
                                                        {card.wordType}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                )}

                                <div className={styles.vocabMeaningCol}>
                                    <p className={styles.meaningText}>
                                        {card.definitionVi ||
                                            card.definitionEn ||
                                            '—'}
                                    </p>
                                    {card.exampleSentence && (
                                        <p className={styles.exampleText}>
                                            “{card.exampleSentence}”
                                        </p>
                                    )}
                                </div>

                                <div className={styles.vocabActions}>
                                    {!isModerator && (
                                        <button
                                            type="button"
                                            className={`${styles.iconActionBtn} ${card.isStarred ? styles.starredBtn : ''}`}
                                            onClick={() =>
                                                void handleToggleStar(card.id)
                                            }
                                            aria-label={`Gắn sao ${card.word}`}
                                        >
                                            {card.isStarred ? (
                                                <StarFilledIcon size={15} />
                                            ) : (
                                                <StarIcon size={15} />
                                            )}
                                        </button>
                                    )}
                                    <AudioButton
                                        audioUrl={card.audioUrl}
                                        word={card.word}
                                        size="sm"
                                    />
                                    {!isCustom && !isModerator && (
                                        <PronunciationLinkBar card={card} />
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {canManage && systemDeck && (
                <ManageDeckModal
                    deck={systemDeck}
                    isOpen={isManaging}
                    onClose={() => setIsManaging(false)}
                    onUpdated={() => {
                        queryClient.invalidateQueries({
                            queryKey: ['flashcard-deck-detail', deckId],
                        })
                        queryClient.invalidateQueries({
                            queryKey: ['deck-cards', deckId],
                        })
                        queryClient.invalidateQueries({
                            queryKey: ['flashcard-decks'],
                        })
                    }}
                />
            )}
        </div>
    )
}
