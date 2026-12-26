import React from 'react'
import StyledTooltip, {
    type TooltipPlacement,
} from '@/components/common/tooltip/StyledTooltip'

export type { TooltipPlacement }

interface TooltipProps {
    children: React.ReactNode
    content: React.ReactNode
    placement?: TooltipPlacement
}

/**
 * Unified alias wrapping `common/tooltip/StyledTooltip` so existing consumers
 * gain full keyboard/ARIA accessibility and consistent theme styling.
 */
export function Tooltip({
    children,
    content,
    placement = 'top',
}: TooltipProps) {
    return (
        <StyledTooltip content={content} placement={placement}>
            {children}
        </StyledTooltip>
    )
}
