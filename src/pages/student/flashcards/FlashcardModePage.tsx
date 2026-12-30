import { useMemo, useState, useCallback } from 'react'
import { useParams, useNavigate, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import { getDeckDetail, getDeckCards, getDueCards } from '@/lib/flashcard'
import { getCustomDeck, starCard, type CustomDeck } from '@/lib/self-study'
import { QuizStudyMode } from '@/components/flashcard/modes/QuizStudyMode'
import { WriteClozeMode } from '@/components/flashcard/modes/WriteClozeMode'
import { MatchingGridMode } from '@/components/flashcard/modes/MatchingGridMode'
import { ReflexBlitzMode } from '@/components/flashcard/modes/ReflexBlitzMode'
import { DueMixedReviewMode } from '@/components/flashcard/modes/DueMixedReviewMode'
import Skeleton from '@/components/effect/Skeleton'
import {
    ArrowLeftIcon,
    LayersIcon,
    BrainQuizIcon,
    EditWriteIcon,
    GridMatchIcon,
    ZapBlitzIcon,
    StarIcon,
    StarFilledIcon,
} from '@/components/flashcard/FlashcardIcons'
import type { Flashcard } from '@/types/flashcard'
import styles from './FlashcardModePage.module.css'

type PracticeMode = 'review' | 'quiz' | 'write' | 'match' | 'blitz'

interface FlashcardModePageProps {
    isCustom?: boolean
}

const MODE_META: Record<PracticeMode, { label: string; subtitle: string }> = {
    review: {
        label: 'Ôn thẻ đến hạn',
        subtitle:
            'Chuỗi câu hỏi trộn dạng giúp ghi nhớ bền vững không cần tự chấm',
    },
    quiz: {
        label: 'Trắc nghiệm AI',
        subtitle: 'Kiểm tra hiểu nghĩa và ngữ cảnh qua câu hỏi 4 đáp án',
    },
    write: {
        label: 'Luyện gõ & Điền chữ',
        subtitle: 'Ghi nhớ chính tả qua nghĩa, điền khuyết và nghe chép',
    },
    match: {
        label: 'Ghép thẻ tốc độ',
        subtitle: 'Nối nhanh cặp từ vựng – định nghĩa để phá kỷ lục',
    },
    blitz: {
        label: 'Phản xạ 45 giây',
        subtitle: 'Đánh giá Đúng / Sai tức thì trong 45 giây',
    },
}

function isValidMode(value: string | undefined): value is PracticeMode {
    return (
        value === 'review' ||
        value === 'quiz' ||
        value === 'write' ||
        value === 'match' ||
        value === 'blitz'
    )
}

export default function FlashcardModePage({
    isCustom = false,
}: FlashcardModePageProps) {
    const { deckId, mode } = useParams<{ deckId: string; mode: string }>()
    const navigate = useNavigate()
    const [onlyStarred, setOnlyStarred] = useState(false)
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

    const { data: dueCardsData, isLoading: isLoadingDueCards } = useQuery({
        queryKey: ['flashcards-due', deckId],
        queryFn: () => getDueCards(deckId, 20),
        enabled: !!deckId && !isCustom && mode === 'review',
        refetchOnWindowFocus: false,
    })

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
        return res.is_starred
    }, [])

    const basePath = isCustom
        ? `/student/flashcards/custom/${deckId}`
        : `/student/flashcards/${deckId}`

    const deckTitleForCtx = isCustom ? customDeck?.title : systemDeck?.title
    const modeLabelForCtx = isValidMode(mode) ? MODE_META[mode].label : mode
    const totalCardsForCtx = cards.length
    const dueCardsForCtx = dueCardsData?.length ?? 0
    const starredForCtx = cards.filter((c) => c.isStarred).length

    const flashcardContext = useMemo(
        () => ({
            page_name: 'Luyện tập Flashcards FSRS',
            entity_type: 'flashcard_deck',
            ...(deckId ? { entity_id: deckId } : {}),
            ...(modeLabelForCtx ? { active_tab: modeLabelForCtx } : {}),
            summary: `Bộ thẻ "${deckTitleForCtx || 'Flashcards'}", chế độ ${modeLabelForCtx || 'ôn tập'}. Tổng ${totalCardsForCtx} thẻ${mode === 'review' ? `, đến hạn ${dueCardsForCtx} thẻ` : ''}${onlyStarred ? ' (đang lọc thẻ gắn sao)' : ''}.`,
            metrics: {
                'Tổng thẻ': String(totalCardsForCtx),
                'Thẻ gắn sao': String(starredForCtx),
                ...(mode === 'review'
                    ? { 'Thẻ đến hạn': String(dueCardsForCtx) }
                    : {}),
            },
        }),
        [
            deckId,
            deckTitleForCtx,
            mode,
            modeLabelForCtx,
            totalCardsForCtx,
            dueCardsForCtx,
            starredForCtx,
            onlyStarred,
        ]
    )
    useRegisterPageContext(flashcardContext)

    if (!isValidMode(mode)) {
        return <Navigate to={basePath} replace />
    }

    const starredCount = cards.filter((c) => c.isStarred).length
    const activePool =
        onlyStarred && starredCount > 0
            ? cards.filter((c) => c.isStarred)
            : cards

    const isLoading = isCustom
        ? isLoadingCustom
        : isLoadingSystemDeck ||
          isLoadingSystemCards ||
          (mode === 'review' && isLoadingDueCards)
    const deckTitle = isCustom ? customDeck?.title : systemDeck?.title
    const meta = MODE_META[mode]

    const navModes: Array<{
        key: PracticeMode | 'study'
        label: string
        icon: React.ReactNode
        path: string
    }> = [
        {
            key: 'study',
            label: 'Thẻ ghi nhớ',
            icon: <LayersIcon size={14} />,
            path: `${basePath}/study`,
        },
        {
            key: 'quiz',
            label: 'Quiz',
            icon: <BrainQuizIcon size={14} />,
            path: `${basePath}/quiz`,
        },
        {
            key: 'write',
            label: 'Gõ chữ',
            icon: <EditWriteIcon size={14} />,
            path: `${basePath}/write`,
        },
        {
            key: 'match',
            label: 'Ghép thẻ',
            icon: <GridMatchIcon size={14} />,
            path: `${basePath}/match`,
        },
        {
            key: 'blitz',
            label: 'Phản xạ',
            icon: <ZapBlitzIcon size={14} />,
            path: `${basePath}/blitz`,
        },
    ]

    return (
        <div className={styles.page}>
            <header className={styles.topBar}>
                <div className={styles.leftGroup}>
                    <button
                        type="button"
                        className={styles.backBtn}
                        onClick={() => navigate(basePath)}
                    >
                        <ArrowLeftIcon size={15} />
                        <span>{deckTitle || 'Bộ thẻ'}</span>
                    </button>
                    <span className={styles.sep} aria-hidden="true">
                        /
                    </span>
                    <h1 className={styles.modeHeading}>{meta.label}</h1>
                </div>

                <div className={styles.rightGroup}>
                    {starredCount > 0 && (
                        <button
                            type="button"
                            className={`${styles.starChip} ${onlyStarred ? styles.starChipActive : ''}`}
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

                    <nav className={styles.modeNav} aria-label="Chuyển chế độ">
                        {navModes.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                className={`${styles.navChip} ${item.key === mode ? styles.navChipActive : ''}`}
                                onClick={() => navigate(item.path)}
                            >
                                {item.icon}
                                <span>{item.label}</span>
                            </button>
                        ))}
                    </nav>
                </div>
            </header>

            <main className={styles.stage}>
                {isLoading ? (
                    <div className={styles.loadingWrap}>
                        <Skeleton height="380px" />
                    </div>
                ) : mode === 'review' ? (
                    <DueMixedReviewMode
                        deckId={deckId || ''}
                        dueCards={dueCardsData ?? []}
                        distractorPool={activePool}
                        onOpenFlipStudy={() => navigate(`${basePath}/study`)}
                        onBackToDeck={() => navigate(basePath)}
                    />
                ) : mode === 'quiz' ? (
                    <QuizStudyMode
                        deckId={deckId || ''}
                        cards={activePool}
                        isCustomDeck={isCustom}
                        onToggleStar={handleToggleStar}
                    />
                ) : mode === 'write' ? (
                    <WriteClozeMode
                        cards={activePool}
                        isCustomDeck={isCustom}
                    />
                ) : mode === 'match' ? (
                    <MatchingGridMode
                        deckId={deckId || ''}
                        cards={activePool}
                        isCustomDeck={isCustom}
                        onExitToFlip={() => navigate(`${basePath}/study`)}
                    />
                ) : (
                    <ReflexBlitzMode
                        deckId={deckId || ''}
                        cards={activePool}
                        onExitToFlip={() => navigate(`${basePath}/study`)}
                    />
                )}
            </main>
        </div>
    )
}
