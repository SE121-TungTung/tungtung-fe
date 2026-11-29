import { createPortal } from 'react-dom'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import type { HighlightToolbarState } from '@/hooks/useTextHighlighter'
import s from './HighlightToolbar.module.css'

interface ToolbarProps {
    state: HighlightToolbarState
    onAdd: (color: string) => void
    onRecolor?: (id: string, color: string) => void
    onRemove: (id: string) => void
    onSaveWord?: (selectedText: string) => void
}

const HIGHLIGHT_COLORS = [
    { label: 'Yellow', hex: '#fef08a', className: s.yellow },
    { label: 'Blue', hex: '#bae6fd', className: s.blue },
    { label: 'Pink', hex: '#fbcfe8', className: s.pink },
    { label: 'Green', hex: '#bbf7d0', className: s.green },
]

export default function HighlightToolbar({
    state,
    onAdd,
    onRecolor,
    onRemove,
    onSaveWord,
}: ToolbarProps) {
    if (typeof document === 'undefined') return null

    const isEditMode = state.mode === 'edit'

    return createPortal(
        <div
            data-highlight-toolbar="true"
            role="toolbar"
            aria-label="Text highlight toolbar"
            className={`${s.toolbar} ${
                state.placement === 'top' ? s.placementTop : s.placementBottom
            }`}
            style={{ top: state.top, left: state.left }}
            onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
            }}
        >
            <div className={s.swatchGroup}>
                {HIGHLIGHT_COLORS.map((color) => {
                    const isActive =
                        isEditMode && state.currentColor === color.hex
                    const actionLabel = isEditMode
                        ? `Change highlight to ${color.label}`
                        : `Highlight ${color.label}`
                    return (
                        <StyledTooltip
                            key={color.hex}
                            content={actionLabel}
                            placement={
                                state.placement === 'top' ? 'top' : 'bottom'
                            }
                        >
                            <button
                                type="button"
                                className={`${s.colorButton} ${color.className} ${
                                    isActive ? s.colorButtonActive : ''
                                }`}
                                onClick={() => {
                                    if (isEditMode && onRecolor) {
                                        onRecolor(state.highlightId, color.hex)
                                    } else {
                                        onAdd(color.hex)
                                    }
                                }}
                                aria-label={actionLabel}
                                aria-pressed={isActive}
                            >
                                {isActive && (
                                    <svg
                                        width="12"
                                        height="12"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                )}
                            </button>
                        </StyledTooltip>
                    )
                })}
            </div>

            {onSaveWord && (
                <>
                    <span className={s.divider} aria-hidden="true" />
                    <StyledTooltip
                        content="Save word or phrase to Flashcards"
                        placement={state.placement === 'top' ? 'top' : 'bottom'}
                    >
                        <button
                            type="button"
                            className={s.actionBtn}
                            onClick={() => onSaveWord(state.selectedText)}
                            aria-label="Save word to Flashcards"
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                                <line x1="12" y1="7" x2="12" y2="13" />
                                <line x1="9" y1="10" x2="15" y2="10" />
                            </svg>
                            <span>Save word</span>
                        </button>
                    </StyledTooltip>
                </>
            )}

            {isEditMode && (
                <>
                    <span className={s.divider} aria-hidden="true" />
                    <StyledTooltip
                        content="Remove highlight"
                        placement={state.placement === 'top' ? 'top' : 'bottom'}
                    >
                        <button
                            type="button"
                            className={`${s.actionBtn} ${s.removeBtn}`}
                            onClick={() => onRemove(state.highlightId)}
                            aria-label="Remove highlight"
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                <path d="M10 11v6" />
                                <path d="M14 11v6" />
                            </svg>
                            <span>Remove</span>
                        </button>
                    </StyledTooltip>
                </>
            )}
        </div>,
        document.body
    )
}
