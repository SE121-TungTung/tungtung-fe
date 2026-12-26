import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { renderHook } from '@testing-library/react'
import { AudioPlayer } from '../AudioPlayer'
import { PassageViewer } from '../MediaViewers/PassageViewer'
import { useAnswerManager } from '@/hooks/useAnswerManager'

describe('CBT Exam UX hardening', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('AudioPlayer persists 1-play lock across remounts in exam mode', () => {
        const audioUrl = 'https://cdn.example.com/listening-part1.mp3'
        const storageKey = 'listeningFinished_attempt-1'

        const { container, unmount } = render(
            <AudioPlayer
                audioUrl={audioUrl}
                mode="exam"
                storageKey={storageKey}
            />
        )

        const audioEl = container.querySelector('audio')
        expect(audioEl).not.toBeNull()

        act(() => {
            fireEvent.ended(audioEl!)
        })

        expect(screen.getByText('Đã phát xong 1 lượt')).toBeInTheDocument()
        expect(JSON.parse(localStorage.getItem(storageKey) || '[]')).toContain(
            audioUrl
        )

        // Simulate browser F5 / full remount
        unmount()
        render(
            <AudioPlayer
                audioUrl={audioUrl}
                mode="exam"
                storageKey={storageKey}
            />
        )

        expect(screen.getByText('Đã phát xong 1 lượt')).toBeInTheDocument()
    })

    it('PassageViewer renders cleanly in strict exam mode without Save word modal', () => {
        const clearRef = { current: null as (() => void) | null }
        render(
            <PassageViewer
                passage={{
                    id: 'p1',
                    title: 'Solar Energy',
                    textContent: 'Solar power is growing rapidly worldwide.',
                    audioUrl: null,
                    imageUrl: null,
                    durationSeconds: null,
                }}
                sectionId="sec-1"
                testId="test-1"
                clearHighlightsRef={clearRef}
                isExamMode={true}
            />
        )

        expect(screen.getByText('Solar Energy')).toBeInTheDocument()
        expect(
            screen.queryByRole('button', { name: /Save word/i })
        ).not.toBeInTheDocument()
    })

    it('useAnswerManager debounces localStorage save within 600ms of answer change', () => {
        const { result } = renderHook(() =>
            useAnswerManager({ attemptId: 'attempt-fast', enabled: true })
        )

        act(() => {
            result.current.handleAnswerChange('q-1', 'TRUE')
        })

        // Before debounce fires, not yet written
        expect(localStorage.getItem('testAnswers_attempt-fast')).toBeNull()

        act(() => {
            vi.advanceTimersByTime(600)
        })

        expect(
            JSON.parse(localStorage.getItem('testAnswers_attempt-fast') || '{}')
        ).toEqual({ 'q-1': 'TRUE' })
    })
})
