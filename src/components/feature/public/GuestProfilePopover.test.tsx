import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import GuestProfilePopover from './GuestProfilePopover'
import { useUIStore } from '@/stores/ui.store'
import { useGuestSession } from '@/stores/guestSession.store'
import { publicApi } from '@/lib/public'

vi.mock('@/lib/public', () => ({
    publicApi: {
        getPublicQuota: vi.fn(),
        getGuestAttemptsHistory: vi.fn(),
    },
}))

describe('GuestProfilePopover', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        useUIStore.setState({ isGuestProfileOpen: true })
        useGuestSession.setState({ guestSessionId: 'guest-sess-123' })

        vi.mocked(publicApi.getPublicQuota).mockResolvedValue({
            chatbot: {
                used: 2,
                limit: 5,
                remaining: 3,
                reset_in_seconds: 3600,
            },
            ai_grader: {
                used: 1,
                limit: 10,
                remaining: 9,
                reset_in_seconds: 3600,
            },
            guest_session: null,
        })

        vi.mocked(publicApi.getGuestAttemptsHistory).mockResolvedValue([
            {
                id: 'att-1',
                test_id: 'test-1',
                test_title: 'IELTS Cambridge Practice Test',
                skill: 'reading',
                status: 'graded',
                score: 7.5,
                band_score: 7.5,
                started_at: '2026-12-12T10:00:00Z',
                submitted_at: '2026-12-12T10:40:00Z',
            },
        ])
    })

    it('renders compact quota & history without leaking raw role slugs', async () => {
        render(
            <MemoryRouter>
                <GuestProfilePopover />
            </MemoryRouter>
        )

        expect(
            screen.getByRole('dialog', { name: 'Hồ sơ khách' })
        ).toBeInTheDocument()

        await waitFor(() => {
            expect(screen.getByText('2/5 lượt')).toBeInTheDocument()
            expect(screen.getByText('1/10 lượt')).toBeInTheDocument()
            expect(
                screen.getByText('IELTS Cambridge Practice Test')
            ).toBeInTheDocument()
        })

        expect(document.body.textContent).not.toContain('guest_student')
    })

    it('closes when close button is clicked', async () => {
        render(
            <MemoryRouter>
                <GuestProfilePopover />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(screen.getByText('2/5 lượt')).toBeInTheDocument()
        })

        fireEvent.click(
            screen.getByRole('button', { name: 'Đóng hồ sơ khách' })
        )
        expect(useUIStore.getState().isGuestProfileOpen).toBe(false)
    })
})
