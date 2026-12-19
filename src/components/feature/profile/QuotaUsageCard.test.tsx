import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import QuotaUsageCard from './QuotaUsageCard'
import { formatResetCountdown } from '@/utils/quotaFormat'
import * as usersApi from '@/lib/users'
import { useSession } from '@/stores/session.store'
import type { User } from '@/types/auth'

function makeUser(role: User['role']): User {
    return {
        id: `user-${role}`,
        email: `${role}@tungtung.edu.vn`,
        role,
        status: 'active',
        firstName: 'Minh',
        lastName: 'Anh',
        isFirstLogin: false,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
    }
}

function renderWithQuery(ui: React.ReactElement) {
    const client = new QueryClient({
        defaultOptions: {
            queries: {
                retry: false,
            },
        },
    })
    return render(
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    )
}

describe('QuotaUsageCard', () => {
    beforeEach(() => {
        vi.restoreAllMocks()
    })

    it('formats reset countdown cleanly', () => {
        expect(formatResetCountdown(null)).toBeNull()
        expect(formatResetCountdown(0)).toBeNull()
        expect(formatResetCountdown(30)).toBe('Làm mới sau 1p')
        expect(formatResetCountdown(3600)).toBe('Làm mới sau 1g')
        expect(formatResetCountdown(51600)).toBe('Làm mới sau 14g 20p')
    })

    it('renders unlimited pill and limited metrics for student role', async () => {
        useSession.setState({
            user: makeUser('student'),
            isAuthenticated: true,
        })

        vi.spyOn(usersApi, 'getMyQuotas').mockResolvedValue({
            role: 'student',
            is_freemium: false,
            chatbot: {
                used: 3,
                limit: 30,
                remaining: 27,
                reset_in_seconds: 51600,
                unlimited: false,
            },
            ai_grader: {
                used: 2,
                limit: 20,
                remaining: 18,
                reset_in_seconds: 3600,
                unlimited: false,
            },
            pronunciation: {
                used: 4,
                limit: 30,
                remaining: 26,
                reset_in_seconds: 1800,
                unlimited: false,
            },
            flashcard_ai_generate: {
                used: 1,
                limit: 10,
                remaining: 9,
                reset_in_seconds: 7200,
                unlimited: false,
            },
            flashcard_ai_quiz: {
                used: 0,
                limit: 15,
                remaining: 15,
                reset_in_seconds: null,
                unlimited: false,
            },
            flashcard_ai_insight: {
                used: 0,
                limit: 10,
                remaining: 10,
                reset_in_seconds: null,
                unlimited: false,
            },
            flashcard_reviews: {
                used: 0,
                limit: null,
                remaining: null,
                reset_in_seconds: null,
                unlimited: true,
            },
            flashcard_decks: {
                used: 4,
                limit: 50,
                remaining: 46,
                reset_in_seconds: null,
                unlimited: false,
            },
            adaptive_quiz: {
                used: 1,
                limit: 10,
                remaining: 9,
                reset_in_seconds: 43200,
                unlimited: false,
            },
        })

        renderWithQuery(<QuotaUsageCard />)

        await waitFor(() => {
            expect(screen.getByText('AI Chatbot RAG')).toBeInTheDocument()
        })

        expect(screen.getByText('3/30 lượt')).toBeInTheDocument()
        expect(screen.getByText('Làm mới sau 14g 20p')).toBeInTheDocument()
        expect(screen.getByText('Lượt ôn Flashcard FSRS')).toBeInTheDocument()
        expect(screen.getByText('Không giới hạn')).toBeInTheDocument()
        expect(screen.getByText('4/50 bộ')).toBeInTheDocument()
    })

    it('renders limited flashcard reviews for guest_student role', async () => {
        useSession.setState({
            user: makeUser('guest_student'),
            isAuthenticated: true,
        })

        vi.spyOn(usersApi, 'getMyQuotas').mockResolvedValue({
            role: 'guest_student',
            is_freemium: true,
            chatbot: {
                used: 6,
                limit: 10,
                remaining: 4,
                reset_in_seconds: 1800,
                unlimited: false,
            },
            ai_grader: {
                used: 2,
                limit: 10,
                remaining: 8,
                reset_in_seconds: 5400,
                unlimited: false,
            },
            pronunciation: {
                used: 5,
                limit: 10,
                remaining: 5,
                reset_in_seconds: null,
                unlimited: false,
            },
            flashcard_reviews: {
                used: 15,
                limit: 30,
                remaining: 15,
                reset_in_seconds: 3600,
                unlimited: false,
            },
            flashcard_decks: {
                used: 1,
                limit: 3,
                remaining: 2,
                reset_in_seconds: null,
                unlimited: false,
            },
            adaptive_quiz: {
                used: 1,
                limit: 2,
                remaining: 1,
                reset_in_seconds: 7200,
                unlimited: false,
            },
        })

        renderWithQuery(<QuotaUsageCard />)

        await waitFor(() => {
            expect(screen.getByText('15/30 lượt')).toBeInTheDocument()
        })

        expect(screen.getByText('6/10 lượt')).toBeInTheDocument()
        expect(screen.getByText('1/3 bộ')).toBeInTheDocument()
        expect(screen.getByText('1/2 lượt')).toBeInTheDocument()
        expect(screen.queryByText('Không giới hạn')).not.toBeInTheDocument()
    })
})
