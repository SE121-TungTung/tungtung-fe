import { useState, useMemo, useEffect } from 'react'
import s from './MessagesPage.module.css'
import { useSession } from '@/stores/session.store'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { messageApi } from '@/lib/message'
import { ConversationList } from '@/components/feature/messages/ConversationList'
import { ChatWindow } from '@/components/feature/messages/ChatWindow'
import { ChatDetailsPanel } from '@/components/feature/messages/ChatDetailsPanel'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { NewChatModal } from '@/components/feature/messages/NewChatModal'
import {
    MessageEmptyIcon,
    PlusIcon,
} from '@/components/feature/messages/MessageIcons'
import type { Conversation } from '@/types/message.types'
import { useLocation, useParams, useNavigate } from 'react-router-dom'
import { useDialog } from '@/hooks/useDialog'

interface LocationState {
    startChatWith?: string
}

export default function MessagesPage() {
    const sessionState = useSession()
    const currentUserId = sessionState?.user?.id || ''
    const queryClient = useQueryClient()
    const { alert } = useDialog()

    const [activeConversationId, setActiveConversationId] = useState<
        string | null
    >(null)
    const [highlightedMessageId, setHighlightedMessageId] = useState<
        string | null
    >(null)
    const [isDetailsOpen, setIsDetailsOpen] = useState(false)
    const [showNewChatModal, setShowNewChatModal] = useState(false)
    const [isCreatingChat, setIsCreatingChat] = useState(false)
    const [isAdmin, setIsAdmin] = useState(false)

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

    const { data: detailedConversation } = useQuery({
        queryKey: ['conversationDetails', activeConversationId],
        queryFn: async () => {
            if (!activeConversationId) return null

            const baseConversation = conversations.find(
                (c) => c.id === activeConversationId
            )

            if (!baseConversation) return null

            return messageApi.getGroupDetails(
                activeConversationId,
                currentUserId
            )
        },
        enabled: Boolean(activeConversationId),
        staleTime: 30000,
    })

    const activeConversation = useMemo(() => {
        if (!activeConversationId) return null

        if (detailedConversation) {
            const baseData = conversations.find(
                (c) => c.id === activeConversationId
            )
            return {
                ...baseData,
                ...detailedConversation,
                unreadCount: baseData?.unreadCount ?? 0,
            } as Conversation
        }

        return conversations.find((c) => c.id === activeConversationId) || null
    }, [conversations, activeConversationId, detailedConversation])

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

            if (
                data?.type === 'new_message' &&
                data?.room_id === activeConversationId
            ) {
                queryClient.invalidateQueries({
                    queryKey: ['conversationDetails', activeConversationId],
                })
            }
        }

        window.addEventListener('ws-new-message', handleNewMessage)
        return () => {
            window.removeEventListener('ws-new-message', handleNewMessage)
        }
    }, [activeConversationId, queryClient])

    const location = useLocation()
    const { userId: routeUserId } = useParams<{ userId: string }>()
    const navigate = useNavigate()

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
                            <ButtonPrimary
                                size="sm"
                                leftIcon={<PlusIcon size={15} />}
                                onClick={() => setShowNewChatModal(true)}
                            >
                                Mới
                            </ButtonPrimary>
                        </div>

                        <ConversationList
                            conversations={conversations}
                            activeId={activeConversationId}
                            onSelectConversation={handleSelectConversation}
                            onConversationDeleted={(id) => {
                                if (activeConversationId === id) {
                                    setActiveConversationId(null)
                                    setIsDetailsOpen(false)
                                }
                            }}
                            currentUserId={currentUserId}
                            isLoading={isLoading}
                        />
                    </aside>

                    {/* 2. CHAT WINDOW */}
                    <section className={s.chatPanel}>
                        {activeConversation ? (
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
                            />
                        ) : (
                            <div className={s.noChatSelected}>
                                <div className={s.emptyIllustration}>
                                    <MessageEmptyIcon size={44} />
                                </div>
                                <h3 className={s.emptyTitle}>
                                    Chọn một cuộc trò chuyện
                                </h3>
                                <p className={s.emptySubtitle}>
                                    Kết nối trực tiếp với giảng viên, trợ giảng
                                    và các nhóm lớp học của bạn.
                                </p>
                                <ButtonPrimary
                                    size="sm"
                                    variant="outline"
                                    leftIcon={<PlusIcon size={15} />}
                                    onClick={() => setShowNewChatModal(true)}
                                >
                                    Bắt đầu trò chuyện mới
                                </ButtonPrimary>
                            </div>
                        )}
                    </section>

                    {/* 3. DETAILS PANEL */}
                    {activeConversation && isDetailsOpen && (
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
                                onNavigateToMessage={handleNavigateToMessage}
                            />
                        </aside>
                    )}
                </div>
            </div>

            {/* NEW CHAT MODAL */}
            {showNewChatModal && (
                <NewChatModal
                    onClose={() => setShowNewChatModal(false)}
                    onStartChat={handleStartChat}
                    isSubmitting={isCreatingChat}
                />
            )}
        </div>
    )
}
