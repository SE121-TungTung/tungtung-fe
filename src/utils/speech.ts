export interface SpeakWordOptions {
    lang?: string
    rate?: number
    pitch?: number
    onStart?: () => void
    onEnd?: () => void
}

/**
 * Shared Web Speech API helper used across Flashcard and Pronunciation components.
 * Returns `true` if speech synthesis was triggered, `false` if unavailable/empty.
 */
export function speakWord(
    text: string,
    options: SpeakWordOptions = {}
): boolean {
    if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        !text.trim()
    ) {
        options.onEnd?.()
        return false
    }

    const { lang = 'en-US', rate = 0.9, pitch = 1, onStart, onEnd } = options
    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = lang
    utterance.rate = rate
    utterance.pitch = pitch
    if (onStart) utterance.onstart = onStart
    if (onEnd) {
        utterance.onend = onEnd
        utterance.onerror = onEnd
    }

    window.speechSynthesis.speak(utterance)
    return true
}
