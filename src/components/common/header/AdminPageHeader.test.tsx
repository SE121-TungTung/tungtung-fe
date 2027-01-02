import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { AdminPageHeader } from './AdminPageHeader'
import { useBreadcrumbStore } from '../../../stores/breadcrumb.store'

afterEach(() => {
    cleanup()
    useBreadcrumbStore.getState().clearTrail()
})

describe('AdminPageHeader', () => {
    it('renders title, subtitle, and actions', () => {
        render(
            <AdminPageHeader
                title="Quản lý người dùng"
                subtitle="Mô tả ngắn gọn."
                actions={<button type="button">Tạo mới</button>}
            />
        )

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: 'Quản lý người dùng',
            })
        ).toBeTruthy()
        expect(screen.getByText('Mô tả ngắn gọn.')).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Tạo mới' })).toBeTruthy()
    })

    it('sets breadcrumb store trail and clears on unmount', () => {
        const trail = [
            { label: 'KPI & Lương', to: '/admin/kpi' },
            { label: 'Quản lý Lương', to: '/admin/payroll' },
            { label: 'Đợt chạy 2026-01' },
        ]
        const { unmount } = render(
            <AdminPageHeader
                title="Chi tiết Đợt chạy lương"
                breadcrumbs={trail}
                replaceBreadcrumbs
            />
        )

        expect(useBreadcrumbStore.getState().trail).toEqual(trail)
        expect(useBreadcrumbStore.getState().replace).toBe(true)

        unmount()

        expect(useBreadcrumbStore.getState().trail).toEqual([])
        expect(useBreadcrumbStore.getState().replace).toBe(false)
    })
})
