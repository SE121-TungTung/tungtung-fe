import React, { useState, useRef, useEffect, useId } from 'react'
import s from './ChatInput.module.css'
import EmojiPicker, {
    Theme as EmojiTheme,
    type EmojiClickData,
} from 'emoji-picker-react'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import { PaperclipIcon, SendPlaneIcon, SmileIcon } from './MessageIcons'

interface ChatInputProps {
    onSendMessage: (text: string) => void
    disabled?: boolean
}

export const ChatInput: React.FC<ChatInputProps> = ({
    onSendMessage,
    disabled,
}) => {
    const [text, setText] = useState('')
    const [showEmoji, setShowEmoji] = useState(false)
    const emojiRef = useRef<HTMLDivElement>(null)
    const emojiBtnRef = useRef<HTMLButtonElement>(null)
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const inputId = useId()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)

    const adjustTextareaHeight = () => {
        const el = textareaRef.current
        if (!el) return
        if (
            typeof CSS !== 'undefined' &&
            CSS.supports('field-sizing', 'content')
        ) {
            return
        }
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 120)}px`
    }

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node
            if (
                emojiRef.current &&
                !emojiRef.current.contains(target) &&
                !emojiBtnRef.current?.contains(target)
            ) {
                setShowEmoji(false)
            }
        }
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setShowEmoji(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [])

    useEffect(() => {
        adjustTextareaHeight()
    }, [text])

    const handleSubmit = (e?: React.FormEvent) => {
        e?.preventDefault()
        if (disabled) return

        const messageToSend = text.trim()
        if (messageToSend) {
            onSendMessage(messageToSend)
            setText('')
            setShowEmoji(false)
            if (textareaRef.current) {
                textareaRef.current.style.height = ''
            }
        }
    }

    const handleEmojiClick = (emojiData: EmojiClickData) => {
        setText((prev) => prev + emojiData.emoji)
        textareaRef.current?.focus()
    }

    const handleAttachClick = () => {
        alert(
            'Tính năng gửi file cần tích hợp API Upload (Multipart form) từ Backend.'
        )
    }

    return (
        <div className={s.container}>
            {showEmoji && (
                <div className={s.emojiPickerContainer} ref={emojiRef}>
                    <EmojiPicker
                        theme={
                            theme === 'dark'
                                ? EmojiTheme.DARK
                                : EmojiTheme.LIGHT
                        }
                        onEmojiClick={handleEmojiClick}
                        width={300}
                        height={380}
                        previewConfig={{ showPreview: false }}
                    />
                </div>
            )}

            <form className={s.inputWrapper} onSubmit={handleSubmit}>
                <button
                    type="button"
                    className={s.iconBtn}
                    onClick={handleAttachClick}
                    disabled={disabled}
                    title="Đính kèm tập tin"
                    aria-label="Đính kèm tập tin"
                >
                    <PaperclipIcon size={19} />
                </button>

                <div className={s.composerBox}>
                    <label htmlFor={inputId} className="sr-only">
                        Nhập tin nhắn
                    </label>
                    <textarea
                        id={inputId}
                        ref={textareaRef}
                        rows={1}
                        className={s.textarea}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)"
                        disabled={disabled}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                if (
                                    e.nativeEvent.isComposing ||
                                    e.keyCode === 229
                                ) {
                                    return
                                }
                                handleSubmit()
                            }
                        }}
                    />

                    <button
                        ref={emojiBtnRef}
                        type="button"
                        className={s.emojiBtn}
                        onClick={() => setShowEmoji((prev) => !prev)}
                        title="Chèn biểu tượng cảm xúc"
                        aria-label="Chèn biểu tượng cảm xúc"
                        aria-expanded={showEmoji}
                    >
                        <SmileIcon size={19} />
                    </button>
                </div>

                <button
                    type="submit"
                    className={s.sendButton}
                    aria-label="Gửi tin nhắn"
                    title="Gửi tin nhắn"
                    disabled={disabled || !text.trim()}
                >
                    <SendPlaneIcon size={18} />
                </button>
            </form>
        </div>
    )
}
