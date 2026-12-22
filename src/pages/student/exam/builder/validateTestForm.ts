import { SkillArea } from '@/types/test.types'
import type { TestSectionCreatePayload } from '@/types/test.types'
import type { TestBasicInfo } from './types'

export type ValidationMode = 'draft' | 'publish'

export interface ValidationIssue {
    id: string
    message: string
    targetId: string
    sectionIndex?: number
    partIndex?: number
    groupIndex?: number
    questionIndex?: number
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

            if (!part.passage?.text_content?.trim()) {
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
                !part.passage?.audio_url?.trim()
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
