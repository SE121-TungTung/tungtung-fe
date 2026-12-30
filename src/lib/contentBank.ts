import { api } from '@/lib/api'
import type { SkillArea } from '@/types/test.types'
import type {
    BankFacetsResponse,
    PaginatedBankResult,
    PaginationMeta,
    PracticeGenerateRequest,
    PracticeGenerateResponse,
    SectionBundleBankItem,
    SectionBundleDetailResponse,
    SectionBundleQueryParams,
    SpeakingCueCardBankItem,
    SpeakingTopicBankItem,
    WritingBankItem,
    WritingBankQueryParams,
} from '@/types/contentBank.types'

const BANK_BASE = '/api/v1/question-bank'
const PRACTICE_BASE = '/api/v1/practice'

interface PaginatedEnvelope<T> {
    data?: T[]
    meta?: Partial<PaginationMeta>
}

function unwrapPaginated<T>(
    raw: PaginatedEnvelope<T> | T[],
    fallbackLimit: number,
    skip = 0
): PaginatedBankResult<T> {
    if (Array.isArray(raw)) {
        return {
            items: raw,
            total: raw.length,
            page: 1,
            limit: fallbackLimit,
            totalPages: 1,
        }
    }
    const items = Array.isArray(raw.data) ? raw.data : []
    const limit = raw.meta?.limit ?? fallbackLimit
    const total = raw.meta?.total ?? items.length
    const page =
        raw.meta?.page ?? (limit > 0 ? Math.floor(skip / limit) + 1 : 1)
    const totalPages =
        raw.meta?.total_pages ?? (limit > 0 ? Math.ceil(total / limit) : 1)
    return { items, total, page, limit, totalPages }
}

export const contentBankApi = {
    getBankFacets: async (skill: SkillArea): Promise<BankFacetsResponse> => {
        return api<BankFacetsResponse>(
            `${BANK_BASE}/facets?skill=${encodeURIComponent(skill)}`,
            { method: 'GET' }
        )
    },

    listSpeakingTopics: async (params?: {
        search?: string
        source?: string
    }): Promise<SpeakingTopicBankItem[]> => {
        const query = new URLSearchParams()
        if (params?.search?.trim()) query.set('search', params.search.trim())
        if (params?.source) query.set('source', params.source)
        const qs = query.toString()
        const url = qs
            ? `${BANK_BASE}/speaking/topics?${qs}`
            : `${BANK_BASE}/speaking/topics`
        return api<SpeakingTopicBankItem[]>(url, { method: 'GET' })
    },

    listSpeakingCueCards: async (params?: {
        category?: string
        source?: string
        search?: string
        include_part3?: boolean
    }): Promise<SpeakingCueCardBankItem[]> => {
        const query = new URLSearchParams()
        if (params?.category) query.set('category', params.category)
        if (params?.source) query.set('source', params.source)
        if (params?.search?.trim()) query.set('search', params.search.trim())
        if (params?.include_part3 !== undefined) {
            query.set('include_part3', String(params.include_part3))
        }
        const qs = query.toString()
        const url = qs
            ? `${BANK_BASE}/speaking/cue-cards?${qs}`
            : `${BANK_BASE}/speaking/cue-cards`
        return api<SpeakingCueCardBankItem[]>(url, { method: 'GET' })
    },

    listWritingPrompts: async (
        params?: WritingBankQueryParams
    ): Promise<PaginatedBankResult<WritingBankItem>> => {
        const query = new URLSearchParams()
        if (params?.task) query.set('task', String(params.task))
        if (params?.chart_type) query.set('chart_type', params.chart_type)
        if (params?.essay_type) query.set('essay_type', params.essay_type)
        if (params?.topic) query.set('topic', params.topic)
        if (params?.difficulty) query.set('difficulty', params.difficulty)
        if (params?.source) query.set('source', params.source)
        if (params?.has_sample_essay !== undefined) {
            query.set('has_sample_essay', String(params.has_sample_essay))
        }
        if (params?.search?.trim()) query.set('search', params.search.trim())
        if (params?.skip !== undefined) query.set('skip', String(params.skip))
        if (params?.limit !== undefined)
            query.set('limit', String(params.limit))
        const qs = query.toString()
        const url = qs ? `${BANK_BASE}/writing?${qs}` : `${BANK_BASE}/writing`
        const raw = await api<
            PaginatedEnvelope<WritingBankItem> | WritingBankItem[]
        >(url, { method: 'GET' })
        return unwrapPaginated(raw, params?.limit ?? 20, params?.skip ?? 0)
    },

    listSectionBundles: async (
        params?: SectionBundleQueryParams
    ): Promise<PaginatedBankResult<SectionBundleBankItem>> => {
        const query = new URLSearchParams()
        if (params?.skill) query.set('skill', params.skill)
        if (params?.part_number) {
            query.set('part_number', String(params.part_number))
        }
        if (params?.question_types && params.question_types.length > 0) {
            query.set('question_types', params.question_types.join(','))
        }
        if (params?.source) query.set('source', params.source)
        if (params?.difficulty) query.set('difficulty', params.difficulty)
        if (params?.topic) query.set('topic', params.topic)
        if (params?.search?.trim()) query.set('search', params.search.trim())
        if (params?.status) query.set('status', params.status)
        if (params?.skip !== undefined) query.set('skip', String(params.skip))
        if (params?.limit !== undefined)
            query.set('limit', String(params.limit))
        const qs = query.toString()
        const url = qs ? `${BANK_BASE}/sections?${qs}` : `${BANK_BASE}/sections`
        const raw = await api<
            PaginatedEnvelope<SectionBundleBankItem> | SectionBundleBankItem[]
        >(url, { method: 'GET' })
        return unwrapPaginated(raw, params?.limit ?? 20, params?.skip ?? 0)
    },

    getSectionBundleDetail: async (
        passageId: string
    ): Promise<SectionBundleDetailResponse> => {
        return api<SectionBundleDetailResponse>(
            `${BANK_BASE}/sections/${encodeURIComponent(passageId)}`,
            { method: 'GET' }
        )
    },

    generatePractice: async (
        payload: PracticeGenerateRequest
    ): Promise<PracticeGenerateResponse> => {
        return api<PracticeGenerateResponse>(`${PRACTICE_BASE}/generate`, {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },
}
