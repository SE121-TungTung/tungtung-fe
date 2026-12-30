import React, { useState, useRef, useEffect, useCallback } from 'react'
import { publicApi } from '@/lib/public'
import { API, getAccessToken } from '@/lib/api'
import { getMyQuotas } from '@/lib/users'
import {
    applyChatbotStreamPacket,
    formatCitationSnippet,
    normalizeChatbotMarkdown,
    type AgentToolCallEvent,
    type AgentUiActionEvent,
    type ChatbotSourceCitation,
    type ChatbotStreamPacket,
} from '@/lib/chatbot'
import { AgentToolStatusList } from './ChatbotMessageItems'
import { useResizableChatWindow } from '@/hooks/useResizableChatWindow'
import { useSession } from '@/stores/session.store'
import { getEffectivePageContext } from '@/stores/pageContext.store'
import { useLocation, useNavigate } from 'react-router-dom'
import RobotIcon from '@/assets/Robot.svg'
import BookOpenIcon from '@/assets/Book Open.svg'
import CloseIcon from '@/assets/X Mark.svg'
import SendIcon from '@/assets/Send Paper Plane.svg'
import ResetIcon from '@/assets/Refresh History.svg'
import ExpandIcon from '@/assets/Expand Arrows.svg'
import CollapseIcon from '@/assets/Collapse Arrows.svg'
import UpgradeConsultationModal from '@/components/feature/guest/UpgradeConsultationModal'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import s from './ChatbotWidget.module.css'

interface Message {
    role: 'user' | 'assistant'
    content: string
    sources?: ChatbotSourceCitation[]
    toolCalls?: AgentToolCallEvent[]
    uiActions?: AgentUiActionEvent[]
    fallbackNotice?: string
    stoppedByUser?: boolean
}

const WidgetCitationBadge = ({
    sources,
}: {
    sources: ChatbotSourceCitation[]
}) => {
    const [open, setOpen] = useState(false)
    const [selectedIdx, setSelectedIdx] = useState(0)

    if (!sources || sources.length === 0) return null

    return (
        <div className={s.citationBox}>
            <button
                type="button"
                className={s.citationBadge}
                onClick={() => setOpen((prev) => !prev)}
            >
                <img
                    src={BookOpenIcon}
                    alt=""
                    className={s.citationIcon}
                    aria-hidden="true"
                />
                <span>Nguồn trích dẫn ({sources.length})</span>
            </button>
            {open && sources[selectedIdx] && (
                <div className={s.citationDropdown}>
                    <div className={s.citationPills}>
                        {sources.map((src, idx) => (
                            <button
                                key={`${src.doc_id}-${idx}`}
                                type="button"
                                className={`${s.citationPillItem} ${selectedIdx === idx ? s.citationPillActive : ''}`}
                                onClick={() => setSelectedIdx(idx)}
                            >
                                [{idx + 1}] {src.title}
                            </button>
                        ))}
                    </div>
                    <div className={s.citationCard}>
                        <div className={s.citationCardTitle}>
                            {sources[selectedIdx].title}
                        </div>
                        <p className={s.citationCardSnippet}>
                            &ldquo;
                            {formatCitationSnippet(
                                sources[selectedIdx].snippet
                            )}
                            &rdquo;
                        </p>
                    </div>
                </div>
            )}
        </div>
    )
}

export default function ChatbotWidget() {
    const navigate = useNavigate()
    const location = useLocation()
    const { isAuthenticated, user } = useSession()
    const isFreemiumAccount =
        isAuthenticated &&
        (user?.role === 'guest_student' || user?.role === 'guest')

    const [isOpen, setIsOpen] = useState(false)
    const [messages, setMessages] = useState<Message[]>([])
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [quotaExceeded, setQuotaExceeded] = useState(false)
    const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null)
    const [quotaLimit, setQuotaLimit] = useState<number>(5)
    const [showUpgradeModal, setShowUpgradeModal] = useState(false)

    const messagesEndRef = useRef<HTMLDivElement>(null)
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const abortControllerRef = useRef<AbortController | null>(null)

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
    }, [input, adjustTextareaHeight])

    const refreshQuota = useCallback(async () => {
        if (!isAuthenticated) {
            try {
                const quota = await publicApi.getPublicQuota()
                const remaining = quota?.chatbot?.remaining
                const limit = quota?.chatbot?.limit ?? 5
                if (typeof limit === 'number') {
                    setQuotaLimit(limit)
                }
                if (typeof remaining === 'number') {
                    setQuotaRemaining(remaining)
                    setQuotaExceeded(remaining <= 0)
                }
            } catch {
                // Non-blocking quota indicator
            }
            return
        }

        if (isFreemiumAccount) {
            try {
                const quotas = await getMyQuotas()
                const chatbotQuota = quotas?.chatbot
                if (chatbotQuota) {
                    if (typeof chatbotQuota.limit === 'number') {
                        setQuotaLimit(chatbotQuota.limit)
                    }
                    if (typeof chatbotQuota.remaining === 'number') {
                        setQuotaRemaining(chatbotQuota.remaining)
                        setQuotaExceeded(chatbotQuota.remaining <= 0)
                    }
                }
            } catch {
                // Non-blocking quota indicator
            }
        } else {
            setQuotaRemaining(null)
            setQuotaExceeded(false)
        }
    }, [isAuthenticated, isFreemiumAccount])

    useEffect(() => {
        if (!isAuthenticated || isFreemiumAccount) {
            void refreshQuota()
        }
    }, [isAuthenticated, isFreemiumAccount, isOpen, refreshQuota])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, quotaExceeded])

    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort()
            }
        }
    }, [])

    const handleSend = async () => {
        const userMessage = input.trim()
        if (!userMessage || quotaExceeded || isLoading) return

        setInput('')
        if (textareaRef.current) {
            textareaRef.current.style.height = ''
        }

        const newHistory: Message[] = [
            ...messages,
            { role: 'user', content: userMessage },
        ]
        setMessages([
            ...newHistory,
            { role: 'assistant', content: '', sources: [] },
        ])
        setIsLoading(true)

        if (abortControllerRef.current) {
            abortControllerRef.current.abort()
        }
        const abortController = new AbortController()
        abortControllerRef.current = abortController

        try {
            const accessToken = getAccessToken()
            const streamUrl = `${API.replace(/\/$/, '')}/api/v1/public/chatbot/ask/stream`
            const pageContext = getEffectivePageContext(location.pathname)

            const response = await fetch(streamUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(accessToken
                        ? { Authorization: `Bearer ${accessToken}` }
                        : {}),
                },
                body: JSON.stringify({
                    message: userMessage,
                    history: messages.slice(-6).map((m) => ({
                        role: m.role === 'user' ? 'user' : 'model',
                        content: m.content,
                    })),
                    retrieval_mode: 'hybrid_rerank',
                    ...(pageContext ? { page_context: pageContext } : {}),
                }),
                signal: abortController.signal,
            })

            if (response.status === 429) {
                setQuotaExceeded(true)
                setQuotaRemaining(0)
                setMessages(newHistory)
                return
            }

            if (response.ok && response.body) {
                const reader = response.body.getReader()
                const decoder = new TextDecoder('utf-8')
                let buffer = ''

                const processSseLine = (rawLine: string) => {
                    const cleanLine = rawLine.trim()
                    if (!cleanLine.startsWith('data: ')) return
                    try {
                        const parsed = JSON.parse(
                            cleanLine.substring(6)
                        ) as ChatbotStreamPacket
                        const hasPayload =
                            Boolean(parsed.tool_call) ||
                            Boolean(parsed.ui_action) ||
                            Array.isArray(parsed.sources) ||
                            typeof parsed.text === 'string' ||
                            Boolean(parsed.done)
                        if (!hasPayload) return

                        setMessages((prev) => {
                            if (prev.length === 0) return prev
                            const lastIdx = prev.length - 1
                            const last = prev[lastIdx]
                            if (!last || last.role !== 'assistant') return prev
                            const updated = applyChatbotStreamPacket(
                                {
                                    text: last.content,
                                    sources: last.sources,
                                    toolCalls: last.toolCalls,
                                    uiActions: last.uiActions,
                                    fallbackNotice: last.fallbackNotice,
                                },
                                parsed,
                                (route) => navigate(route)
                            )
                            const next = [...prev]
                            next[lastIdx] = {
                                ...last,
                                content: updated.text,
                                sources: updated.sources,
                                toolCalls: updated.toolCalls,
                                uiActions: updated.uiActions,
                                fallbackNotice: updated.fallbackNotice,
                            }
                            return next
                        })
                    } catch {
                        // ignore malformed chunk
                    }
                }

                while (true) {
                    const { value, done } = await reader.read()
                    if (done) break

                    buffer += decoder.decode(value, { stream: true })
                    const lines = buffer.split('\n')
                    buffer = lines.pop() || ''

                    for (const line of lines) {
                        processSseLine(line)
                    }
                }

                if (buffer.trim()) {
                    processSseLine(buffer)
                }
            } else {
                const fallback = await publicApi.chatbotAsk(
                    userMessage,
                    messages,
                    pageContext
                )
                setMessages([
                    ...newHistory,
                    {
                        role: 'assistant',
                        content:
                            fallback?.reply ||
                            'Xin lỗi, tôi không thể trả lời lúc này.',
                        sources: fallback?.sources || [],
                    },
                ])
            }
        } catch (error: unknown) {
            if (error instanceof Error && error.name === 'AbortError') {
                setMessages((prev) => {
                    if (prev.length === 0) return prev
                    const next = [...prev]
                    const lastIdx = next.length - 1
                    const last = next[lastIdx]
                    if (last && last.role === 'assistant') {
                        next[lastIdx] = {
                            ...last,
                            stoppedByUser: true,
                        }
                    }
                    return next
                })
                return
            }
            const errObj = error as { status?: number; message?: string }
            if (errObj?.status === 429 || errObj?.message?.includes('429')) {
                setQuotaExceeded(true)
                setQuotaRemaining(0)
                setMessages(newHistory)
            } else {
                setMessages([
                    ...newHistory,
                    {
                        role: 'assistant',
                        content: 'Có lỗi xảy ra khi kết nối với máy chủ.',
                    },
                ])
            }
        } finally {
            setIsLoading(false)
            abortControllerRef.current = null
            if (!isAuthenticated || isFreemiumAccount) {
                void refreshQuota()
            }
        }
    }

    const handleStopGenerating = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort()
        }
    }

    const handleClearChat = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort()
        }
        setMessages([])
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            if (e.nativeEvent.isComposing || e.keyCode === 229) {
                return
            }
            void handleSend()
        }
    }

    const renderCTA = () => {
        if (!quotaExceeded) return null

        const limit = isFreemiumAccount ? 10 : 5
        const message = `Bạn đã hết lượt hỏi miễn phí hôm nay (${limit}/${limit}).`
        const ctaText = isFreemiumAccount
            ? 'Liên hệ nâng cấp khóa học'
            : 'Đăng ký để mở khóa 10 lượt/ngày'
        const onClickAction = () => {
            if (isFreemiumAccount) {
                setShowUpgradeModal(true)
            } else {
                navigate('/register')
            }
        }

        return (
            <div className={s.ctaOverlay}>
                <div className={s.ctaBox}>
                    <p className={s.ctaMessage}>{message}</p>
                    <button
                        type="button"
                        className={s.ctaButton}
                        onClick={onClickAction}
                    >
                        {ctaText}
                    </button>
                </div>
            </div>
        )
    }

    const windowSizeVars = {
        '--chat-width': `${width}px`,
        '--chat-height': `${height}px`,
    } as React.CSSProperties

    return (
        <div className={s.widgetContainer}>
            {isOpen ? (
                <div
                    className={`${s.chatWindow} ${isResizing ? s.resizing : ''}`}
                    style={windowSizeVars}
                    role="dialog"
                    aria-label="Cửa sổ trò chuyện TungTung AI Assistant"
                >
                    <div
                        className={s.resizeHandle}
                        onPointerDown={handleResizePointerDown}
                        title="Kéo góc trên trái để thay đổi kích thước"
                        aria-hidden="true"
                    />

                    <header className={s.chatHeader}>
                        <div className={s.headerTitleGroup}>
                            <div className={s.headerAvatar}>
                                <img
                                    src={RobotIcon}
                                    alt=""
                                    aria-hidden="true"
                                />
                            </div>
                            <div className={s.headerTextCol}>
                                <span className={s.chatTitle}>
                                    TungTung AI Assistant
                                </span>
                                <span className={s.chatSubtitle}>
                                    Trợ lý tư vấn &amp; luyện thi IELTS
                                </span>
                            </div>
                            {(!isAuthenticated || isFreemiumAccount) &&
                                quotaRemaining !== null && (
                                    <span className={s.quotaPill}>
                                        Còn {quotaRemaining}/{quotaLimit} lượt
                                    </span>
                                )}
                        </div>

                        <div className={s.headerActions}>
                            {messages.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleClearChat}
                                    className={s.headerActionBtn}
                                    title="Làm mới cuộc trò chuyện"
                                    aria-label="Làm mới cuộc trò chuyện"
                                >
                                    <img
                                        src={ResetIcon}
                                        alt=""
                                        aria-hidden="true"
                                    />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={toggleExpand}
                                className={`${s.headerActionBtn} ${s.expandBtnDesktop}`}
                                title={
                                    isExpanded
                                        ? 'Thu gọn cửa sổ chat'
                                        : 'Mở rộng cửa sổ chat'
                                }
                                aria-label={
                                    isExpanded
                                        ? 'Thu gọn cửa sổ chat'
                                        : 'Mở rộng cửa sổ chat'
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
                                onClick={() => setIsOpen(false)}
                                className={s.headerActionBtn}
                                title="Đóng"
                                aria-label="Đóng"
                            >
                                <img
                                    src={CloseIcon}
                                    alt=""
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                    </header>

                    <div className={s.chatBody}>
                        {messages.length === 0 && (
                            <div className={s.emptyState}>
                                <p className={s.emptyGreeting}>
                                    Xin chào! Tôi là TungTung AI Assistant.
                                </p>
                                <p className={s.emptyHint}>
                                    Bạn có thể hỏi về lộ trình IELTS, học phí,
                                    lịch khai giảng hoặc kiến thức tiếng Anh
                                    (học thuật IELTS) ngay tại đây.
                                </p>
                            </div>
                        )}
                        {messages.map((msg, idx) => (
                            <div
                                key={idx}
                                className={`${s.messageWrapper} ${msg.role === 'user' ? s.userMsg : s.aiMsg}`}
                            >
                                <div className={s.messageBubble}>
                                    {msg.role === 'assistant' ? (
                                        <>
                                            <AgentToolStatusList
                                                toolCalls={msg.toolCalls}
                                            />
                                            <div className={s.markdownBody}>
                                                {msg.content ? (
                                                    <ReactMarkdown
                                                        remarkPlugins={[
                                                            remarkGfm,
                                                        ]}
                                                    >
                                                        {normalizeChatbotMarkdown(
                                                            msg.content
                                                        )}
                                                    </ReactMarkdown>
                                                ) : isLoading &&
                                                  idx ===
                                                      messages.length - 1 ? (
                                                    <div
                                                        className={
                                                            s.typingIndicator
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                s.typingDot
                                                            }
                                                        />
                                                        <span
                                                            className={
                                                                s.typingDot
                                                            }
                                                        />
                                                        <span
                                                            className={
                                                                s.typingDot
                                                            }
                                                        />
                                                    </div>
                                                ) : null}
                                            </div>
                                            {msg.stoppedByUser && (
                                                <div className={s.stoppedNote}>
                                                    Đã dừng giữa chừng
                                                </div>
                                            )}
                                            {msg.sources &&
                                                msg.sources.length > 0 && (
                                                    <WidgetCitationBadge
                                                        sources={msg.sources}
                                                    />
                                                )}
                                        </>
                                    ) : (
                                        msg.content
                                    )}
                                </div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                        {renderCTA()}
                    </div>

                    <div className={s.chatFooter}>
                        <textarea
                            ref={textareaRef}
                            rows={1}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Nhập câu hỏi... (Enter gửi, Shift+Enter xuống dòng)"
                            disabled={quotaExceeded}
                            className={s.textareaField}
                            aria-label="Nhập câu hỏi cho trợ lý AI"
                        />
                        {isLoading ? (
                            <button
                                type="button"
                                onClick={handleStopGenerating}
                                className={s.stopBtn}
                                title="Dừng trả lời"
                                aria-label="Dừng trả lời"
                            >
                                <span
                                    className={s.stopSquareIcon}
                                    aria-hidden="true"
                                />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => void handleSend()}
                                disabled={!input.trim() || quotaExceeded}
                                className={s.sendBtn}
                                title="Gửi câu hỏi"
                                aria-label="Gửi câu hỏi"
                            >
                                <img src={SendIcon} alt="" aria-hidden="true" />
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className={s.floatingBtn}
                    title="Chat với AI"
                    aria-label="Chat với AI"
                >
                    <img src={RobotIcon} alt="Chatbot" />
                </button>
            )}
            <UpgradeConsultationModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                sourceContext="CHATBOT_QUOTA_UPGRADE"
            />
        </div>
    )
}
