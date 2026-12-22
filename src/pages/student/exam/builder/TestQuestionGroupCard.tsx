import { useState } from 'react'
import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'
import { testApi } from '@/lib/test'
import {
    QuestionType,
    SkillArea,
    type QuestionGroupCreatePayload,
} from '@/types/test.types'
import {
    getQuestionTypeLabel,
    type SelectedPassageSnippet,
    type TestBuilderActions,
} from './types'
import {
    IconArrowDown,
    IconArrowUp,
    IconDuplicate,
    IconPlus,
    IconSparkles,
    IconTrash,
} from './BuilderIcons'
import TestQuestionCard from './TestQuestionCard'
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
    selectedPassageSnippet?: SelectedPassageSnippet | null
    mode?: 'light' | 'dark'
    isOpen: boolean
    onToggle: () => void
    hasError?: boolean
}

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
    selectedPassageSnippet = null,
    mode = 'light',
    isOpen,
    onToggle,
    hasError = false,
}: TestQuestionGroupCardProps) {
    const { confirm } = useDialog()
    const [batchProgress, setBatchProgress] = useState<string | null>(null)
    const [batchNotice, setBatchNotice] = useState<string | null>(null)

    const isBatchRunning = batchProgress !== null
    const groupId = `section-${sIndex}-part-${pIndex}-group-${gIndex}`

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
                    placeholder="VD: Questions 1-5"
                />

                <SelectField
                    label="Dạng câu hỏi"
                    mode={mode}
                    value={group.question_type}
                    onChange={(e) =>
                        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
                            question_type: e.target.value as QuestionType,
                        })
                    }
                    options={Object.values(QuestionType).map((type) => ({
                        label: getQuestionTypeLabel(type),
                        value: type,
                    }))}
                />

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
                    placeholder="VD: Choose NO MORE THAN TWO WORDS from the passage..."
                />
            </div>

            {batchNotice && (
                <div className={s.batchNoticeBanner}>{batchNotice}</div>
            )}

            {/* Questions list */}
            {group.questions.map((q, qIndex) => (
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
                    selectedPassageSnippet={selectedSnippet}
                    mode={mode}
                />
            ))}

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
        </CollapsibleCard>
    )
}
