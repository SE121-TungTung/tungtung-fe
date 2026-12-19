import { useState, useCallback, useEffect, useRef } from 'react'

export interface ChatWindowDimensions {
    width: number
    height: number
}

export const CHAT_DEFAULT_WIDTH = 430
export const CHAT_DEFAULT_HEIGHT = 600
export const CHAT_EXPANDED_WIDTH = 680
export const CHAT_EXPANDED_HEIGHT = 720
export const CHAT_MIN_WIDTH = 360
export const CHAT_MAX_WIDTH = 860
export const CHAT_MIN_HEIGHT = 440

const STORAGE_KEY = 'tungtung_chat_dimensions_v1'

function clampDimensions(width: number, height: number): ChatWindowDimensions {
    if (typeof window === 'undefined') {
        return { width, height }
    }
    const maxW = Math.max(
        CHAT_MIN_WIDTH,
        Math.min(CHAT_MAX_WIDTH, window.innerWidth - 32)
    )
    const maxH = Math.max(CHAT_MIN_HEIGHT, window.innerHeight - 96)
    return {
        width: Math.round(Math.min(Math.max(width, CHAT_MIN_WIDTH), maxW)),
        height: Math.round(Math.min(Math.max(height, CHAT_MIN_HEIGHT), maxH)),
    }
}

function readStoredDimensions(): ChatWindowDimensions {
    if (typeof window === 'undefined') {
        return { width: CHAT_DEFAULT_WIDTH, height: CHAT_DEFAULT_HEIGHT }
    }
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) {
            return clampDimensions(CHAT_DEFAULT_WIDTH, CHAT_DEFAULT_HEIGHT)
        }
        const parsed = JSON.parse(raw) as Partial<ChatWindowDimensions>
        if (
            typeof parsed.width === 'number' &&
            typeof parsed.height === 'number'
        ) {
            return clampDimensions(parsed.width, parsed.height)
        }
    } catch {
        // Ignore malformed localStorage value
    }
    return clampDimensions(CHAT_DEFAULT_WIDTH, CHAT_DEFAULT_HEIGHT)
}

/**
 * Manages resizable & expandable floating chat window dimensions anchored at bottom-right.
 */
export function useResizableChatWindow() {
    const [dimensions, setDimensions] = useState<ChatWindowDimensions>(() =>
        readStoredDimensions()
    )
    const [isExpanded, setIsExpanded] = useState(false)
    const [isResizing, setIsResizing] = useState(false)
    const latestDimensionsRef = useRef<ChatWindowDimensions>(dimensions)
    latestDimensionsRef.current = dimensions

    useEffect(() => {
        const handleWindowResize = () => {
            setDimensions((prev) => clampDimensions(prev.width, prev.height))
        }
        window.addEventListener('resize', handleWindowResize)
        return () => window.removeEventListener('resize', handleWindowResize)
    }, [])

    const toggleExpand = useCallback(() => {
        setIsExpanded((prev) => !prev)
    }, [])

    const effectiveDimensions = isExpanded
        ? clampDimensions(CHAT_EXPANDED_WIDTH, CHAT_EXPANDED_HEIGHT)
        : clampDimensions(dimensions.width, dimensions.height)

    const handleResizePointerDown = useCallback(
        (e: React.PointerEvent<HTMLElement>) => {
            if (e.button !== 0) return
            e.preventDefault()
            e.stopPropagation()

            const startX = e.clientX
            const startY = e.clientY
            const startDims = isExpanded
                ? clampDimensions(CHAT_EXPANDED_WIDTH, CHAT_EXPANDED_HEIGHT)
                : latestDimensionsRef.current

            if (isExpanded) {
                setIsExpanded(false)
                setDimensions(startDims)
            }
            setIsResizing(true)

            const onPointerMove = (moveEvent: PointerEvent) => {
                // Anchored bottom-right: dragging top-left corner outward increases size
                const deltaX = startX - moveEvent.clientX
                const deltaY = startY - moveEvent.clientY
                const next = clampDimensions(
                    startDims.width + deltaX,
                    startDims.height + deltaY
                )
                latestDimensionsRef.current = next
                setDimensions(next)
            }

            const finishResize = () => {
                setIsResizing(false)
                window.removeEventListener('pointermove', onPointerMove)
                window.removeEventListener('pointerup', finishResize)
                window.removeEventListener('pointercancel', finishResize)
                try {
                    localStorage.setItem(
                        STORAGE_KEY,
                        JSON.stringify(latestDimensionsRef.current)
                    )
                } catch {
                    // Ignore storage quota errors
                }
            }

            window.addEventListener('pointermove', onPointerMove)
            window.addEventListener('pointerup', finishResize)
            window.addEventListener('pointercancel', finishResize)
        },
        [isExpanded]
    )

    return {
        width: effectiveDimensions.width,
        height: effectiveDimensions.height,
        isExpanded,
        isResizing,
        toggleExpand,
        handleResizePointerDown,
    }
}
