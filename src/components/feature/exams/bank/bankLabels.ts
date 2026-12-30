import { getQuestionTypeLabel } from '@/lib/test'
import { DifficultyLevel, QuestionType, SkillArea } from '@/types/test.types'
import type {
    SpeakingPracticeMode,
    WritingPracticeMode,
} from '@/types/contentBank.types'

export const DIFFICULTY_FILTER_OPTIONS: Array<{
    value: DifficultyLevel
    label: string
    band: string
}> = [
    { value: DifficultyLevel.EASY, label: 'Cơ bản', band: '4.5–5.5' },
    { value: DifficultyLevel.MEDIUM, label: 'Trung bình', band: '5.5–6.5' },
    { value: DifficultyLevel.HARD, label: 'Nâng cao', band: '6.5–7.5' },
    { value: DifficultyLevel.VERY_HARD, label: 'Chuyên sâu', band: '7.5+' },
]

export const SPEAKING_PRACTICE_MODES: Array<{
    value: SpeakingPracticeMode
    label: string
    description: string
}> = [
    {
        value: 'only_part_1',
        label: 'Chỉ Part 1',
        description: 'Phỏng vấn nhanh theo chủ đề quen thuộc',
    },
    {
        value: 'only_part_2',
        label: 'Chỉ Part 2',
        description: '1 phút chuẩn bị + nói theo Cue Card',
    },
    {
        value: 'only_part_3',
        label: 'Chỉ Part 3',
        description: 'Thảo luận chuyên sâu câu hỏi mở rộng',
    },
    {
        value: 'part_1_2',
        label: 'Part 1 + 2',
        description: 'Phỏng vấn mở đầu kèm Cue Card',
    },
    {
        value: 'part_2_3',
        label: 'Part 2 + 3',
        description: 'Cue Card kèm câu hỏi thảo luận liên kết',
    },
    {
        value: 'full_1_2_3',
        label: 'Full 1+2+3',
        description: 'Mô phỏng trọn vẹn 3 phần thi Speaking',
    },
]

export const WRITING_PRACTICE_MODES: Array<{
    value: WritingPracticeMode
    label: string
    description: string
}> = [
    {
        value: 'task_1',
        label: 'Task 1',
        description: 'Mô tả biểu đồ, bảng, bản đồ hoặc quy trình (150 từ)',
    },
    {
        value: 'task_2',
        label: 'Task 2',
        description: 'Viết bài luận học thuật (250 từ)',
    },
    {
        value: 'full_writing',
        label: 'Full Writing',
        description: 'Cả Task 1 và Task 2 trong 60 phút',
    },
]

export const SKILL_FILTER_OPTIONS: Array<{
    value: SkillArea
    label: string
}> = [
    { value: SkillArea.LISTENING, label: 'Listening' },
    { value: SkillArea.READING, label: 'Reading' },
    { value: SkillArea.WRITING, label: 'Writing' },
    { value: SkillArea.SPEAKING, label: 'Speaking' },
]

export function formatQuestionTypeChip(rawType: string): string {
    const label = getQuestionTypeLabel(rawType as QuestionType)
    if (label && label !== rawType) {
        return label
    }
    return rawType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export const WRITING_SUBTYPE_LABELS: Record<string, string> = {
    bar_chart: 'Bar Chart',
    line_graph: 'Line Graph',
    pie_chart: 'Pie Chart',
    table: 'Table',
    map: 'Map',
    process: 'Process',
    mixed: 'Mixed Chart',
    charts: 'Multiple Charts',
    opinion: 'Opinion',
    discussion: 'Discussion',
    problem_solution: 'Problem & Solution',
    advantages_disadvantages: 'Advantages & Disadvantages',
    two_part: 'Two-Part Question',
}

export function formatFacetLabel(raw: string): string {
    if (!raw) return raw
    const key = raw.trim().toLowerCase()
    if (WRITING_SUBTYPE_LABELS[key]) {
        return WRITING_SUBTYPE_LABELS[key]
    }
    return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function formatWritingCardTitle(item: {
    title: string
    question_type: string
    chart_type?: string | null
    essay_type?: string | null
    topic?: string | null
}): string {
    const raw = (item.title || '').trim()
    // Match curated forecast format: "Writing Task 1 (Q2/2026 #05) - Bar Chart: The bar chart..."
    const forecastMatch = raw.match(
        /Writing Task [12]\s*\(([^)]+)\)\s*-\s*([^:]+):/i
    )
    if (forecastMatch) {
        const tag = forecastMatch[1].trim()
        const subtype = forecastMatch[2].trim()
        return `Forecast ${tag} · ${subtype}`
    }
    // Strip trailing prompt duplication if a colon separates label & long prompt
    const colonIdx = raw.indexOf(':')
    if (colonIdx > 0 && raw.length - colonIdx > 30) {
        return raw.slice(0, colonIdx).trim()
    }
    return (
        raw ||
        (item.question_type === QuestionType.WRITING_TASK_1
            ? 'Writing Task 1'
            : 'Writing Task 2')
    )
}

export function formatPartLabel(skill: string, partNumber: number): string {
    const normalized = skill.toLowerCase()
    if (normalized === SkillArea.READING) {
        return `Reading · Passage ${partNumber}`
    }
    if (normalized === SkillArea.LISTENING) {
        return `Listening · Part ${partNumber}`
    }
    return `${formatFacetLabel(skill)} · Part ${partNumber}`
}

export function estimateSectionMinutes(
    skill: string,
    questionCount: number,
    durationSeconds?: number | null
): number {
    if (durationSeconds && durationSeconds > 0) {
        return Math.max(5, Math.ceil(durationSeconds / 60))
    }
    if (skill.toLowerCase() === SkillArea.READING) {
        return 20
    }
    if (skill.toLowerCase() === SkillArea.LISTENING) {
        return Math.max(8, Math.round(questionCount * 0.8))
    }
    return 15
}
