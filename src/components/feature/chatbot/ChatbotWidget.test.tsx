import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ChatbotWidget from './ChatbotWidget'
import { useSession } from '@/stores/session.store'
import { publicApi } from '@/lib/public'

vi.mock('@/lib/public', () => ({
    publicApi: {
        getPublicQuota: vi.fn(),
        chatbotAsk: vi.fn(),
    },
}))

vi.mock('@/lib/users', () => ({
    getMyQuotas: vi.fn(),
}))

vi.mock('@/hooks/useDialog', () => ({
    useDialog: () => ({
        alert: vi.fn(),
        confirm: vi.fn().mockResolvedValue(true),
    }),
}))

describe('ChatbotWidget', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        localStorage.clear()
        Element.prototype.scrollIntoView = vi.fn()
        useSession.setState({
            isAuthenticated: false,
            user: null,
        })
        vi.mocked(publicApi.getPublicQuota).mockResolvedValue({
            chatbot: {
                used: 1,
                limit: 5,
                remaining: 4,
                reset_in_seconds: 3600,
            },
            ai_grader: {
                used: 0,
                limit: 10,
                remaining: 10,
                reset_in_seconds: 3600,
            },
            guest_session: null,
        })
    })

    it('hides Hybrid RAG badge, displays accurate 5/day guest quota, and toggles expand width', async () => {
        render(
            <MemoryRouter>
                <ChatbotWidget />
            </MemoryRouter>
        )

        fireEvent.click(screen.getByRole('button', { name: 'Chat với AI' }))

        await waitFor(() => {
            expect(screen.getByText('Còn 4/5 lượt')).toBeInTheDocument()
        })

        expect(screen.queryByText(/Hybrid RAG/i)).not.toBeInTheDocument()
        expect(screen.getByText('TungTung AI Assistant')).toBeInTheDocument()

        const dialog = screen.getByRole('dialog')
        expect(dialog.style.getPropertyValue('--chat-width')).toBe('430px')

        fireEvent.click(
            screen.getByRole('button', { name: 'Mở rộng cửa sổ chat' })
        )
        expect(dialog.style.getPropertyValue('--chat-width')).toBe('680px')
    })

    it('supports multiline textarea with Shift+Enter without submitting prematurely', async () => {
        const fetchSpy = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(new Response(null, { status: 500 }))
        vi.mocked(publicApi.chatbotAsk).mockResolvedValue({
            reply: 'Đã nhận câu hỏi hai dòng.',
            sources: [],
        })

        render(
            <MemoryRouter>
                <ChatbotWidget />
            </MemoryRouter>
        )

        fireEvent.click(screen.getByRole('button', { name: 'Chat với AI' }))

        const textarea = screen.getByLabelText('Nhập câu hỏi cho trợ lý AI')
        fireEvent.change(textarea, { target: { value: 'Dòng 1' } })

        // Shift+Enter should NOT trigger submit
        fireEvent.keyDown(textarea, {
            key: 'Enter',
            shiftKey: true,
        })
        expect(fetchSpy).not.toHaveBeenCalled()

        // Normal Enter SHOULD submit
        fireEvent.change(textarea, { target: { value: 'Dòng 1\nDòng 2' } })
        fireEvent.keyDown(textarea, {
            key: 'Enter',
            shiftKey: false,
        })

        await waitFor(() => {
            expect(fetchSpy).toHaveBeenCalledTimes(1)
        })

        fetchSpy.mockRestore()
    })

    it('renders agent tool_call status pill and streamed text from SSE packets', async () => {
        const encoder = new TextEncoder()
        const sseChunks = [
            `data: ${JSON.stringify({
                tool_call: {
                    tool: 'get_active_courses',
                    status: 'running',
                    label: 'Đang kiểm tra danh sách khóa học hiện có...',
                },
            })}\n\n`,
            `data: ${JSON.stringify({
                tool_call: {
                    tool: 'get_active_courses',
                    status: 'completed',
                    label: 'Đang kiểm tra danh sách khóa học hiện có...',
                },
            })}\n\n`,
            `data: ${JSON.stringify({
                text: 'Hiện hệ thống có 3 khóa học đang hoạt động.',
            })}\n\n`,
            `data: ${JSON.stringify({
                done: true,
                mode: 'agent',
            })}\n\n`,
        ]

        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                for (const chunk of sseChunks) {
                    controller.enqueue(encoder.encode(chunk))
                }
                controller.close()
            },
        })

        const fetchSpy = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(new Response(stream, { status: 200 }))

        render(
            <MemoryRouter>
                <ChatbotWidget />
            </MemoryRouter>
        )

        fireEvent.click(screen.getByRole('button', { name: 'Chat với AI' }))

        const textarea = screen.getByLabelText('Nhập câu hỏi cho trợ lý AI')
        fireEvent.change(textarea, {
            target: { value: 'Hiện hệ thống có bao nhiêu khóa học?' },
        })
        fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false })

        await waitFor(() => {
            expect(
                screen.getByText('Đang kiểm tra danh sách khóa học hiện có...')
            ).toBeInTheDocument()
            expect(
                screen.getByText('Hiện hệ thống có 3 khóa học đang hoạt động.')
            ).toBeInTheDocument()
        })

        fetchSpy.mockRestore()
    })
})
