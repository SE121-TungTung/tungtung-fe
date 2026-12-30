import { useEffect, useState } from 'react'
import { Modal } from '@/components/core/Modal'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import {
    fetchActiveStudentExamSessions,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import { contentBankApi } from '@/lib/contentBank'
import { DifficultyLevel, SkillArea } from '@/types/test.types'
import type {
    BankFacetsResponse,
    PracticeGenerateRequest,
    PracticeGenerateResponse,
    ReadingListeningPracticeMode,
    SpeakingPracticeMode,
    WritingPracticeMode,
} from '@/types/contentBank.types'
import {
    DIFFICULTY_FILTER_OPTIONS,
    formatFacetLabel,
    formatQuestionTypeChip,
    SPEAKING_PRACTICE_MODES,
    WRITING_PRACTICE_MODES,
} from './bankLabels'
import s from './CustomPracticeModal.module.css'

interface CustomPracticeModalProps {
    isOpen: boolean
    initialSkill?: SkillArea | null
    uiMode: 'light' | 'dark'
    isStudentRole?: boolean
    onClose: () => void
    onGenerated: (res: PracticeGenerateResponse) => void
    onConflictDetected?: (
        activeSession: ActiveExamSession,
        pendingAction: () => Promise<void>,
        targetTitle: string
    ) => void
}

const SKILL_TABS: SegItem[] = [
    { label: 'Speaking', value: SkillArea.SPEAKING },
    { label: 'Writing', value: SkillArea.WRITING },
    { label: 'Reading', value: SkillArea.READING },
    { label: 'Listening', value: SkillArea.LISTENING },
]

export default function CustomPracticeModal({
    isOpen,
    initialSkill,
    uiMode,
    isStudentRole = true,
    onClose,
    onGenerated,
    onConflictDetected,
}: CustomPracticeModalProps) {
    const [skill, setSkill] = useState<SkillArea>(
        initialSkill &&
            [
                SkillArea.SPEAKING,
                SkillArea.WRITING,
                SkillArea.READING,
                SkillArea.LISTENING,
            ].includes(initialSkill)
            ? initialSkill
            : SkillArea.SPEAKING
    )
    const [facets, setFacets] = useState<BankFacetsResponse | null>(null)
    const [loadingFacets, setLoadingFacets] = useState(false)

    // Speaking options
    const [speakingMode, setSpeakingMode] =
        useState<SpeakingPracticeMode>('only_part_2')
    const [selectedTopic, setSelectedTopic] = useState<string>('')
    const [part2Category, setPart2Category] = useState<string>('')
    const [focusWeakPhonemes, setFocusWeakPhonemes] = useState(false)

    // Writing options
    const [writingMode, setWritingMode] =
        useState<WritingPracticeMode>('task_1')
    const [chartType, setChartType] = useState<string>('')
    const [essayType, setEssayType] = useState<string>('')

    // Reading & Listening options
    const [rlMode, setRlMode] =
        useState<ReadingListeningPracticeMode>('single_part')
    const [partNumber, setPartNumber] = useState<number | null>(null)
    const [selectedQuestionType, setSelectedQuestionType] = useState<string>('')

    // Shared
    const [difficulty, setDifficulty] = useState<DifficultyLevel | null>(null)
    const [unseenOnly, setUnseenOnly] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) return
        if (
            initialSkill &&
            [
                SkillArea.SPEAKING,
                SkillArea.WRITING,
                SkillArea.READING,
                SkillArea.LISTENING,
            ].includes(initialSkill)
        ) {
            setSkill(initialSkill)
        }
        setSpeakingMode('only_part_2')
        setSelectedTopic('')
        setPart2Category('')
        setFocusWeakPhonemes(false)
        setWritingMode('task_1')
        setChartType('')
        setEssayType('')
        setRlMode('single_part')
        setPartNumber(null)
        setSelectedQuestionType('')
        setDifficulty(null)
        setUnseenOnly(true)
        setError(null)
    }, [isOpen, initialSkill])

    useEffect(() => {
        if (!isOpen) return
        let cancelled = false
        setLoadingFacets(true)
        contentBankApi
            .getBankFacets(skill)
            .then((data) => {
                if (!cancelled) setFacets(data)
            })
            .catch(() => {
                if (!cancelled) setFacets(null)
            })
            .finally(() => {
                if (!cancelled) setLoadingFacets(false)
            })
        return () => {
            cancelled = true
        }
    }, [isOpen, skill])

    const handleSubmit = async () => {
        setSubmitting(true)
        setError(null)

        const payload: PracticeGenerateRequest = {
            skill,
            unseen_only: unseenOnly,
            difficulty: difficulty ?? undefined,
        }

        let targetTitle = 'Phiên luyện tập cá nhân'
        if (skill === SkillArea.SPEAKING) {
            payload.mode = speakingMode
            payload.focus_weak_phonemes = focusWeakPhonemes
            if (selectedTopic) payload.topics = [selectedTopic]
            if (part2Category) payload.part2_category = part2Category
            targetTitle = `Speaking (${speakingMode.replace(/_/g, ' ')})`
        } else if (skill === SkillArea.WRITING) {
            payload.mode = writingMode
            if (chartType && writingMode !== 'task_2') {
                payload.chart_type = chartType
            }
            if (essayType && writingMode !== 'task_1') {
                payload.essay_type = essayType
            }
            targetTitle = `Writing (${writingMode.replace(/_/g, ' ')})`
        } else {
            payload.mode = rlMode
            if (rlMode === 'single_part') {
                if (partNumber) payload.part_number = partNumber
                if (selectedQuestionType) {
                    payload.question_types = [selectedQuestionType]
                }
            }
            targetTitle =
                skill === SkillArea.READING
                    ? 'Luyện Reading ngẫu nhiên'
                    : 'Luyện Listening ngẫu nhiên'
        }

        const runGenerate = async () => {
            const res = await contentBankApi.generatePractice(payload)
            onGenerated(res)
        }

        try {
            if (isStudentRole && onConflictDetected) {
                const active = await fetchActiveStudentExamSessions().catch(
                    () => []
                )
                if (active.length > 0) {
                    onClose()
                    onConflictDetected(active[0], runGenerate, targetTitle)
                    return
                }
            }
            await runGenerate()
            onClose()
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo đề luyện tập. Vui lòng thử nới lỏng bộ lọc.'
            )
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Tạo đề luyện tập ngẫu nhiên"
            size="lg"
            footer={
                <div className={s.footerRow}>
                    <ButtonGhost
                        size="sm"
                        disabled={submitting}
                        onClick={onClose}
                    >
                        Hủy
                    </ButtonGhost>
                    <ButtonPrimary
                        size="sm"
                        loading={submitting}
                        disabled={submitting}
                        onClick={() => void handleSubmit()}
                    >
                        Tạo đề &amp; Bắt đầu
                    </ButtonPrimary>
                </div>
            }
        >
            <div className={s.body} data-testid="custom-practice-modal">
                <div className={s.section}>
                    <span className={s.label}>Chọn kỹ năng</span>
                    <SegmentedControl
                        items={SKILL_TABS}
                        value={skill}
                        onChange={(val) => {
                            setSkill(val as SkillArea)
                            setSelectedTopic('')
                            setPart2Category('')
                            setChartType('')
                            setEssayType('')
                            setPartNumber(null)
                            setSelectedQuestionType('')
                            setError(null)
                        }}
                        variant="glass"
                        mode={uiMode}
                        size="md"
                        aria-label="Chọn kỹ năng tạo đề"
                    />
                </div>

                {skill === SkillArea.SPEAKING && (
                    <>
                        <div className={s.section}>
                            <span className={s.label}>Cấu trúc phần thi</span>
                            <div className={s.modeGrid}>
                                {SPEAKING_PRACTICE_MODES.map((m) => (
                                    <button
                                        key={m.value}
                                        type="button"
                                        className={s.modeCard}
                                        aria-pressed={speakingMode === m.value}
                                        onClick={() => setSpeakingMode(m.value)}
                                    >
                                        <span className={s.modeCardTitle}>
                                            {m.label}
                                        </span>
                                        <span className={s.modeCardDesc}>
                                            {m.description}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className={s.gridTwo}>
                            {(speakingMode === 'only_part_1' ||
                                speakingMode === 'part_1_2' ||
                                speakingMode === 'full_1_2_3') && (
                                <div className={s.section}>
                                    <label
                                        className={s.label}
                                        htmlFor="cp-speaking-topic"
                                    >
                                        Chủ đề Part 1 (tùy chọn)
                                    </label>
                                    <select
                                        id="cp-speaking-topic"
                                        className={s.select}
                                        value={selectedTopic}
                                        disabled={loadingFacets}
                                        onChange={(e) =>
                                            setSelectedTopic(e.target.value)
                                        }
                                    >
                                        <option value="">
                                            Ngẫu nhiên từ kho
                                        </option>
                                        {(facets?.topics ?? []).map((t) => (
                                            <option
                                                key={t.value}
                                                value={t.value}
                                            >
                                                {t.value} ({t.count})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {speakingMode !== 'only_part_1' && (
                                <div className={s.section}>
                                    <label
                                        className={s.label}
                                        htmlFor="cp-speaking-cat"
                                    >
                                        Nhóm Cue Card Part 2 (tùy chọn)
                                    </label>
                                    <select
                                        id="cp-speaking-cat"
                                        className={s.select}
                                        value={part2Category}
                                        disabled={loadingFacets}
                                        onChange={(e) =>
                                            setPart2Category(e.target.value)
                                        }
                                    >
                                        <option value="">
                                            Ngẫu nhiên mọi nhóm
                                        </option>
                                        {(facets?.categories ?? []).map((c) => (
                                            <option
                                                key={c.value}
                                                value={c.value}
                                            >
                                                {formatFacetLabel(c.value)} (
                                                {c.count})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {skill === SkillArea.WRITING && (
                    <>
                        <div className={s.section}>
                            <span className={s.label}>Chế độ Writing</span>
                            <div className={s.modeGrid}>
                                {WRITING_PRACTICE_MODES.map((m) => (
                                    <button
                                        key={m.value}
                                        type="button"
                                        className={s.modeCard}
                                        aria-pressed={writingMode === m.value}
                                        onClick={() => setWritingMode(m.value)}
                                    >
                                        <span className={s.modeCardTitle}>
                                            {m.label}
                                        </span>
                                        <span className={s.modeCardDesc}>
                                            {m.description}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className={s.gridTwo}>
                            {writingMode !== 'task_2' && (
                                <div className={s.section}>
                                    <label
                                        className={s.label}
                                        htmlFor="cp-chart-type"
                                    >
                                        Loại biểu đồ Task 1
                                    </label>
                                    <select
                                        id="cp-chart-type"
                                        className={s.select}
                                        value={chartType}
                                        disabled={loadingFacets}
                                        onChange={(e) =>
                                            setChartType(e.target.value)
                                        }
                                    >
                                        <option value="">Ngẫu nhiên</option>
                                        {(facets?.chart_types ?? []).map(
                                            (c) => (
                                                <option
                                                    key={c.value}
                                                    value={c.value}
                                                >
                                                    {formatFacetLabel(c.value)}{' '}
                                                    ({c.count})
                                                </option>
                                            )
                                        )}
                                    </select>
                                </div>
                            )}

                            {writingMode !== 'task_1' && (
                                <div className={s.section}>
                                    <label
                                        className={s.label}
                                        htmlFor="cp-essay-type"
                                    >
                                        Dạng bài luận Task 2
                                    </label>
                                    <select
                                        id="cp-essay-type"
                                        className={s.select}
                                        value={essayType}
                                        disabled={loadingFacets}
                                        onChange={(e) =>
                                            setEssayType(e.target.value)
                                        }
                                    >
                                        <option value="">Ngẫu nhiên</option>
                                        {(facets?.essay_types ?? []).map(
                                            (c) => (
                                                <option
                                                    key={c.value}
                                                    value={c.value}
                                                >
                                                    {formatFacetLabel(c.value)}{' '}
                                                    ({c.count})
                                                </option>
                                            )
                                        )}
                                    </select>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {(skill === SkillArea.READING ||
                    skill === SkillArea.LISTENING) && (
                    <>
                        <div className={s.section}>
                            <span className={s.label}>Chế độ làm bài</span>
                            <div className={s.modeGrid}>
                                <button
                                    type="button"
                                    className={s.modeCard}
                                    aria-pressed={rlMode === 'single_part'}
                                    onClick={() => setRlMode('single_part')}
                                >
                                    <span className={s.modeCardTitle}>
                                        1 Bài lẻ (Section)
                                    </span>
                                    <span className={s.modeCardDesc}>
                                        Luyện nhanh 1 Passage hoặc 1 Recording
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    className={s.modeCard}
                                    aria-pressed={rlMode === 'full_mock'}
                                    onClick={() => setRlMode('full_mock')}
                                >
                                    <span className={s.modeCardTitle}>
                                        Full Mock Test
                                    </span>
                                    <span className={s.modeCardDesc}>
                                        {skill === SkillArea.READING
                                            ? 'Ghép ngẫu nhiên 3 Passages (60 phút)'
                                            : 'Ghép ngẫu nhiên 4 Parts (30–40 phút)'}
                                    </span>
                                </button>
                            </div>
                        </div>

                        {rlMode === 'single_part' && (
                            <div className={s.gridTwo}>
                                <div className={s.section}>
                                    <span className={s.label}>
                                        Chọn{' '}
                                        {skill === SkillArea.READING
                                            ? 'Passage'
                                            : 'Part'}
                                    </span>
                                    <div className={s.pillRow}>
                                        <button
                                            type="button"
                                            className={s.pill}
                                            aria-pressed={partNumber === null}
                                            onClick={() => setPartNumber(null)}
                                        >
                                            Ngẫu nhiên
                                        </button>
                                        {(skill === SkillArea.READING
                                            ? [1, 2, 3]
                                            : [1, 2, 3, 4]
                                        ).map((num) => (
                                            <button
                                                key={num}
                                                type="button"
                                                className={s.pill}
                                                aria-pressed={
                                                    partNumber === num
                                                }
                                                onClick={() =>
                                                    setPartNumber(num)
                                                }
                                            >
                                                {skill === SkillArea.READING
                                                    ? `P${num}`
                                                    : `Part ${num}`}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className={s.section}>
                                    <label
                                        className={s.label}
                                        htmlFor="cp-qtype"
                                    >
                                        Dạng câu hỏi ưu tiên
                                    </label>
                                    <select
                                        id="cp-qtype"
                                        className={s.select}
                                        value={selectedQuestionType}
                                        disabled={loadingFacets}
                                        onChange={(e) =>
                                            setSelectedQuestionType(
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="">Tất cả dạng</option>
                                        {(facets?.question_types ?? []).map(
                                            (qt) => (
                                                <option
                                                    key={qt.value}
                                                    value={qt.value}
                                                >
                                                    {formatQuestionTypeChip(
                                                        qt.value
                                                    )}{' '}
                                                    ({qt.count})
                                                </option>
                                            )
                                        )}
                                    </select>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* Difficulty */}
                <div className={s.section}>
                    <span className={s.label}>Mức độ khó mục tiêu</span>
                    <div className={s.pillRow}>
                        <button
                            type="button"
                            className={s.pill}
                            aria-pressed={difficulty === null}
                            onClick={() => setDifficulty(null)}
                        >
                            Mọi mức
                        </button>
                        {DIFFICULTY_FILTER_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                className={s.pill}
                                aria-pressed={difficulty === opt.value}
                                onClick={() => setDifficulty(opt.value)}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Smart checkboxes */}
                <div className={s.checkboxList}>
                    <label className={s.checkboxRow}>
                        <input
                            type="checkbox"
                            checked={unseenOnly}
                            onChange={(e) => setUnseenOnly(e.target.checked)}
                        />
                        <span>Ưu tiên câu hỏi / bài thi chưa từng làm</span>
                    </label>
                    {skill === SkillArea.SPEAKING && (
                        <label className={s.checkboxRow}>
                            <input
                                type="checkbox"
                                checked={focusWeakPhonemes}
                                onChange={(e) =>
                                    setFocusWeakPhonemes(e.target.checked)
                                }
                            />
                            <span>
                                Tập trung âm vị phát âm yếu (liên kết dữ liệu
                                Pronunciation)
                            </span>
                        </label>
                    )}
                </div>

                {error && (
                    <div className={s.errorBanner} role="alert">
                        {error}
                    </div>
                )}
            </div>
        </Modal>
    )
}
