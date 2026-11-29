import React from 'react'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import s from './FlagReviewButton.module.css'

interface FlagReviewButtonProps {
    isReviewed?: boolean
    onToggle?: () => void
}

export const FlagReviewButton: React.FC<FlagReviewButtonProps> = ({
    isReviewed,
    onToggle,
}) => {
    if (!onToggle) return null

    const tooltipLabel = isReviewed ? 'Remove review flag' : 'Flag for review'

    return (
        <StyledTooltip content={tooltipLabel}>
            <button
                type="button"
                className={`${s.flagBtn} ${isReviewed ? s.flagged : ''}`}
                onClick={(e) => {
                    e.stopPropagation()
                    onToggle()
                }}
                aria-label={tooltipLabel}
                aria-pressed={Boolean(isReviewed)}
            >
                <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill={isReviewed ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={s.flagIcon}
                    aria-hidden="true"
                >
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                    <line x1="4" y1="22" x2="4" y2="15" />
                </svg>
            </button>
        </StyledTooltip>
    )
}
