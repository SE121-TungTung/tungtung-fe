/**
 * Shared types and helpers for Admin CAT Question Bank & AI Import (Phase 2).
 */

export type CatQuestionType =
    | 'multiple_choice'
    | 'true_false_not_given'
    | 'yes_no_not_given'
    | 'matching_headings'
    | 'matching_information'
    | 'matching_features'
    | 'sentence_completion'
    | 'summary_completion'
    | 'note_completion'
    | 'short_answer'

export interface DifficultyPreset {
    value: string
    label: string
    bMin?: number
    bMax?: number
}

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
    { value: '', label: 'Tất cả độ khó (b)' },
    { value: 't1', label: 'Rất dễ [-2.5, -1.5)', bMin: -2.5, bMax: -1.5001 },
    { value: 't2', label: 'Dễ [-1.5, -0.5)', bMin: -1.5, bMax: -0.5001 },
    { value: 't3', label: 'Trung bình [-0.5, 0.5)', bMin: -0.5, bMax: 0.4999 },
    { value: 't4', label: 'Khó [0.5, 1.5)', bMin: 0.5, bMax: 1.4999 },
    { value: 't5', label: 'Rất khó [1.5, 2.5]', bMin: 1.5, bMax: 2.5 },
]

export const CAT_QUESTION_TYPE_LABELS: Record<string, string> = {
    multiple_choice: 'Multiple Choice',
    true_false_not_given: 'True / False / Not Given',
    yes_no_not_given: 'Yes / No / Not Given',
    matching_headings: 'Matching Headings',
    matching_information: 'Matching Information',
    matching_features: 'Matching Features',
    sentence_completion: 'Sentence Completion',
    summary_completion: 'Summary Completion',
    note_completion: 'Note Completion',
    short_answer: 'Short Answer',
}

export const IMPORT_FLAG_LABELS: Record<
    string,
    { label: string; isError: boolean }
> = {
    INVALID_SKILL: { label: 'Sai kỹ năng', isError: true },
    UNSUPPORTED_FOR_CAT: { label: 'Không hỗ trợ CAT', isError: true },
    MISSING_TITLE: { label: 'Thiếu tiêu đề', isError: true },
    MISSING_QUESTION_TEXT: { label: 'Thiếu câu hỏi', isError: true },
    MISSING_ANSWER: { label: 'Thiếu đáp án', isError: true },
    INVALID_OPTIONS: { label: 'Đáp án/options lỗi', isError: true },
    INVALID_IRT_PARAMS: { label: 'Tham số IRT lỗi', isError: true },
    DUPLICATE_IN_DB: { label: 'Trùng trong DB', isError: true },
    DUPLICATE_IN_FILE: { label: 'Trùng trong file', isError: true },
    MISSING_PASSAGE: { label: 'Thiếu đoạn văn', isError: false },
    MISSING_AUDIO: { label: 'Chưa có audio', isError: false },
}

export function getDifficultyPresetBounds(presetValue: string): {
    bMin?: number
    bMax?: number
} {
    const found = DIFFICULTY_PRESETS.find((p) => p.value === presetValue)
    return found ? { bMin: found.bMin, bMax: found.bMax } : {}
}

export function parseSortOption(sortKey: string): {
    sortBy: string
    sortDir: 'asc' | 'desc'
} {
    switch (sortKey) {
        case 'b_asc':
            return { sortBy: 'irt_difficulty', sortDir: 'asc' }
        case 'b_desc':
            return { sortBy: 'irt_difficulty', sortDir: 'desc' }
        case 'a_desc':
            return { sortBy: 'irt_discrimination', sortDir: 'desc' }
        case 'usage_desc':
            return { sortBy: 'usage_count', sortDir: 'desc' }
        case 'title_asc':
            return { sortBy: 'title', sortDir: 'asc' }
        default:
            return { sortBy: 'created_at', sortDir: 'desc' }
    }
}

export function countSelectedImportItems(
    items: { selected?: boolean; review_flags?: string[] }[]
): { selected: number; warnings: number; errors: number } {
    let selected = 0
    let warnings = 0
    let errors = 0
    for (const item of items) {
        if (item.selected) selected += 1
        const flags = item.review_flags ?? []
        if (flags.length > 0) warnings += 1
        if (flags.some((f) => IMPORT_FLAG_LABELS[f]?.isError)) errors += 1
    }
    return { selected, warnings, errors }
}

export function hasBlockingImportFlag(flags: string[] = []): boolean {
    return flags.some((f) => IMPORT_FLAG_LABELS[f]?.isError)
}
