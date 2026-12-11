import { api } from '@/lib/api'
import type {
    Attachment,
    Conversation,
    Message,
    MessageStatus,
    SendMessagePayload,
    CreateGroupPayload,
    UpdateGroupPayload,
    Participant,
    BackendConversationResponse,
    BackendGroupDetailResponse,
    BackendMessageResponse,
    BackendMemberResponse,
    UnreadCountResponse,
    OnlineUsersResponse,
    AddMembersResponse,
    RemoveMemberResponse,
    SearchMessagesParams,
    DeleteConversationResponse,
    DeleteMessageResponse,
} from '@/types/message.types'

const BASE_URL = '/api/v1/messaging'

type PaginatedOrList<T> =
    | T[]
    | {
          data?: T[]
          meta?: {
              total?: number
          }
      }

interface RawMessageSender {
    id: string
    first_name?: string
    last_name?: string
    full_name?: string
    email?: string
    avatar_url?: string | null
}

interface RawMessageRecord {
    id?: string
    message_id?: string
    chat_room_id?: string
    sender_id: string | null
    sender_name?: string
    content: string
    message_type?: string
    status?: string
    created_at?: string
    updated_at?: string
    timestamp?: string
    is_edited?: boolean
    is_read?: boolean
    is_starred?: boolean
    attachments?: Attachment[]
    sender?: RawMessageSender | null
    acted_by_user_id?: string | null
    acted_by?: RawMessageSender | null
}

const MESSAGE_STATUSES: ReadonlySet<string> = new Set([
    'sending',
    'sent',
    'delivered',
    'read',
    'error',
])

function normalizeMessageStatus(status?: string): MessageStatus {
    if (status && MESSAGE_STATUSES.has(status)) {
        return status as MessageStatus
    }
    return 'read'
}

// ============================================
// MAPPING UTILITIES
// ============================================

function parseFullName(fullName: string): {
    firstName: string
    lastName: string
} {
    const trimmed = fullName.trim()
    if (!trimmed) {
        return { firstName: '', lastName: '' }
    }

    const parts = trimmed.split(/\s+/)
    if (parts.length === 1) {
        return { firstName: parts[0], lastName: '' }
    }

    const lastName = parts[parts.length - 1]
    const firstName = parts.slice(0, -1).join(' ')

    return { firstName, lastName }
}

function mapParticipant(member: BackendMemberResponse): Participant {
    const fullName = member.full_name || 'Người dùng'
    const { firstName, lastName } = parseFullName(fullName)

    return {
        id: member.user_id,
        email: member.email || '',
        fullName,
        firstName,
        lastName,
        avatarUrl: member.avatar_url || null,
        isOnline: member.is_online,
        role: member.role,
    }
}

function mapRawSender(raw: RawMessageSender, fallbackName = ''): Participant {
    const originalFullName =
        raw.full_name ||
        `${raw.first_name || ''} ${raw.last_name || ''}`.trim() ||
        fallbackName
    const { firstName, lastName } = parseFullName(originalFullName)

    return {
        id: raw.id,
        fullName: originalFullName,
        firstName: raw.first_name ?? firstName,
        lastName: raw.last_name ?? lastName,
        avatarUrl: raw.avatar_url || null,
        email: raw.email || '',
    }
}

function mapMessage(msg: RawMessageRecord): Message {
    let sender: Participant | undefined

    if (msg.sender) {
        sender = mapRawSender(msg.sender, msg.sender_name || '')
    } else if (msg.sender_id && msg.sender_name) {
        const { firstName, lastName } = parseFullName(msg.sender_name)
        sender = {
            id: msg.sender_id,
            fullName: msg.sender_name,
            firstName,
            lastName,
            avatarUrl: null,
            email: '',
        }
    }

    const actedBy = msg.acted_by ? mapRawSender(msg.acted_by) : null

    return {
        id: msg.id || msg.message_id || '',
        conversationId: msg.chat_room_id || '',
        senderId: msg.sender_id,
        content: msg.content,
        messageType: msg.message_type || 'text',
        status: normalizeMessageStatus(msg.status),
        createdAt: msg.created_at || msg.timestamp || new Date().toISOString(),
        updatedAt: msg.updated_at,
        isEdited: msg.is_edited,
        isRead: msg.is_read,
        isStarred: msg.is_starred,
        attachments: msg.attachments || [],
        sender,
        actedByUserId: msg.acted_by_user_id ?? null,
        actedBy,
    }
}

function mapConversation(
    dto: BackendConversationResponse & { id?: string }
): Conversation {
    return {
        id: dto.room_id || dto.id || '',
        name: dto.title,
        type: dto.room_type,
        isGroup: dto.room_type === 'group' || dto.room_type === 'class',
        avatarUrl: dto.avatar_url || null,
        otherUserId: dto.other_user_id || null,
        description: dto.description || null,
        unreadCount: dto.unread_count,
        updatedAt: dto.last_message_at || new Date().toISOString(),
        participants: [],
        memberCount: dto.member_count,
        isCenterSupport: Boolean(dto.is_center_support),
        lastMessage: dto.last_message
            ? {
                  id: dto.last_message.message_id,
                  content: dto.last_message.content,
                  senderId: dto.last_message.sender_id,
                  createdAt: dto.last_message.timestamp,
              }
            : undefined,
    }
}

// ============================================
// API METHODS - UPDATED
// ============================================

export const messageApi = {
    // ========================================
    // CONVERSATIONS
    // ========================================

    getConversations: async (): Promise<Conversation[]> => {
        try {
            const response = await api<
                PaginatedOrList<BackendConversationResponse>
            >(`${BASE_URL}/conversations/all`, {
                method: 'GET',
            })
            const data = Array.isArray(response)
                ? response
                : response.data || []
            return data.map(mapConversation)
        } catch (error) {
            console.error('Error fetching conversations:', error)
            return []
        }
    },

    getOrCreateDirectConversation: async (
        otherUserId: string
    ): Promise<Conversation> => {
        const response = await api<BackendConversationResponse>(
            `${BASE_URL}/conversations/direct/${otherUserId}`,
            { method: 'GET' }
        )
        return mapConversation(response)
    },

    getCenterSupportConversation: async (): Promise<Conversation> => {
        const response = await api<BackendConversationResponse>(
            `${BASE_URL}/center-support`,
            { method: 'GET' }
        )
        return mapConversation(response)
    },

    getCenterInbox: async (page = 1, limit = 50): Promise<Conversation[]> => {
        try {
            const response = await api<
                PaginatedOrList<BackendConversationResponse>
            >(`${BASE_URL}/center-inbox?page=${page}&limit=${limit}`, {
                method: 'GET',
            })
            const data = Array.isArray(response)
                ? response
                : response.data || []
            return data.map(mapConversation)
        } catch (error) {
            console.error('Error fetching center inbox:', error)
            return []
        }
    },

    openCenterInboxForLearner: async (
        learnerUserId: string
    ): Promise<Conversation> => {
        const response = await api<BackendConversationResponse>(
            `${BASE_URL}/center-inbox/${learnerUserId}`,
            { method: 'POST' }
        )
        return mapConversation(response)
    },

    // ========================================
    // MESSAGES
    // ========================================

    getMessages: async (
        roomId: string,
        page = 1,
        limit = 50
    ): Promise<Message[]> => {
        const response = await api<PaginatedOrList<RawMessageRecord>>(
            `${BASE_URL}/rooms/${roomId}/history?page=${page}&limit=${limit}`,
            { method: 'GET' }
        )
        const data = Array.isArray(response) ? response : response.data || []
        return data.map((msg) => ({
            ...mapMessage(msg),
            conversationId: roomId,
        }))
    },

    sendMessage: async (payload: SendMessagePayload): Promise<Message> => {
        if (!payload.room_id && !payload.receiver_id) {
            throw new Error('Either room_id or receiver_id must be provided')
        }

        const body = {
            room_id: payload.room_id,
            receiver_id: payload.receiver_id,
            content: payload.content,
            ...(payload.as_center ? { as_center: true } : {}),
        }

        const response = await api<BackendMessageResponse>(`${BASE_URL}/send`, {
            method: 'POST',
            body: JSON.stringify(body),
        })

        return mapMessage(response)
    },

    markAsRead: async (
        roomId: string
    ): Promise<{ success: boolean; marked_count: number }> => {
        return api<{ success: boolean; room_id: string; marked_count: number }>(
            `${BASE_URL}/conversations/${roomId}/read`,
            { method: 'POST' }
        )
    },

    searchMessages: async (
        params: SearchMessagesParams
    ): Promise<{
        total: number
        results: Message[]
    }> => {
        const query = new URLSearchParams({
            query: params.q,
            ...(params.room_id ? { room_id: params.room_id } : {}),
            page: '1',
            limit: String(params.limit || 50),
        })

        const response = await api<PaginatedOrList<RawMessageRecord>>(
            `${BASE_URL}/search-messages?${query}`,
            { method: 'GET' }
        )

        const items = Array.isArray(response) ? response : response.data || []
        const total = Array.isArray(response)
            ? items.length
            : (response.meta?.total ?? items.length)

        return {
            total,
            results: items.map(mapMessage),
        }
    },

    deleteMessage: async (messageId: string): Promise<{ success: boolean }> => {
        return api<DeleteMessageResponse>(`/api/v1/messages/${messageId}`, {
            method: 'DELETE',
        })
    },

    editMessage: async (
        messageId: string,
        newContent: string
    ): Promise<Message> => {
        const response = await api<BackendMessageResponse>(
            `${BASE_URL}/messages/${messageId}`,
            {
                method: 'PUT',
                body: JSON.stringify({ new_content: newContent }),
            }
        )
        return mapMessage(response)
    },

    getTotalUnreadCount: async (): Promise<number> => {
        const response = await api<UnreadCountResponse>(
            `${BASE_URL}/unread-count`,
            { method: 'GET' }
        )
        return response.unread_count
    },

    // ========================================
    // GROUP MANAGEMENT - UPDATED
    // ========================================

    getGroupDetails: async (
        roomId: string,
        currentUserId: string
    ): Promise<Conversation> => {
        const response = await api<BackendGroupDetailResponse>(
            `${BASE_URL}/groups/${roomId}`,
            { method: 'GET' }
        )

        const currentMember = response.members.find(
            (m) => m.user_id === currentUserId
        )

        const isGroup =
            response.room_type === 'group' || response.room_type === 'class'

        const otherMember = !isGroup
            ? response.members?.find((m) => m.user_id !== currentUserId)
            : null

        return {
            id: response.id,
            name: response.title || '',
            type: response.room_type as 'direct' | 'group' | 'class',
            isGroup,
            avatarUrl: response.avatar_url || null,
            otherUserId: otherMember?.user_id || null,
            description: response.description || null,
            unreadCount: 0,
            updatedAt: response.created_at || new Date().toISOString(),
            participants: (response.members || []).map(mapParticipant),
            memberCount: response.member_count,
            isAdmin: currentMember?.role?.toLowerCase() === 'admin',
        }
    },

    /**
     * Backend expects FormData with:
     * - title: string (Form)
     * - description: string (Form, optional)
     * - member_ids: comma-separated string (Form)
     * - avatar: File (File, optional)
     */
    createGroup: async (payload: CreateGroupPayload): Promise<Conversation> => {
        const formData = new FormData()

        formData.append('title', payload.title)

        if (payload.description) {
            formData.append('description', payload.description)
        }

        formData.append('member_ids', payload.member_ids.join(','))

        if (payload.avatar) {
            formData.append('avatar', payload.avatar)
        }

        const response = await api<
            BackendConversationResponse & Partial<BackendGroupDetailResponse>
        >(`${BASE_URL}/groups`, {
            method: 'POST',
            body: formData,
        })

        return {
            id: response.room_id || response.id || '',
            name: response.title || payload.title,
            type: 'group',
            isGroup: true,
            avatarUrl: response.avatar_url || null,
            description: response.description || null,
            unreadCount: 0,
            updatedAt:
                response.last_message_at ||
                response.created_at ||
                new Date().toISOString(),
            participants: (response.members || []).map(mapParticipant),
            memberCount: response.member_count,
        }
    },

    /**
     * Backend expects FormData with:
     * - title: string (Form, optional)
     * - description: string (Form, optional)
     * - avatar: File (File, optional)
     */
    updateGroup: async (
        roomId: string,
        payload: UpdateGroupPayload
    ): Promise<BackendGroupDetailResponse> => {
        const formData = new FormData()

        if (payload.title !== undefined) {
            formData.append('title', payload.title)
        }

        if (payload.description !== undefined) {
            formData.append('description', payload.description || '')
        }

        if (payload.avatar) {
            formData.append('avatar', payload.avatar)
        }

        return api<BackendGroupDetailResponse>(`${BASE_URL}/groups/${roomId}`, {
            method: 'PUT',
            body: formData,
        })
    },

    /**
     * Delete/Clear conversation
     * - Direct chat: Clear for current user only
     * - Group chat: Delete entire room (admin only)
     * Endpoint: DELETE /rooms/{room_id}
     */
    deleteConversation: async (
        roomId: string
    ): Promise<DeleteConversationResponse> => {
        return api<DeleteConversationResponse>(`${BASE_URL}/rooms/${roomId}`, {
            method: 'DELETE',
        })
    },

    addMembersToGroup: async (
        roomId: string,
        userIds: string[]
    ): Promise<AddMembersResponse> => {
        return api<AddMembersResponse>(`${BASE_URL}/groups/${roomId}/members`, {
            method: 'POST',
            body: JSON.stringify({ user_ids: userIds }),
        })
    },

    removeMemberFromGroup: async (
        roomId: string,
        userId: string
    ): Promise<RemoveMemberResponse> => {
        return api<RemoveMemberResponse>(
            `${BASE_URL}/groups/${roomId}/members/${userId}`,
            { method: 'DELETE' }
        )
    },

    muteConversation: async (
        roomId: string
    ): Promise<{ success: boolean; is_muted: boolean }> => {
        return api<{ success: boolean; is_muted: boolean }>(
            `${BASE_URL}/rooms/${roomId}/mute`,
            { method: 'POST' }
        )
    },

    unmuteConversation: async (
        roomId: string
    ): Promise<{ success: boolean; is_muted: boolean }> => {
        return api<{ success: boolean; is_muted: boolean }>(
            `${BASE_URL}/rooms/${roomId}/unmute`,
            { method: 'POST' }
        )
    },

    // ========================================
    // WEBSOCKET UTILITIES
    // ========================================

    getOnlineUsers: async (): Promise<string[]> => {
        const response = await api<OnlineUsersResponse>(
            `${BASE_URL}/ws/online-users`,
            { method: 'GET' }
        )
        return response.online_users
    },

    getWebSocketStats: async () => {
        return api(`${BASE_URL}/ws/stats`, { method: 'GET' })
    },
}
