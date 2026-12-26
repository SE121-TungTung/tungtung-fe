import { useState, useEffect, useCallback, useRef } from 'react'

const STORAGE_PREFIX = 'testAnswers_'
const AUTO_SAVE_INTERVAL = 15000
const DEBOUNCE_SAVE_MS = 500

export type AnswerValue = unknown

interface UseAnswerManagerOptions {
    attemptId: string
    enabled?: boolean
}

export function useAnswerManager({
    attemptId,
    enabled = true,
}: UseAnswerManagerOptions) {
    const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
    const latestAnswersRef = useRef<Record<string, AnswerValue>>({})
    const debounceTimerRef = useRef<number | null>(null)

    useEffect(() => {
        latestAnswersRef.current = answers
    }, [answers])

    const saveAnswersNow = useCallback(() => {
        if (!attemptId || !enabled || typeof window === 'undefined') return
        const current = latestAnswersRef.current
        if (Object.keys(current).length > 0) {
            localStorage.setItem(
                `${STORAGE_PREFIX}${attemptId}`,
                JSON.stringify(current)
            )
        }
    }, [attemptId, enabled])

    // Load saved answers on mount
    useEffect(() => {
        if (!attemptId || !enabled) return

        const storageKey = `${STORAGE_PREFIX}${attemptId}`
        const saved = localStorage.getItem(storageKey)

        if (saved) {
            try {
                const parsed = JSON.parse(saved) as Record<string, AnswerValue>
                setAnswers(parsed)
                latestAnswersRef.current = parsed
            } catch (err) {
                console.error('Failed to parse saved answers:', err)
            }
        }
    }, [attemptId, enabled])

    // Auto-save answers periodically, flush on unload/pagehide and unmount
    useEffect(() => {
        if (!attemptId || !enabled) return

        const interval = setInterval(() => {
            saveAnswersNow()
        }, AUTO_SAVE_INTERVAL)

        window.addEventListener('beforeunload', saveAnswersNow)
        window.addEventListener('pagehide', saveAnswersNow)

        return () => {
            clearInterval(interval)
            if (debounceTimerRef.current !== null) {
                window.clearTimeout(debounceTimerRef.current)
                debounceTimerRef.current = null
            }
            window.removeEventListener('beforeunload', saveAnswersNow)
            window.removeEventListener('pagehide', saveAnswersNow)
            saveAnswersNow()
        }
    }, [attemptId, enabled, saveAnswersNow])

    const handleAnswerChange = useCallback(
        (questionId: string, value: AnswerValue) => {
            setAnswers((prev) => {
                const next = {
                    ...prev,
                    [questionId]: value,
                }
                latestAnswersRef.current = next
                return next
            })
            if (attemptId && enabled && typeof window !== 'undefined') {
                if (debounceTimerRef.current !== null) {
                    window.clearTimeout(debounceTimerRef.current)
                }
                debounceTimerRef.current = window.setTimeout(() => {
                    debounceTimerRef.current = null
                    saveAnswersNow()
                }, DEBOUNCE_SAVE_MS)
            }
        },
        [attemptId, enabled, saveAnswersNow]
    )

    const clearAnswers = useCallback(() => {
        if (!attemptId) return

        const storageKey = `${STORAGE_PREFIX}${attemptId}`
        localStorage.removeItem(storageKey)
        latestAnswersRef.current = {}
        setAnswers({})
    }, [attemptId])

    const getAnswer = useCallback(
        (questionId: string) => {
            return answers[questionId]
        },
        [answers]
    )

    return {
        answers,
        handleAnswerChange,
        clearAnswers,
        getAnswer,
        saveAnswersNow,
    }
}
