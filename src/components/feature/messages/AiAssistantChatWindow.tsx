import React, { useRef, useEffect, useState, useCallback } from 'react'
import { useChatbotSession } from '@/hooks/useChatbotSession'
import { ChatbotBotMessageContent } from '@/components/feature/chatbot/ChatbotMessageItems'
import UpgradeConsultationModal from '@/components/feature/guest/UpgradeConsultationModal'
import { useDialog } from '@/hooks/useDialog'
import { ArrowLeftIcon, SendPlaneIcon } from './MessageIcons'
import RobotIcon from '@/assets/Robot.svg'
import ResetIcon from '@/assets/Refresh History.svg'
import s from './AiAssistantChatWindow.module.css'

interface AiAssistantChatWindowProps {
    onCloseChat: () => void
}

const formatTime = (iso?: string): string => {
    if (!iso) return ''
    try {
        return new Date(iso).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return ''
    }
}

export const AiAssistantChatWindow: React.FC<AiAssistantChatWindowProps> = ({
    onCloseChat,
}) => {
    const { confirm } = useDialog()
    const [showUpgradeModal, setShowUpgradeModal] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)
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
    } = useChatbotSession({ consumePendingPrompt: true })

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isPending])

    const adjustTextareaHeight = useCallback(() => {
        const el = textareaRef.current
        if (!el) return
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 128)}px`
    }, [])

    useEffect(() => {
        adjustTextareaHeight()
    }, [inputValue, adjustTextareaHeight])

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault()
        if (quotaExceeded || isPending) return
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
            void handleSubmit()
        }
    }

    const handleClearConfirm = async () => {
        const ok = await confirm({
            title: 'Làm mới cuộc trò chuyện?',
            message:
                'Toàn bộ lịch sử trao đổi với Trợ lý ảo TungTung AI trên thiết bị này sẽ được đặt lại.',
            type: 'confirm',
            confirmText: 'Làm mới',
            cancelText: 'Hủy',
        })
        if (ok) {
            clearChat()
        }
    }

    return (
        <div className={s.window}>
            <header className={s.header}>
                <div className={s.headerLeft}>
                    <button
                        type="button"
                        onClick={onCloseChat}
                        className={`${s.headerIconBtn} ${s.backButton}`}
                        aria-label="Quay lại danh sách chat"
                    >
                        <ArrowLeftIcon size={20} />
                    </button>

                    <div className={s.avatarWrapper}>
                        <div className={s.aiAvatar}>
                            <img src={RobotIcon} alt="" aria-hidden="true" />
                        </div>
                        <span
                            className={s.onlineBadge}
                            aria-label="Luôn sẵn sàng"
                        />
                    </div>

                    <div className={s.headerInfo}>
                        <div className={s.chatNameRow}>
                            <h3 className={s.chatName}>
                                Trợ lý ảo TungTung AI
                            </h3>
                            <span className={s.aiBadge}>AI</span>
                            {isFreemiumUser &&
                                quotaRemaining !== null &&
                                quotaLimit !== null && (
                                    <span className={s.quotaBadge}>
                                        Còn {quotaRemaining}/{quotaLimit} lượt
                                    </span>
                                )}
                        </div>
                        <p className={s.chatStatus}>
                            {isStudentAgent
                                ? 'Hỗ trợ học tập, lịch học & bài tập 24/7'
                                : 'Tư vấn lộ trình IELTS & giải đáp học vụ 24/7'}
                        </p>
                    </div>
                </div>

                <div className={s.headerActions}>
                    <button
                        type="button"
                        onClick={() => void handleClearConfirm()}
                        className={s.headerIconBtn}
                        aria-label="Làm mới cuộc trò chuyện"
                        title="Làm mới cuộc trò chuyện"
                    >
                        <img
                            src={ResetIcon}
                            alt=""
                            className={s.resetIcon}
                            aria-hidden="true"
                        />
                    </button>
                </div>
            </header>

            <div className={s.messageList}>
                {messages.map((msg, idx) => {
                    const isUser = msg.sender === 'user'
                    return (
                        <div
                            key={msg.id || idx}
                            className={`${s.bubbleRow} ${isUser ? s.sent : s.received}`}
                        >
                            {!isUser && (
                                <div className={s.botMiniAvatar}>
                                    <img
                                        src={RobotIcon}
                                        alt=""
                                        aria-hidden="true"
                                    />
                                </div>
                            )}

                            <div
                                className={`${s.bubble} ${isUser ? s.userBubble : s.botBubble}`}
                            >
                                {isUser ? (
                                    <div className={s.userText}>{msg.text}</div>
                                ) : (
                                    <ChatbotBotMessageContent
                                        msg={msg}
                                        isStreamingHere={
                                            isPending &&
                                            idx === messages.length - 1
                                        }
                                        onNavigate={navigateToRoute}
                                    />
                                )}
                                <div className={s.metaRow}>
                                    <span className={s.timestamp}>
                                        {formatTime(msg.createdAt)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )
                })}
                <div ref={messagesEndRef} />
            </div>

            {isFreemiumUser && quotaExceeded && (
                <div className={s.quotaBanner}>
                    <span className={s.quotaBannerText}>
                        Bạn đã hết lượt hỏi AI miễn phí hôm nay (
                        {quotaLimit ?? 10}/{quotaLimit ?? 10}).
                    </span>
                    <button
                        type="button"
                        className={s.quotaUpgradeBtn}
                        onClick={() => setShowUpgradeModal(true)}
                    >
                        Liên hệ nâng cấp khóa học
                    </button>
                </div>
            )}

            {showQuickPrompts && (
                <div className={s.promptsBar}>
                    <span className={s.promptsLabel}>Gợi ý câu hỏi</span>
                    <div className={s.promptsList}>
                        {quickPrompts.map((prompt) => (
                            <button
                                key={prompt}
                                type="button"
                                className={s.promptChip}
                                onClick={() => void submitQuestion(prompt)}
                            >
                                {prompt}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <footer className={s.footer}>
                <form className={s.composerForm} onSubmit={handleSubmit}>
                    <div className={s.composerBox}>
                        <textarea
                            ref={textareaRef}
                            rows={1}
                            className={s.textarea}
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder={
                                isStudentAgent
                                    ? 'Hỏi lịch học, bài tập, mở trang hoặc kiến thức IELTS... (Enter gửi, Shift+Enter xuống dòng)'
                                    : 'Nhập câu hỏi cho Trợ lý AI... (Enter gửi, Shift+Enter xuống dòng)'
                            }
                            disabled={quotaExceeded}
                            aria-label="Nhập câu hỏi cho Trợ lý ảo TungTung AI"
                        />
                    </div>
                    {isPending ? (
                        <button
                            type="button"
                            className={s.stopButton}
                            onClick={stopGenerating}
                            aria-label="Dừng trả lời"
                            title="Dừng trả lời"
                        >
                            <span className={s.stopSquare} aria-hidden="true" />
                        </button>
                    ) : (
                        <button
                            type="submit"
                            className={s.sendButton}
                            disabled={!inputValue.trim() || quotaExceeded}
                            aria-label="Gửi tin nhắn"
                            title="Gửi tin nhắn"
                        >
                            <SendPlaneIcon size={18} />
                        </button>
                    )}
                </form>
            </footer>

            <UpgradeConsultationModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                sourceContext="CHATBOT_QUOTA_UPGRADE"
            />
        </div>
    )
}
