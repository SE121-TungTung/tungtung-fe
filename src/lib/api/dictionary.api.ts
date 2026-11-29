import { api } from '../api'

const BASE = '/api/v1'

export interface DictionaryLookupResponse {
    word: string
    ipa: string
    ipa_us?: string | null
    ipa_uk?: string | null
    word_type: string
    definition_vi?: string | null
    definition_en: string
    example_sentence: string
    audio_url?: string | null
}

/**
 * GET /dictionary/lookup
 * Look up an English word or phrase (optionally contextualized) in the system dictionary / AI.
 */
export async function lookupDictionary(
    word: string,
    context?: string
): Promise<DictionaryLookupResponse> {
    const qs = new URLSearchParams({ word: word.trim() })
    if (context && context.trim()) {
        qs.set('context', context.trim().slice(0, 380))
    }
    return api<DictionaryLookupResponse>(
        `${BASE}/dictionary/lookup?${qs.toString()}`,
        { method: 'GET' }
    )
}
