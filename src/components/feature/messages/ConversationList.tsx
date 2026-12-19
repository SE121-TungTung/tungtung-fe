import React, { useState, useMemo } from 'react'
import s from './ConversationList.module.css'
import { ConversationItem } from './ConversationItem'
import type { Conversation } from '@/types/message.types'
import { CloseXIcon, SearchIcon } from './MessageIcons'

interface ConversationListProps {
    conversations: Conversation[]
    activeId: string | null
    onSelectConversation: (id: string) => void
    onConversationDeleted?: (id: string) => void
    currentUserId: string
    isLoading?: boolean
}

export const ConversationList: React.FC<ConversationListProps> = ({
    conversations,
    activeId,
    onSelectConversation,
    onConversationDeleted,
    currentUserId,
    isLoading = false,
}) => {
    const [searchTerm, setSearchTerm] = useState('')

    const filteredConversations = useMemo(() => {
        if (!searchTerm.trim()) return conversations

        const lowerTerm = searchTerm.toLowerCase().trim()

        return conversations.filter((conversation) => {
            const displayName = conversation.name || 'Chưa đặt tên'
            if (displayName.toLowerCase().includes(lowerTerm)) {
                return true
            }

            if (!conversation.isGroup && conversation.participants.length > 0) {
                const matchedParticipant = conversation.participants.some(
                    (participant) => {
                        const fullName =
                            participant.fullName?.toLowerCase() || ''
                        const firstName =
                            participant.firstName?.toLowerCase() || ''
                        const lastName =
                            participant.lastName?.toLowerCase() || ''
                        const email = participant.email?.toLowerCase() || ''

                        return (
                            fullName.includes(lowerTerm) ||
                            firstName.includes(lowerTerm) ||
                            lastName.includes(lowerTerm) ||
                            email.includes(lowerTerm)
                        )
                    }
                )
                if (matchedParticipant) return true
            }

            if (conversation.lastMessage?.content) {
                return conversation.lastMessage.content
                    .toLowerCase()
                    .includes(lowerTerm)
            }

            return false
        })
    }, [conversations, searchTerm])

    const sortedConversations = useMemo(() => {
        return [...filteredConversations].sort((a, b) => {
            if (Boolean(a.isAiAssistant) !== Boolean(b.isAiAssistant)) {
                return a.isAiAssistant ? -1 : 1
            }
            const dateA = new Date(a.updatedAt).getTime()
            const dateB = new Date(b.updatedAt).getTime()
            return dateB - dateA
        })
    }, [filteredConversations])

    return (
        <div className={s.listWrapper}>
            <div className={s.searchBar}>
                <div className={s.searchInputWrap}>
                    <span className={s.searchIcon}>
                        <SearchIcon size={16} />
                    </span>
                    <input
                        type="search"
                        className={s.searchInput}
                        placeholder="Tìm kiếm đoạn chat..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        disabled={isLoading && conversations.length === 0}
                        aria-label="Tìm kiếm cuộc trò chuyện"
                    />
                    {searchTerm && (
                        <button
                            type="button"
                            className={s.clearBtn}
                            onClick={() => setSearchTerm('')}
                            aria-label="Xóa tìm kiếm"
                        >
                            <CloseXIcon size={14} />
                        </button>
                    )}
                </div>
            </div>

            <div className={s.list}>
                {isLoading && conversations.length === 0 ? (
                    <div className={s.loadingState}>
                        <div className={s.spinner} />
                        <span>Đang tải cuộc trò chuyện...</span>
                    </div>
                ) : sortedConversations.length > 0 ? (
                    sortedConversations.map((convo) => (
                        <ConversationItem
                            key={convo.id}
                            conversation={convo}
                            isActive={convo.id === activeId}
                            onClick={() => onSelectConversation(convo.id)}
                            onDeleted={onConversationDeleted}
                            currentUserId={currentUserId}
                        />
                    ))
                ) : (
                    <div className={s.emptyState}>
                        {searchTerm ? (
                            <>
                                <p>Không tìm thấy kết quả</p>
                                <small>Thử tìm kiếm với từ khóa khác</small>
                            </>
                        ) : conversations.length === 0 ? (
                            <>
                                <p>Chưa có cuộc trò chuyện nào</p>
                                <small>Nhấn "+ Mới" để bắt đầu chat</small>
                            </>
                        ) : (
                            <p>Không có cuộc trò chuyện nào</p>
                        )}
                    </div>
                )}

                {!isLoading && conversations.length > 0 && searchTerm && (
                    <div className={s.conversationCount}>
                        <small>
                            Hiển thị {sortedConversations.length} /{' '}
                            {conversations.length} cuộc trò chuyện
                        </small>
                    </div>
                )}
            </div>
        </div>
    )
}
