import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ConversationList } from '../ConversationList'
import {
    AI_ASSISTANT_CONVERSATION_ID,
    type Conversation,
} from '@/types/message.types'

vi.mock('@/hooks/useDialog', () => ({
    useDialog: () => ({
        alert: vi.fn(),
        confirm: vi.fn().mockResolvedValue(true),
    }),
}))

describe('ConversationList with pinned TungTung AI conversation', () => {
    it('always pins Trợ lý ảo TungTung AI at the top even when another conversation is newer', () => {
        const queryClient = new QueryClient()
        const conversations: Conversation[] = [
            {
                id: 'conv-teacher-1',
                name: 'Cô Minh Anh',
                isGroup: false,
                type: 'direct',
                unreadCount: 1,
                participants: [],
                lastMessage: {
                    id: 'm1',
                    content: 'Nhớ nộp bài Writing nhé',
                    createdAt: '2026-12-13T18:00:00Z',
                },
                updatedAt: '2026-12-13T18:00:00Z',
            },
            {
                id: AI_ASSISTANT_CONVERSATION_ID,
                name: 'Trợ lý ảo TungTung AI',
                isGroup: false,
                type: 'direct',
                unreadCount: 0,
                participants: [],
                isAiAssistant: true,
                lastMessage: {
                    id: 'ai-1',
                    content: '**Lộ trình IELTS** gồm 4 giai đoạn',
                    createdAt: '2026-12-10T09:00:00Z',
                },
                updatedAt: '2026-12-10T09:00:00Z',
            },
        ]

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <ConversationList
                        conversations={conversations}
                        activeId={AI_ASSISTANT_CONVERSATION_ID}
                        onSelectConversation={vi.fn()}
                        currentUserId="user-1"
                    />
                </MemoryRouter>
            </QueryClientProvider>
        )

        const buttons = screen.getAllByRole('button')
        expect(buttons[0]).toHaveTextContent('Trợ lý ảo TungTung AI')
        expect(buttons[0]).toHaveTextContent('AI')
        expect(buttons[0]).toHaveTextContent('Lộ trình IELTS gồm 4 giai đoạn')
        expect(buttons[1]).toHaveTextContent('Cô Minh Anh')
    })
})
