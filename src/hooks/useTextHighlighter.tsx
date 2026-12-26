import { useState, useCallback, useEffect } from 'react'

export interface HighlightInfo {
    id: string
    text: string
    startOffset: number
    endOffset: number
    color: string
}

export type HighlightToolbarState =
    | {
          top: number
          left: number
          placement: 'top' | 'bottom'
          mode: 'add'
          range: Range
          selectedText: string
      }
    | {
          top: number
          left: number
          placement: 'top' | 'bottom'
          mode: 'edit'
          highlightId: string
          currentColor: string
          selectedText: string
      }

const STORAGE_KEY_PREFIX = 'readingHighlights_v2_'

function isValidHighlightItem(item: unknown): item is HighlightInfo {
    if (!item || typeof item !== 'object') return false
    const h = item as Record<string, unknown>
    return (
        typeof h.id === 'string' &&
        typeof h.text === 'string' &&
        typeof h.startOffset === 'number' &&
        typeof h.endOffset === 'number' &&
        h.endOffset > h.startOffset &&
        typeof h.color === 'string'
    )
}

function getAbsoluteCharOffset(
    container: HTMLElement,
    targetNode: Node,
    nodeOffset: number
): number | null {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
    let accumulated = 0
    let current = walker.nextNode()

    if (targetNode.nodeType === Node.TEXT_NODE) {
        while (current) {
            if (current === targetNode) {
                return accumulated + nodeOffset
            }
            accumulated += current.textContent?.length ?? 0
            current = walker.nextNode()
        }
        return null
    }

    // Element container endpoint: sum all text inside childNodes before nodeOffset
    const boundaryRange = document.createRange()
    boundaryRange.selectNodeContents(container)
    boundaryRange.setEnd(targetNode, nodeOffset)
    return boundaryRange.toString().length
}

function createRangeFromCharOffsets(
    container: HTMLElement,
    startOffset: number,
    endOffset: number
): Range | null {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
    let accumulated = 0
    let startNode: Node | null = null
    let startNodeOffset = 0
    let endNode: Node | null = null
    let endNodeOffset = 0

    let current = walker.nextNode()
    while (current) {
        const len = current.textContent?.length ?? 0
        const nextAcc = accumulated + len

        if (
            !startNode &&
            startOffset >= accumulated &&
            startOffset <= nextAcc
        ) {
            startNode = current
            startNodeOffset = startOffset - accumulated
        }
        if (!endNode && endOffset >= accumulated && endOffset <= nextAcc) {
            endNode = current
            endNodeOffset = endOffset - accumulated
            break
        }

        accumulated = nextAcc
        current = walker.nextNode()
    }

    if (!startNode || !endNode) return null
    const range = document.createRange()
    range.setStart(startNode, startNodeOffset)
    range.setEnd(endNode, endNodeOffset)
    return range.collapsed ? null : range
}

function mergeNonOverlappingHighlights(
    existing: HighlightInfo[],
    incoming: HighlightInfo
): HighlightInfo[] {
    const fullText = existing.reduce<HighlightInfo[]>((acc, item) => {
        // Keep completely before or after incoming
        if (
            item.endOffset <= incoming.startOffset ||
            item.startOffset >= incoming.endOffset
        ) {
            acc.push(item)
            return acc
        }

        // Split/trim existing portion before incoming
        if (item.startOffset < incoming.startOffset) {
            const cutLen = incoming.startOffset - item.startOffset
            acc.push({
                ...item,
                id: `${item.id}_l`,
                endOffset: incoming.startOffset,
                text: item.text.slice(0, cutLen),
            })
        }

        // Split/trim existing portion after incoming
        if (item.endOffset > incoming.endOffset) {
            const tailStart = incoming.endOffset - item.startOffset
            acc.push({
                ...item,
                id: `${item.id}_r`,
                startOffset: incoming.endOffset,
                text: item.text.slice(tailStart),
            })
        }

        return acc
    }, [])

    fullText.push(incoming)
    return fullText.sort((a, b) => a.startOffset - b.startOffset)
}

function computeFixedToolbarCoords(rect: DOMRect): {
    top: number
    left: number
    placement: 'top' | 'bottom'
} {
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1200
    const placement: 'top' | 'bottom' = rect.top < 68 ? 'bottom' : 'top'
    const top = placement === 'top' ? rect.top - 10 : rect.bottom + 10
    const rawLeft = rect.left + rect.width / 2
    const left = Math.min(Math.max(rawLeft, 24), viewportW - 24)
    return { top, left, placement }
}

export function useTextHighlighter(
    passageContainerRef: React.RefObject<HTMLDivElement | null>,
    testId: string,
    passageKey: string
) {
    const [highlights, setHighlights] = useState<HighlightInfo[]>([])
    const [toolbarState, setToolbarState] =
        useState<HighlightToolbarState | null>(null)

    const storageKey = `${STORAGE_KEY_PREFIX}${testId}_${passageKey}`

    const clearHighlightMarks = useCallback(() => {
        const container = passageContainerRef.current
        if (!container) return
        container
            .querySelectorAll('mark[data-highlight-id]')
            .forEach((mark) => {
                const parent = mark.parentNode
                if (!parent) return
                while (mark.firstChild) {
                    parent.insertBefore(mark.firstChild, mark)
                }
                parent.removeChild(mark)
                parent.normalize()
            })
    }, [passageContainerRef])

    const applyHighlights = useCallback(() => {
        const container = passageContainerRef.current
        if (!container) return

        clearHighlightMarks()
        if (highlights.length === 0) return

        // Apply in descending startOffset order so earlier text offsets never shift
        const descending = [...highlights].sort(
            (a, b) => b.startOffset - a.startOffset
        )

        descending.forEach((hl) => {
            try {
                const range = createRangeFromCharOffsets(
                    container,
                    hl.startOffset,
                    hl.endOffset
                )
                if (!range) return

                const mark = document.createElement('mark')
                mark.dataset.highlightId = hl.id
                mark.dataset.color = hl.color
                mark.className = 'highlight'

                const frag = range.extractContents()
                mark.appendChild(frag)
                range.insertNode(mark)
            } catch (err) {
                console.warn('Could not apply highlight:', hl.id, err)
            }
        })
    }, [clearHighlightMarks, highlights, passageContainerRef])

    useEffect(() => {
        setToolbarState(null)
        const stored = localStorage.getItem(storageKey)
        if (!stored) {
            setHighlights([])
            return
        }
        try {
            const parsed: unknown = JSON.parse(stored)
            if (Array.isArray(parsed)) {
                setHighlights(parsed.filter(isValidHighlightItem))
            } else {
                setHighlights([])
            }
        } catch {
            localStorage.removeItem(storageKey)
            setHighlights([])
        }
    }, [storageKey])

    useEffect(() => {
        applyHighlights()
    }, [applyHighlights])

    const handleMouseUp = useCallback(
        (e: MouseEvent) => {
            const container = passageContainerRef.current
            if (!container) return

            const target = e.target as HTMLElement | null
            if (
                target?.closest(
                    'input, textarea, select, option, button, [contenteditable="true"]'
                )
            ) {
                setToolbarState(null)
                return
            }

            const selection = window.getSelection()

            if (
                selection &&
                !selection.isCollapsed &&
                selection.rangeCount > 0
            ) {
                const range = selection.getRangeAt(0)
                const startEl =
                    range.startContainer.nodeType === Node.ELEMENT_NODE
                        ? (range.startContainer as HTMLElement)
                        : range.startContainer.parentElement
                const endEl =
                    range.endContainer.nodeType === Node.ELEMENT_NODE
                        ? (range.endContainer as HTMLElement)
                        : range.endContainer.parentElement
                if (
                    startEl?.closest(
                        'input, textarea, select, option, button, [contenteditable="true"]'
                    ) ||
                    endEl?.closest(
                        'input, textarea, select, option, button, [contenteditable="true"]'
                    )
                ) {
                    setToolbarState(null)
                    return
                }
                if (container.contains(range.commonAncestorContainer)) {
                    const selectedText = range.toString().trim()
                    if (selectedText.length > 0) {
                        const rect = range.getBoundingClientRect()
                        const pos = computeFixedToolbarCoords(rect)
                        setToolbarState({
                            ...pos,
                            mode: 'add',
                            range: range.cloneRange(),
                            selectedText,
                        })
                        return
                    }
                }
            }

            const clickedMark = target?.closest('mark[data-highlight-id]')
            if (clickedMark && container.contains(clickedMark)) {
                const id = (clickedMark as HTMLElement).dataset.highlightId
                if (id) {
                    const rect = clickedMark.getBoundingClientRect()
                    const pos = computeFixedToolbarCoords(rect)
                    const current = highlights.find((h) => h.id === id)
                    setToolbarState({
                        ...pos,
                        mode: 'edit',
                        highlightId: id,
                        currentColor:
                            (clickedMark as HTMLElement).dataset.color ||
                            current?.color ||
                            '#fef08a',
                        selectedText:
                            clickedMark.textContent?.trim() ||
                            current?.text ||
                            '',
                    })
                    selection?.removeAllRanges()
                    return
                }
            }

            setToolbarState(null)
        },
        [highlights, passageContainerRef]
    )

    useEffect(() => {
        const container = passageContainerRef.current
        if (!container) return

        container.addEventListener('mouseup', handleMouseUp)
        return () => {
            container.removeEventListener('mouseup', handleMouseUp)
        }
    }, [handleMouseUp, passageContainerRef])

    useEffect(() => {
        if (!toolbarState) return

        const dismiss = () => setToolbarState(null)
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                dismiss()
            }
        }
        const handleDocMouseDown = (e: MouseEvent) => {
            const target = e.target as HTMLElement | null
            if (target?.closest('[data-highlight-toolbar="true"]')) return
            if (
                passageContainerRef.current &&
                passageContainerRef.current.contains(target)
            ) {
                return
            }
            dismiss()
        }

        window.addEventListener('scroll', dismiss, true)
        window.addEventListener('resize', dismiss)
        window.addEventListener('keydown', handleKeyDown)
        document.addEventListener('mousedown', handleDocMouseDown)
        return () => {
            window.removeEventListener('scroll', dismiss, true)
            window.removeEventListener('resize', dismiss)
            window.removeEventListener('keydown', handleKeyDown)
            document.removeEventListener('mousedown', handleDocMouseDown)
        }
    }, [passageContainerRef, toolbarState])

    const addHighlight = useCallback(
        (color: string) => {
            const container = passageContainerRef.current
            if (!container || !toolbarState || toolbarState.mode !== 'add') {
                return
            }

            const { range, selectedText } = toolbarState
            const startOffset = getAbsoluteCharOffset(
                container,
                range.startContainer,
                range.startOffset
            )
            const endOffset = getAbsoluteCharOffset(
                container,
                range.endContainer,
                range.endOffset
            )

            if (
                startOffset === null ||
                endOffset === null ||
                endOffset <= startOffset
            ) {
                setToolbarState(null)
                return
            }

            const incoming: HighlightInfo = {
                id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                text: selectedText,
                startOffset,
                endOffset,
                color,
            }

            setHighlights((prev) => {
                const updated = mergeNonOverlappingHighlights(prev, incoming)
                localStorage.setItem(storageKey, JSON.stringify(updated))
                return updated
            })
            setToolbarState(null)
            window.getSelection()?.removeAllRanges()
        },
        [passageContainerRef, storageKey, toolbarState]
    )

    const recolorHighlight = useCallback(
        (id: string, color: string) => {
            setHighlights((prev) => {
                const updated = prev.map((h) =>
                    h.id === id ? { ...h, color } : h
                )
                localStorage.setItem(storageKey, JSON.stringify(updated))
                return updated
            })
            setToolbarState(null)
        },
        [storageKey]
    )

    const removeHighlight = useCallback(
        (id: string) => {
            setHighlights((prev) => {
                const updated = prev.filter((h) => h.id !== id)
                localStorage.setItem(storageKey, JSON.stringify(updated))
                return updated
            })
            setToolbarState(null)
        },
        [storageKey]
    )

    const clearAllHighlights = useCallback(() => {
        clearHighlightMarks()
        setHighlights([])
        localStorage.removeItem(storageKey)
        setToolbarState(null)
    }, [clearHighlightMarks, storageKey])

    const dismissToolbar = useCallback(() => {
        setToolbarState(null)
    }, [])

    return {
        toolbarState,
        highlightsCount: highlights.length,
        addHighlight,
        recolorHighlight,
        removeHighlight,
        clearAllHighlights,
        dismissToolbar,
    }
}
