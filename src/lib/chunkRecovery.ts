import { lazy, type LazyExoticComponent } from 'react'

export const CHUNK_RELOAD_STORAGE_KEY = 'tungtung_chunk_reload_at'
export const CHUNK_RELOAD_COOLDOWN_MS = 15_000

const CHUNK_ERROR_PATTERNS: RegExp[] = [
    /failed to fetch dynamically imported module/i,
    /importing a module script failed/i,
    /error loading dynamically imported module/i,
    /loading( css)? chunk \d+ failed/i,
    /chunkloaderror/i,
    /unable to preload css/i,
]

function extractErrorText(error: unknown): string {
    if (typeof error === 'string') return error
    if (error instanceof Error) {
        return `${error.name} ${error.message}`
    }
    if (error && typeof error === 'object') {
        const maybe = error as { name?: unknown; message?: unknown }
        const name = typeof maybe.name === 'string' ? maybe.name : ''
        const message = typeof maybe.message === 'string' ? maybe.message : ''
        return `${name} ${message}`.trim()
    }
    return ''
}

export function isChunkLoadError(error: unknown): boolean {
    const text = extractErrorText(error)
    if (!text) return false
    return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(text))
}

export function tryAutoRecoverChunkError(
    error: unknown,
    reloadFn?: () => void
): boolean {
    if (!isChunkLoadError(error)) return false
    if (typeof window === 'undefined') return false

    const now = Date.now()
    let canReload = true

    try {
        const lastRaw = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)
        if (lastRaw) {
            const lastReload = Number(lastRaw)
            if (
                Number.isFinite(lastReload) &&
                now - lastReload < CHUNK_RELOAD_COOLDOWN_MS
            ) {
                canReload = false
            }
        }
        if (canReload) {
            window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now))
        }
    } catch {
        // Ignore storage access errors (e.g. restricted private browsing mode)
    }

    if (!canReload) return false

    if (reloadFn) {
        reloadFn()
    } else {
        window.location.reload()
    }
    return true
}

type LazyComponentConstraint = Parameters<
    typeof lazy
>[0] extends () => Promise<{ default: infer C }>
    ? C
    : never

export function lazyWithRetry<T extends LazyComponentConstraint>(
    importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
    return lazy(async () => {
        try {
            return await importer()
        } catch (error) {
            if (tryAutoRecoverChunkError(error)) {
                // Keep Suspense fallback visible while the browser reloads cleanly
                return new Promise<{ default: T }>(() => {})
            }
            throw error
        }
    })
}

export function registerChunkPreloadErrorHandler(
    reloadFn?: () => void
): () => void {
    if (typeof window === 'undefined') {
        return () => {}
    }

    const handler = (event: Event) => {
        const customEvent = event as CustomEvent<unknown>
        const payload =
            customEvent.detail !== undefined ? customEvent.detail : event
        if (tryAutoRecoverChunkError(payload, reloadFn)) {
            event.preventDefault()
        }
    }

    window.addEventListener('vite:preloadError', handler)
    return () => {
        window.removeEventListener('vite:preloadError', handler)
    }
}
