import { useState, useMemo, useEffect } from 'react'
import s from './MessagesPage.module.css'
import { useSession } from '@/stores/session.store'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { messageApi } from '@/lib/message'
import { ConversationList } from '@/components/feature/messages/ConversationList'
import { ChatWindow } from '@/components/feature/messages/ChatWindow'
import { AiAssistantChatWindow } from '@/components/feature/messages/AiAssistantChatWindow'
import { ChatDetailsPanel } from '@/components/feature/messages/ChatDetailsPanel'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { NewChatModal } from '@/components/feature/messages/NewChatModal'
import {
    MessageEmptyIcon,
    PlusIcon,
} from '@/components/feature/messages/MessageIcons'
import {
    AI_ASSISTANT_CONVERSATION_ID,
    type Conversation,
} from '@/types/message.types'
import {
    AI_CHAT_UPDATED_EVENT,
    getChatbotStorageKey,
    readStoredChatbotMessages,
    type PortalChatMessage,
} from '@/hooks/useChatbotSession'
import { useUIStore } from '@/stores/ui.store'
import {
    useLocation,
    useParams,
    useNavigate,
    useSearchParams,
} from 'react-router-dom'
import { useDialog } from '@/hooks/useDialog'

interface LocationState {
    startChatWith?: string
}

export default function MessagesPage() {
    const sessionState = useSession()
    const currentUserId = sessionState?.user?.id || ''
    const role = sessionState?.user?.role
    const isGuest = role === 'guest_student' || role === 'guest'
    const isAdminStaff =
        role === 'office_admin' ||
        role === 'center_admin' ||
        role === 'system_admin'
    const isLearner = isGuest || role === 'student'

    const queryClient = useQueryClient()
    const { alert } = useDialog()

    const [activeTab, setActiveTab] = useState<'personal' | 'center'>(
        'personal'
    )
    const [activeConversationId, setActiveConversationId] = useState<
        string | null
    >(null)
    const [highlightedMessageId, setHighlightedMessageId] = useState<
        string | null
    >(null)
    const [isDetailsOpen, setIsDetailsOpen] = useState(false)
    const [showNewChatModal, setShowNewChatModal] = useState(false)
    const [isCreatingChat, setIsCreatingChat] = useState(false)
    const [isOpeningCenterSupport, setIsOpeningCenterSupport] = useState(false)
    const [isAdmin, setIsAdmin] = useState(false)
    const [aiMessagesPreview, setAiMessagesPreview] = useState<
        PortalChatMessage[]
    >(() => readStoredChatbotMessages(currentUserId))

    useEffect(() => {
        setAiMessagesPreview(readStoredChatbotMessages(currentUserId))
        const targetKey = getChatbotStorageKey(currentUserId)
        const handleAiUpdate = (event: Event) => {
            const detail = (event as CustomEvent<{ key?: string }>).detail
            if (!detail?.key || detail.key === targetKey) {
                setAiMessagesPreview(readStoredChatbotMessages(currentUserId))
            }
        }
        window.addEventListener(AI_CHAT_UPDATED_EVENT, handleAiUpdate)
        return () =>
            window.removeEventListener(AI_CHAT_UPDATED_EVENT, handleAiUpdate)
    }, [currentUserId])

    const aiConversation = useMemo<Conversation>(() => {
        const latest = aiMessagesPreview[aiMessagesPreview.length - 1]
        const fallbackIso = new Date().toISOString()
        return {
            id: AI_ASSISTANT_CONVERSATION_ID,
            name: 'Trợ lý ảo TungTung AI',
            isGroup: false,
            type: 'direct',
            unreadCount: 0,
            participants: [],
            isAiAssistant: true,
            lastMessage: latest
                ? {
                      id: latest.id,
                      content: latest.text || 'Đang phản hồi...',
                      createdAt: latest.createdAt || fallbackIso,
                  }
                : undefined,
            updatedAt: latest?.createdAt || fallbackIso,
        }
    }, [aiMessagesPreview])

    const {
        data: conversations = [],
        isLoading,
        error,
    } = useQuery<Conversation[]>({
        queryKey: ['conversations'],
        queryFn: messageApi.getConversations,
        staleTime: 30000,
        refetchInterval: 60000,
    })

    const { data: centerConversations = [], isLoading: isCenterLoading } =
        useQuery<Conversation[]>({
            queryKey: ['centerInbox'],
            queryFn: () => messageApi.getCenterInbox(),
            enabled: isAdminStaff,
            staleTime: 30000,
            refetchInterval: 60000,
        })

    const displayedConversations = useMemo(
        () =>
            activeTab === 'center' && isAdminStaff
                ? centerConversations
                : [aiConversation, ...conversations],
        [
            activeTab,
            isAdminStaff,
            centerConversations,
            aiConversation,
            conversations,
        ]
    )

    const totalCenterUnread = useMemo(
        () =>
            centerConversations.reduce(
                (sum, conv) => sum + (conv.unreadCount || 0),
                0
            ),
        [centerConversations]
    )

    const baseConversation = useMemo(
        () =>
            displayedConversations.find((c) => c.id === activeConversationId) ||
            null,
        [displayedConversations, activeConversationId]
    )

    const shouldFetchGroupDetails =
        Boolean(activeConversationId) &&
        !isGuest &&
        !(isAdminStaff && activeTab === 'center') &&
        !baseConversation?.isCenterSupport &&
        !baseConversation?.isAiAssistant

    const { data: detailedConversation } = useQuery({
        queryKey: ['conversationDetails', activeConversationId],
        queryFn: async () => {
            if (!activeConversationId || !baseConversation) return null

            return messageApi.getGroupDetails(
                activeConversationId,
                currentUserId
            )
        },
        enabled: shouldFetchGroupDetails && Boolean(baseConversation),
        staleTime: 30000,
    })

    const activeConversation = useMemo(() => {
        if (!activeConversationId) return null

        if (shouldFetchGroupDetails && detailedConversation) {
            return {
                ...baseConversation,
                ...detailedConversation,
                unreadCount: baseConversation?.unreadCount ?? 0,
            } as Conversation
        }

        return baseConversation
    }, [
        activeConversationId,
        shouldFetchGroupDetails,
        detailedConversation,
        baseConversation,
    ])

    useEffect(() => {
        if (!detailedConversation?.participants) {
            setIsAdmin(false)
            return
        }

        const isUserAdmin =
            Boolean(detailedConversation.isAdmin) ||
            detailedConversation.participants.some(
                (p) =>
                    p.id === currentUserId && p.role?.toLowerCase() === 'admin'
            )

        setIsAdmin(isUserAdmin)
    }, [detailedConversation, currentUserId])

    useEffect(() => {
        const handleNewMessage = (event: Event) => {
            const customEvent = event as CustomEvent<{
                type?: string
                room_id?: string
            }>
            const data = customEvent.detail

            if (data?.type === 'new_message') {
                if (
                    data?.room_id === activeConversationId &&
                    shouldFetchGroupDetails
                ) {
                    queryClient.invalidateQueries({
                        queryKey: ['conversationDetails', activeConversationId],
                    })
                }
                if (isAdminStaff) {
                    queryClient.invalidateQueries({
                        queryKey: ['centerInbox'],
                    })
                }
            }
        }

        window.addEventListener('ws-new-message', handleNewMessage)
        return () => {
            window.removeEventListener('ws-new-message', handleNewMessage)
        }
    }, [
        activeConversationId,
        queryClient,
        isAdminStaff,
        shouldFetchGroupDetails,
    ])

    const location = useLocation()
    const { userId: routeUserId } = useParams<{ userId: string }>()
    const [searchParams] = useSearchParams()
    const centerLearnerId = searchParams.get('centerLearnerId')
    const chatParam = searchParams.get('chat')
    const pendingChatPrompt = useUIStore((st) => st.pendingChatPrompt)
    const navigate = useNavigate()

    useEffect(() => {
        if (chatParam === 'ai') {
            setActiveTab('personal')
            setActiveConversationId(AI_ASSISTANT_CONVERSATION_ID)
            setIsDetailsOpen(false)
            navigate('/messages', { replace: true })
        }
    }, [chatParam, navigate])

    useEffect(() => {
        if (pendingChatPrompt) {
            setActiveTab('personal')
            setActiveConversationId(AI_ASSISTANT_CONVERSATION_ID)
            setIsDetailsOpen(false)
        }
    }, [pendingChatPrompt])

    useEffect(() => {
        if (!isAdminStaff || !centerLearnerId) return

        setActiveTab('center')
        navigate('/messages', { replace: true })

        messageApi
            .openCenterInboxForLearner(centerLearnerId)
            .then((conversation) => {
                queryClient.setQueryData<Conversation[]>(
                    ['centerInbox'],
                    (oldData) => {
                        if (!oldData) return [conversation]
                        const exists = oldData.find(
                            (c) => c.id === conversation.id
                        )
                        return exists
                            ? oldData.map((c) =>
                                  c.id === conversation.id ? conversation : c
                              )
                            : [conversation, ...oldData]
                    }
                )
                setActiveConversationId(conversation.id)
                setIsDetailsOpen(false)
            })
            .catch((err) => {
                console.error('Failed to open center inbox for learner:', err)
                alert('Không thể mở hộp thư với học viên này.')
            })
    }, [isAdminStaff, centerLearnerId, navigate, queryClient, alert])

    useEffect(() => {
        const state = location.state as LocationState | null
        const startChatWithUserId = routeUserId || state?.startChatWith

        if (startChatWithUserId) {
            if (routeUserId) {
                navigate('/messages', { replace: true })
            } else {
                window.history.replaceState({}, document.title)
            }

            messageApi
                .getOrCreateDirectConversation(startChatWithUserId)
                .then((conversation) => {
                    queryClient.setQueryData<Conversation[]>(
                        ['conversations'],
                        (oldData) => {
                            if (!oldData) return [conversation]
                            const exists = oldData.find(
                                (c) => c.id === conversation.id
                            )
                            return exists ? oldData : [conversation, ...oldData]
                        }
                    )

                    setActiveConversationId(conversation.id)
                })
                .catch((err) => {
                    console.error('Failed to start chat:', err)
                })
        }
    }, [location, routeUserId, navigate, queryClient])

    const handleStartChat = async (
        userIds: string[],
        groupName?: string,
        groupAvatar?: File,
        groupDesc?: string
    ) => {
        if (isCreatingChat) return
        setIsCreatingChat(true)
        try {
            if (userIds.length === 1 && !groupName) {
                const conversation =
                    await messageApi.getOrCreateDirectConversation(userIds[0])
                setActiveConversationId(conversation.id)
            } else {
                const newGroup = await messageApi.createGroup({
                    title: groupName || 'Nhóm chat mới',
                    member_ids: userIds,
                    avatar: groupAvatar,
                    description: groupDesc,
                })
                if (newGroup.id) {
                    setActiveConversationId(newGroup.id)
                }
            }

            await queryClient.invalidateQueries({ queryKey: ['conversations'] })
            setShowNewChatModal(false)
        } catch (err) {
            console.error('Failed to start chat:', err)
            alert('Không thể tạo cuộc trò chuyện. Vui lòng thử lại.')
        } finally {
            setIsCreatingChat(false)
        }
    }

    const handleNavigateToMessage = (messageId: string) => {
        setHighlightedMessageId(messageId)
        setTimeout(() => setHighlightedMessageId(null), 3000)
    }

    const handleSelectConversation = (id: string) => {
        setActiveConversationId(id)
        setHighlightedMessageId(null)
        setIsDetailsOpen(false)
    }

    const handleSwitchTab = (tab: 'personal' | 'center') => {
        if (tab === activeTab) return
        setActiveTab(tab)
        setActiveConversationId(null)
        setHighlightedMessageId(null)
        setIsDetailsOpen(false)
    }

    const handleOpenCenterSupport = async () => {
        if (isOpeningCenterSupport) return
        setIsOpeningCenterSupport(true)
        try {
            const conversation = await messageApi.getCenterSupportConversation()
            queryClient.setQueryData<Conversation[]>(
                ['conversations'],
                (oldData) => {
                    if (!oldData) return [conversation]
                    const exists = oldData.find((c) => c.id === conversation.id)
                    return exists
                        ? oldData.map((c) =>
                              c.id === conversation.id ? conversation : c
                          )
                        : [conversation, ...oldData]
                }
            )
            setActiveConversationId(conversation.id)
            setHighlightedMessageId(null)
            setIsDetailsOpen(false)
        } catch (err) {
            console.error('Failed to open center support conversation:', err)
            alert('Không thể kết nối với Trung tâm. Vui lòng thử lại.')
        } finally {
            setIsOpeningCenterSupport(false)
        }
    }

    const asCenterMode = isAdminStaff && activeTab === 'center'
    const hideDetailsButton =
        isGuest ||
        asCenterMode ||
        Boolean(activeConversation?.isCenterSupport) ||
        Boolean(activeConversation?.isAiAssistant)

    if (error) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <div className={s.mainContent}>
                    <div className={s.errorState}>
                        <p className={s.errorText}>
                            Không thể tải tin nhắn. Vui lòng thử lại sau.
                        </p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <div className={s.mainContent}>
                <div
                    className={`${s.container} ${activeConversation && isDetailsOpen ? s.isDetailsActive : ''}`}
                    data-has-active-chat={Boolean(activeConversation)}
                >
                    {/* 1. CONVERSATION LIST */}
                    <aside className={s.conversationPanel}>
                        <div className={s.sidebarHeader}>
                            <h2 className={s.sidebarTitle}>Tin nhắn</h2>
                            {isGuest ? (
                                <ButtonPrimary
                                    size="sm"
                                    leftIcon={<MessageEmptyIcon size={15} />}
                                    onClick={handleOpenCenterSupport}
                                    disabled={isOpeningCenterSupport}
                                >
                                    {isOpeningCenterSupport
                                        ? 'Đang mở...'
                                        : 'Nhắn tin với Trung tâm'}
                                </ButtonPrimary>
                            ) : (
                                <ButtonPrimary
                                    size="sm"
                                    leftIcon={<PlusIcon size={15} />}
                                    onClick={() => setShowNewChatModal(true)}
                                >
                                    Mới
                                </ButtonPrimary>
                            )}
                        </div>

                        {isAdminStaff && (
                            <div
                                className={s.tabBar}
                                role="tablist"
                                aria-label="Phân loại hộp thư"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'personal'}
                                    className={`${s.tabBtn} ${activeTab === 'personal' ? s.tabBtnActive : ''}`}
                                    onClick={() => handleSwitchTab('personal')}
                                >
                                    Cá nhân
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'center'}
                                    className={`${s.tabBtn} ${activeTab === 'center' ? s.tabBtnActive : ''}`}
                                    onClick={() => handleSwitchTab('center')}
                                >
                                    <span>Hộp thư Trung tâm</span>
                                    {totalCenterUnread > 0 && (
                                        <span className={s.tabUnreadBadge}>
                                            {totalCenterUnread > 99
                                                ? '99+'
                                                : totalCenterUnread}
                                        </span>
                                    )}
                                </button>
                            </div>
                        )}

                        {isLearner && !isGuest && (
                            <div className={s.centerSupportBar}>
                                <ButtonPrimary
                                    size="sm"
                                    variant="outline"
                                    leftIcon={<MessageEmptyIcon size={15} />}
                                    onClick={handleOpenCenterSupport}
                                    disabled={isOpeningCenterSupport}
                                    className={s.centerSupportBarBtn}
                                >
                                    {isOpeningCenterSupport
                                        ? 'Đang kết nối...'
                                        : 'Nhắn tin Trung tâm'}
                                </ButtonPrimary>
                            </div>
                        )}

                        <ConversationList
                            conversations={displayedConversations}
                            activeId={activeConversationId}
                            onSelectConversation={handleSelectConversation}
                            onConversationDeleted={(id) => {
                                if (activeConversationId === id) {
                                    setActiveConversationId(null)
                                    setIsDetailsOpen(false)
                                }
                            }}
                            currentUserId={currentUserId}
                            isLoading={
                                asCenterMode ? isCenterLoading : isLoading
                            }
                        />
                    </aside>

                    {/* 2. CHAT WINDOW */}
                    <section className={s.chatPanel}>
                        {activeConversation?.isAiAssistant ? (
                            <AiAssistantChatWindow
                                onCloseChat={() => {
                                    setActiveConversationId(null)
                                    setIsDetailsOpen(false)
                                }}
                            />
                        ) : activeConversation ? (
                            <ChatWindow
                                key={activeConversation.id}
                                conversation={activeConversation}
                                currentUserId={currentUserId}
                                isDetailsOpen={isDetailsOpen}
                                onCloseChat={() => {
                                    setActiveConversationId(null)
                                    setIsDetailsOpen(false)
                                }}
                                onToggleDetails={() =>
                                    setIsDetailsOpen((prev) => !prev)
                                }
                                highlightedMessageId={highlightedMessageId}
                                asCenterMode={asCenterMode}
                                hideDetailsButton={hideDetailsButton}
                            />
                        ) : (
                            <div className={s.noChatSelected}>
                                <div className={s.emptyIllustration}>
                                    <MessageEmptyIcon size={44} />
                                </div>
                                <h3 className={s.emptyTitle}>
                                    {asCenterMode
                                        ? 'Hộp thư Fanpage Trung tâm'
                                        : isGuest
                                          ? 'Hỗ trợ từ Trung tâm TungTung'
                                          : 'Chọn một cuộc trò chuyện'}
                                </h3>
                                <p className={s.emptySubtitle}>
                                    {asCenterMode
                                        ? 'Chọn một hội thoại bên trái để phản hồi học viên với tư cách Trung tâm Anh ngữ TungTung.'
                                        : isGuest
                                          ? 'Nhắn tin trực tiếp với đội ngũ tư vấn để được hỗ trợ lộ trình học và giải đáp thắc mắc.'
                                          : 'Kết nối trực tiếp với giảng viên, trợ giảng và các nhóm lớp học của bạn.'}
                                </p>
                                <div className={s.emptyActions}>
                                    {isGuest ? (
                                        <>
                                            <ButtonPrimary
                                                size="sm"
                                                leftIcon={
                                                    <MessageEmptyIcon
                                                        size={15}
                                                    />
                                                }
                                                onClick={
                                                    handleOpenCenterSupport
                                                }
                                                disabled={
                                                    isOpeningCenterSupport
                                                }
                                            >
                                                {isOpeningCenterSupport
                                                    ? 'Đang mở...'
                                                    : 'Nhắn tin với Trung tâm'}
                                            </ButtonPrimary>
                                            <ButtonPrimary
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    handleSelectConversation(
                                                        AI_ASSISTANT_CONVERSATION_ID
                                                    )
                                                }
                                            >
                                                Chat với TungTung AI
                                            </ButtonPrimary>
                                        </>
                                    ) : (
                                        <>
                                            {!asCenterMode && (
                                                <ButtonPrimary
                                                    size="sm"
                                                    variant="outline"
                                                    leftIcon={
                                                        <PlusIcon size={15} />
                                                    }
                                                    onClick={() =>
                                                        setShowNewChatModal(
                                                            true
                                                        )
                                                    }
                                                >
                                                    Bắt đầu trò chuyện mới
                                                </ButtonPrimary>
                                            )}
                                            {isLearner && (
                                                <ButtonPrimary
                                                    size="sm"
                                                    leftIcon={
                                                        <MessageEmptyIcon
                                                            size={15}
                                                        />
                                                    }
                                                    onClick={
                                                        handleOpenCenterSupport
                                                    }
                                                    disabled={
                                                        isOpeningCenterSupport
                                                    }
                                                >
                                                    {isOpeningCenterSupport
                                                        ? 'Đang kết nối...'
                                                        : 'Nhắn tin Trung tâm'}
                                                </ButtonPrimary>
                                            )}
                                            {!asCenterMode && (
                                                <ButtonPrimary
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        handleSelectConversation(
                                                            AI_ASSISTANT_CONVERSATION_ID
                                                        )
                                                    }
                                                >
                                                    Chat với TungTung AI
                                                </ButtonPrimary>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>

                    {/* 3. DETAILS PANEL */}
                    {activeConversation &&
                        isDetailsOpen &&
                        !hideDetailsButton && (
                            <aside className={s.detailsPanel}>
                                <ChatDetailsPanel
                                    conversation={activeConversation}
                                    currentUserId={currentUserId}
                                    isAdmin={isAdmin}
                                    onClose={() => setIsDetailsOpen(false)}
                                    onConversationRemoved={() => {
                                        setActiveConversationId(null)
                                        setIsDetailsOpen(false)
                                    }}
                                    onNavigateToMessage={
                                        handleNavigateToMessage
                                    }
                                />
                            </aside>
                        )}
                </div>
            </div>

            {/* NEW CHAT MODAL */}
            {!isGuest && showNewChatModal && (
                <NewChatModal
                    onClose={() => setShowNewChatModal(false)}
                    onStartChat={handleStartChat}
                    isSubmitting={isCreatingChat}
                />
            )}
        </div>
    )
}
