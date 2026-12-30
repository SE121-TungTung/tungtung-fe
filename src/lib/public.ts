import { api } from './api'
import type { ChatbotSourceCitation } from './chatbot'
import type { PageContextPayload } from '@/stores/pageContext.store'

export interface PublicCourse {
    id: string
    name: string
    description?: string
    level: string
    course_type: string
    duration_hours: number
    fee_amount: number
    currency: string
}

export interface PublicClass {
    id: string
    name: string
    course_id: string
    course_name: string
    course_level: string
    start_date: string
    end_date: string
    sessions_per_week: number
    is_online: boolean
    fee_amount: number
    max_students: number
    current_students: number
    available_spots: number
}

export interface PublicLeadPayload {
    full_name: string
    email: string
    phone: string
    target_band?: string
    intent?: string
}

export interface PublicLeadResponseData {
    id: string
}

export interface PublicChatbotHistoryItem {
    role: 'user' | 'assistant' | 'model'
    content: string
}

export interface PublicChatbotAskResponse {
    reply: string
    sources?: ChatbotSourceCitation[]
}

export interface PublicQuotaMetric {
    used: number
    limit: number | null
    remaining: number | null
    reset_in_seconds?: number | null
    unlimited?: boolean
}

export interface PublicGuestAttemptItem {
    id: string
    test_id: string
    test_title: string
    skill?: string | null
    status: string
    score?: number | null
    band_score?: number | null
    started_at: string
    submitted_at?: string | null
    time_limit_minutes?: number | null
    time_taken_seconds?: number | null
}

export interface PublicGuestSessionSummary {
    attempts_count: number
    in_progress_attempt: PublicGuestAttemptItem | null
    recent_attempts: PublicGuestAttemptItem[]
}

export interface PublicQuotaResponse {
    chatbot: PublicQuotaMetric
    ai_grader: PublicQuotaMetric
    guest_session: PublicGuestSessionSummary | null
}

export const publicApi = {
    getCourses: async () => {
        const res = await api<PublicCourse[]>('/api/v1/public/courses', {
            method: 'GET',
        })
        return res || []
    },

    getClasses: async () => {
        const res = await api<PublicClass[]>('/api/v1/public/classes/open', {
            method: 'GET',
        })
        return res || []
    },

    submitLead: async (payload: PublicLeadPayload) => {
        const res = await api<
            | {
                  success: boolean
                  message: string
                  data: PublicLeadResponseData
              }
            | PublicLeadResponseData
        >('/api/v1/public/leads', {
            method: 'POST',
            body: JSON.stringify(payload),
        })
        return res
    },

    chatbotAsk: async (
        message: string,
        history: PublicChatbotHistoryItem[] = [],
        pageContext?: PageContextPayload | null
    ): Promise<PublicChatbotAskResponse> => {
        const res = await api<
            | { success: boolean; data: PublicChatbotAskResponse }
            | PublicChatbotAskResponse
        >('/api/v1/public/chatbot/ask', {
            method: 'POST',
            body: JSON.stringify({
                message,
                history,
                ...(pageContext ? { page_context: pageContext } : {}),
            }),
        })
        if (
            res &&
            typeof res === 'object' &&
            'data' in res &&
            'success' in res
        ) {
            return res.data
        }
        return res
    },

    getPublicQuota: async (
        guestSessionId?: string
    ): Promise<PublicQuotaResponse> => {
        const qs = new URLSearchParams()
        if (guestSessionId && guestSessionId.trim()) {
            qs.set('guest_session_id', guestSessionId.trim())
        }
        const query = qs.toString()
        const path = query
            ? `/api/v1/public/quota?${query}`
            : '/api/v1/public/quota'
        return api<PublicQuotaResponse>(path, {
            method: 'GET',
            _skipRefresh: true,
        })
    },

    getGuestAttemptsHistory: async (
        guestSessionId: string,
        limit = 20
    ): Promise<PublicGuestAttemptItem[]> => {
        const qs = new URLSearchParams({
            guest_session_id: guestSessionId,
            limit: String(limit),
        })
        const res = await api<PublicGuestAttemptItem[]>(
            `/api/v1/tests/attempts/guest/history?${qs.toString()}`,
            {
                method: 'GET',
                _skipRefresh: true,
            }
        )
        return Array.isArray(res) ? res : []
    },
}
