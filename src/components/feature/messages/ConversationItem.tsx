import React, { useMemo, useState } from 'react'
import s from './ConversationItem.module.css'
import type { Conversation } from '@/types/message.types'
import { formatDistanceToNow } from 'date-fns'
import { vi } from 'date-fns/locale'
import { UserAvatar } from '@/components/common/avatar'
import { GroupAvatar } from './GroupAvatar'
import { ConversationContextMenu } from './ConversationContextMenu'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { messageApi } from '@/lib/message'
import { useDialog } from '@/hooks/useDialog'
import { BellOffIcon, MoreHorizontalIcon, UsersGroupIcon } from './MessageIcons'
import { formatCitationSnippet } from '@/lib/chatbot'
import RobotIcon from '@/assets/Robot.svg'

interface ConversationItemProps {
    conversation: Conversation
    isActive: boolean
    onClick: () => void
    onDeleted?: (id: string) => void
    currentUserId: string
}

export const ConversationItem: React.FC<ConversationItemProps> = ({
    conversation,
    isActive,
    onClick,
    onDeleted,
    currentUserId,
}) => {
    const [contextMenu, setContextMenu] = useState<{
        x: number
        y: number
    } | null>(null)
    const queryClient = useQueryClient()

    const { alert, confirm } = useDialog()

    const displayName = conversation.name || 'Chưa đặt tên'

    const otherParticipant = useMemo(() => {
        if (!conversation.isGroup && conversation.participants.length > 0) {
            return conversation.participants.find((p) => p.id !== currentUserId)
        }
        return null
    }, [conversation.isGroup, conversation.participants, currentUserId])

    const displayAvatar =
        conversation.avatarUrl || otherParticipant?.avatarUrl || null

    const isOnline = !conversation.isGroup && otherParticipant?.isOnline

    const formattedTime = useMemo(() => {
        if (!conversation.lastMessage?.createdAt) return ''
        try {
            return formatDistanceToNow(
                new Date(conversation.lastMessage.createdAt),
                { addSuffix: false, locale: vi }
            )
        } catch {
            return ''
        }
    }, [conversation.lastMessage?.createdAt])

    const isAiAssistant = Boolean(conversation.isAiAssistant)

    const messagePreview = useMemo(() => {
        if (!conversation.lastMessage?.content) {
            return 'Chưa có tin nhắn'
        }
        const rawContent = isAiAssistant
            ? formatCitationSnippet(conversation.lastMessage.content)
            : conversation.lastMessage.content
        const maxLength = 50
        return rawContent.length > maxLength
            ? `${rawContent.substring(0, maxLength)}...`
            : rawContent
    }, [conversation.lastMessage?.content, isAiAssistant])

    const muteMutation = useMutation({
        mutationFn: () =>
            conversation.isMuted
                ? messageApi.unmuteConversation(conversation.id)
                : messageApi.muteConversation(conversation.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['conversations'] })
        },
    })

    const markAsReadMutation = useMutation({
        mutationFn: () => messageApi.markAsRead(conversation.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['conversations'] })
            queryClient.invalidateQueries({ queryKey: ['totalUnreadCount'] })
        },
    })

    const handleContextMenu = (e: React.MouseEvent) => {
        if (isAiAssistant) return
        e.preventDefault()
        e.stopPropagation()
        setContextMenu({ x: e.clientX, y: e.clientY })
    }

    const handleMoreClick = (e: React.MouseEvent) => {
        e.stopPropagation()
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
        setContextMenu({
            x: rect.right - 200,
            y: rect.bottom + 6,
        })
    }

    const handleDeleteConversation = async () => {
        const confirmed = await confirm({
            title: conversation.isGroup ? 'Xóa nhóm?' : 'Xóa cuộc trò chuyện?',
            message: conversation.isGroup
                ? `Bạn có chắc chắn muốn xóa nhóm "${displayName}"?`
                : `Bạn có chắc chắn muốn xóa cuộc trò chuyện với "${displayName}"?`,
            type: 'danger',
            confirmText: 'Xóa',
            cancelText: 'Hủy',
        })
        if (!confirmed) return

        try {
            await messageApi.deleteConversation(conversation.id)
            queryClient.invalidateQueries({ queryKey: ['conversations'] })
            queryClient.invalidateQueries({ queryKey: ['totalUnreadCount'] })
            onDeleted?.(conversation.id)
        } catch (err) {
            console.error('Delete failed:', err)
            alert('Không thể xóa cuộc trò chuyện')
        }
    }

    return (
        <>
            <div
                className={`${s.item} ${isActive ? s.active : ''} ${contextMenu ? s.menuOpen : ''}`}
                onClick={onClick}
                onContextMenu={handleContextMenu}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onClick()
                    }
                }}
            >
                <div className={s.avatarWrapper}>
                    {isAiAssistant ? (
                        <>
                            <div className={s.aiAvatarBadge} aria-hidden="true">
                                <img src={RobotIcon} alt="" />
                            </div>
                            <span
                                className={s.onlineBadge}
                                title="Luôn sẵn sàng"
                                aria-label="Luôn sẵn sàng"
                            />
                        </>
                    ) : conversation.isGroup ? (
                        conversation.avatarUrl ? (
                            <UserAvatar
                                userId={conversation.id}
                                src={conversation.avatarUrl}
                                name={displayName}
                                alt={displayName}
                                className={s.headerAvatar}
                                size={44}
                            />
                        ) : conversation.participants.length > 0 ? (
                            <GroupAvatar
                                participants={conversation.participants}
                                size="md"
                            />
                        ) : (
                            <div
                                className={s.groupAvatarPlaceholder}
                                aria-hidden="true"
                            >
                                <UsersGroupIcon size={20} />
                            </div>
                        )
                    ) : (
                        <>
                            <UserAvatar
                                userId={
                                    otherParticipant?.id ||
                                    conversation.otherUserId
                                }
                                src={displayAvatar}
                                name={displayName}
                                alt={displayName}
                                className={s.headerAvatar}
                                size={44}
                            />
                            {isOnline && (
                                <span
                                    className={s.onlineBadge}
                                    title="Đang trực tuyến"
                                    aria-label="Đang trực tuyến"
                                />
                            )}
                        </>
                    )}
                </div>

                <div className={s.content}>
                    <div className={s.header}>
                        <span className={s.nameRow}>
                            <span className={s.name} title={displayName}>
                                {displayName}
                            </span>
                            {isAiAssistant && (
                                <span className={s.aiTag}>AI</span>
                            )}
                            {conversation.isMuted && (
                                <span
                                    className={s.mutedIcon}
                                    title="Đã tắt thông báo"
                                    aria-label="Đã tắt thông báo"
                                >
                                    <BellOffIcon size={13} />
                                </span>
                            )}
                        </span>
                        <span className={s.timestamp}>{formattedTime}</span>
                    </div>

                    <div className={s.lastMessage}>
                        <p
                            className={`${s.preview} ${conversation.unreadCount > 0 ? s.unread : ''}`}
                            title={conversation.lastMessage?.content}
                        >
                            {messagePreview}
                        </p>
                        {conversation.unreadCount > 0 && (
                            <span
                                className={s.badge}
                                aria-label={`${conversation.unreadCount} tin nhắn chưa đọc`}
                            >
                                {conversation.unreadCount > 99
                                    ? '99+'
                                    : conversation.unreadCount}
                            </span>
                        )}
                    </div>
                </div>

                {!isAiAssistant && (
                    <button
                        type="button"
                        className={s.moreButton}
                        onClick={handleMoreClick}
                        aria-label="Thêm tùy chọn"
                        aria-expanded={Boolean(contextMenu)}
                    >
                        <MoreHorizontalIcon size={16} />
                    </button>
                )}
            </div>

            {!isAiAssistant && contextMenu && (
                <ConversationContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    isMuted={conversation.isMuted || false}
                    onMuteToggle={() => muteMutation.mutate()}
                    onMarkAsRead={() => markAsReadMutation.mutate()}
                    onDelete={handleDeleteConversation}
                    onClose={() => setContextMenu(null)}
                />
            )}
        </>
    )
}
