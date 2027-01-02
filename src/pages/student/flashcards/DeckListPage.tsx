import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import {
    getDeckList,
    getStats,
    createDeck,
    hideDeck,
    type CreateDeckPayload,
} from '@/lib/flashcard'
import { getCustomDecks } from '@/lib/self-study'
import Skeleton from '@/components/effect/Skeleton'
import type { FlashcardDeck } from '@/types/flashcard'
import { DECK_LEVEL_LABELS, DECK_TOPIC_LABELS } from '@/types/flashcard'
import {
    PlusIcon,
    BarChartIcon,
    ArrowRightIcon,
    InboxIcon,
    SettingsIcon,
    EyeOffIcon,
    SearchIcon,
    SparklesIcon,
} from '@/components/flashcard/FlashcardIcons'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { CreateDeckModal } from '@/components/flashcard/CreateDeckModal'
import { ManageDeckModal } from '@/components/flashcard/ManageDeckModal'
import { HideDeckModal } from '@/components/flashcard/HideDeckModal'
import { ShareToClassModal } from '@/components/feature/classes/ShareToClassModal'
import { Tooltip } from '@/components/core/Tooltip'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { isAdminRole, usesSidebarNav } from '@/config/navigation.config'
import type { Role } from '@/types/auth'
import styles from './DeckListPage.module.css'

export default function DeckListPage() {
    const location = useLocation()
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
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const [page] = useState(1)
    const [selectedTopic, setSelectedTopic] = useState<string>('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [managingDeck, setManagingDeck] = useState<FlashcardDeck | null>(null)
    const [hidingDeck, setHidingDeck] = useState<FlashcardDeck | null>(null)
    const [sharingDeck, setSharingDeck] = useState<FlashcardDeck | null>(null)

    const { data, isLoading } = useQuery({
        queryKey: ['flashcard-decks', page],
        queryFn: () => getDeckList({ page, limit: 30 }),
    })

    const { data: customDecksData } = useQuery({
        queryKey: ['custom-decks'],
        queryFn: getCustomDecks,
        enabled: !isModerator,
    })

    const { data: stats } = useQuery({
        queryKey: ['flashcards-stats'],
        queryFn: getStats,
        enabled: !isModerator,
    })

    const createMutation = useMutation({
        mutationFn: (payload: CreateDeckPayload) => createDeck(payload),
        onSuccess: (newDeck) => {
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            queryClient.invalidateQueries({ queryKey: ['flashcards-stats'] })
            setManagingDeck(newDeck)
        },
    })

    const handleCreateDeck = async (payload: CreateDeckPayload) => {
        await createMutation.mutateAsync(payload)
    }

    const hideMutation = useMutation({
        mutationFn: ({ deckId, reason }: { deckId: string; reason: string }) =>
            hideDeck(deckId, reason),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['flashcard-decks'] })
            setHidingDeck(null)
        },
    })

    const decks = data?.decks ?? []
    const customDecks = customDecksData?.items ?? []

    const filteredDecks = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return decks.filter((d) => {
            if (selectedTopic === 'due' && d.dueTodayCount <= 0) return false
            if (selectedTopic === 'mine' && d.createdBy !== currentUserId)
                return false
            if (
                !['all', 'due', 'mine'].includes(selectedTopic) &&
                d.topicTag?.toLowerCase() !== selectedTopic.toLowerCase() &&
                d.level?.toLowerCase() !== selectedTopic.toLowerCase()
            ) {
                return false
            }
            if (!q) return true
            return (
                d.title.toLowerCase().includes(q) ||
                (d.description && d.description.toLowerCase().includes(q))
            )
        })
    }, [decks, selectedTopic, searchQuery, currentUserId])

    const totalDue = decks.reduce((sum, d) => sum + (d.dueTodayCount || 0), 0)

    const topics = [
        { id: 'all', label: 'Tất cả' },
        { id: 'due', label: 'Cần ôn hôm nay' },
        { id: 'mine', label: 'Của tôi' },
        { id: 'ielts', label: 'IELTS' },
        { id: 'toeic', label: 'TOEIC' },
        { id: 'academic', label: 'Học thuật' },
        { id: 'business', label: 'Kinh doanh' },
        { id: 'general', label: 'Tổng quát' },
    ]

    if (isAdmin && location.pathname.startsWith('/student/flashcards')) {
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

    return (
        <div
            className={
                isSidebarLayout ? styles.adminContainer : styles.container
            }
        >
            {isSidebarLayout ? (
                <AdminPageHeader
                    title="Quản lý Flashcards"
                    subtitle="Quản lý thư viện bộ thẻ từ vựng hệ thống, kiểm duyệt nội dung và chia sẻ lên lớp học."
                    actions={
                        <ButtonPrimary
                            onClick={() => setIsCreateModalOpen(true)}
                        >
                            Tạo bộ thẻ mới
                        </ButtonPrimary>
                    }
                />
            ) : (
                <StudentPageHeader
                    badge="Ôn tập ngắt quãng FSRS"
                    badgeIcon={<SparklesIcon size={13} />}
                    title="Thư viện"
                    gradientTitle="Flashcard Thông Minh"
                    description="Chọn một bộ thẻ để học tập trung bằng Flashcard hoặc luyện tập qua Quiz AI, Điền chữ và Ghép thẻ."
                    actions={
                        <>
                            <button
                                type="button"
                                className={styles.primaryBtn}
                                onClick={() => setIsCreateModalOpen(true)}
                            >
                                <PlusIcon size={16} />
                                <span>Tạo bộ thẻ mới</span>
                            </button>
                            {!isModerator && (
                                <button
                                    type="button"
                                    className={styles.secondaryBtn}
                                    onClick={() =>
                                        navigate('/student/flashcards/stats')
                                    }
                                >
                                    <BarChartIcon size={16} />
                                    <span>Thống kê tiến độ</span>
                                </button>
                            )}
                        </>
                    }
                />
            )}

            {/* ── Compact Glass KPI Row (No Icon-Box Overuse) ─────────────── */}
            {!isModerator && (
                <div className={styles.kpiRow}>
                    <div className={styles.kpiItem}>
                        <span className={styles.kpiLabel}>Bộ thẻ hiện có</span>
                        <span className={styles.kpiValue}>
                            {decks.length + customDecks.length}
                        </span>
                    </div>
                    <div className={styles.kpiDivider} aria-hidden="true" />
                    <div className={styles.kpiItem}>
                        <span className={styles.kpiLabel}>Cần ôn hôm nay</span>
                        <span
                            className={`${styles.kpiValue} ${styles.kpiValueAccent}`}
                        >
                            {stats?.dueToday ?? totalDue}
                        </span>
                    </div>
                    <div className={styles.kpiDivider} aria-hidden="true" />
                    <div className={styles.kpiItem}>
                        <span className={styles.kpiLabel}>Đã ghi nhớ sâu</span>
                        <span className={styles.kpiValue}>
                            {stats?.totalMastered ?? 0}
                        </span>
                    </div>
                </div>
            )}

            {/* ── Search + Filter Bar ──────────────────────────────────────── */}
            {isSidebarLayout ? (
                <Card variant="glass" mode={cardMode}>
                    <div className={styles.adminFilterGrid}>
                        <InputField
                            id="admin-flashcard-search"
                            label="Tìm kiếm"
                            placeholder="Tìm theo tên hoặc mô tả bộ thẻ..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            mode={cardMode}
                            fullWidth
                        />
                        <SelectField
                            id="admin-flashcard-topic"
                            label="Chủ đề"
                            placeholder=""
                            mode={cardMode}
                            value={selectedTopic}
                            onChange={(e) => setSelectedTopic(e.target.value)}
                            options={topics
                                .filter((t) => t.id !== 'due')
                                .map((t) => ({
                                    label: t.label,
                                    value: t.id,
                                }))}
                        />
                    </div>
                </Card>
            ) : (
                <div className={styles.filterToolbar}>
                    <div className={styles.filterRow}>
                        {topics
                            .filter((t) => !(isModerator && t.id === 'due'))
                            .map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    className={`${styles.filterPill} ${selectedTopic === t.id ? styles.filterPillActive : ''}`}
                                    onClick={() => setSelectedTopic(t.id)}
                                >
                                    {t.label}
                                </button>
                            ))}
                    </div>

                    <div className={styles.searchBox}>
                        <SearchIcon size={14} className={styles.searchIcon} />
                        <input
                            type="text"
                            className={styles.searchInput}
                            placeholder="Tìm bộ thẻ..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>
            )}

            {/* ── Decks Grid ───────────────────────────────────────────────── */}
            {isLoading ? (
                <div className={styles.grid}>
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <Skeleton key={i} height="196px" />
                    ))}
                </div>
            ) : filteredDecks.length === 0 ? (
                <div className={styles.emptyCard}>
                    <InboxIcon size={28} className={styles.emptyIcon} />
                    <h3 className={styles.emptyTitle}>
                        Chưa tìm thấy bộ thẻ nào
                    </h3>
                    <p className={styles.emptyText}>
                        Thử đổi bộ lọc chủ đề hoặc tạo bộ thẻ mới để bắt đầu học
                        từ vựng.
                    </p>
                    <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => setIsCreateModalOpen(true)}
                    >
                        <PlusIcon size={15} />
                        <span>Tạo bộ thẻ mới</span>
                    </button>
                </div>
            ) : (
                <div className={styles.grid}>
                    {filteredDecks.map((deck: FlashcardDeck) => {
                        const topicLabel = deck.topicTag
                            ? DECK_TOPIC_LABELS[deck.topicTag] || deck.topicTag
                            : 'Tổng quát'
                        const levelLabel = deck.level
                            ? DECK_LEVEL_LABELS[deck.level] || deck.level
                            : null

                        return (
                            <article
                                key={deck.id}
                                className={styles.deckCard}
                                onClick={() =>
                                    navigate(`${flashcardsBasePath}/${deck.id}`)
                                }
                            >
                                <div className={styles.cardTop}>
                                    <div className={styles.metaLine}>
                                        <span className={styles.topicText}>
                                            {topicLabel}
                                        </span>
                                        {levelLabel && (
                                            <>
                                                <span
                                                    className={styles.metaDot}
                                                    aria-hidden="true"
                                                />
                                                <span
                                                    className={styles.levelText}
                                                >
                                                    {levelLabel}
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    <div
                                        className={styles.cardTools}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        {(deck.createdBy === currentUserId ||
                                            isModerator) && (
                                            <Tooltip
                                                content="Quản lý từ vựng"
                                                placement="top"
                                            >
                                                <button
                                                    type="button"
                                                    className={
                                                        styles.toolIconBtn
                                                    }
                                                    onClick={() =>
                                                        setManagingDeck(deck)
                                                    }
                                                    aria-label={`Quản lý ${deck.title}`}
                                                >
                                                    <SettingsIcon size={15} />
                                                </button>
                                            </Tooltip>
                                        )}

                                        {isModerator && (
                                            <Tooltip
                                                content="Chia sẻ lên lớp học"
                                                placement="top"
                                            >
                                                <button
                                                    type="button"
                                                    className={
                                                        styles.toolIconBtn
                                                    }
                                                    onClick={() =>
                                                        setSharingDeck(deck)
                                                    }
                                                    aria-label={`Chia sẻ ${deck.title}`}
                                                >
                                                    <ArrowRightIcon size={15} />
                                                </button>
                                            </Tooltip>
                                        )}

                                        {isModerator &&
                                            deck.createdBy !== currentUserId &&
                                            deck.isPublic && (
                                                <Tooltip
                                                    content="Ẩn bộ thẻ (kiểm duyệt)"
                                                    placement="top"
                                                >
                                                    <button
                                                        type="button"
                                                        className={
                                                            styles.toolIconBtn
                                                        }
                                                        disabled={
                                                            hideMutation.isPending
                                                        }
                                                        onClick={() =>
                                                            setHidingDeck(deck)
                                                        }
                                                        aria-label={`Ẩn ${deck.title}`}
                                                    >
                                                        <EyeOffIcon size={15} />
                                                    </button>
                                                </Tooltip>
                                            )}
                                    </div>
                                </div>

                                <h3 className={styles.deckTitle}>
                                    {deck.title}
                                </h3>

                                <p className={styles.deckDescription}>
                                    {deck.description ||
                                        'Bộ từ vựng ôn tập thông minh với ví dụ ngữ cảnh.'}
                                </p>

                                <div
                                    className={styles.cardFooter}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className={styles.statsText}>
                                        <span className={styles.cardCount}>
                                            {deck.cardCount} thẻ
                                        </span>
                                        <span
                                            className={styles.metaDot}
                                            aria-hidden="true"
                                        />
                                        <span
                                            className={
                                                !isModerator &&
                                                deck.dueTodayCount > 0
                                                    ? styles.dueActive
                                                    : styles.dueDone
                                            }
                                        >
                                            {isModerator
                                                ? deck.isPublic
                                                    ? 'Công khai'
                                                    : 'Riêng tư'
                                                : deck.dueTodayCount > 0
                                                  ? `${deck.dueTodayCount} cần ôn`
                                                  : 'Đã hoàn thành'}
                                        </span>
                                    </div>

                                    {deck.cardCount === 0 &&
                                    deck.createdBy === currentUserId ? (
                                        <button
                                            type="button"
                                            className={styles.cardActionLink}
                                            onClick={() =>
                                                setManagingDeck(deck)
                                            }
                                        >
                                            <span>Thêm từ</span>
                                            <ArrowRightIcon size={14} />
                                        </button>
                                    ) : deck.cardCount > 0 ? (
                                        <div className={styles.footerBtns}>
                                            {!isModerator && (
                                                <button
                                                    type="button"
                                                    className={
                                                        styles.cardOpenBtn
                                                    }
                                                    onClick={() =>
                                                        navigate(
                                                            `/student/flashcards/${deck.id}/study`
                                                        )
                                                    }
                                                >
                                                    <span>Lật thẻ</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                className={
                                                    styles.cardActionLink
                                                }
                                                onClick={() =>
                                                    navigate(
                                                        `${flashcardsBasePath}/${deck.id}`
                                                    )
                                                }
                                            >
                                                <span>Chi tiết</span>
                                                <ArrowRightIcon size={13} />
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                            </article>
                        )
                    })}
                </div>
            )}

            {/* ── Personal Custom Decks ────────────────────────────────────── */}
            {customDecks.length > 0 && (
                <section className={styles.customSection}>
                    <h2 className={styles.sectionHeading}>
                        Bộ thẻ tự học cá nhân ({customDecks.length})
                    </h2>

                    <div className={styles.grid}>
                        {customDecks.map((cd) => (
                            <article
                                key={cd.id}
                                className={styles.deckCard}
                                onClick={() =>
                                    navigate(
                                        `/student/flashcards/custom/${cd.id}`
                                    )
                                }
                            >
                                <div className={styles.cardTop}>
                                    <span className={styles.topicTextCustom}>
                                        Cá nhân
                                    </span>
                                </div>
                                <h3 className={styles.deckTitle}>{cd.title}</h3>
                                <p className={styles.deckDescription}>
                                    {cd.description ||
                                        'Bộ từ vựng tự tạo cho lộ trình ôn tập cá nhân.'}
                                </p>
                                <div
                                    className={styles.cardFooter}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <span className={styles.cardCount}>
                                        {cd.card_count} thẻ
                                    </span>
                                    <div className={styles.footerBtns}>
                                        <button
                                            type="button"
                                            className={styles.cardOpenBtn}
                                            onClick={() =>
                                                navigate(
                                                    `/student/flashcards/custom/${cd.id}/study`
                                                )
                                            }
                                        >
                                            Lật thẻ
                                        </button>
                                        <button
                                            type="button"
                                            className={styles.cardActionLink}
                                            onClick={() =>
                                                navigate(
                                                    `/student/flashcards/custom/${cd.id}`
                                                )
                                            }
                                        >
                                            <span>Chi tiết</span>
                                            <ArrowRightIcon size={13} />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            )}

            {/* ── Modals ───────────────────────────────────────────────────── */}
            <CreateDeckModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSubmit={handleCreateDeck}
            />

            <ManageDeckModal
                deck={managingDeck}
                isOpen={!!managingDeck}
                onClose={() => setManagingDeck(null)}
                onUpdated={() => {
                    queryClient.invalidateQueries({
                        queryKey: ['flashcard-decks'],
                    })
                    queryClient.invalidateQueries({
                        queryKey: ['flashcards-stats'],
                    })
                }}
            />

            <HideDeckModal
                deckTitle={hidingDeck?.title ?? null}
                isOpen={!!hidingDeck}
                isPending={hideMutation.isPending}
                error={
                    hideMutation.error
                        ? (hideMutation.error as Error).message
                        : null
                }
                onClose={() => {
                    setHidingDeck(null)
                    hideMutation.reset()
                }}
                onConfirm={(reason) => {
                    if (hidingDeck) {
                        hideMutation.mutate({ deckId: hidingDeck.id, reason })
                    }
                }}
            />

            <ShareToClassModal
                isOpen={!!sharingDeck}
                onClose={() => setSharingDeck(null)}
                resourceType="flashcard_deck"
                resourceId={sharingDeck?.id}
                resourceTitle={sharingDeck?.title ?? ''}
                resourceMeta={
                    sharingDeck
                        ? {
                              title: sharingDeck.title,
                              card_count: sharingDeck.cardCount,
                              level: sharingDeck.level,
                              topic_tag: sharingDeck.topicTag,
                          }
                        : undefined
                }
            />
        </div>
    )
}
