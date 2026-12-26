import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import s from './StyledTooltip.module.css'

export type TooltipPlacement =
    'top' | 'bottom' | 'left' | 'right' | 'bottom-start' | 'bottom-end'

export interface StyledTooltipProps {
    content: React.ReactNode
    children: React.ReactNode
    placement?: TooltipPlacement
    disabled?: boolean
}

interface TooltipCoords {
    top: number
    left: number
    resolvedPlacement: TooltipPlacement
}

const PLACEMENT_CLASS: Record<TooltipPlacement, string> = {
    top: s.placementTop,
    bottom: s.placementBottom,
    left: s.placementLeft,
    right: s.placementRight,
    'bottom-start': s.placementBottomStart,
    'bottom-end': s.placementBottomEnd,
}

export default function StyledTooltip({
    content,
    children,
    placement = 'top',
    disabled = false,
}: StyledTooltipProps) {
    const tooltipId = useId()
    const triggerRef = useRef<HTMLSpanElement | null>(null)
    const hideTimerRef = useRef<number | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    const [coords, setCoords] = useState<TooltipCoords | null>(null)

    const clearHideTimer = useCallback(() => {
        if (hideTimerRef.current !== null) {
            window.clearTimeout(hideTimerRef.current)
            hideTimerRef.current = null
        }
    }, [])

    const updatePosition = useCallback(() => {
        const el = triggerRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()

        let resolvedPlacement: TooltipPlacement = placement
        if (resolvedPlacement === 'top' && rect.top < 64) {
            resolvedPlacement = 'bottom'
        }
        if (
            resolvedPlacement === 'bottom' &&
            rect.right > window.innerWidth - 100
        ) {
            resolvedPlacement = 'bottom-end'
        }

        const padding = 16
        let top = 0
        let left = 0

        switch (resolvedPlacement) {
            case 'bottom':
                top = rect.bottom + 8
                left = Math.min(
                    Math.max(rect.left + rect.width / 2, padding),
                    window.innerWidth - padding
                )
                break
            case 'bottom-start':
                top = rect.bottom + 8
                left = Math.min(
                    Math.max(rect.left, padding),
                    window.innerWidth - padding
                )
                break
            case 'bottom-end':
                top = rect.bottom + 8
                left = Math.min(
                    Math.max(rect.right, padding),
                    window.innerWidth - padding
                )
                break
            case 'left':
                top = rect.top + rect.height / 2
                left = rect.left - 8
                break
            case 'right':
                top = rect.top + rect.height / 2
                left = rect.right + 8
                break
            case 'top':
            default:
                top = rect.top - 8
                left = Math.min(
                    Math.max(rect.left + rect.width / 2, padding),
                    window.innerWidth - padding
                )
                break
        }

        setCoords({ top, left, resolvedPlacement })
    }, [placement])

    const show = useCallback(() => {
        if (disabled || !content) return
        clearHideTimer()
        updatePosition()
        setIsOpen(true)
    }, [clearHideTimer, content, disabled, updatePosition])

    const scheduleHide = useCallback(() => {
        clearHideTimer()
        hideTimerRef.current = window.setTimeout(() => {
            setIsOpen(false)
        }, 80)
    }, [clearHideTimer])

    const hideImmediately = useCallback(() => {
        clearHideTimer()
        setIsOpen(false)
    }, [clearHideTimer])

    useEffect(() => {
        if (!isOpen) return

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                hideImmediately()
            }
        }
        const handleScrollOrResize = () => {
            hideImmediately()
        }

        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('scroll', handleScrollOrResize, true)
        window.addEventListener('resize', handleScrollOrResize)
        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('scroll', handleScrollOrResize, true)
            window.removeEventListener('resize', handleScrollOrResize)
        }
    }, [hideImmediately, isOpen])

    useEffect(() => clearHideTimer, [clearHideTimer])

    if (disabled || !content) {
        return <>{children}</>
    }

    let renderedChild = children
    if (React.isValidElement<Record<string, unknown>>(children)) {
        const existingDescribedBy =
            typeof children.props['aria-describedby'] === 'string'
                ? children.props['aria-describedby']
                : undefined
        renderedChild = React.cloneElement(children, {
            'aria-describedby': isOpen
                ? [existingDescribedBy, tooltipId].filter(Boolean).join(' ')
                : existingDescribedBy,
        })
    }

    return (
        <>
            <span
                ref={triggerRef}
                className={s.triggerWrap}
                onMouseEnter={show}
                onMouseLeave={scheduleHide}
                onFocus={show}
                onBlur={scheduleHide}
            >
                {renderedChild}
            </span>

            {isOpen &&
                coords &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        id={tooltipId}
                        role="tooltip"
                        className={`${s.tooltip} ${PLACEMENT_CLASS[coords.resolvedPlacement]}`}
                        style={{
                            top: coords.top,
                            left: coords.left,
                        }}
                        onMouseEnter={clearHideTimer}
                        onMouseLeave={scheduleHide}
                    >
                        <div className={s.tooltipBody}>{content}</div>
                    </div>,
                    document.body
                )}
        </>
    )
}
