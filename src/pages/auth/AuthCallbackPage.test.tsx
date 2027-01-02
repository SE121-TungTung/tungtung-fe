import { StrictMode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockNavigate = vi.fn()
const mockGetSession = vi.fn()
const mockExchangeCodeForSession = vi.fn()
const mockSignOut = vi.fn()
const mockExchangeSupabaseOAuth = vi.fn()
const mockGetMe = vi.fn()
const mockLinkGoogleAccount = vi.fn()

vi.mock('react-router-dom', async () => {
    const actual =
        await vi.importActual<typeof import('react-router-dom')>(
            'react-router-dom'
        )
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    }
})

vi.mock('@/lib/supabase', () => ({
    OAUTH_INTENT_KEY: 'oauth_intent',
    POST_AUTH_REDIRECT_KEY: 'post_auth_redirect',
    sanitizeRelativeRedirect: (raw?: string | null) =>
        raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : null,
    supabase: {
        auth: {
            getSession: (...args: unknown[]) => mockGetSession(...args),
            exchangeCodeForSession: (...args: unknown[]) =>
                mockExchangeCodeForSession(...args),
            signOut: (...args: unknown[]) => mockSignOut(...args),
        },
    },
}))

vi.mock('@/lib/auth', () => ({
    exchangeSupabaseOAuth: (...args: unknown[]) =>
        mockExchangeSupabaseOAuth(...args),
}))

vi.mock('@/lib/users', () => ({
    getMe: (...args: unknown[]) => mockGetMe(...args),
    linkGoogleAccount: (...args: unknown[]) => mockLinkGoogleAccount(...args),
}))

vi.mock('./AuthLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="auth-layout">{children}</div>
    ),
}))

import AuthCallbackPage from './AuthCallbackPage'
import { useGuestSession } from '@/stores/guestSession.store'
import { useSession } from '@/stores/session.store'

describe('AuthCallbackPage', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        localStorage.clear()
        sessionStorage.clear()
        window.history.replaceState({}, '', '/auth/callback')
        useSession.getState().clear()
        useGuestSession.setState({ guestSessionId: '' })
        mockSignOut.mockResolvedValue({ error: null })
    })

    it('runs OAuth exchange only once under React StrictMode, signs out before clearing guest session, and navigates', async () => {
        const callOrder: string[] = []
        localStorage.setItem('guest_session_id', 'guest-123')
        useGuestSession.setState({ guestSessionId: 'guest-123' })
        sessionStorage.setItem('post_auth_redirect', '/student/dashboard')

        mockGetSession.mockResolvedValue({
            data: { session: { access_token: 'supa-access-token' } },
            error: null,
        })
        mockExchangeSupabaseOAuth.mockResolvedValue({
            access_token: 'tt-access',
            refresh_token: 'tt-refresh',
            token_type: 'bearer',
            is_first_login: false,
        })
        mockGetMe.mockResolvedValue({
            id: 'user-1',
            email: 'google@example.com',
            role: 'guest_student',
            firstName: 'Google',
            lastName: 'User',
            fullName: 'Google User',
        })
        mockSignOut.mockImplementation(async () => {
            callOrder.push('signOut')
            return { error: null }
        })

        const origClear = useGuestSession.getState().clearGuestSessionId
        const clearSpy = vi
            .spyOn(useGuestSession.getState(), 'clearGuestSessionId')
            .mockImplementation(() => {
                callOrder.push('clearGuestSessionId')
                origClear()
            })

        render(
            <StrictMode>
                <MemoryRouter>
                    <AuthCallbackPage />
                </MemoryRouter>
            </StrictMode>
        )

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/student/dashboard', {
                replace: true,
            })
        })

        expect(mockExchangeSupabaseOAuth).toHaveBeenCalledTimes(1)
        expect(mockExchangeSupabaseOAuth).toHaveBeenCalledWith(
            'supa-access-token',
            'guest-123'
        )
        expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
        expect(callOrder).toEqual(['signOut', 'clearGuestSessionId'])
        clearSpy.mockRestore()
    })

    it('parses OAuth errors from URL hash and signs out local Supabase session', async () => {
        window.history.replaceState(
            {},
            '',
            '/auth/callback#error=access_denied&error_description=User+denied+Google+consent'
        )

        render(
            <MemoryRouter>
                <AuthCallbackPage />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(
                screen.getByText('User denied Google consent')
            ).toBeInTheDocument()
        })

        expect(mockExchangeSupabaseOAuth).not.toHaveBeenCalled()
        expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
    })

    it('links Google account and redirects to /profile?google=linked when intent is link', async () => {
        localStorage.setItem('access_token', 'existing-app-token')
        sessionStorage.setItem('oauth_intent', 'link')
        mockGetSession.mockResolvedValue({
            data: { session: { access_token: 'supa-link-token' } },
            error: null,
        })
        mockLinkGoogleAccount.mockResolvedValue({
            id: 'user-1',
            email: 'local@example.com',
            googleLinked: true,
        })
        mockGetMe.mockResolvedValue({
            id: 'user-1',
            email: 'local@example.com',
            role: 'student',
            firstName: 'Local',
            lastName: 'User',
            fullName: 'Local User',
            googleLinked: true,
            hasPassword: true,
        })

        render(
            <MemoryRouter>
                <AuthCallbackPage />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith(
                '/profile?google=linked',
                {
                    replace: true,
                }
            )
        })
        expect(mockLinkGoogleAccount).toHaveBeenCalledWith('supa-link-token')
        expect(mockExchangeSupabaseOAuth).not.toHaveBeenCalled()
        expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
    })

    it('clears stale Supabase local session when backend exchange fails', async () => {
        mockGetSession.mockResolvedValue({
            data: { session: { access_token: 'stale-supa-token' } },
            error: null,
        })
        mockExchangeSupabaseOAuth.mockRejectedValue(
            new Error('Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.')
        )

        render(
            <MemoryRouter>
                <AuthCallbackPage />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(
                screen.getByText(
                    'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.'
                )
            ).toBeInTheDocument()
        })

        expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
    })

    it('clears partially stored TungTung session when getMe fails after OAuth exchange', async () => {
        mockGetSession.mockResolvedValue({
            data: { session: { access_token: 'supa-token-ok' } },
            error: null,
        })
        mockExchangeSupabaseOAuth.mockResolvedValue({
            access_token: 'tt-access-partial',
            refresh_token: 'tt-refresh-partial',
            token_type: 'bearer',
            is_first_login: true,
        })
        mockGetMe.mockRejectedValue(new Error('Failed to load user profile'))

        render(
            <MemoryRouter>
                <AuthCallbackPage />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(
                screen.getByText('Failed to load user profile')
            ).toBeInTheDocument()
        })

        expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
        expect(useSession.getState().isAuthenticated).toBe(false)
        expect(localStorage.getItem('access_token')).toBeNull()
        expect(localStorage.getItem('refresh_token')).toBeNull()
        expect(localStorage.getItem('is_first_login')).toBeNull()
    })

    it('exchanges PKCE code when getSession initially returns null', async () => {
        window.history.replaceState({}, '', '/auth/callback?code=pkce-code-xyz')
        mockGetSession.mockResolvedValue({
            data: { session: null },
            error: null,
        })
        mockExchangeCodeForSession.mockResolvedValue({
            data: { session: { access_token: 'pkce-supa-token' } },
            error: null,
        })
        mockExchangeSupabaseOAuth.mockResolvedValue({
            access_token: 'tt-access-pkce',
            refresh_token: 'tt-refresh-pkce',
            token_type: 'bearer',
            is_first_login: false,
        })
        mockGetMe.mockResolvedValue({
            id: 'user-pkce',
            email: 'pkce@example.com',
            role: 'guest_student',
            firstName: 'PKCE',
            lastName: '-',
            fullName: 'PKCE -',
        })

        render(
            <MemoryRouter>
                <AuthCallbackPage />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalled()
        })

        expect(mockExchangeCodeForSession).toHaveBeenCalledWith('pkce-code-xyz')
        expect(mockExchangeSupabaseOAuth).toHaveBeenCalledWith(
            'pkce-supa-token',
            undefined
        )
        expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
    })
})
