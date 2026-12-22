import type { ReactNode, RefObject } from 'react'
import s from './MarkdownToolbar.module.css'

export interface MarkdownToolbarProps {
    textareaRef: RefObject<HTMLTextAreaElement | null>
    value: string
    disabled?: boolean
    onApply: (nextValue: string, selStart: number, selEnd: number) => void
    extraActions?: ReactNode
}

function wrapSelection(
    value: string,
    start: number,
    end: number,
    prefix: string,
    suffix: string,
    placeholder: string
) {
    const selected = value.slice(start, end)
    const inner = selected || placeholder
    const nextValue =
        value.slice(0, start) + prefix + inner + suffix + value.slice(end)
    return {
        nextValue,
        selStart: start + prefix.length,
        selEnd: start + prefix.length + inner.length,
    }
}

function prefixSelectedLines(
    value: string,
    start: number,
    end: number,
    marker: string | ((idx: number) => string)
) {
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1
    const rawLineEnd = value.indexOf('\n', end)
    const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd
    const block = value.slice(lineStart, lineEnd)
    const lines = block.split('\n')
    const transformed = lines
        .map((line, idx) => {
            const m = typeof marker === 'function' ? marker(idx) : marker
            if (!line.trim()) return `${m}`
            return `${m}${line}`
        })
        .join('\n')
    const nextValue =
        value.slice(0, lineStart) + transformed + value.slice(lineEnd)
    return {
        nextValue,
        selStart: lineStart,
        selEnd: lineStart + transformed.length,
    }
}

function insertBlock(value: string, start: number, end: number, block: string) {
    const needsLeadingNewline = start > 0 && value[start - 1] !== '\n'
    const needsTrailingNewline = end < value.length && value[end] !== '\n'
    const insert = `${needsLeadingNewline ? '\n\n' : ''}${block}${needsTrailingNewline ? '\n\n' : ''}`
    const nextValue = value.slice(0, start) + insert + value.slice(end)
    const caret = start + insert.length
    return { nextValue, selStart: caret, selEnd: caret }
}

export default function MarkdownToolbar({
    textareaRef,
    value,
    disabled = false,
    onApply,
    extraActions,
}: MarkdownToolbarProps) {
    const runTransform = (
        fn: (
            val: string,
            start: number,
            end: number
        ) => { nextValue: string; selStart: number; selEnd: number }
    ) => {
        if (disabled) return
        const el = textareaRef.current
        const start = el?.selectionStart ?? value.length
        const end = el?.selectionEnd ?? value.length
        const { nextValue, selStart, selEnd } = fn(value, start, end)
        onApply(nextValue, selStart, selEnd)
        requestAnimationFrame(() => {
            const node = textareaRef.current
            if (node) {
                node.focus()
                node.setSelectionRange(selStart, selEnd)
            }
        })
    }

    return (
        <div
            className={s.toolbar}
            role="toolbar"
            aria-label="Thanh công cụ định dạng văn bản"
        >
            <div className={s.group}>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="In đậm (Ctrl+B)"
                    aria-label="In đậm"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            wrapSelection(v, a, b, '**', '**', 'chữ đậm')
                        )
                    }
                >
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
                        <path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="In nghiêng (Ctrl+I)"
                    aria-label="In nghiêng"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            wrapSelection(v, a, b, '*', '*', 'chữ nghiêng')
                        )
                    }
                >
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <line x1="19" y1="4" x2="10" y2="4" />
                        <line x1="14" y1="20" x2="5" y2="20" />
                        <line x1="15" y1="4" x2="9" y2="20" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Tiêu đề lớn (H2)"
                    aria-label="Tiêu đề lớn"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            prefixSelectedLines(v, a, b, '## ')
                        )
                    }
                >
                    H2
                </button>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Tiêu đề phụ (H3)"
                    aria-label="Tiêu đề phụ"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            prefixSelectedLines(v, a, b, '### ')
                        )
                    }
                >
                    H3
                </button>
            </div>

            <span className={s.divider} aria-hidden="true" />

            <div className={s.group}>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Danh sách chấm đầu dòng"
                    aria-label="Danh sách chấm đầu dòng"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            prefixSelectedLines(v, a, b, '- ')
                        )
                    }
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
                        <line x1="8" y1="6" x2="21" y2="6" />
                        <line x1="8" y1="12" x2="21" y2="12" />
                        <line x1="8" y1="18" x2="21" y2="18" />
                        <circle cx="4" cy="6" r="1" fill="currentColor" />
                        <circle cx="4" cy="12" r="1" fill="currentColor" />
                        <circle cx="4" cy="18" r="1" fill="currentColor" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Danh sách đánh số"
                    aria-label="Danh sách đánh số"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            prefixSelectedLines(
                                v,
                                a,
                                b,
                                (idx) => `${idx + 1}. `
                            )
                        )
                    }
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
                        <line x1="10" y1="6" x2="21" y2="6" />
                        <line x1="10" y1="12" x2="21" y2="12" />
                        <line x1="10" y1="18" x2="21" y2="18" />
                        <path d="M4 6h1v4" />
                        <path d="M4 10h2" />
                        <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Trích dẫn"
                    aria-label="Trích dẫn"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            prefixSelectedLines(v, a, b, '> ')
                        )
                    }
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
                        <path d="M3 21c3 0 7-1 7-8V5H3v8h4c0 5-4 6-4 8Z" />
                        <path d="M14 21c3 0 7-1 7-8V5h-7v8h4c0 5-4 6-4 8Z" />
                    </svg>
                </button>
            </div>

            <span className={s.divider} aria-hidden="true" />

            <div className={s.group}>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Chèn bảng 3 cột"
                    aria-label="Chèn bảng 3 cột"
                    onClick={() =>
                        runTransform((v, a, b) =>
                            insertBlock(
                                v,
                                a,
                                b,
                                '| Cột 1 | Cột 2 | Cột 3 |\n| --- | --- | --- |\n| Nội dung | Nội dung | Nội dung |'
                            )
                        )
                    }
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
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <line x1="3" y1="9" x2="21" y2="9" />
                        <line x1="3" y1="15" x2="21" y2="15" />
                        <line x1="9" y1="3" x2="9" y2="21" />
                        <line x1="15" y1="3" x2="15" y2="21" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={s.toolBtn}
                    disabled={disabled}
                    title="Đường kẻ ngang"
                    aria-label="Đường kẻ ngang"
                    onClick={() =>
                        runTransform((v, a, b) => insertBlock(v, a, b, '---'))
                    }
                >
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <line x1="4" y1="12" x2="20" y2="12" />
                    </svg>
                </button>
            </div>

            {extraActions && <div className={s.extraSlot}>{extraActions}</div>}
        </div>
    )
}
