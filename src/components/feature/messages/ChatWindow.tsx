import React, { useRef, useEffect } from 'react'
import s from './ChatWindow.module.css'
import { MessageBubble } from './MessageBubble'
import { ChatInput } from './ChatInput'
import type { Conversation, Message } from '@/types/message.types'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { messageApi } from '@/lib/message'
import { GroupAvatar } from './GroupAvatar'
import { format, isSameDay, isToday, isYesterday } from 'date-fns'
import { vi } from 'date-fns/locale'
import { UserAvatar } from '@/components/common/avatar'
import { useDialog } from '@/hooks/useDialog'
import { ArrowLeftIcon, InfoCircleIcon, MessageEmptyIcon } from './MessageIcons'

const DateSeparator = ({ dateString }: { dateString: string }) => {
    if (!dateString) {
        return null
    }
    try {
        const date = new Date(dateString)

        if (isNaN(date.getTime())) {
            return null
        }

        let label = format(date, 'dd/MM/yyyy', { locale: vi })

        if (isToday(date)) label = 'Hôm nay'
        if (isYesterday(date)) label = 'Hôm qua'

        return (
            <div className={s.dateSeparator}>
                <span>{label}</span>
            </div>
        )
    } catch {
        return null
    }
}

interface ChatWindowProps {
    conversation: Conversation
    currentUserId: string
    isDetailsOpen?: boolean
    onCloseChat: () => void
    onToggleDetails: () => void
    highlightedMessageId?: string | null
    asCenterMode?: boolean
    hideDetailsButton?: boolean
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
    conversation,
    currentUserId,
    isDetailsOpen = false,
    onCloseChat,
    onToggleDetails,
    highlightedMessageId,
    asCenterMode = false,
    hideDetailsButton = false,
}) => {
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const messageRefs = useRef<Record<string, HTMLDivElement | null>>({})
    const prevConvIdRef = useRef<string | null>(null)
    const prevLastMsgIdRef = useRef<string | null>(null)
    const queryClient = useQueryClient()
    const { alert: showAlert } = useDialog()

    const { data: messages = [], isLoading } = useQuery<Message[]>({
        queryKey: ['messages', conversation.id],
        queryFn: () => messageApi.getMessages(conversation.id),
        staleTime: 30000,
        refetchInterval: 10000,
        refetchIntervalInBackground: true,
    })

    useEffect(() => {
        const handleNewMessage = (event: Event) => {
            const customEvent = event as CustomEvent<{
                type?: string
                room_id?: string
            }>
            const data = customEvent.detail

            if (
                data?.type === 'new_message' &&
                data?.room_id === conversation.id
            ) {
                queryClient.invalidateQueries({
                    queryKey: ['messages', conversation.id],
                })
                queryClient.invalidateQueries({
                    queryKey: ['conversations'],
                })
                if (asCenterMode) {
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
    }, [conversation.id, queryClient, asCenterMode])

    const sendMessageMutation = useMutation({
        mutationFn: (content: string) =>
            messageApi.sendMessage({
                room_id: conversation.id,
                content,
                ...(asCenterMode ? { as_center: true } : {}),
            }),

        onMutate: async (content: string) => {
            await queryClient.cancelQueries({
                queryKey: ['messages', conversation.id],
            })

            const previousMessages = queryClient.getQueryData<Message[]>([
                'messages',
                conversation.id,
            ])

            const optimisticSenderId = asCenterMode
                ? 'center-support-optimistic'
                : currentUserId

            const optimisticMessage: Message = {
                id: `temp-${Date.now()}`,
                conversationId: conversation.id,
                content,
                senderId: optimisticSenderId,
                attachments: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                isEdited: false,
                isPending: true,
                sender: {
                    id: optimisticSenderId,
                    fullName: asCenterMode
                        ? 'Trung tâm Anh ngữ TungTung'
                        : 'Bạn',
                    email: '',
                    avatarUrl: null,
                    firstName: '',
                    lastName: '',
                },
            }

            queryClient.setQueryData<Message[]>(
                ['messages', conversation.id],
                (old = []) => [...old, optimisticMessage]
            )

            return { previousMessages, optimisticMessage }
        },

        onSuccess: (response, _variables, context) => {
            const realMessage: Message = {
                ...response,
                isPending: false,
                createdAt: response.createdAt || new Date().toISOString(),
                updatedAt: response.updatedAt || new Date().toISOString(),
            }

            queryClient.setQueryData<Message[]>(
                ['messages', conversation.id],
                (old = []) => {
                    if (!context?.optimisticMessage) return old

                    return old.map((msg) =>
                        msg.id === context.optimisticMessage.id
                            ? realMessage
                            : msg
                    )
                }
            )

            setTimeout(() => {
                queryClient.invalidateQueries({
                    queryKey: ['messages', conversation.id],
                })
                queryClient.invalidateQueries({ queryKey: ['conversations'] })
                if (asCenterMode) {
                    queryClient.invalidateQueries({
                        queryKey: ['centerInbox'],
                    })
                }
                queryClient.invalidateQueries({
                    queryKey: ['totalUnreadCount'],
                })
            }, 500)
        },

        onError: (error, _variables, context) => {
            console.error('Failed to send message:', error)

            if (context?.previousMessages) {
                queryClient.setQueryData(
                    ['messages', conversation.id],
                    context.previousMessages
                )
            }

            showAlert(
                'Không thể gửi tin nhắn. Vui lòng thử lại sau.',
                'Lỗi gửi tin'
            )
        },
    })

    const editMessageMutation = useMutation({
        mutationFn: ({
            messageId,
            content,
        }: {
            messageId: string
            content: string
        }) => messageApi.editMessage(messageId, content),

        onMutate: async ({ messageId, content }) => {
            await queryClient.cancelQueries({
                queryKey: ['messages', conversation.id],
            })

            const previousMessages = queryClient.getQueryData<Message[]>([
                'messages',
                conversation.id,
            ])

            queryClient.setQueryData<Message[]>(
                ['messages', conversation.id],
                (old = []) =>
                    old.map((msg) =>
                        msg.id === messageId
                            ? {
                                  ...msg,
                                  content,
                                  isEdited: true,
                                  updatedAt: new Date().toISOString(),
                                  isPending: true,
                              }
                            : msg
                    )
            )

            return { previousMessages, messageId }
        },

        onSuccess: (response, _variables, context) => {
            queryClient.setQueryData<Message[]>(
                ['messages', conversation.id],
                (old = []) =>
                    old.map((msg) =>
                        msg.id === context?.messageId
                            ? {
                                  ...msg,
                                  ...response,
                                  isPending: false,
                              }
                            : msg
                    )
            )

            setTimeout(() => {
                queryClient.invalidateQueries({
                    queryKey: ['messages', conversation.id],
                })
            }, 500)
        },

        onError: (error, _variables, context) => {
            console.error('Failed to edit message:', error)

            if (context?.previousMessages) {
                queryClient.setQueryData(
                    ['messages', conversation.id],
                    context.previousMessages
                )
            }

            showAlert(
                'Không thể chỉnh sửa tin nhắn. Vui lòng thử lại sau.',
                'Lỗi chỉnh sửa tin'
            )
        },
    })

    const deleteMessageMutation = useMutation({
        mutationFn: async (messageId: string) => {
            await messageApi.deleteMessage(messageId)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['messages', conversation.id],
            })
            queryClient.invalidateQueries({ queryKey: ['conversations'] })
        },
        onError: (error) => {
            console.error('Failed to delete message:', error)
            showAlert(
                'Không thể xóa tin nhắn. Vui lòng thử lại sau.',
                'Lỗi xóa tin'
            )
        },
    })

    const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
        messagesEndRef.current?.scrollIntoView({ behavior })
    }

    useEffect(() => {
        if (highlightedMessageId && messageRefs.current[highlightedMessageId]) {
            const element = messageRefs.current[highlightedMessageId]
            element?.scrollIntoView({ behavior: 'smooth', block: 'center' })

            element?.classList.add(s.highlighted)
            const timer = setTimeout(() => {
                element?.classList.remove(s.highlighted)
            }, 2000)

            return () => clearTimeout(timer)
        }
    }, [highlightedMessageId, messages])

    useEffect(() => {
        if (isLoading) return

        const lastMessageId = messages[messages.length - 1]?.id ?? null

        if (prevConvIdRef.current !== conversation.id) {
            prevConvIdRef.current = conversation.id
            prevLastMsgIdRef.current = lastMessageId
            if (!highlightedMessageId) {
                scrollToBottom('auto')
            }
            return
        }

        if (lastMessageId && lastMessageId !== prevLastMsgIdRef.current) {
            prevLastMsgIdRef.current = lastMessageId
            if (!highlightedMessageId) {
                scrollToBottom('smooth')
            }
        }
    }, [conversation.id, isLoading, messages, highlightedMessageId])

    const otherParticipant = !conversation.isGroup
        ? conversation.participants.find((p) => p.id !== currentUserId)
        : null

    const displayName = conversation.isGroup
        ? conversation.name || 'Nhóm trò chuyện'
        : otherParticipant
          ? `${otherParticipant.firstName || ''} ${otherParticipant.lastName || ''}`.trim() ||
            otherParticipant.fullName ||
            'Người dùng'
          : conversation.name || 'Người dùng'

    const displayStatus = asCenterMode
        ? 'Đang trả lời với tư cách Trung tâm Anh ngữ TungTung'
        : conversation.isGroup
          ? conversation.participants?.length
              ? `${conversation.participants.length} thành viên`
              : 'Đang tải...'
          : conversation.isCenterSupport
            ? 'Kênh hỗ trợ chính thức'
            : otherParticipant?.isOnline
              ? 'Đang hoạt động'
              : 'Không hoạt động'

    useEffect(() => {
        if (conversation.id && conversation.unreadCount > 0) {
            const timer = setTimeout(async () => {
                try {
                    await messageApi.markAsRead(conversation.id)
                    queryClient.invalidateQueries({
                        queryKey: ['conversations'],
                    })
                    if (asCenterMode) {
                        queryClient.invalidateQueries({
                            queryKey: ['centerInbox'],
                        })
                    }
                    queryClient.invalidateQueries({
                        queryKey: ['totalUnreadCount'],
                    })
                } catch (error) {
                    console.error('Failed to mark as read:', error)
                }
            }, 1000)

            return () => clearTimeout(timer)
        }
    }, [conversation.id, conversation.unreadCount, queryClient, asCenterMode])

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
                        {conversation.isGroup ? (
                            conversation.avatarUrl ? (
                                <UserAvatar
                                    userId={conversation.id}
                                    src={conversation.avatarUrl}
                                    name={displayName}
                                    className={s.headerAvatar}
                                    alt={displayName}
                                    size={44}
                                />
                            ) : conversation.participants?.length > 0 ? (
                                <GroupAvatar
                                    participants={conversation.participants}
                                    size="md"
                                />
                            ) : (
                                <UserAvatar
                                    userId={conversation.id}
                                    name={displayName}
                                    className={s.headerAvatar}
                                    alt={displayName}
                                    size={44}
                                />
                            )
                        ) : (
                            <>
                                <UserAvatar
                                    userId={
                                        otherParticipant?.id ||
                                        conversation.otherUserId
                                    }
                                    src={
                                        otherParticipant?.avatarUrl ||
                                        conversation.avatarUrl
                                    }
                                    name={displayName}
                                    className={s.headerAvatar}
                                    alt={displayName}
                                    size={44}
                                />
                                {otherParticipant?.isOnline && (
                                    <span
                                        className={s.onlineBadge}
                                        aria-label="Đang trực tuyến"
                                    />
                                )}
                            </>
                        )}
                    </div>

                    <div className={s.headerInfo}>
                        <div className={s.chatNameRow}>
                            <h3 className={s.chatName}>{displayName}</h3>
                            {asCenterMode && (
                                <span className={s.centerBadge}>
                                    Fanpage Trung tâm
                                </span>
                            )}
                        </div>
                        <p className={s.chatStatus}>{displayStatus}</p>
                    </div>
                </div>

                {!hideDetailsButton && (
                    <div className={s.headerActions}>
                        <button
                            type="button"
                            onClick={onToggleDetails}
                            className={s.headerIconBtn}
                            data-active={isDetailsOpen}
                            aria-label="Thông tin cuộc trò chuyện"
                            aria-expanded={isDetailsOpen}
                        >
                            <InfoCircleIcon size={20} />
                        </button>
                    </div>
                )}
            </header>

            <div className={s.messageList}>
                {isLoading ? (
                    <div className={s.loadingContainer}>
                        <div className={s.skeletonMessage}>
                            <div className={s.skeletonAvatar} />
                            <div className={s.skeletonBubble} />
                        </div>
                        <div className={`${s.skeletonMessage} ${s.right}`}>
                            <div className={s.skeletonBubble} />
                        </div>
                        <div className={s.skeletonMessage}>
                            <div className={s.skeletonAvatar} />
                            <div className={s.skeletonBubble} />
                        </div>
                    </div>
                ) : messages.length === 0 ? (
                    <div className={s.emptyState}>
                        <div className={s.emptyIcon}>
                            <MessageEmptyIcon size={36} />
                        </div>
                        <p className={s.emptyTitle}>Chưa có tin nhắn nào</p>
                        <small className={s.emptyHint}>
                            Gửi tin nhắn đầu tiên để bắt đầu trò chuyện
                        </small>
                    </div>
                ) : (
                    messages.map((msg, index) => {
                        if (msg.senderId === null) {
                            return (
                                <div key={msg.id} className={s.systemMessage}>
                                    <span>{msg.content}</span>
                                </div>
                            )
                        }

                        const isSent = asCenterMode
                            ? msg.senderId !== conversation.otherUserId
                            : msg.senderId === currentUserId
                        let showSenderInfo = false

                        if (!isSent && conversation.isGroup) {
                            const nextMsg = messages[index + 1]

                            if (!nextMsg || nextMsg.senderId !== msg.senderId) {
                                showSenderInfo = true
                            } else if (
                                !isSameDay(
                                    new Date(msg.createdAt),
                                    new Date(nextMsg.createdAt)
                                )
                            ) {
                                showSenderInfo = true
                            }
                        }

                        const prevMsg = messages[index - 1]
                        const showDateSeparator =
                            !prevMsg ||
                            !isSameDay(
                                new Date(msg.createdAt),
                                new Date(prevMsg.createdAt)
                            )

                        const resolvedSender = conversation.participants?.find(
                            (p) => p.id === msg.senderId
                        ) ||
                            msg.sender || {
                                id: msg.senderId || currentUserId,
                                fullName: isSent ? 'Bạn' : 'Người dùng',
                                email: '',
                                avatarUrl: null,
                                firstName: '',
                                lastName: '',
                            }

                        return (
                            <div
                                key={msg.id}
                                ref={(el) => {
                                    messageRefs.current[msg.id] = el
                                }}
                            >
                                {showDateSeparator && (
                                    <DateSeparator dateString={msg.createdAt} />
                                )}

                                <MessageBubble
                                    message={msg}
                                    isSent={isSent}
                                    sender={resolvedSender}
                                    showSenderName={
                                        conversation.isGroup && showSenderInfo
                                    }
                                    showAvatar={!isSent && showSenderInfo}
                                    actedByLabel={
                                        asCenterMode &&
                                        isSent &&
                                        msg.actedBy?.fullName
                                            ? msg.actedBy.fullName
                                            : null
                                    }
                                    allowActions={
                                        asCenterMode
                                            ? msg.senderId === currentUserId
                                            : true
                                    }
                                    onEdit={(messageId, content) =>
                                        editMessageMutation.mutate({
                                            messageId,
                                            content,
                                        })
                                    }
                                    onDelete={(messageId) =>
                                        deleteMessageMutation.mutate(messageId)
                                    }
                                />
                            </div>
                        )
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            <footer className={s.footer}>
                <ChatInput
                    onSendMessage={(text) => sendMessageMutation.mutate(text)}
                    disabled={sendMessageMutation.isPending}
                />
            </footer>
        </div>
    )
}
