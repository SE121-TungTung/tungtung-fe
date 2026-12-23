import { useEffect, useRef, type ReactNode } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import Placeholder from '@tiptap/extension-placeholder'
import { TableKit } from '@tiptap/extension-table'
import s from './RichMarkdownEditor.module.css'

export interface RichMarkdownEditorProps {
    id: string
    labelId?: string
    value: string
    onChange: (markdown: string) => void
    placeholder?: string
    rows?: number
    disabled?: boolean
    mode?: 'light' | 'dark'
    extraActions?: ReactNode
    onTextSelect?: (selectedText: string) => void
    focusTrigger?: number
}

export default function RichMarkdownEditor({
    id,
    labelId,
    value,
    onChange,
    placeholder = '',
    rows = 4,
    disabled = false,
    mode = 'light',
    extraActions,
    onTextSelect,
    focusTrigger,
}: RichMarkdownEditorProps) {
    const lastEmittedRef = useRef<string>(value ?? '')
    const onChangeRef = useRef(onChange)
    const onTextSelectRef = useRef(onTextSelect)

    onChangeRef.current = onChange
    onTextSelectRef.current = onTextSelect

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3] },
                underline: false,
            }),
            Markdown,
            Placeholder.configure({
                placeholder,
            }),
            TableKit.configure({
                table: { resizable: false },
            }),
        ],
        content: value || '',
        contentType: 'markdown',
        editable: !disabled,
        editorProps: {
            attributes: {
                id,
                role: 'textbox',
                'aria-multiline': 'true',
                ...(labelId ? { 'aria-labelledby': labelId } : {}),
                class: s.proseMirror,
            },
        },
        onUpdate({ editor: currentEditor }) {
            const md = currentEditor.getMarkdown()
            lastEmittedRef.current = md
            onChangeRef.current(md)
        },
        onSelectionUpdate({ editor: currentEditor }) {
            const cb = onTextSelectRef.current
            if (!cb) return
            const { from, to } = currentEditor.state.selection
            if (to <= from) return
            const text = currentEditor.state.doc
                .textBetween(from, to, ' ')
                .replace(/\s+/g, ' ')
                .trim()
            if (text.length >= 4) {
                cb(text)
            }
        },
    })

    const editorState = useEditorState({
        editor,
        selector: ({ editor: ed }) => {
            if (!ed) {
                return {
                    bold: false,
                    italic: false,
                    h2: false,
                    h3: false,
                    bulletList: false,
                    orderedList: false,
                    blockquote: false,
                    inTable: false,
                    canUndo: false,
                    canRedo: false,
                }
            }
            return {
                bold: ed.isActive('bold'),
                italic: ed.isActive('italic'),
                h2: ed.isActive('heading', { level: 2 }),
                h3: ed.isActive('heading', { level: 3 }),
                bulletList: ed.isActive('bulletList'),
                orderedList: ed.isActive('orderedList'),
                blockquote: ed.isActive('blockquote'),
                inTable: ed.isActive('table'),
                canUndo: ed.can().undo(),
                canRedo: ed.can().redo(),
            }
        },
    })

    // Sync external value changes (AI import, reset all, insert blank, edit page load)
    useEffect(() => {
        if (!editor) return
        const nextVal = value ?? ''
        if (nextVal !== lastEmittedRef.current) {
            lastEmittedRef.current = nextVal
            editor.commands.setContent(nextVal, {
                contentType: 'markdown',
                emitUpdate: false,
            })
        }
    }, [editor, value])

    useEffect(() => {
        if (!editor) return
        editor.setEditable(!disabled)
    }, [editor, disabled])

    useEffect(() => {
        if (!editor || !focusTrigger) return
        editor.commands.focus()
    }, [editor, focusTrigger])

    const minHeight = Math.max(96, rows * 24)
    const preventFocusLoss = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault()
    }

    return (
        <div
            className={[
                s.shell,
                mode === 'dark' ? s.dark : '',
                disabled ? s.disabled : '',
            ]
                .filter(Boolean)
                .join(' ')}
        >
            <div
                className={s.toolbar}
                role="toolbar"
                aria-label="Thanh công cụ định dạng văn bản"
            >
                <div className={s.group}>
                    <button
                        type="button"
                        className={[
                            s.toolBtn,
                            editorState?.bold ? s.active : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.bold)}
                        title="In đậm (Ctrl+B)"
                        aria-label="In đậm"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().toggleBold().run()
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
                        className={[
                            s.toolBtn,
                            editorState?.italic ? s.active : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.italic)}
                        title="In nghiêng (Ctrl+I)"
                        aria-label="In nghiêng"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().toggleItalic().run()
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
                        className={[s.toolBtn, editorState?.h2 ? s.active : '']
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.h2)}
                        title="Tiêu đề lớn (H2)"
                        aria-label="Tiêu đề lớn"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor
                                ?.chain()
                                .focus()
                                .toggleHeading({ level: 2 })
                                .run()
                        }
                    >
                        H2
                    </button>
                    <button
                        type="button"
                        className={[s.toolBtn, editorState?.h3 ? s.active : '']
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.h3)}
                        title="Tiêu đề phụ (H3)"
                        aria-label="Tiêu đề phụ"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor
                                ?.chain()
                                .focus()
                                .toggleHeading({ level: 3 })
                                .run()
                        }
                    >
                        H3
                    </button>
                </div>

                <span className={s.divider} aria-hidden="true" />

                <div className={s.group}>
                    <button
                        type="button"
                        className={[
                            s.toolBtn,
                            editorState?.bulletList ? s.active : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.bulletList)}
                        title="Danh sách chấm đầu dòng"
                        aria-label="Danh sách chấm đầu dòng"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().toggleBulletList().run()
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
                        className={[
                            s.toolBtn,
                            editorState?.orderedList ? s.active : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.orderedList)}
                        title="Danh sách đánh số"
                        aria-label="Danh sách đánh số"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().toggleOrderedList().run()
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
                        className={[
                            s.toolBtn,
                            editorState?.blockquote ? s.active : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        disabled={disabled || !editor}
                        aria-pressed={Boolean(editorState?.blockquote)}
                        title="Trích dẫn"
                        aria-label="Trích dẫn"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().toggleBlockquote().run()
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
                        disabled={disabled || !editor}
                        title="Chèn bảng 3 cột"
                        aria-label="Chèn bảng 3 cột"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor
                                ?.chain()
                                .focus()
                                .insertTable({
                                    rows: 3,
                                    cols: 3,
                                    withHeaderRow: true,
                                })
                                .run()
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
                        disabled={disabled || !editor}
                        title="Đường kẻ ngang"
                        aria-label="Đường kẻ ngang"
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().setHorizontalRule().run()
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

                <span className={s.divider} aria-hidden="true" />

                <div className={s.group}>
                    <button
                        type="button"
                        className={s.toolBtn}
                        disabled={disabled || !editorState?.canUndo}
                        title="Hoàn tác (Ctrl+Z)"
                        aria-label="Hoàn tác"
                        onMouseDown={preventFocusLoss}
                        onClick={() => editor?.chain().focus().undo().run()}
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
                            <path d="M3 7v6h6" />
                            <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        className={s.toolBtn}
                        disabled={disabled || !editorState?.canRedo}
                        title="Làm lại (Ctrl+Y)"
                        aria-label="Làm lại"
                        onMouseDown={preventFocusLoss}
                        onClick={() => editor?.chain().focus().redo().run()}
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
                            <path d="M21 7v6h-6" />
                            <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
                        </svg>
                    </button>
                </div>

                {extraActions && (
                    <div className={s.extraSlot}>{extraActions}</div>
                )}
            </div>

            <div
                className={s.editorBody}
                style={{ minHeight: `${minHeight}px` }}
                onClick={(e) => {
                    if (e.target === e.currentTarget && editor && !disabled) {
                        editor.commands.focus('end')
                    }
                }}
            >
                <EditorContent editor={editor} />
            </div>

            {editorState?.inTable && !disabled && (
                <div className={s.tableActions}>
                    <button
                        type="button"
                        className={s.tableActionBtn}
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().addRowAfter().run()
                        }
                    >
                        + Hàng
                    </button>
                    <button
                        type="button"
                        className={s.tableActionBtn}
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().addColumnAfter().run()
                        }
                    >
                        + Cột
                    </button>
                    <button
                        type="button"
                        className={s.tableActionBtn}
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().deleteRow().run()
                        }
                    >
                        − Hàng
                    </button>
                    <button
                        type="button"
                        className={s.tableActionBtn}
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().deleteColumn().run()
                        }
                    >
                        − Cột
                    </button>
                    <button
                        type="button"
                        className={s.tableActionBtn}
                        onMouseDown={preventFocusLoss}
                        onClick={() =>
                            editor?.chain().focus().deleteTable().run()
                        }
                    >
                        Xóa bảng
                    </button>
                </div>
            )}
        </div>
    )
}
