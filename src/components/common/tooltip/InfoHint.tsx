import StyledTooltip from './StyledTooltip'
import s from './InfoHint.module.css'

export interface InfoHintProps {
    text: string
    placement?: 'top' | 'bottom'
    ariaLabel?: string
}

export default function InfoHint({
    text,
    placement = 'top',
    ariaLabel = 'Giải thích thêm',
}: InfoHintProps) {
    return (
        <StyledTooltip content={text} placement={placement}>
            <button
                type="button"
                className={s.hintBtn}
                aria-label={ariaLabel}
                onClick={(e) => e.stopPropagation()}
            >
                <svg
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="10" opacity="0" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                </svg>
            </button>
        </StyledTooltip>
    )
}
