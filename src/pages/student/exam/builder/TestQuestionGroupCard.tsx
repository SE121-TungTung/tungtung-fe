import { useState } from 'react'
import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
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
import TestQuestionCard from './TestQuestionCard'
import s from '../CreateTestPage.module.css'

interface TestQuestionGroupCardProps {
    sIndex: number
    pIndex: number
    gIndex: number
    group: QuestionGroupCreatePayload
    actions: TestBuilderActions
    skillArea?: SkillArea
    passageTitle?: string
    passageContent?: string
    selectedPassageSnippet?: SelectedPassageSnippet | null
    defaultOpen?: boolean
}

export default function TestQuestionGroupCard({
    sIndex,
    pIndex,
    gIndex,
    group,
    actions,
    skillArea = SkillArea.READING,
    passageTitle = '',
    passageContent = '',
    selectedPassageSnippet = null,
    defaultOpen = false,
}: TestQuestionGroupCardProps) {
    const [batchProgress, setBatchProgress] = useState<string | null>(null)
    const [batchNotice, setBatchNotice] = useState<string | null>(null)

    const isBatchRunning = batchProgress !== null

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
            setBatchProgress(
                `Đang tạo giải thích ${i + 1}/${eligible.length}...`
            )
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
                // Tiếp tục các câu còn lại để giáo viên không bị mất tiến trình
            }
        }

        setBatchProgress(null)
        setBatchNotice(
            `Đã tạo & lưu tạm giải thích cho ${successCount}/${eligible.length} câu hỏi trong nhóm (bấm Lưu thay đổi / Tạo bài thi để lưu vĩnh viễn).`
        )
    }

    return (
        <CollapsibleCard
            level="group"
            title={group.name || `Question Group ${gIndex + 1}`}
            defaultOpen={defaultOpen}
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
                            <span>
                                {batchProgress ?? 'Tạo giải thích AI cả nhóm'}
                            </span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() =>
                            actions.handleRemoveQuestionGroup(
                                sIndex,
                                pIndex,
                                gIndex
                            )
                        }
                        className={s.deleteBtn}
                        title="Xóa question group"
                    >
                        ✕
                    </button>
                </div>
            }
        >
            <div className={s.formGrid}>
                <InputField
                    label="Group Name"
                    type="text"
                    value={group.name}
                    onChange={(e) =>
                        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
                            name: e.target.value,
                        })
                    }
                    placeholder="e.g., Questions 1-5"
                />

                <SelectField
                    label="Loại câu hỏi"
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
                    label="Hướng dẫn group"
                    enableMarkdown={true}
                    multiline={true}
                    value={group.instructions || ''}
                    onChange={(e) =>
                        actions.updateQuestionGroup(sIndex, pIndex, gIndex, {
                            instructions: e.target.value,
                        })
                    }
                    className={`${s.fullWidth}`}
                    placeholder="Group instructions..."
                />
            </div>

            {batchNotice && (
                <div className={s.batchNoticeBanner}>{batchNotice}</div>
            )}

            {/* Questions list */}
            {group.questions.map((q, qIndex) => (
                <TestQuestionCard
                    key={qIndex}
                    sIndex={sIndex}
                    pIndex={pIndex}
                    gIndex={gIndex}
                    qIndex={qIndex}
                    question={q}
                    actions={actions}
                    skillArea={skillArea}
                    passageTitle={passageTitle}
                    passageContent={passageContent}
                    selectedPassageSnippet={selectedPassageSnippet}
                />
            ))}

            <ButtonGhost
                size="sm"
                onClick={() =>
                    actions.handleAddQuestion(sIndex, pIndex, gIndex)
                }
            >
                + Thêm câu hỏi vào group này
            </ButtonGhost>
        </CollapsibleCard>
    )
}
