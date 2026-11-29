import { useState, useEffect, useCallback, useRef } from 'react'

const STORAGE_PREFIX = 'testAnswers_'
const AUTO_SAVE_INTERVAL = 15000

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

    // Auto-save answers periodically and flush immediately on unmount
    useEffect(() => {
        if (!attemptId || !enabled) return

        const interval = setInterval(() => {
            saveAnswersNow()
        }, AUTO_SAVE_INTERVAL)

        return () => {
            clearInterval(interval)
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
        },
        []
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
