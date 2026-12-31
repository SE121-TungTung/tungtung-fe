import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
    CHUNK_RELOAD_COOLDOWN_MS,
    CHUNK_RELOAD_STORAGE_KEY,
    isChunkLoadError,
    registerChunkPreloadErrorHandler,
    tryAutoRecoverChunkError,
} from './chunkRecovery'

describe('chunkRecovery', () => {
    beforeEach(() => {
        window.sessionStorage.clear()
        vi.useFakeTimers()
        vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('detects dynamic import and chunk load errors across browsers', () => {
        expect(
            isChunkLoadError(
                new TypeError(
                    'Failed to fetch dynamically imported module: https://tung-tung.live/assets/PronunciationPracticePage-CXe6BboP.js'
                )
            )
        ).toBe(true)
        expect(
            isChunkLoadError(new TypeError('Importing a module script failed.'))
        ).toBe(true)
        expect(
            isChunkLoadError(
                new Error(
                    'error loading dynamically imported module: /assets/Foo.js'
                )
            )
        ).toBe(true)
        expect(
            isChunkLoadError({
                name: 'ChunkLoadError',
                message: 'Loading chunk 12 failed.',
            })
        ).toBe(true)
        expect(
            isChunkLoadError(
                new Error('Unable to preload CSS for /assets/style.css')
            )
        ).toBe(true)
        expect(
            isChunkLoadError(
                new TypeError(
                    "Cannot read properties of undefined (reading 'id')"
                )
            )
        ).toBe(false)
        expect(isChunkLoadError(null)).toBe(false)
    })

    it('reloads once and respects cooldown window to avoid infinite loops', () => {
        const reload = vi.fn()
        const chunkErr = new TypeError(
            'Failed to fetch dynamically imported module: /assets/Page.js'
        )

        // First attempt triggers reload and records timestamp
        expect(tryAutoRecoverChunkError(chunkErr, reload)).toBe(true)
        expect(reload).toHaveBeenCalledTimes(1)
        expect(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)).toBe(
            String(Date.now())
        )

        // Second attempt inside cooldown is suppressed
        vi.advanceTimersByTime(CHUNK_RELOAD_COOLDOWN_MS - 1000)
        expect(tryAutoRecoverChunkError(chunkErr, reload)).toBe(false)
        expect(reload).toHaveBeenCalledTimes(1)

        // After cooldown expires, recovery is allowed again
        vi.advanceTimersByTime(2000)
        expect(tryAutoRecoverChunkError(chunkErr, reload)).toBe(true)
        expect(reload).toHaveBeenCalledTimes(2)
    })

    it('does not reload for non-chunk errors', () => {
        const reload = vi.fn()
        expect(
            tryAutoRecoverChunkError(new Error('Network down'), reload)
        ).toBe(false)
        expect(reload).not.toHaveBeenCalled()
    })

    it('intercepts vite:preloadError, prevents default, and triggers reload', () => {
        const reload = vi.fn()
        const cleanup = registerChunkPreloadErrorHandler(reload)

        const event = new CustomEvent('vite:preloadError', {
            cancelable: true,
            detail: new TypeError(
                'Failed to fetch dynamically imported module: /assets/App.js'
            ),
        })
        window.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(reload).toHaveBeenCalledTimes(1)

        cleanup()
    })
})
