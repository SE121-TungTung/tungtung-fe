import { api } from '@/lib/api'

export type SelfStudySkill =
    | 'listening'
    | 'reading'
    | 'writing'
    | 'speaking'
    | 'vocabulary'
    | 'grammar'
    | 'pronunciation'

export interface CustomCard {
    id: string
    deck_id: string
    word: string
    definition_vi: string | null
    definition_en: string | null
    example_sentence: string | null
    audio_url: string | null
    is_starred: boolean
    created_at: string
}

export interface CustomDeck {
    id: string
    user_id: string
    title: string
    description: string | null
    cover_image_url: string | null
    card_count: number
    is_public: boolean
    source_deck_id: string | null
    created_at: string
    updated_at: string | null
    cards?: CustomCard[]
}

export interface CustomCardDraft {
    word: string
    definition_vi?: string
    definition_en?: string
    example_sentence?: string
}

export interface Mistake {
    id: string
    user_id: string
    question_id: string | null
    test_id: string | null
    attempt_id: string | null
    skill: SelfStudySkill | string
    question_text: string
    question_options?:
        | Array<string | { key?: string; text?: string; label?: string }>
        | Record<string, string>
        | null
    passage_text: string | null
    selected_answer: string | null
    correct_answer: string
    explanation: string | null
    grammar_tip: string | null
    is_resolved: boolean
    resolved_at: string | null
    flashcard_id?: string | null
    created_at: string
}

export interface MistakeList {
    items: Mistake[]
    total: number
    page: number
    size: number
    total_pages: number
}

export interface RetryQuestion {
    mistake_id: string
    question_text: string
    passage_text: string | null
    options: string[]
    correct_index: number
    explanation: string | null
    grammar_tip: string | null
}

export interface RetrySession {
    session_id: string
    total_questions: number
    questions: RetryQuestion[]
}

export interface DailyGoal {
    id: string
    user_id: string
    goal_date: string
    target_quizzes: number
    target_flashcards: number
    target_study_minutes: number
    completed_quizzes: number
    completed_flashcards: number
    completed_study_minutes: number
    is_achieved: boolean
    streak_count: number
    pct_quizzes: number
    pct_flashcards: number
    pct_study_minutes: number
}

const BASE = '/api/v1/self-study'
export const notifySelfStudyUpdated = () =>
    window.dispatchEvent(new Event('self-study:updated'))

export const getCustomDecks = () =>
    api<{
        items: CustomDeck[]
        total: number
        page: number
        size: number
        total_pages: number
    }>(`${BASE}/decks?page=1&size=100`)
export const getCustomDeck = (id: string) =>
    api<CustomDeck>(`${BASE}/decks/${id}`)
export const createCustomDeck = (payload: {
    title: string
    description?: string
    cards: CustomCardDraft[]
}) =>
    api<CustomDeck>(`${BASE}/decks`, {
        method: 'POST',
        body: JSON.stringify(payload),
    })
export const cloneCustomDeck = (id: string) =>
    api<CustomDeck>(`${BASE}/decks/${id}/clone`, { method: 'POST' })
export const starCard = (id: string) =>
    api<{ card_id: string; is_starred: boolean; message: string }>(
        `${BASE}/cards/${id}/star`,
        { method: 'POST' }
    )
export const markCustomCardReviewed = async (id: string) => {
    await api<void>(`${BASE}/cards/${id}/reviewed`, { method: 'POST' })
    notifySelfStudyUpdated()
}
export const getDailyGoal = () => api<DailyGoal>(`${BASE}/daily-goal`)
export const logPomodoro = async (minutes: number) => {
    const result = await api<{
        logged_minutes: number
        total_completed_minutes: number
        is_achieved: boolean
        message: string
    }>(`${BASE}/pomodoro/log`, {
        method: 'POST',
        body: JSON.stringify({ minutes }),
    })
    notifySelfStudyUpdated()
    return result
}
export const getMistakes = (
    params: {
        skill?: string
        is_resolved?: boolean
        page?: number
        size?: number
    } = {}
) => {
    const query = new URLSearchParams()
    if (params.skill) query.set('skill', params.skill)
    if (params.is_resolved !== undefined)
        query.set('is_resolved', String(params.is_resolved))
    query.set('page', String(params.page ?? 1))
    query.set('size', String(params.size ?? 20))
    return api<MistakeList>(`${BASE}/mistakes?${query}`)
}
export const createRetrySession = () =>
    api<RetrySession>(`${BASE}/mistakes/retry-session`, { method: 'POST' })
export const resolveMistake = (id: string) =>
    api<Mistake>(`${BASE}/mistakes/${id}/resolve`, { method: 'POST' })
