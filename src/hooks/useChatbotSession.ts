import { useState, useRef, useEffect, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { API, getAccessToken } from '@/lib/api'
import { getMyQuotas } from '@/lib/users'
import {
    applyChatbotStreamPacket,
    type AgentToolCallEvent,
    type AgentUiActionEvent,
    type ChatbotSourceCitation,
    type ChatbotStreamPacket,
    type RetrievalMode,
} from '@/lib/chatbot'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import {
    getContextualQuickPrompts,
    getEffectivePageContext,
} from '@/stores/pageContext.store'

export interface PortalChatMessage {
    id: string
    text: string
    sender: 'user' | 'bot'
    createdAt: string
    sources?: ChatbotSourceCitation[]
    toolCalls?: AgentToolCallEvent[]
    uiActions?: AgentUiActionEvent[]
    fallbackNotice?: string
    stoppedByUser?: boolean
}

export const AI_CHAT_UPDATED_EVENT = 'tungtung-ai-chat-updated'
const LEGACY_STORAGE_KEY = 'tungtung_chat_history_v2'
const MAX_HISTORY_SEND = 6

export const DEFAULT_CHATBOT_GREETING =
    'Xin chào! Tôi là Trợ lý ảo TungTung AI. Tôi có thể hỗ trợ bạn tra cứu lộ trình IELTS, quy chế đào tạo, xem lịch học, bài tập, thông báo hoặc chuyển nhanh đến trang bạn cần.'

export const STUDENT_QUICK_PROMPTS: ReadonlyArray<string> = [
    'Lịch học tuần này của mình',
    'Bài tập nào chưa nộp?',
    'Mở trang Flashcard FSRS',
]

export const GENERAL_QUICK_PROMPTS: ReadonlyArray<string> = [
    'Lộ trình khóa IELTS Intensive',
    'Chính sách bảo lưu & học phí',
    'Chiến thuật IELTS Reading',
]

export function getChatbotStorageKey(userId?: string): string {
    return userId ? `${LEGACY_STORAGE_KEY}_${userId}` : LEGACY_STORAGE_KEY
}

function createGreetingMessage(): PortalChatMessage {
    return {
        id: 'ai-greeting',
        text: DEFAULT_CHATBOT_GREETING,
        sender: 'bot',
        createdAt: new Date().toISOString(),
    }
}

function normalizeStoredMessages(rawList: unknown): PortalChatMessage[] {
    if (!Array.isArray(rawList) || rawList.length === 0) {
        return [createGreetingMessage()]
    }
    const nowIso = new Date().toISOString()
    const normalized: PortalChatMessage[] = []
    rawList.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return
        const rec = item as Partial<PortalChatMessage>
        if (rec.sender !== 'user' && rec.sender !== 'bot') return
        normalized.push({
            id: typeof rec.id === 'string' && rec.id ? rec.id : `msg-${idx}`,
            text: typeof rec.text === 'string' ? rec.text : '',
            sender: rec.sender,
            createdAt:
                typeof rec.createdAt === 'string' && rec.createdAt
                    ? rec.createdAt
                    : nowIso,
            ...(rec.sources ? { sources: rec.sources } : {}),
            ...(rec.toolCalls ? { toolCalls: rec.toolCalls } : {}),
            ...(rec.uiActions ? { uiActions: rec.uiActions } : {}),
            ...(rec.fallbackNotice
                ? { fallbackNotice: rec.fallbackNotice }
                : {}),
            ...(rec.stoppedByUser ? { stoppedByUser: rec.stoppedByUser } : {}),
        })
    })
    return normalized.length > 0 ? normalized : [createGreetingMessage()]
}

export function readStoredChatbotMessages(
    userId?: string
): PortalChatMessage[] {
    if (typeof window === 'undefined') {
        return [createGreetingMessage()]
    }
    const userKey = getChatbotStorageKey(userId)
    const saved =
        localStorage.getItem(userKey) ||
        (userKey !== LEGACY_STORAGE_KEY
            ? localStorage.getItem(LEGACY_STORAGE_KEY)
            : null)

    if (saved) {
        try {
            return normalizeStoredMessages(JSON.parse(saved))
        } catch {
            // Fall through to default greeting
        }
    }
    return [createGreetingMessage()]
}

function writeStoredChatbotMessages(
    userId: string | undefined,
    messages: PortalChatMessage[]
): void {
    if (typeof window === 'undefined') return
    const key = getChatbotStorageKey(userId)
    try {
        localStorage.setItem(key, JSON.stringify(messages))
        window.dispatchEvent(
            new CustomEvent(AI_CHAT_UPDATED_EVENT, { detail: { key } })
        )
    } catch {
        // Ignore storage errors
    }
}

export interface UseChatbotSessionOptions {
    /**
     * When true, auto-submits `pendingChatPrompt` from `useUIStore`.
     * Should only be enabled for the currently active/visible chat surface.
     */
    consumePendingPrompt?: boolean
}

/**
 * Shared portal AI chatbot session hook supporting streaming SSE, agent actions,
 * cross-view history sync (`/messages` <-> floating widget), and freemium quota state.
 */
export function useChatbotSession(options: UseChatbotSessionOptions = {}) {
    const { consumePendingPrompt = false } = options
    const navigate = useNavigate()
    const location = useLocation()
    const user = useSession((state) => state.user)
    const userId = user?.id
    const userRole = user?.role
    const isStudentAgent = userRole === 'student'
    const isFreemiumUser = userRole === 'guest_student' || userRole === 'guest'

    const pendingChatPrompt = useUIStore((state) => state.pendingChatPrompt)
    const clearPendingChatPrompt = useUIStore(
        (state) => state.clearPendingChatPrompt
    )

    const storageKey = getChatbotStorageKey(userId)
    const [messages, setMessages] = useState<PortalChatMessage[]>(() =>
        readStoredChatbotMessages(userId)
    )
    const [inputValue, setInputValue] = useState('')
    const [isPending, setIsPending] = useState(false)
    const [retrievalMode] = useState<RetrievalMode>('hybrid_rerank')
    const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null)
    const [quotaLimit, setQuotaLimit] = useState<number | null>(null)
    const [quotaExceeded, setQuotaExceeded] = useState(false)

    const abortControllerRef = useRef<AbortController | null>(null)
    const messagesRef = useRef<PortalChatMessage[]>(messages)
    const isSelfWriteRef = useRef(false)
    const skipPersistRef = useRef(false)
    messagesRef.current = messages

    useEffect(() => {
        skipPersistRef.current = true
        setMessages(readStoredChatbotMessages(userId))
    }, [userId])

    useEffect(() => {
        const handleSync = (event: Event) => {
            if (isSelfWriteRef.current) return
            const detail = (event as CustomEvent<{ key?: string }>).detail
            if (!detail?.key || detail.key === storageKey) {
                skipPersistRef.current = true
                setMessages(readStoredChatbotMessages(userId))
            }
        }
        window.addEventListener(AI_CHAT_UPDATED_EVENT, handleSync)
        return () =>
            window.removeEventListener(AI_CHAT_UPDATED_EVENT, handleSync)
    }, [storageKey, userId])

    const persistMessages = useCallback(
        (next: PortalChatMessage[]) => {
            isSelfWriteRef.current = true
            writeStoredChatbotMessages(userId, next)
            isSelfWriteRef.current = false
        },
        [userId]
    )

    useEffect(() => {
        if (skipPersistRef.current) {
            skipPersistRef.current = false
            return
        }
        persistMessages(messages)
    }, [messages, persistMessages])

    const refreshQuota = useCallback(async () => {
        if (!userId || !isFreemiumUser) {
            setQuotaRemaining(null)
            setQuotaLimit(null)
            setQuotaExceeded(false)
            return
        }
        try {
            const quotas = await getMyQuotas()
            const chatbotMetric = quotas?.chatbot
            if (chatbotMetric) {
                setQuotaRemaining(chatbotMetric.remaining)
                setQuotaLimit(chatbotMetric.limit)
                setQuotaExceeded(
                    chatbotMetric.remaining !== null &&
                        chatbotMetric.remaining <= 0
                )
            }
        } catch {
            // Non-blocking quota check
        }
    }, [userId, isFreemiumUser])

    useEffect(() => {
        void refreshQuota()
    }, [refreshQuota])

    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort()
            }
        }
    }, [])

    const submitQuestion = useCallback(
        async (rawQuestion: string) => {
            const userText = rawQuestion.trim()
            if (!userText || isPending) return

            const nowIso = new Date().toISOString()
            const currentHistory = messagesRef.current
            const userMsg: PortalChatMessage = {
                id: `user-${Date.now()}`,
                text: userText,
                sender: 'user',
                createdAt: nowIso,
            }
            const botPlaceholder: PortalChatMessage = {
                id: `bot-${Date.now() + 1}`,
                text: '',
                sender: 'bot',
                createdAt: nowIso,
                sources: [],
                toolCalls: [],
                uiActions: [],
            }

            const withPlaceholder = [...currentHistory, userMsg, botPlaceholder]
            setMessages(withPlaceholder)
            persistMessages(withPlaceholder)
            setInputValue('')
            setIsPending(true)

            const historyPayload = currentHistory
                .slice(-MAX_HISTORY_SEND)
                .map((msg) => ({
                    role: msg.sender === 'user' ? 'user' : 'model',
                    content: msg.text,
                }))

            if (abortControllerRef.current) {
                abortControllerRef.current.abort()
            }
            const abortController = new AbortController()
            abortControllerRef.current = abortController

            try {
                const accessToken = getAccessToken()
                const url = `${API.replace(/\/$/, '')}/api/v1/chatbot/ask/stream`
                const pageContext = getEffectivePageContext(location.pathname)

                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(accessToken
                            ? { Authorization: `Bearer ${accessToken}` }
                            : {}),
                    },
                    body: JSON.stringify({
                        message: userText,
                        history: historyPayload,
                        retrieval_mode: retrievalMode,
                        top_k: 4,
                        ...(pageContext ? { page_context: pageContext } : {}),
                    }),
                    signal: abortController.signal,
                })

                if (!response.ok) {
                    if (response.status === 403 || response.status === 429) {
                        setQuotaExceeded(true)
                        setQuotaRemaining(0)
                        setMessages((prev) => {
                            const next = [...prev]
                            const lastIdx = next.length - 1
                            const lastMsg = next[lastIdx]
                            if (lastMsg && lastMsg.sender === 'bot') {
                                next[lastIdx] = {
                                    ...lastMsg,
                                    text: 'Bạn đã sử dụng hết lượt hỏi đáp AI Chatbot miễn phí hôm nay.\n\nVui lòng nâng cấp khóa học chính thức hoặc quay lại vào ngày mai để tiếp tục!',
                                }
                            }
                            persistMessages(next)
                            return next
                        })
                        return
                    }
                    throw new Error('Lỗi kết nối máy chủ')
                }

                if (!response.body) {
                    throw new Error('Dữ liệu stream không khả dụng')
                }

                const reader = response.body.getReader()
                const decoder = new TextDecoder('utf-8')
                let buffer = ''

                const processLine = (rawLine: string) => {
                    const cleanLine = rawLine.trim()
                    if (!cleanLine.startsWith('data: ')) return
                    try {
                        const parsed = JSON.parse(
                            cleanLine.substring(6)
                        ) as ChatbotStreamPacket

                        if (
                            parsed.ui_action?.action === 'navigate' &&
                            parsed.ui_action.route
                        ) {
                            navigate(parsed.ui_action.route)
                        }

                        setMessages((prev) => {
                            const next = [...prev]
                            const lastMsg = next[next.length - 1]
                            if (lastMsg && lastMsg.sender === 'bot') {
                                const updated = applyChatbotStreamPacket(
                                    lastMsg,
                                    parsed
                                )
                                next[next.length - 1] = {
                                    ...lastMsg,
                                    ...updated,
                                }
                            }
                            return next
                        })
                    } catch (err) {
                        console.error(
                            'Lỗi phân tích cú pháp stream chunk:',
                            err
                        )
                    }
                }

                while (true) {
                    const { value, done } = await reader.read()
                    if (done) break

                    buffer += decoder.decode(value, { stream: true })
                    const lines = buffer.split('\n')
                    buffer = lines.pop() || ''

                    for (const line of lines) {
                        processLine(line)
                    }
                }

                if (buffer.trim()) {
                    processLine(buffer)
                }

                persistMessages(messagesRef.current)
            } catch (error: unknown) {
                if (error instanceof Error && error.name === 'AbortError') {
                    setMessages((prev) => {
                        const next = [...prev]
                        const lastMsg = next[next.length - 1]
                        if (lastMsg && lastMsg.sender === 'bot') {
                            const updatedToolCalls = (
                                lastMsg.toolCalls || []
                            ).map((tc) =>
                                tc.status === 'running'
                                    ? { ...tc, status: 'completed' as const }
                                    : tc
                            )
                            next[next.length - 1] = {
                                ...lastMsg,
                                toolCalls: updatedToolCalls,
                                stoppedByUser: true,
                            }
                        }
                        persistMessages(next)
                        return next
                    })
                    return
                }
                console.error('Lỗi khi streaming chatbot:', error)
                setMessages((prev) => {
                    const next = [...prev]
                    const lastIdx = next.length - 1
                    const lastMsg = next[lastIdx]
                    if (lastMsg && lastMsg.sender === 'bot') {
                        next[lastIdx] = {
                            ...lastMsg,
                            text:
                                lastMsg.text ||
                                'Xin lỗi, tôi đang gặp sự cố kết nối. Vui lòng thử lại sau.',
                        }
                    }
                    persistMessages(next)
                    return next
                })
            } finally {
                setIsPending(false)
                abortControllerRef.current = null
                persistMessages(messagesRef.current)
                if (isFreemiumUser) {
                    void refreshQuota()
                }
            }
        },
        [
            isPending,
            retrievalMode,
            navigate,
            location.pathname,
            persistMessages,
            isFreemiumUser,
            refreshQuota,
        ]
    )

    useEffect(() => {
        if (!consumePendingPrompt || !pendingChatPrompt) return
        const nextPrompt = pendingChatPrompt.trim()
        clearPendingChatPrompt()
        if (!nextPrompt) return
        if (isPending) {
            setInputValue(nextPrompt)
            return
        }
        void submitQuestion(nextPrompt)
    }, [
        consumePendingPrompt,
        pendingChatPrompt,
        clearPendingChatPrompt,
        isPending,
        submitQuestion,
    ])

    const stopGenerating = useCallback(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort()
        }
    }, [])

    const clearChat = useCallback(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort()
        }
        const defaultMsgs = [createGreetingMessage()]
        setMessages(defaultMsgs)
        persistMessages(defaultMsgs)
    }, [persistMessages])

    const quickPrompts = getContextualQuickPrompts(location.pathname, userRole)
    const showQuickPrompts = messages.length <= 1 && !isPending

    return {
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
        navigateToRoute: (route: string) => navigate(route),
    }
}
