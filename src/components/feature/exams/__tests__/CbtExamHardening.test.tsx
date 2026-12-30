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

    it('AudioPlayer preserves duration, currentTime, and seeking when changing speed in practice mode', () => {
        const audioUrl = 'https://cdn.example.com/listening-practice.mp3'
        const { container } = render(
            <AudioPlayer audioUrl={audioUrl} mode="practice" />
        )

        const audioEl = container.querySelector('audio') as HTMLAudioElement
        expect(audioEl).not.toBeNull()

        Object.defineProperty(audioEl, 'duration', {
            configurable: true,
            value: 180,
        })
        Object.defineProperty(audioEl, 'readyState', {
            configurable: true,
            value: 1,
        })
        const pauseSpy = vi.spyOn(audioEl, 'pause').mockImplementation(() => {})
        vi.spyOn(audioEl, 'play').mockResolvedValue(undefined)

        act(() => {
            fireEvent.loadedMetadata(audioEl)
        })

        const seekSlider = screen.getByRole('slider', {
            name: 'Tiến độ âm thanh',
        }) as HTMLInputElement
        const skipBackBtn = screen.getByRole('button', { name: 'Lùi 5 giây' })
        const skipFwdBtn = screen.getByRole('button', {
            name: 'Tua tới 5 giây',
        })

        expect(seekSlider).not.toBeDisabled()
        expect(skipBackBtn).not.toBeDisabled()
        expect(skipFwdBtn).not.toBeDisabled()

        act(() => {
            fireEvent.change(seekSlider, { target: { value: '45' } })
        })
        expect(audioEl.currentTime).toBe(45)

        pauseSpy.mockClear()

        act(() => {
            fireEvent.click(screen.getByRole('button', { name: '1.25x' }))
        })
        expect(audioEl.playbackRate).toBe(1.25)
        expect(audioEl.currentTime).toBe(45)
        expect(pauseSpy).not.toHaveBeenCalled()
        expect(seekSlider).not.toBeDisabled()
        expect(skipBackBtn).not.toBeDisabled()
        expect(skipFwdBtn).not.toBeDisabled()
        expect(screen.getByText('03:00')).toBeInTheDocument()

        act(() => {
            fireEvent.click(screen.getByRole('button', { name: '1.5x' }))
        })
        expect(audioEl.playbackRate).toBe(1.5)
        expect(seekSlider).not.toBeDisabled()
        expect(screen.getByText('03:00')).toBeInTheDocument()
    })

    it('AudioPlayer preserves duration and re-enables seeking when toggling exam and practice modes', () => {
        const audioUrl = 'https://cdn.example.com/listening-toggle.mp3'
        const { container, rerender } = render(
            <AudioPlayer audioUrl={audioUrl} mode="practice" />
        )

        const audioEl = container.querySelector('audio') as HTMLAudioElement
        Object.defineProperty(audioEl, 'duration', {
            configurable: true,
            value: 120,
        })
        Object.defineProperty(audioEl, 'readyState', {
            configurable: true,
            value: 1,
        })
        vi.spyOn(audioEl, 'pause').mockImplementation(() => {})

        act(() => {
            fireEvent.loadedMetadata(audioEl)
        })
        expect(screen.getByText('02:00')).toBeInTheDocument()

        rerender(<AudioPlayer audioUrl={audioUrl} mode="exam" />)
        expect(screen.getByText('02:00')).toBeInTheDocument()
        expect(
            screen.queryByRole('slider', { name: 'Tiến độ âm thanh' })
        ).not.toBeInTheDocument()

        rerender(<AudioPlayer audioUrl={audioUrl} mode="practice" />)
        expect(screen.getByText('02:00')).toBeInTheDocument()
        expect(
            screen.getByRole('slider', { name: 'Tiến độ âm thanh' })
        ).not.toBeDisabled()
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
