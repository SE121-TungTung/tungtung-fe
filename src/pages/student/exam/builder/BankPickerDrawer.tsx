import { useCallback, useEffect, useState } from 'react'
import { Modal } from '@/components/core/Modal'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { contentBankApi } from '@/lib/contentBank'
import { getDifficultyBadgeMeta } from '@/components/feature/exams/examCardMeta'
import {
    DIFFICULTY_FILTER_OPTIONS,
    formatFacetLabel,
    formatPartLabel,
    formatQuestionTypeChip,
} from '@/components/feature/exams/bank/bankLabels'
import { useUIStore } from '@/stores/ui.store'
import {
    DifficultyLevel,
    QuestionType,
    SkillArea,
    type TestSectionPartCreatePayload,
} from '@/types/test.types'
import type {
    SectionBundleBankItem,
    SpeakingCueCardBankItem,
    SpeakingTopicBankItem,
    WritingBankItem,
} from '@/types/contentBank.types'
import {
    mapSectionBundleToPart,
    mapSpeakingCueCardToParts,
    mapSpeakingTopicToPart,
    mapWritingItemToPart,
} from './contentBankMapper'
import s from './BankPickerDrawer.module.css'

interface BankPickerDrawerProps {
    isOpen: boolean
    onClose: () => void
    onInsertParts: (
        skill: SkillArea,
        parts: TestSectionPartCreatePayload[]
    ) => void
}

type BankTab = 'speaking' | 'writing' | 'rl'

const TAB_ITEMS: SegItem[] = [
    { label: 'Speaking', value: 'speaking' },
    { label: 'Writing', value: 'writing' },
    { label: 'Reading & Listening', value: 'rl' },
]

export default function BankPickerDrawer({
    isOpen,
    onClose,
    onInsertParts,
}: BankPickerDrawerProps) {
    const theme = useUIStore((state) => state.theme)
    const uiMode = theme === 'dark' ? 'dark' : 'light'

    const [activeTab, setActiveTab] = useState<BankTab>('speaking')
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(false)
    const [insertingId, setInsertingId] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    // Speaking state
    const [speakingSub, setSpeakingSub] = useState<'part1' | 'part2'>('part2')
    const [includePart3, setIncludePart3] = useState(true)
    const [topics, setTopics] = useState<SpeakingTopicBankItem[]>([])
    const [cueCards, setCueCards] = useState<SpeakingCueCardBankItem[]>([])
    const [selectedTopicNames, setSelectedTopicNames] = useState<string[]>([])
    const [selectedCueIds, setSelectedCueIds] = useState<string[]>([])

    // Writing state
    const [writingTask, setWritingTask] = useState<'all' | '1' | '2'>('all')
    const [writingItems, setWritingItems] = useState<WritingBankItem[]>([])
    const [selectedWritingIds, setSelectedWritingIds] = useState<string[]>([])

    // Reading & Listening state
    const [rlSkill, setRlSkill] = useState<
        SkillArea.READING | SkillArea.LISTENING
    >(SkillArea.READING)
    const [rlPart, setRlPart] = useState<string>('')
    const [rlDifficulty, setRlDifficulty] = useState<string>('')
    const [sectionItems, setSectionItems] = useState<SectionBundleBankItem[]>(
        []
    )

    const loadCurrentTab = useCallback(async () => {
        if (!isOpen) return
        setLoading(true)
        setError(null)
        try {
            if (activeTab === 'speaking') {
                if (speakingSub === 'part1') {
                    const list = await contentBankApi.listSpeakingTopics({
                        search: search.trim() || undefined,
                    })
                    setTopics(list)
                } else {
                    const list = await contentBankApi.listSpeakingCueCards({
                        search: search.trim() || undefined,
                        include_part3: true,
                    })
                    setCueCards(list)
                }
            } else if (activeTab === 'writing') {
                const res = await contentBankApi.listWritingPrompts({
                    task:
                        writingTask === '1'
                            ? 1
                            : writingTask === '2'
                              ? 2
                              : undefined,
                    search: search.trim() || undefined,
                    limit: 50,
                })
                setWritingItems(res.items)
            } else {
                const parsedPart = Number.parseInt(rlPart, 10)
                const res = await contentBankApi.listSectionBundles({
                    skill: rlSkill,
                    part_number: Number.isFinite(parsedPart)
                        ? parsedPart
                        : undefined,
                    difficulty: (rlDifficulty as DifficultyLevel) || undefined,
                    search: search.trim() || undefined,
                    limit: 50,
                })
                setSectionItems(res.items)
            }
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải dữ liệu từ Kho đề.'
            )
        } finally {
            setLoading(false)
        }
    }, [
        isOpen,
        activeTab,
        speakingSub,
        writingTask,
        rlSkill,
        rlPart,
        rlDifficulty,
        search,
    ])

    useEffect(() => {
        void loadCurrentTab()
    }, [loadCurrentTab])

    const handleToggle = (
        id: string,
        current: string[],
        setter: (next: string[]) => void
    ) => {
        setter(
            current.includes(id)
                ? current.filter((x) => x !== id)
                : [...current, id]
        )
    }

    const handleInsertSelected = () => {
        if (activeTab === 'speaking') {
            if (speakingSub === 'part1') {
                const chosen = topics.filter((t) =>
                    selectedTopicNames.includes(t.topic)
                )
                const parts = chosen.map((topic, idx) =>
                    mapSpeakingTopicToPart(topic, idx)
                )
                onInsertParts(SkillArea.SPEAKING, parts)
                setSelectedTopicNames([])
            } else {
                const chosen = cueCards.filter((c) =>
                    selectedCueIds.includes(c.id)
                )
                const parts: TestSectionPartCreatePayload[] = []
                for (const card of chosen) {
                    parts.push(
                        ...mapSpeakingCueCardToParts(
                            card,
                            includePart3,
                            parts.length
                        )
                    )
                }
                onInsertParts(SkillArea.SPEAKING, parts)
                setSelectedCueIds([])
            }
            onClose()
            return
        }

        if (activeTab === 'writing') {
            const chosen = writingItems.filter((w) =>
                selectedWritingIds.includes(w.id)
            )
            const parts = chosen.map((item, idx) =>
                mapWritingItemToPart(item, idx)
            )
            onInsertParts(SkillArea.WRITING, parts)
            setSelectedWritingIds([])
            onClose()
        }
    }

    const handleInsertSectionBundle = async (item: SectionBundleBankItem) => {
        setInsertingId(item.passage_id)
        setError(null)
        try {
            const detail = await contentBankApi.getSectionBundleDetail(
                item.passage_id
            )
            const part = mapSectionBundleToPart(detail, 0)
            const targetSkill =
                detail.skill.toLowerCase() === SkillArea.LISTENING
                    ? SkillArea.LISTENING
                    : SkillArea.READING
            onInsertParts(targetSkill, [part])
            onClose()
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể chèn section bundle từ kho.'
            )
        } finally {
            setInsertingId(null)
        }
    }

    const selectedCount =
        activeTab === 'speaking'
            ? speakingSub === 'part1'
                ? selectedTopicNames.length
                : selectedCueIds.length
            : activeTab === 'writing'
              ? selectedWritingIds.length
              : 0

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Chọn nội dung từ Kho đề IELTS"
            size="xl"
            footer={
                <div className={s.footerBar}>
                    <span className={s.selectedHint}>
                        {activeTab === 'rl'
                            ? 'Bấm "Thêm phần này" trên từng Passage / Part để chèn toàn bộ nhóm câu hỏi.'
                            : `Đã chọn ${selectedCount} mục (các câu hỏi sẽ được liên kết chỉ đọc với kho gốc).`}
                    </span>
                    <div className={s.footerActions}>
                        <ButtonGhost size="sm" onClick={onClose}>
                            Đóng
                        </ButtonGhost>
                        {activeTab !== 'rl' && (
                            <ButtonPrimary
                                size="sm"
                                disabled={selectedCount === 0}
                                onClick={handleInsertSelected}
                            >
                                Thêm vào đề ({selectedCount})
                            </ButtonPrimary>
                        )}
                    </div>
                </div>
            }
        >
            <div className={s.container} data-testid="bank-picker-drawer">
                <div className={s.topControls}>
                    <SegmentedControl
                        items={TAB_ITEMS}
                        value={activeTab}
                        onChange={(val) => {
                            setActiveTab(val as BankTab)
                            setSearch('')
                            setError(null)
                        }}
                        variant="glass"
                        mode={uiMode}
                        size="md"
                        aria-label="Chọn kho kỹ năng"
                    />

                    <input
                        type="search"
                        className={s.searchInput}
                        placeholder="Tìm chủ đề, đề bài, passage..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        aria-label="Tìm trong kho đề"
                    />
                </div>

                {activeTab === 'speaking' && (
                    <div className={s.subTabRow}>
                        <div className={s.pillGroup}>
                            <button
                                type="button"
                                className={s.pill}
                                aria-pressed={speakingSub === 'part1'}
                                onClick={() => setSpeakingSub('part1')}
                            >
                                Part 1 (Chủ đề)
                            </button>
                            <button
                                type="button"
                                className={s.pill}
                                aria-pressed={speakingSub === 'part2'}
                                onClick={() => setSpeakingSub('part2')}
                            >
                                Part 2 (Cue Cards)
                            </button>
                        </div>

                        {speakingSub === 'part2' && (
                            <label className={s.toggleLabel}>
                                <input
                                    type="checkbox"
                                    checked={includePart3}
                                    onChange={(e) =>
                                        setIncludePart3(e.target.checked)
                                    }
                                />
                                <span>Tự động kéo kèm câu hỏi Part 3</span>
                            </label>
                        )}
                    </div>
                )}

                {activeTab === 'writing' && (
                    <div className={s.pillGroup}>
                        {(
                            [
                                { value: 'all', label: 'Tất cả Task' },
                                { value: '1', label: 'Task 1' },
                                { value: '2', label: 'Task 2' },
                            ] as const
                        ).map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                className={s.pill}
                                aria-pressed={writingTask === opt.value}
                                onClick={() => setWritingTask(opt.value)}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                )}

                {activeTab === 'rl' && (
                    <div className={s.filterRow}>
                        <div className={s.pillGroup}>
                            <button
                                type="button"
                                className={s.pill}
                                aria-pressed={rlSkill === SkillArea.READING}
                                onClick={() => {
                                    setRlSkill(SkillArea.READING)
                                    setRlPart('')
                                }}
                            >
                                Reading
                            </button>
                            <button
                                type="button"
                                className={s.pill}
                                aria-pressed={rlSkill === SkillArea.LISTENING}
                                onClick={() => {
                                    setRlSkill(SkillArea.LISTENING)
                                    setRlPart('')
                                }}
                            >
                                Listening
                            </button>
                        </div>

                        <select
                            className={s.select}
                            value={rlPart}
                            onChange={(e) => setRlPart(e.target.value)}
                            aria-label="Chọn part"
                        >
                            <option value="">Tất cả Part/Passage</option>
                            {(rlSkill === SkillArea.READING
                                ? [1, 2, 3]
                                : [1, 2, 3, 4]
                            ).map((n) => (
                                <option key={n} value={String(n)}>
                                    {rlSkill === SkillArea.READING
                                        ? `Passage ${n}`
                                        : `Part ${n}`}
                                </option>
                            ))}
                        </select>

                        <select
                            className={s.select}
                            value={rlDifficulty}
                            onChange={(e) => setRlDifficulty(e.target.value)}
                            aria-label="Chọn độ khó"
                        >
                            <option value="">Mọi độ khó</option>
                            {DIFFICULTY_FILTER_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label} ({opt.band})
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {error && (
                    <div className={s.errorMsg} role="alert">
                        {error}
                    </div>
                )}

                <div className={s.listArea}>
                    {loading ? (
                        <div className={s.statusMsg}>
                            Đang tải dữ liệu từ Kho đề...
                        </div>
                    ) : activeTab === 'speaking' && speakingSub === 'part1' ? (
                        topics.length === 0 ? (
                            <div className={s.statusMsg}>
                                Không tìm thấy chủ đề Speaking Part 1.
                            </div>
                        ) : (
                            topics.map((topic) => {
                                const checked = selectedTopicNames.includes(
                                    topic.topic
                                )
                                return (
                                    <label
                                        key={topic.topic}
                                        className={`${s.itemRow} ${checked ? s.itemRowSelected : ''}`}
                                        data-testid="bank-topic-row"
                                    >
                                        <input
                                            type="checkbox"
                                            className={s.itemCheckbox}
                                            checked={checked}
                                            onChange={() =>
                                                handleToggle(
                                                    topic.topic,
                                                    selectedTopicNames,
                                                    setSelectedTopicNames
                                                )
                                            }
                                        />
                                        <div className={s.itemBody}>
                                            <p className={s.itemTitle}>
                                                {topic.topic}
                                            </p>
                                            <p className={s.itemExcerpt}>
                                                {topic.sample_questions.join(
                                                    ' / '
                                                )}
                                            </p>
                                            <div className={s.metaChips}>
                                                <span
                                                    className={`${s.chip} ${s.chipHighlight}`}
                                                >
                                                    {topic.question_count} câu
                                                    Part 1
                                                </span>
                                            </div>
                                        </div>
                                    </label>
                                )
                            })
                        )
                    ) : activeTab === 'speaking' && speakingSub === 'part2' ? (
                        cueCards.length === 0 ? (
                            <div className={s.statusMsg}>
                                Không tìm thấy Cue Card Part 2.
                            </div>
                        ) : (
                            cueCards.map((card) => {
                                const checked = selectedCueIds.includes(card.id)
                                return (
                                    <label
                                        key={card.id}
                                        className={`${s.itemRow} ${checked ? s.itemRowSelected : ''}`}
                                        data-testid="bank-cue-card-row"
                                    >
                                        <input
                                            type="checkbox"
                                            className={s.itemCheckbox}
                                            checked={checked}
                                            onChange={() =>
                                                handleToggle(
                                                    card.id,
                                                    selectedCueIds,
                                                    setSelectedCueIds
                                                )
                                            }
                                        />
                                        <div className={s.itemBody}>
                                            <p className={s.itemTitle}>
                                                {card.cue_card_title ||
                                                    card.title}
                                            </p>
                                            <p className={s.itemExcerpt}>
                                                {card.question_text.replace(
                                                    /\*\*/g,
                                                    ''
                                                )}
                                            </p>
                                            <div className={s.metaChips}>
                                                <span className={s.chip}>
                                                    {formatFacetLabel(
                                                        card.category
                                                    )}
                                                </span>
                                                <span
                                                    className={`${s.chip} ${s.chipHighlight}`}
                                                >
                                                    +{card.part3_count} câu Part
                                                    3
                                                </span>
                                            </div>
                                        </div>
                                    </label>
                                )
                            })
                        )
                    ) : activeTab === 'writing' ? (
                        writingItems.length === 0 ? (
                            <div className={s.statusMsg}>
                                Không tìm thấy đề Writing phù hợp.
                            </div>
                        ) : (
                            writingItems.map((item) => {
                                const checked = selectedWritingIds.includes(
                                    item.id
                                )
                                const isTask1 =
                                    item.question_type ===
                                    QuestionType.WRITING_TASK_1
                                const diff = getDifficultyBadgeMeta(
                                    item.difficulty_level
                                )
                                return (
                                    <label
                                        key={item.id}
                                        className={`${s.itemRow} ${checked ? s.itemRowSelected : ''}`}
                                        data-testid="bank-writing-row"
                                    >
                                        <input
                                            type="checkbox"
                                            className={s.itemCheckbox}
                                            checked={checked}
                                            onChange={() =>
                                                handleToggle(
                                                    item.id,
                                                    selectedWritingIds,
                                                    setSelectedWritingIds
                                                )
                                            }
                                        />
                                        <div className={s.itemBody}>
                                            <p className={s.itemTitle}>
                                                {item.title}
                                            </p>
                                            <p className={s.itemExcerpt}>
                                                {item.question_text}
                                            </p>
                                            <div className={s.metaChips}>
                                                <span
                                                    className={`${s.chip} ${s.chipHighlight}`}
                                                >
                                                    {isTask1
                                                        ? 'Task 1'
                                                        : 'Task 2'}
                                                </span>
                                                <span className={s.chip}>
                                                    {diff.label}
                                                </span>
                                                {item.has_sample_essay && (
                                                    <span className={s.chip}>
                                                        Có bài mẫu
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </label>
                                )
                            })
                        )
                    ) : sectionItems.length === 0 ? (
                        <div className={s.statusMsg}>
                            Không tìm thấy section bundle phù hợp.
                        </div>
                    ) : (
                        sectionItems.map((item) => {
                            const diff = getDifficultyBadgeMeta(
                                item.difficulty_level,
                                item.target_band_min,
                                item.target_band_max
                            )
                            return (
                                <div
                                    key={item.passage_id}
                                    className={s.itemRow}
                                    data-testid="bank-section-row"
                                >
                                    <div className={s.itemBody}>
                                        <p className={s.itemTitle}>
                                            {item.title}
                                        </p>
                                        <div className={s.metaChips}>
                                            <span
                                                className={`${s.chip} ${s.chipHighlight}`}
                                            >
                                                {formatPartLabel(
                                                    item.skill,
                                                    item.part_number
                                                )}
                                            </span>
                                            <span className={s.chip}>
                                                {diff.fullLabel}
                                            </span>
                                            <span className={s.chip}>
                                                {item.question_count} câu
                                            </span>
                                            {item.question_types
                                                .slice(0, 3)
                                                .map((qt) => (
                                                    <span
                                                        key={qt}
                                                        className={s.chip}
                                                    >
                                                        {formatQuestionTypeChip(
                                                            qt
                                                        )}
                                                    </span>
                                                ))}
                                        </div>
                                    </div>
                                    <div className={s.itemAction}>
                                        <ButtonPrimary
                                            size="sm"
                                            loading={
                                                insertingId === item.passage_id
                                            }
                                            disabled={insertingId !== null}
                                            onClick={() =>
                                                void handleInsertSectionBundle(
                                                    item
                                                )
                                            }
                                        >
                                            Thêm phần này
                                        </ButtonPrimary>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>
            </div>
        </Modal>
    )
}
