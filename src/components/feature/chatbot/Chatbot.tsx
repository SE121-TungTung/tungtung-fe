import React, { useRef, useEffect, useState, useCallback, memo } from 'react'
import { useNavigate } from 'react-router-dom'
import s from './Chatbot.module.css'
import {
    useChatbotSession,
    type PortalChatMessage,
} from '@/hooks/useChatbotSession'
import { useResizableChatWindow } from '@/hooks/useResizableChatWindow'
import { ChatbotBotMessageContent } from './ChatbotMessageItems'
import UpgradeConsultationModal from '@/components/feature/guest/UpgradeConsultationModal'
import CloseIcon from '@/assets/X Mark.svg'
import SendIcon from '@/assets/Send Paper Plane.svg'
import ResetIcon from '@/assets/Refresh History.svg'
import ExpandIcon from '@/assets/Expand Arrows.svg'
import CollapseIcon from '@/assets/Collapse Arrows.svg'

interface ChatbotProps {
    isOpen: boolean
    onClose: () => void
}

const OpenInMessagesIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h7" />
        <path d="M16 3h5v5" />
        <path d="M15 9l6-6" />
    </svg>
)

const MessageList = memo(
    ({
        messages,
        isPending,
        onNavigate,
    }: {
        messages: PortalChatMessage[]
        isPending: boolean
        onNavigate: (route: string) => void
    }) => {
        const messagesEndRef = useRef<HTMLDivElement>(null)

        useEffect(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
        }, [messages, isPending])

        return (
            <div className={s.messagesContainer}>
                {messages.map((msg, index) => (
                    <div
                        key={msg.id || index}
                        className={`${s.message} ${s[msg.sender]}`}
                    >
                        {msg.sender === 'bot' ? (
                            <ChatbotBotMessageContent
                                msg={msg}
                                isStreamingHere={
                                    isPending && index === messages.length - 1
                                }
                                onNavigate={onNavigate}
                            />
                        ) : (
                            msg.text
                        )}
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>
        )
    }
)

export default function Chatbot({ isOpen, onClose }: ChatbotProps) {
    const navigate = useNavigate()
    const [showUpgradeModal, setShowUpgradeModal] = useState(false)
    const textareaRef = useRef<HTMLTextAreaElement>(null)

    const {
        messages,
        inputValue,
        setInputValue,
        isPending,
        isStudentAgent,
        isFreemiumUser,
        quotaRemaining,
        quotaLimit,
        quotaExceeded,
        quickPrompts,
        showQuickPrompts,
        submitQuestion,
        stopGenerating,
        clearChat,
        navigateToRoute,
    } = useChatbotSession({ consumePendingPrompt: isOpen })

    const {
        width,
        height,
        isExpanded,
        isResizing,
        toggleExpand,
        handleResizePointerDown,
    } = useResizableChatWindow()

    const adjustTextareaHeight = useCallback(() => {
        const el = textareaRef.current
        if (!el) return
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 124)}px`
    }, [])

    useEffect(() => {
        adjustTextareaHeight()
    }, [inputValue, adjustTextareaHeight])

    const handleSendMessage = async (e?: React.FormEvent) => {
        e?.preventDefault()
        if (quotaExceeded) return
        if (textareaRef.current) {
            textareaRef.current.style.height = ''
        }
        await submitQuestion(inputValue)
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            if (e.nativeEvent.isComposing || e.keyCode === 229) {
                return
            }
            void handleSendMessage()
        }
    }

    const handleOpenInMessages = () => {
        onClose()
        navigate('/messages?chat=ai')
    }

    const windowSizeVars = {
        '--chat-width': `${width}px`,
        '--chat-height': `${height}px`,
    } as React.CSSProperties

    return (
        <>
            <div
                className={`${s.overlay} ${isOpen ? s.open : ''}`}
                onClick={onClose}
            >
                <div
                    className={`${s.chatWindow} ${isOpen ? s.open : ''} ${isResizing ? s.resizing : ''}`}
                    style={windowSizeVars}
                    onClick={(e) => e.stopPropagation()}
                    role="dialog"
                    aria-label="Trợ lý ảo TungTung AI"
                >
                    <div
                        className={s.resizeHandle}
                        onPointerDown={handleResizePointerDown}
                        title="Kéo góc trên trái để thay đổi kích thước"
                        aria-hidden="true"
                    />

                    <header className={s.header}>
                        <div className={s.headerTitleGroup}>
                            <span className={s.headerTitle}>
                                Trợ lý ảo TungTung AI
                            </span>
                            {isFreemiumUser &&
                                quotaRemaining !== null &&
                                quotaLimit !== null && (
                                    <span className={s.quotaPill}>
                                        Còn {quotaRemaining}/{quotaLimit} lượt
                                    </span>
                                )}
                        </div>
                        <div className={s.headerActions}>
                            <button
                                type="button"
                                onClick={handleOpenInMessages}
                                className={s.closeBtn}
                                aria-label="Mở trong Tin nhắn"
                                title="Mở trong trang Tin nhắn"
                            >
                                <OpenInMessagesIcon />
                            </button>
                            <button
                                type="button"
                                onClick={toggleExpand}
                                className={`${s.closeBtn} ${s.expandBtnDesktop}`}
                                aria-label={
                                    isExpanded
                                        ? 'Thu gọn khung chat'
                                        : 'Mở rộng khung chat'
                                }
                                title={
                                    isExpanded
                                        ? 'Thu gọn khung chat'
                                        : 'Mở rộng khung chat'
                                }
                                aria-pressed={isExpanded}
                            >
                                <img
                                    src={isExpanded ? CollapseIcon : ExpandIcon}
                                    alt=""
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                onClick={clearChat}
                                className={s.closeBtn}
                                aria-label="Làm mới cuộc trò chuyện"
                                title="Làm mới cuộc trò chuyện"
                            >
                                <img src={ResetIcon} alt="Reset" />
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className={s.closeBtn}
                                aria-label="Đóng chatbot"
                                title="Đóng"
                            >
                                <img src={CloseIcon} alt="Close" />
                            </button>
                        </div>
                    </header>

                    <MessageList
                        messages={messages}
                        isPending={isPending}
                        onNavigate={navigateToRoute}
                    />

                    {isFreemiumUser && quotaExceeded && (
                        <div className={s.quotaCtaBar}>
                            <span className={s.quotaCtaText}>
                                Đã hết lượt miễn phí hôm nay.
                            </span>
                            <button
                                type="button"
                                className={s.quotaCtaBtn}
                                onClick={() => setShowUpgradeModal(true)}
                            >
                                Liên hệ nâng cấp
                            </button>
                        </div>
                    )}

                    {showQuickPrompts && (
                        <div className={s.suggestionsBar}>
                            <span className={s.suggestionsLabel}>Thử hỏi</span>
                            <div className={s.suggestionsList}>
                                {quickPrompts.map((prompt) => (
                                    <button
                                        key={prompt}
                                        type="button"
                                        className={s.suggestionChip}
                                        onClick={() =>
                                            void submitQuestion(prompt)
                                        }
                                    >
                                        {prompt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <form className={s.inputArea} onSubmit={handleSendMessage}>
                        <textarea
                            ref={textareaRef}
                            rows={1}
                            className={s.textarea}
                            placeholder={
                                isStudentAgent
                                    ? 'Hỏi bài tập, lịch học, mở trang hoặc tra cứu IELTS...'
                                    : 'Nhập câu hỏi... (Enter gửi, Shift+Enter xuống dòng)'
                            }
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyDown={handleKeyDown}
                            disabled={quotaExceeded}
                            autoFocus
                        />
                        {isPending ? (
                            <button
                                type="button"
                                className={s.stopBtn}
                                onClick={stopGenerating}
                                aria-label="Dừng trả lời"
                                title="Dừng trả lời"
                            >
                                <span
                                    className={s.stopSquareIcon}
                                    aria-hidden="true"
                                />
                            </button>
                        ) : (
                            <button
                                type="submit"
                                className={s.sendBtn}
                                aria-label="Gửi tin nhắn"
                                title="Gửi tin nhắn"
                                disabled={!inputValue.trim() || quotaExceeded}
                            >
                                <img src={SendIcon} alt="Send" />
                            </button>
                        )}
                    </form>
                </div>
            </div>

            <UpgradeConsultationModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                sourceContext="CHATBOT_QUOTA_UPGRADE"
            />
        </>
    )
}
