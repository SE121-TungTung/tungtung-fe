import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { type ReactElement } from 'react'
import { render, screen } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { AppErrorBoundary } from './AppErrorBoundary'
import {
    CHUNK_RELOAD_STORAGE_KEY,
    CHUNK_RELOAD_COOLDOWN_MS,
} from '@/lib/chunkRecovery'

function ThrowChunkError(): ReactElement {
    throw new TypeError(
        'Failed to fetch dynamically imported module: https://tung-tung.live/assets/PronunciationPracticePage-CXe6BboP.js'
    )
}

function ThrowGenericError(): ReactElement {
    throw new Error('Secret internal stack crash detail')
}

describe('RouteErrorBoundary and AppErrorBoundary', () => {
    beforeEach(() => {
        window.sessionStorage.clear()
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('renders branded update message for chunk errors without leaking raw error text', () => {
        // Pre-seed cooldown so jsdom does not try to call unmocked location.reload()
        window.sessionStorage.setItem(
            CHUNK_RELOAD_STORAGE_KEY,
            String(Date.now())
        )

        const memoryRouter = createMemoryRouter(
            [
                {
                    path: '/student/pronunciation',
                    element: <ThrowChunkError />,
                    errorElement: <RouteErrorBoundary />,
                },
            ],
            { initialEntries: ['/student/pronunciation'] }
        )

        render(<RouterProvider router={memoryRouter} />)

        expect(
            screen.getByText('Hệ thống vừa được cập nhật')
        ).toBeInTheDocument()
        expect(screen.getByText('Tải lại trang')).toBeInTheDocument()
        expect(
            screen.queryByText(/Failed to fetch dynamically imported module/i)
        ).not.toBeInTheDocument()
        expect(screen.queryByText(/Hey developer/i)).not.toBeInTheDocument()
        expect(
            screen.queryByText(/PronunciationPracticePage-CXe6BboP\.js/i)
        ).not.toBeInTheDocument()
    })

    it('renders friendly 404 screen for unmatched route responses', () => {
        const memoryRouter = createMemoryRouter(
            [
                {
                    path: '/',
                    element: <div>Home</div>,
                    errorElement: <RouteErrorBoundary />,
                },
            ],
            { initialEntries: ['/does-not-exist'] }
        )

        render(<RouterProvider router={memoryRouter} />)

        expect(screen.getByText('Không tìm thấy trang')).toBeInTheDocument()
        expect(screen.getByText('Về trang chủ')).toBeInTheDocument()
        expect(screen.queryByText(/Hey developer/i)).not.toBeInTheDocument()
    })

    it('renders generic error screen without exposing exception details', () => {
        const memoryRouter = createMemoryRouter(
            [
                {
                    path: '/boom',
                    element: <ThrowGenericError />,
                    errorElement: <RouteErrorBoundary />,
                },
            ],
            { initialEntries: ['/boom'] }
        )

        render(<RouterProvider router={memoryRouter} />)

        expect(
            screen.getByText('Đã xảy ra sự cố khi tải trang')
        ).toBeInTheDocument()
        expect(
            screen.queryByText(/Secret internal stack crash detail/i)
        ).not.toBeInTheDocument()
        expect(screen.queryByText(/Hey developer/i)).not.toBeInTheDocument()
    })

    it('AppErrorBoundary catches render crashes without leaking raw message', () => {
        // Ensure cooldown timestamp doesn't interfere with non-chunk error
        window.sessionStorage.setItem(
            CHUNK_RELOAD_STORAGE_KEY,
            String(Date.now() - CHUNK_RELOAD_COOLDOWN_MS - 1000)
        )

        render(
            <AppErrorBoundary>
                <ThrowGenericError />
            </AppErrorBoundary>
        )

        expect(
            screen.getByText('Đã xảy ra sự cố khi tải trang')
        ).toBeInTheDocument()
        expect(
            screen.queryByText(/Secret internal stack crash detail/i)
        ).not.toBeInTheDocument()
    })
})
