import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import s from './StyledTooltip.module.css'

export interface StyledTooltipProps {
    content: React.ReactNode
    children: React.ReactElement<Record<string, unknown>>
    placement?: 'top' | 'bottom'
    disabled?: boolean
}

interface TooltipCoords {
    top: number
    left: number
    resolvedPlacement: 'top' | 'bottom'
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
        const resolvedPlacement: 'top' | 'bottom' =
            placement === 'top' && rect.top < 64 ? 'bottom' : placement

        const rawLeft = rect.left + rect.width / 2
        const padding = 16
        const clampedLeft = Math.min(
            Math.max(rawLeft, padding),
            window.innerWidth - padding
        )
        const top = resolvedPlacement === 'top' ? rect.top - 8 : rect.bottom + 8

        setCoords({
            top,
            left: clampedLeft,
            resolvedPlacement,
        })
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
        return children
    }

    const existingDescribedBy =
        typeof children.props['aria-describedby'] === 'string'
            ? children.props['aria-describedby']
            : undefined

    const childWithAria = React.cloneElement(children, {
        'aria-describedby': isOpen
            ? [existingDescribedBy, tooltipId].filter(Boolean).join(' ')
            : existingDescribedBy,
    })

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
                {childWithAria}
            </span>

            {isOpen &&
                coords &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        id={tooltipId}
                        role="tooltip"
                        className={`${s.tooltip} ${
                            coords.resolvedPlacement === 'top'
                                ? s.placementTop
                                : s.placementBottom
                        }`}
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
