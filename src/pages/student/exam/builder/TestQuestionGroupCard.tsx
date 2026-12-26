import { useState } from 'react'
import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'
import { testApi, type AiAnswerSuggestion } from '@/lib/test'
import {
    DifficultyLevel,
    QuestionType,
    SkillArea,
    type QuestionGroupCreatePayload,
} from '@/types/test.types'
import { getGroupCopy, getQuestionTypesForSkill } from './builderPresets'
import { type SelectedPassageSnippet, type TestBuilderActions } from './types'
import {
    IconArrowDown,
    IconArrowUp,
    IconDuplicate,
    IconPlus,
    IconSparkles,
    IconTrash,
} from './BuilderIcons'
import type { KeyTextOption } from './builderSerializers'
import CompletionTemplateEditor from './editors/CompletionTemplateEditor'
import GroupOptionsBankEditor from './editors/GroupOptionsBankEditor'
import TestQuestionCard from './TestQuestionCard'
import ed from './editors/BuilderEditors.module.css'
import s from '../CreateTestPage.module.css'

interface TestQuestionGroupCardProps {
    sIndex: number
    pIndex: number
    gIndex: number
    totalGroups: number
    group: QuestionGroupCreatePayload
    actions: TestBuilderActions
    skillArea?: SkillArea
    passageTitle?: string
    passageContent?: string
    partImageUrl?: string | null
    selectedPassageSnippet?: SelectedPassageSnippet | null
    mode?: 'light' | 'dark'
    isOpen: boolean
    onToggle: () => void
    hasError?: boolean
}

const BULK_PASTE_TYPES = new Set<QuestionType>([
    QuestionType.TRUE_FALSE_NOT_GIVEN,
    QuestionType.YES_NO_NOT_GIVEN,
    QuestionType.MATCHING_HEADINGS,
    QuestionType.MATCHING_INFORMATION,
    QuestionType.MATCHING_FEATURES,
    QuestionType.SENTENCE_COMPLETION,
    QuestionType.SHORT_ANSWER,
    QuestionType.SPEAKING_PART_1,
    QuestionType.SPEAKING_PART_3,
])

export default function TestQuestionGroupCard({
    sIndex,
    pIndex,
    gIndex,
    totalGroups,
    group,
    actions,
    skillArea = SkillArea.READING,
    passageTitle = '',
    passageContent = '',
    partImageUrl = null,
    selectedPassageSnippet = null,
    mode = 'light',
    isOpen,
    onToggle,
    hasError = false,
}: TestQuestionGroupCardProps) {
    const { confirm } = useDialog()
    const [batchProgress, setBatchProgress] = useState<string | null>(null)
    const [batchNotice, setBatchNotice] = useState<string | null>(null)
    const [bulkOpen, setBulkOpen] = useState(false)
    const [bulkText, setBulkText] = useState('')
    const [showCompletionCards, setShowCompletionCards] = useState(false)
    const [suggestingAnswers, setSuggestingAnswers] = useState(false)
    const [answerSuggestions, setAnswerSuggestions] = useState<
        Record<string, AiAnswerSuggestion>
    >({})

    const isBatchRunning = batchProgress !== null || suggestingAnswers
    const isSubjectiveGroup =
        group.question_type === QuestionType.WRITING_TASK_1 ||
        group.question_type === QuestionType.WRITING_TASK_2 ||
        group.question_type === QuestionType.SPEAKING_PART_1 ||
        group.question_type === QuestionType.SPEAKING_PART_2 ||
        group.question_type === QuestionType.SPEAKING_PART_3
    const groupId = `section-${sIndex}-part-${pIndex}-group-${gIndex}`
    const qType = group.question_type
    const groupCopy = getGroupCopy(qType)
    const questionTypeOptions = getQuestionTypesForSkill(skillArea, qType)

    const isCompletionTemplate =
        qType === QuestionType.NOTE_COMPLETION ||
        qType === QuestionType.SUMMARY_COMPLETION
    const isMcq = qType === QuestionType.MULTIPLE_CHOICE
    const isHeadings = qType === QuestionType.MATCHING_HEADINGS
    const isDiagram = qType === QuestionType.DIAGRAM_LABELING

    const groupOptions: KeyTextOption[] = (() => {
        const raw = isHeadings
            ? group.metadata?.headings
            : group.metadata?.options
        return Array.isArray(raw) ? raw : []
    })()

    const usedAnswers = group.questions
        .map((q) => (q.correct_answer || '').trim())
        .filter(Boolean)

    const handleGroupTypeChange = (nextType: QuestionType) => {
        const syncedQuestions = group.questions.map((q) => ({
            ...q,
            question_type: nextType,
        }))
        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
            question_type: nextType,
            questions: syncedQuestions,
        })
    }

    const handleBulkImportLines = () => {
        const lines = bulkText
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
        if (lines.length === 0) return

        const baseCount = group.questions.length
        const newQuestions = lines.map((line, i) => ({
            id: `bulk-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Câu ${baseCount + i + 1}`,
            question_text: line.replace(/^\d+\s*[.)]\s*/, ''),
            question_type: group.question_type,
            skill_area: skillArea,
            difficulty_level: DifficultyLevel.MEDIUM,
            points: 1,
        }))

        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
            questions: [...group.questions, ...newQuestions],
        })
        setBulkText('')
        setBulkOpen(false)
    }

    const handleSuggestGroupAnswers = async () => {
        if (suggestingAnswers || group.questions.length === 0) return
        setSuggestingAnswers(true)
        setBatchNotice(null)
        try {
            const suggestions = await testApi.suggestAnswers({
                passage_title: passageTitle || null,
                passage_content: passageContent || null,
                group_instructions: group.instructions || null,
                group_options: groupOptions.length > 0 ? groupOptions : null,
                questions: group.questions.map((q, idx) => ({
                    question_id: q.id || String(idx),
                    question_type: q.question_type || group.question_type,
                    question_text: q.question_text || '',
                    options: q.options ?? null,
                })),
            })
            const map: Record<string, AiAnswerSuggestion> = {}
            suggestions.forEach((sg) => {
                if (sg.correct_answer) map[sg.question_id] = sg
            })
            setAnswerSuggestions(map)
            const highConfCount = suggestions.filter(
                (sg) => sg.confidence >= 0.8 && sg.correct_answer
            ).length
            setBatchNotice(
                `AI đã gợi ý ${Object.keys(map).length}/${group.questions.length} đáp án (${highConfCount} câu độ tin cậy ≥ 80%). Hãy rà soát trước khi áp dụng.`
            )
        } catch (err) {
            setBatchNotice(
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo gợi ý đáp án bằng AI lúc này.'
            )
        } finally {
            setSuggestingAnswers(false)
        }
    }

    const handleApplyHighConfidenceAnswers = async () => {
        const eligible = group.questions.filter((q, idx) => {
            const sg = answerSuggestions[q.id || String(idx)]
            return sg && sg.confidence >= 0.8 && sg.correct_answer
        })
        if (eligible.length === 0) return

        const willOverwrite = eligible.some((q) =>
            Boolean(q.correct_answer?.trim())
        )
        if (willOverwrite) {
            const ok = await confirm(
                'Một số câu hỏi đã có đáp án. Bạn có muốn ghi đè bằng gợi ý AI (độ tin cậy ≥ 80%)?'
            )
            if (!ok) return
        }

        const nextQuestions = group.questions.map((q, idx) => {
            const qKey = q.id || String(idx)
            const sg = answerSuggestions[qKey]
            if (!sg || sg.confidence < 0.8 || !sg.correct_answer) return q

            let nextOpts = q.options
            if (
                q.question_type === QuestionType.MULTIPLE_CHOICE &&
                Array.isArray(q.options)
            ) {
                const chosen = new Set(
                    sg.correct_answer
                        .split(/[,\s/]+/)
                        .map((x) => x.trim().toUpperCase())
                        .filter(Boolean)
                )
                nextOpts = q.options.map((o) => ({
                    ...o,
                    is_correct: chosen.has(o.key.toUpperCase()),
                }))
            }
            return {
                ...q,
                correct_answer: sg.correct_answer,
                options: nextOpts,
            }
        })

        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
            questions: nextQuestions,
        })
        setAnswerSuggestions({})
        setBatchNotice(
            `Đã áp dụng ${eligible.length} đáp án AI có độ tin cậy ≥ 80%.`
        )
    }

    const handleBatchGenerate = async () => {
        if (isBatchRunning || group.questions.length === 0) return

        const eligible = group.questions
            .map((q, qIndex) => ({ q, qIndex }))
            .filter(({ q }) => Boolean(q.question_text?.trim()))

        if (eligible.length === 0) {
            setBatchNotice(
                'Vui lòng nhập nội dung câu hỏi trước khi tạo giải thích AI.'
            )
            return
        }

        setBatchNotice(null)
        let successCount = 0

        for (let i = 0; i < eligible.length; i += 1) {
            const { q, qIndex } = eligible[i]
            setBatchProgress(`AI ${i + 1}/${eligible.length}...`)
            try {
                const currentStruct = q.extra_metadata?.structured_explanation
                const generated = await testApi.generateQuestionExplanation({
                    question_text: q.question_text,
                    question_type: q.question_type || group.question_type,
                    skill_area: q.skill_area || skillArea,
                    options: q.options ?? null,
                    correct_answer: q.correct_answer ?? null,
                    passage_title: passageTitle || null,
                    passage_content: passageContent || null,
                    evidence_quote: currentStruct?.evidence_quote ?? null,
                    evidence_location: currentStruct?.evidence_location ?? null,
                    explanation: q.explanation ?? null,
                })
                actions.updateQuestion(sIndex, pIndex, gIndex, qIndex, {
                    explanation: generated.why_correct,
                    extra_metadata: {
                        ...(q.extra_metadata ?? {}),
                        structured_explanation: generated,
                    },
                })
                successCount += 1
            } catch {
                // Tiếp tục các câu còn lại để giáo viên không mất tiến trình
            }
        }

        setBatchProgress(null)
        setBatchNotice(
            `Đã tạo & lưu tạm giải thích cho ${successCount}/${eligible.length} câu hỏi trong nhóm (bấm Lưu thay đổi / Tạo bài thi để lưu vĩnh viễn).`
        )
    }

    const handleDelete = async () => {
        const ok = await confirm(
            `Bạn có chắc muốn xóa nhóm "${group.name || `Nhóm ${gIndex + 1}`}" cùng ${group.questions.length} câu hỏi?`
        )
        if (ok) actions.handleRemoveQuestionGroup(sIndex, pIndex, gIndex)
    }

    return (
        <CollapsibleCard
            id={groupId}
            level="group"
            title={group.name || `Nhóm câu hỏi ${gIndex + 1}`}
            badge={
                <span className={s.countBadge}>
                    {group.questions.length} câu
                </span>
            }
            isOpen={isOpen}
            onToggle={onToggle}
            hasError={hasError}
            actions={
                <div className={s.groupHeaderActions}>
                    {group.questions.length > 0 && !isSubjectiveGroup && (
                        <button
                            type="button"
                            onClick={() => void handleSuggestGroupAnswers()}
                            disabled={isBatchRunning}
                            className={s.batchAiBtn}
                            title="AI suy luận đáp án đúng từ bài đọc/ngữ cảnh cho cả nhóm"
                        >
                            <IconSparkles size={13} />
                            <span>
                                {suggestingAnswers
                                    ? 'Đang suy luận...'
                                    : 'AI gợi ý đáp án'}
                            </span>
                        </button>
                    )}
                    {group.questions.length > 0 && (
                        <button
                            type="button"
                            onClick={() => void handleBatchGenerate()}
                            disabled={isBatchRunning}
                            className={s.batchAiBtn}
                            title="Tạo giải thích và trích dẫn bài đọc bằng AI cho toàn bộ câu trong nhóm này"
                        >
                            <IconSparkles size={13} />
                            <span>
                                {batchProgress ?? 'Tạo giải thích AI cả nhóm'}
                            </span>
                        </button>
                    )}
                    {actions.handleMoveQuestionGroup && (
                        <>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={gIndex === 0}
                                onClick={() =>
                                    actions.handleMoveQuestionGroup?.(
                                        sIndex,
                                        pIndex,
                                        gIndex,
                                        'up'
                                    )
                                }
                                title="Di chuyển lên"
                                aria-label="Di chuyển nhóm câu hỏi lên"
                            >
                                <IconArrowUp size={14} />
                            </button>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={gIndex === totalGroups - 1}
                                onClick={() =>
                                    actions.handleMoveQuestionGroup?.(
                                        sIndex,
                                        pIndex,
                                        gIndex,
                                        'down'
                                    )
                                }
                                title="Di chuyển xuống"
                                aria-label="Di chuyển nhóm câu hỏi xuống"
                            >
                                <IconArrowDown size={14} />
                            </button>
                        </>
                    )}
                    {actions.handleDuplicateQuestionGroup && (
                        <button
                            type="button"
                            className={s.iconActionBtn}
                            onClick={() =>
                                actions.handleDuplicateQuestionGroup?.(
                                    sIndex,
                                    pIndex,
                                    gIndex
                                )
                            }
                            title="Nhân bản nhóm câu hỏi"
                            aria-label="Nhân bản nhóm câu hỏi"
                        >
                            <IconDuplicate size={13} />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => void handleDelete()}
                        className={s.deleteBtn}
                        title="Xóa nhóm câu hỏi"
                        aria-label="Xóa nhóm câu hỏi"
                    >
                        <IconTrash size={14} />
                    </button>
                </div>
            }
        >
            <div className={s.formGrid}>
                <InputField
                    label="Tên nhóm câu hỏi"
                    type="text"
                    mode={mode}
                    value={group.name}
                    onChange={(e) =>
                        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
                            name: e.target.value,
                        })
                    }
                    placeholder={groupCopy.namePlaceholder}
                />

                <SelectField
                    label="Dạng câu hỏi"
                    mode={mode}
                    value={group.question_type}
                    onChange={(e) =>
                        handleGroupTypeChange(e.target.value as QuestionType)
                    }
                    options={questionTypeOptions}
                />

                {isMcq && (
                    <div className={s.fullWidth}>
                        <label className={ed.inlineToggle}>
                            <input
                                type="checkbox"
                                checked={Boolean(
                                    group.metadata?.allow_multiple
                                )}
                                onChange={(e) =>
                                    actions.updateQuestionGroup(
                                        sIndex,
                                        pIndex,
                                        gIndex,
                                        {
                                            metadata: {
                                                ...(group.metadata ?? {}),
                                                allow_multiple:
                                                    e.target.checked,
                                            },
                                        }
                                    )
                                }
                            />
                            <span>
                                Cho phép chọn nhiều đáp án (VD: Choose TWO
                                letters)
                            </span>
                        </label>
                    </div>
                )}

                <InputField
                    label="Hướng dẫn làm bài cho nhóm"
                    enableMarkdown={true}
                    multiline={true}
                    mode={mode}
                    value={group.instructions || ''}
                    onChange={(e) =>
                        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
                            instructions: e.target.value,
                        })
                    }
                    className={s.fullWidth}
                    placeholder={groupCopy.instructionsPlaceholder}
                />
            </div>

            {batchNotice && (
                <div className={s.batchNoticeBanner}>{batchNotice}</div>
            )}

            {Object.values(answerSuggestions).some(
                (sg) => sg.confidence >= 0.8 && sg.correct_answer
            ) && (
                <div className={ed.aiSuggestBox}>
                    <div className={ed.aiSuggestTop}>
                        <span>
                            Có{' '}
                            <strong>
                                {
                                    Object.values(answerSuggestions).filter(
                                        (sg) =>
                                            sg.confidence >= 0.8 &&
                                            sg.correct_answer
                                    ).length
                                }
                            </strong>{' '}
                            gợi ý đáp án AI đạt độ tin cậy ≥ 80%.
                        </span>
                        <div className={ed.toolRow}>
                            <button
                                type="button"
                                className={ed.chipActionBtn}
                                onClick={() =>
                                    void handleApplyHighConfidenceAnswers()
                                }
                            >
                                Áp dụng tất cả ≥ 80%
                            </button>
                            <button
                                type="button"
                                className={ed.chipActionBtn}
                                onClick={() => setAnswerSuggestions({})}
                            >
                                Bỏ qua tất cả
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Specialized Group Editors */}
            {isCompletionTemplate && (
                <CompletionTemplateEditor
                    group={group}
                    skillArea={skillArea}
                    onUpdateGroup={(patch) =>
                        actions.updateQuestionGroup(
                            sIndex,
                            pIndex,
                            gIndex,
                            patch
                        )
                    }
                />
            )}

            <GroupOptionsBankEditor
                group={group}
                passageContent={passageContent}
                partImageUrl={partImageUrl}
                onUpdateGroup={(patch) =>
                    actions.updateQuestionGroup(sIndex, pIndex, gIndex, patch)
                }
            />

            {/* Bulk Paste Helper for rapid question creation */}
            {BULK_PASTE_TYPES.has(qType) && (
                <div style={{ marginTop: 8 }}>
                    <button
                        type="button"
                        className={ed.chipActionBtn}
                        onClick={() => setBulkOpen((prev) => !prev)}
                    >
                        <IconPlus size={13} />
                        <span>
                            {bulkOpen
                                ? 'Đóng dán nhanh nhiều câu'
                                : 'Dán nhanh nhiều câu (1 dòng = 1 câu)'}
                        </span>
                    </button>

                    {bulkOpen && (
                        <div className={ed.bulkPasteBox}>
                            <textarea
                                className={ed.noteTextarea}
                                value={bulkText}
                                onChange={(e) => setBulkText(e.target.value)}
                                placeholder={
                                    'Dán danh sách câu hỏi, mỗi dòng 1 câu:\n1. The research began in 1998.\n2. Most participants agreed with the policy.'
                                }
                            />
                            <div className={ed.toolRow}>
                                <button
                                    type="button"
                                    className={ed.chipActionBtn}
                                    disabled={!bulkText.trim()}
                                    onClick={handleBulkImportLines}
                                >
                                    <IconPlus size={13} />
                                    <span>Tạo câu hỏi từ danh sách</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Questions list */}
            {isCompletionTemplate && group.questions.length > 0 && (
                <div style={{ marginTop: 10 }}>
                    <button
                        type="button"
                        className={ed.chipActionBtn}
                        onClick={() => setShowCompletionCards((prev) => !prev)}
                    >
                        <span>
                            {showCompletionCards
                                ? 'Ẩn khung giải thích & dẫn chứng từng câu'
                                : `Mở khung giải thích & dẫn chứng từng câu (${group.questions.length})`}
                        </span>
                    </button>
                </div>
            )}

            {(!isCompletionTemplate || showCompletionCards) &&
                group.questions.map((q, qIndex) => (
                    <TestQuestionCard
                        key={q.id ?? qIndex}
                        sIndex={sIndex}
                        pIndex={pIndex}
                        gIndex={gIndex}
                        qIndex={qIndex}
                        totalQuestions={group.questions.length}
                        question={q}
                        actions={actions}
                        skillArea={skillArea}
                        passageTitle={passageTitle}
                        passageContent={passageContent}
                        partImageUrl={partImageUrl}
                        selectedPassageSnippet={selectedPassageSnippet}
                        mode={mode}
                        groupOptions={groupOptions}
                        allowMultiple={Boolean(group.metadata?.allow_multiple)}
                        diagramWordBank={
                            isDiagram &&
                            Boolean(group.metadata?.diagram_word_bank)
                        }
                        usedAnswers={usedAnswers}
                        suggestedAnswer={
                            answerSuggestions[q.id || String(qIndex)] ?? null
                        }
                        onDismissSuggestion={() =>
                            setAnswerSuggestions((prev) => {
                                const next = { ...prev }
                                delete next[q.id || String(qIndex)]
                                return next
                            })
                        }
                    />
                ))}

            {!isCompletionTemplate && (
                <ButtonGhost
                    size="sm"
                    className={s.addBlockBtn}
                    leftIcon={<IconPlus size={14} />}
                    onClick={() =>
                        actions.handleAddQuestion(sIndex, pIndex, gIndex)
                    }
                >
                    Thêm câu hỏi vào nhóm này
                </ButtonGhost>
            )}
        </CollapsibleCard>
    )
}
