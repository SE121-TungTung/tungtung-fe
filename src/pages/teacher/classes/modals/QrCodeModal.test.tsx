import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { QrCodeModal } from './QrCodeModal'

const mockGetSessionAttendance = vi.fn()
const mockGenerateQrToken = vi.fn()

vi.mock('@/lib/attendance', () => ({
    getSessionAttendance: (...args: unknown[]) =>
        mockGetSessionAttendance(...args),
    generateQrToken: (...args: unknown[]) => mockGenerateQrToken(...args),
}))

vi.mock('@/hooks/useDialog', () => ({
    useDialog: () => ({ alert: vi.fn(), confirm: vi.fn() }),
}))

function renderWithClient(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

describe('QrCodeModal', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('renders local SVG QR image without calling external qrserver API and shows live feed', async () => {
        mockGetSessionAttendance.mockResolvedValue([
            {
                student_id: 's1',
                student_name: 'Nguyen Van A',
                status: 'present',
                check_in_time: '2026-12-26T08:02:00Z',
            },
            {
                student_id: 's2',
                student_name: 'Tran Thi B',
                status: 'absent',
            },
        ])

        renderWithClient(
            <QrCodeModal
                session={{
                    id: 'sess-1',
                    class_name: 'IELTS-01',
                    qr_token: 'local-tok-abc',
                    qr_expires_at: new Date(
                        Date.now() + 30 * 60 * 1000
                    ).toISOString(),
                    qr_svg_data_uri:
                        'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
                }}
                onClose={vi.fn()}
            />
        )

        const img = screen.getByAltText('Mã QR điểm danh cục bộ')
        expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml;base64,/)
        expect(img.getAttribute('src')).not.toContain('qrserver.com')

        await waitFor(() => {
            expect(screen.getByText('1/2 học viên')).toBeInTheDocument()
            expect(screen.getByText('Nguyen Van A')).toBeInTheDocument()
            expect(screen.getByText('Có mặt')).toBeInTheDocument()
        })
    })

    it('rotates QR token when clicking Làm mới mã QR', async () => {
        mockGetSessionAttendance.mockResolvedValue([])
        mockGenerateQrToken.mockResolvedValue({
            session_id: 'sess-1',
            qr_token: 'new-rotated-token',
            expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            qr_svg_data_uri: 'data:image/svg+xml;base64,TkVX',
        })

        renderWithClient(
            <QrCodeModal
                session={{
                    id: 'sess-1',
                    qr_token: 'old-token',
                    qr_expires_at: new Date(
                        Date.now() + 30 * 60 * 1000
                    ).toISOString(),
                }}
                onClose={vi.fn()}
            />
        )

        await userEvent.click(
            screen.getByRole('button', { name: 'Làm mới mã QR' })
        )

        await waitFor(() => {
            expect(mockGenerateQrToken).toHaveBeenCalledWith('sess-1')
            expect(screen.getByText('new-rotated-token')).toBeInTheDocument()
        })
    })
})
