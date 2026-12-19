import React, { useState, useRef } from 'react'
import s from './MessageBubble.module.css'
import type { Message, Participant } from '@/types/message.types'
import { UserAvatar } from '@/components/common/avatar'
import { MessageContextMenu } from './MessageContextMenu'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { useDialog } from '@/hooks/useDialog'
import { CheckIcon, MoreHorizontalIcon } from './MessageIcons'

interface MessageBubbleProps {
    message: Message
    isSent: boolean
    sender?: Participant
    showSenderName: boolean
    showAvatar: boolean
    onEdit?: (messageId: string, newContent: string) => void
    onDelete?: (messageId: string) => void
    actedByLabel?: string | null
    allowActions?: boolean
}

const getMessageTime = (createdAt?: string): string => {
    if (!createdAt) return ''
    try {
        return new Date(createdAt).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return ''
    }
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
    message,
    isSent,
    sender,
    showAvatar,
    showSenderName,
    onEdit,
    onDelete,
    actedByLabel,
    allowActions = true,
}) => {
    const [menuPosition, setMenuPosition] = useState<{
        x: number
        y: number
    } | null>(null)
    const [isEditing, setIsEditing] = useState(false)
    const [editContent, setEditContent] = useState(message.content)
    const moreBtnRef = useRef<HTMLButtonElement>(null)
    const { confirm } = useDialog()

    const senderName =
        (sender
            ? `${sender.firstName || ''} ${sender.lastName || ''}`.trim() ||
              sender.fullName
            : '') || 'Người dùng'
    const messageTime = getMessageTime(message.createdAt)

    const isPending = message.isPending === true
    const isEdited = message.isEdited === true

    const handleMoreClick = (e: React.MouseEvent) => {
        e.stopPropagation()
        if (moreBtnRef.current) {
            const rect = moreBtnRef.current.getBoundingClientRect()
            setMenuPosition({
                x: rect.left,
                y: rect.bottom + 4,
            })
        }
    }

    const handleSaveEdit = () => {
        const trimmed = editContent.trim()
        if (trimmed && trimmed !== message.content) {
            onEdit?.(message.id, trimmed)
        }
        setIsEditing(false)
    }

    const handleCancelEdit = () => {
        setEditContent(message.content)
        setIsEditing(false)
    }

    const handleDelete = async () => {
        const isConfirmed = await confirm({
            title: 'Xóa tin nhắn?',
            message:
                'Bạn có chắc chắn muốn xóa tin nhắn này không? Hành động này không thể hoàn tác.',
            type: 'danger',
            confirmText: 'Xóa',
            cancelText: 'Hủy',
        })

        if (isConfirmed) {
            onDelete?.(message.id)
        }
    }

    return (
        <>
            <div
                className={`${s.bubbleWrapper} ${isSent ? s.sent : s.received} ${
                    !showAvatar ? s.noAvatar : ''
                } ${menuPosition ? s.active : ''}`}
            >
                <div className={s.avatarColumn}>
                    {showAvatar && (
                        <UserAvatar
                            userId={sender?.id || message.senderId}
                            src={sender?.avatarUrl}
                            name={senderName}
                            alt={senderName}
                            className={s.senderAvatar}
                            title={senderName}
                            size={28}
                        />
                    )}
                </div>

                <div className={s.bubbleGroup}>
                    {showSenderName && (
                        <span className={s.senderName}>{senderName}</span>
                    )}

                    <div className={s.bubbleContainer}>
                        {allowActions && !isEditing && !isPending && (
                            <button
                                ref={moreBtnRef}
                                className={s.actionBtn}
                                onClick={handleMoreClick}
                                type="button"
                                aria-label="Tùy chọn tin nhắn"
                                aria-expanded={Boolean(menuPosition)}
                            >
                                <MoreHorizontalIcon size={16} />
                            </button>
                        )}

                        <div
                            className={`${s.bubble} ${isPending ? s.sending : ''} ${isEditing ? s.bubbleEditing : ''}`}
                        >
                            {isEditing ? (
                                <div className={s.editMode}>
                                    <textarea
                                        value={editContent}
                                        onChange={(e) =>
                                            setEditContent(e.target.value)
                                        }
                                        className={s.editInput}
                                        aria-label="Chỉnh sửa nội dung tin nhắn"
                                        autoFocus
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === 'Enter' &&
                                                !e.shiftKey
                                            ) {
                                                e.preventDefault()
                                                if (
                                                    e.nativeEvent.isComposing ||
                                                    e.keyCode === 229
                                                ) {
                                                    return
                                                }
                                                handleSaveEdit()
                                            } else if (e.key === 'Escape') {
                                                handleCancelEdit()
                                            }
                                        }}
                                    />
                                    <div className={s.editActions}>
                                        <ButtonPrimary
                                            type="button"
                                            variant="outline"
                                            onClick={handleCancelEdit}
                                            size="sm"
                                        >
                                            Hủy
                                        </ButtonPrimary>
                                        <ButtonPrimary
                                            type="button"
                                            onClick={handleSaveEdit}
                                            variant="solid"
                                            size="sm"
                                        >
                                            Lưu
                                        </ButtonPrimary>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <p className={s.text}>{message.content}</p>
                                    <div className={s.metaRow}>
                                        {isEdited && (
                                            <span className={s.editedTag}>
                                                Đã sửa
                                            </span>
                                        )}
                                        {messageTime && (
                                            <span className={s.time}>
                                                {messageTime}
                                            </span>
                                        )}
                                        {isPending && (
                                            <span
                                                className={s.pendingDot}
                                                title="Đang gửi"
                                                aria-label="Đang gửi"
                                            />
                                        )}
                                        {!isPending && isSent && (
                                            <span
                                                className={s.statusIcon}
                                                title="Đã gửi"
                                                aria-label="Đã gửi"
                                            >
                                                <CheckIcon size={12} />
                                            </span>
                                        )}
                                    </div>
                                    {actedByLabel && (
                                        <div className={s.actedByCaption}>
                                            Trả lời bởi: {actedByLabel}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {allowActions && menuPosition && !isEditing && (
                <MessageContextMenu
                    x={menuPosition.x}
                    y={menuPosition.y}
                    canEdit={isSent}
                    onEdit={() => {
                        setEditContent(message.content)
                        setIsEditing(true)
                        setMenuPosition(null)
                    }}
                    onDelete={() => {
                        handleDelete()
                        setMenuPosition(null)
                    }}
                    onClose={() => setMenuPosition(null)}
                />
            )}
        </>
    )
}
