import type { DifficultyLevel, SkillArea } from '@/types/test.types'

export interface FacetOption {
    value: string
    count: number
}

export interface BankFacetsResponse {
    skill: string
    topics: FacetOption[]
    categories: FacetOption[]
    sources: FacetOption[]
    chart_types: FacetOption[]
    essay_types: FacetOption[]
    part_numbers: FacetOption[]
    question_types: FacetOption[]
    difficulties: FacetOption[]
}

export interface SpeakingQuestionBankItem {
    id: string
    title: string
    question_text: string
    difficulty_level: DifficultyLevel | null
    tags: Record<string, unknown> | null
    usage_count: number
}

export interface SpeakingTopicBankItem {
    topic: string
    question_count: number
    sources: string[]
    sample_questions: string[]
    questions: SpeakingQuestionBankItem[]
}

export interface SpeakingCueCardBankItem {
    id: string
    title: string
    category: string
    cue_card_title: string
    question_text: string
    difficulty_level: DifficultyLevel | null
    source: string | null
    usage_count: number
    part3_count: number
    part3_questions: SpeakingQuestionBankItem[]
}

export interface WritingBankItem {
    id: string
    title: string
    question_text: string
    question_type: string
    difficulty_level: DifficultyLevel | null
    image_url: string | null
    topic: string | null
    chart_type: string | null
    essay_type: string | null
    source: string | null
    has_sample_essay: boolean
    usage_count: number
    tags: Record<string, unknown> | null
}

export interface SectionBundleBankItem {
    passage_id: string
    title: string
    skill: string
    part_number: number
    source: string | null
    source_test_id: string | null
    source_test_title: string | null
    topic: string | null
    question_types: string[]
    question_count: number
    difficulty_level: DifficultyLevel | null
    target_band_min: number | null
    target_band_max: number | null
    word_count: number | null
    duration_seconds: number | null
    audio_url: string | null
    user_attempted: boolean
    usage_count: number
}

export interface SectionBundleGroupQuestion {
    id: string
    title: string
    question_text: string
    question_type: string
    skill_area: string
    difficulty_level: DifficultyLevel | null
    options: Array<{ key: string; text: string; is_correct?: boolean }> | null
    correct_answer: string | null
    explanation: string | null
    image_url: string | null
    audio_url: string | null
    points: number
    tags: string[] | Record<string, unknown> | null
    extra_metadata: Record<string, unknown> | null
    order_number: number
}

export interface SectionBundleGroupDetail {
    order_number: number
    name: string
    question_type: string
    instructions: string | null
    image_url: string | null
    questions: SectionBundleGroupQuestion[]
}

export interface SectionBundleDetailResponse extends SectionBundleBankItem {
    text_content: string | null
    image_url: string | null
    question_groups: SectionBundleGroupDetail[]
}

export type SpeakingPracticeMode =
    | 'only_part_1'
    | 'only_part_2'
    | 'only_part_3'
    | 'part_1_2'
    | 'part_2_3'
    | 'full_1_2_3'

export type WritingPracticeMode = 'task_1' | 'task_2' | 'full_writing'

export type ReadingListeningPracticeMode = 'single_part' | 'full_mock'

export type DynamicPracticeMode =
    SpeakingPracticeMode | WritingPracticeMode | ReadingListeningPracticeMode

export interface PracticeGenerateRequest {
    source_test_id?: string | null
    selected_part_ids?: string[] | null
    custom_time_limit_minutes?: number | null

    skill?: SkillArea | null
    mode?: DynamicPracticeMode | null
    topics?: string[] | null
    part2_category?: string | null
    cue_card_ids?: string[] | null
    writing_question_ids?: string[] | null
    passage_ids?: string[] | null
    part_number?: number | null
    question_types?: string[] | null
    chart_type?: string | null
    essay_type?: string | null
    source?: string | null
    difficulty?: DifficultyLevel | null
    unseen_only?: boolean
    focus_weak_phonemes?: boolean
    part1_topic_count?: number
    questions_per_p1_topic?: number
    part3_count?: number
}

export interface PracticeGenerateResponse {
    test_id: string
    attempt_id: string
    title: string
    skill: string
    mode: string
    total_questions: number
    time_limit_minutes: number | null
    difficulty_level: DifficultyLevel | null
    target_band_min: number | null
    target_band_max: number | null
    redirect_url: string
}

export interface PaginationMeta {
    page: number
    limit: number
    total: number
    total_pages: number
}

export interface PaginatedBankResult<T> {
    items: T[]
    total: number
    page: number
    limit: number
    totalPages: number
}

export interface WritingBankQueryParams {
    task?: 1 | 2
    chart_type?: string
    essay_type?: string
    topic?: string
    difficulty?: DifficultyLevel
    source?: string
    has_sample_essay?: boolean
    search?: string
    skip?: number
    limit?: number
}

export interface SectionBundleQueryParams {
    skill?: SkillArea.READING | SkillArea.LISTENING
    part_number?: number
    question_types?: string[]
    source?: string
    difficulty?: DifficultyLevel
    topic?: string
    search?: string
    status?: 'unseen' | 'attempted'
    skip?: number
    limit?: number
}
