import { QuestionType, SkillArea } from '@/types/test.types'
import type { TestSectionCreatePayload } from '@/types/test.types'
import type { TestBasicInfo } from './types'

export type ValidationMode = 'draft' | 'publish'

export type ReviewWarningCategory =
    | 'missing_answer'
    | 'missing_visual'
    | 'missing_options'
    | 'low_confidence'
    | 'type_uncertain'

export interface ValidationIssue {
    id: string
    message: string
    targetId: string
    sectionIndex?: number
    partIndex?: number
    groupIndex?: number
    questionIndex?: number
}

export interface ReviewWarning extends ValidationIssue {
    category: ReviewWarningCategory
}

const SUBJECTIVE_TYPES = new Set<QuestionType>([
    QuestionType.WRITING_TASK_1,
    QuestionType.WRITING_TASK_2,
    QuestionType.SPEAKING_PART_1,
    QuestionType.SPEAKING_PART_2,
    QuestionType.SPEAKING_PART_3,
])

const MATCHING_BANK_TYPES = new Set<QuestionType>([
    QuestionType.MATCHING_HEADINGS,
    QuestionType.MATCHING_INFORMATION,
    QuestionType.MATCHING_FEATURES,
])

function hasAnyVisual(
    part: TestSectionCreatePayload['parts'][number],
    group: TestSectionCreatePayload['parts'][number]['question_groups'][number],
    question: TestSectionCreatePayload['parts'][number]['question_groups'][number]['questions'][number]
): boolean {
    return Boolean(
        part.passage?.image_url?.trim() ||
        part.image_url?.trim() ||
        group.image_url?.trim() ||
        question.image_url?.trim()
    )
}

export function collectTestReviewWarnings(
    sections: TestSectionCreatePayload[]
): ReviewWarning[] {
    const warnings: ReviewWarning[] = []

    sections.forEach((section, sIdx) => {
        section.parts.forEach((part, pIdx) => {
            part.question_groups.forEach((group, gIdx) => {
                const gTarget = `section-${sIdx}-part-${pIdx}-group-${gIdx}`
                const grpLabel = group.name || `Group ${gIdx + 1}`

                if (MATCHING_BANK_TYPES.has(group.question_type)) {
                    const bank =
                        group.question_type === QuestionType.MATCHING_HEADINGS
                            ? group.metadata?.headings
                            : group.metadata?.options
                    if (!Array.isArray(bank) || bank.length === 0) {
                        warnings.push({
                            id: `w-s${sIdx}-p${pIdx}-g${gIdx}-bank`,
                            category: 'missing_options',
                            message: `Nhóm "${grpLabel}" chưa có danh sách lựa chọn ghép nối`,
                            targetId: gTarget,
                            sectionIndex: sIdx,
                            partIndex: pIdx,
                            groupIndex: gIdx,
                        })
                    }
                }

                group.questions.forEach((q, qIdx) => {
                    const qLabel = `Câu ${qIdx + 1} (${grpLabel})`
                    const isSubjective = SUBJECTIVE_TYPES.has(q.question_type)
                    const meta = q.extra_metadata?.ai_review_meta

                    if (
                        !isSubjective &&
                        !String(q.correct_answer ?? '').trim()
                    ) {
                        warnings.push({
                            id: `w-s${sIdx}-p${pIdx}-g${gIdx}-q${qIdx}-ans`,
                            category: 'missing_answer',
                            message: `${qLabel} chưa có đáp án đúng`,
                            targetId: gTarget,
                            sectionIndex: sIdx,
                            partIndex: pIdx,
                            groupIndex: gIdx,
                            questionIndex: qIdx,
                        })
                    }

                    if (
                        (q.question_type === QuestionType.WRITING_TASK_1 ||
                            q.question_type ===
                                QuestionType.DIAGRAM_LABELING) &&
                        !hasAnyVisual(part, group, q)
                    ) {
                        warnings.push({
                            id: `w-s${sIdx}-p${pIdx}-g${gIdx}-q${qIdx}-img`,
                            category: 'missing_visual',
                            message: `${qLabel} cần hình ảnh biểu đồ/sơ đồ minh họa`,
                            targetId: gTarget,
                            sectionIndex: sIdx,
                            partIndex: pIdx,
                            groupIndex: gIdx,
                            questionIndex: qIdx,
                        })
                    }

                    if (q.question_type === QuestionType.MULTIPLE_CHOICE) {
                        const validOpts = (q.options ?? []).filter((o) =>
                            Boolean(String(o?.text ?? '').trim())
                        )
                        if (validOpts.length < 2) {
                            warnings.push({
                                id: `w-s${sIdx}-p${pIdx}-g${gIdx}-q${qIdx}-opts`,
                                category: 'missing_options',
                                message: `${qLabel} cần ít nhất 2 phương án lựa chọn`,
                                targetId: gTarget,
                                sectionIndex: sIdx,
                                partIndex: pIdx,
                                groupIndex: gIdx,
                                questionIndex: qIdx,
                            })
                        }
                    }

                    if (!meta?.reviewed) {
                        if (meta?.review_flags?.includes('TYPE_UNCERTAIN')) {
                            warnings.push({
                                id: `w-s${sIdx}-p${pIdx}-g${gIdx}-q${qIdx}-type`,
                                category: 'type_uncertain',
                                message: `${qLabel}: AI chưa chắc chắn loại câu hỏi`,
                                targetId: gTarget,
                                sectionIndex: sIdx,
                                partIndex: pIdx,
                                groupIndex: gIdx,
                                questionIndex: qIdx,
                            })
                        } else if (
                            typeof meta?.confidence === 'number' &&
                            meta.confidence < 0.7
                        ) {
                            warnings.push({
                                id: `w-s${sIdx}-p${pIdx}-g${gIdx}-q${qIdx}-conf`,
                                category: 'low_confidence',
                                message: `${qLabel}: độ tin cậy AI thấp (${Math.round(meta.confidence * 100)}%)`,
                                targetId: gTarget,
                                sectionIndex: sIdx,
                                partIndex: pIdx,
                                groupIndex: gIdx,
                                questionIndex: qIdx,
                            })
                        }
                    }
                })
            })
        })
    })

    return warnings
}

export function collectTestValidationIssues(
    basicInfo: TestBasicInfo,
    sections: TestSectionCreatePayload[],
    mode: ValidationMode = 'publish'
): ValidationIssue[] {
    const issues: ValidationIssue[] = []

    if (!basicInfo.title.trim()) {
        issues.push({
            id: 'basic-title',
            message: 'Vui lòng nhập tiêu đề bài thi',
            targetId: 'basic-info',
        })
    }

    if (mode === 'draft') {
        return issues
    }

    if (sections.length === 0) {
        issues.push({
            id: 'no-sections',
            message: 'Vui lòng thêm ít nhất 1 section',
            targetId: 'sections-root',
        })
        return issues
    }

    sections.forEach((section, sIdx) => {
        const sTarget = `section-${sIdx}`
        if (section.parts.length === 0) {
            issues.push({
                id: `s-${sIdx}-no-parts`,
                message: `Section "${section.name}" chưa có part nào`,
                targetId: sTarget,
                sectionIndex: sIdx,
            })
            return
        }

        section.parts.forEach((part, pIdx) => {
            const pTarget = `section-${sIdx}-part-${pIdx}`

            // Reading requires passage text; Listening transcript & Speaking cues are optional
            if (
                section.skill_area === SkillArea.READING &&
                !part.passage_id &&
                !part.passage?.text_content?.trim()
            ) {
                issues.push({
                    id: `s-${sIdx}-p-${pIdx}-no-passage`,
                    message: `Part "${part.name}" chưa có nội dung passage`,
                    targetId: pTarget,
                    sectionIndex: sIdx,
                    partIndex: pIdx,
                })
            }

            if (
                section.skill_area === SkillArea.LISTENING &&
                !part.passage_id &&
                !part.passage?.audio_url?.trim() &&
                !part.audio_url?.trim()
            ) {
                issues.push({
                    id: `s-${sIdx}-p-${pIdx}-no-audio`,
                    message: `Part "${part.name}" (Listening) chưa có audio URL`,
                    targetId: pTarget,
                    sectionIndex: sIdx,
                    partIndex: pIdx,
                })
            }

            if (part.question_groups.length === 0) {
                issues.push({
                    id: `s-${sIdx}-p-${pIdx}-no-groups`,
                    message: `Part "${part.name}" chưa có question group nào`,
                    targetId: pTarget,
                    sectionIndex: sIdx,
                    partIndex: pIdx,
                })
                return
            }

            part.question_groups.forEach((group, gIdx) => {
                const gTarget = `section-${sIdx}-part-${pIdx}-group-${gIdx}`

                if (group.questions.length === 0) {
                    issues.push({
                        id: `s-${sIdx}-p-${pIdx}-g-${gIdx}-no-questions`,
                        message: `Question group "${group.name}" chưa có câu hỏi nào`,
                        targetId: gTarget,
                        sectionIndex: sIdx,
                        partIndex: pIdx,
                        groupIndex: gIdx,
                    })
                    return
                }

                group.questions.forEach((question, qIdx) => {
                    if (!question.question_text.trim()) {
                        issues.push({
                            id: `s-${sIdx}-p-${pIdx}-g-${gIdx}-q-${qIdx}-no-text`,
                            message: `Có câu hỏi chưa nhập nội dung trong group "${group.name}"`,
                            targetId: gTarget,
                            sectionIndex: sIdx,
                            partIndex: pIdx,
                            groupIndex: gIdx,
                            questionIndex: qIdx,
                        })
                    }

                    const isSubjective = SUBJECTIVE_TYPES.has(
                        question.question_type
                    )
                    if (
                        !isSubjective &&
                        !String(question.correct_answer ?? '').trim()
                    ) {
                        issues.push({
                            id: `s-${sIdx}-p-${pIdx}-g-${gIdx}-q-${qIdx}-no-answer`,
                            message: `Câu ${qIdx + 1} trong "${group.name}" chưa có đáp án đúng`,
                            targetId: gTarget,
                            sectionIndex: sIdx,
                            partIndex: pIdx,
                            groupIndex: gIdx,
                            questionIndex: qIdx,
                        })
                    }

                    if (
                        question.question_type === QuestionType.MULTIPLE_CHOICE
                    ) {
                        const validOpts = (question.options ?? []).filter((o) =>
                            Boolean(String(o?.text ?? '').trim())
                        )
                        if (validOpts.length < 2) {
                            issues.push({
                                id: `s-${sIdx}-p-${pIdx}-g-${gIdx}-q-${qIdx}-no-options`,
                                message: `Câu ${qIdx + 1} (Multiple Choice) trong "${group.name}" cần ít nhất 2 lựa chọn`,
                                targetId: gTarget,
                                sectionIndex: sIdx,
                                partIndex: pIdx,
                                groupIndex: gIdx,
                                questionIndex: qIdx,
                            })
                        }
                    }

                    if (
                        (question.question_type ===
                            QuestionType.WRITING_TASK_1 ||
                            question.question_type ===
                                QuestionType.DIAGRAM_LABELING) &&
                        !hasAnyVisual(part, group, question)
                    ) {
                        issues.push({
                            id: `s-${sIdx}-p-${pIdx}-g-${gIdx}-q-${qIdx}-no-image`,
                            message: `Câu ${qIdx + 1} trong "${group.name}" chưa có hình ảnh minh họa`,
                            targetId: gTarget,
                            sectionIndex: sIdx,
                            partIndex: pIdx,
                            groupIndex: gIdx,
                            questionIndex: qIdx,
                        })
                    }
                })
            })
        })
    })

    return issues
}

export function validateTestForm(
    basicInfo: TestBasicInfo,
    sections: TestSectionCreatePayload[],
    alertFn: (msg: string) => void,
    mode: ValidationMode = 'publish'
): boolean {
    const issues = collectTestValidationIssues(basicInfo, sections, mode)
    if (issues.length > 0) {
        alertFn(issues[0].message)
        return false
    }
    return true
}
