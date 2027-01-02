import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AdminSidebar, AdminTopbar } from './AdminSidebar'
import { getAdminSidebarGroups } from '@/config/navigation.config'
import { useBreadcrumbStore } from '@/stores/breadcrumb.store'

vi.mock('@/components/feature/messages/UnreadBadge', () => ({
    UnreadBadge: () => null,
}))

vi.mock('@/components/feature/notification/NotificationBell', () => ({
    default: () => <button type="button" aria-label="Thông báo" />,
}))

afterEach(() => {
    cleanup()
    useBreadcrumbStore.getState().clearTrail()
})

describe('AdminSidebar & AdminTopbar for teacher and ta', () => {
    it('renders teaching sidebar groups and role label for teacher', () => {
        const groups = getAdminSidebarGroups('teacher', '/teacher/classes', '')

        render(
            <MemoryRouter initialEntries={['/teacher/classes']}>
                <AdminSidebar
                    groups={groups}
                    userRole="teacher"
                    collapsed={false}
                    onToggleCollapse={vi.fn()}
                    mobileOpen={false}
                    onCloseMobile={vi.fn()}
                />
                <AdminTopbar
                    groups={groups}
                    userRole="teacher"
                    userId="teacher-1"
                    userName="Nguyễn Văn A"
                    userMenuItems={[]}
                    onOpenMobile={vi.fn()}
                />
            </MemoryRouter>
        )

        expect(
            screen.getByRole('complementary', { name: 'Điều hướng giảng dạy' })
        ).toBeTruthy()
        expect(
            screen.getByRole('link', { name: 'TungTung — Trang chủ' })
        ).toBeTruthy()
        expect(screen.getAllByText('Giáo viên').length).toBe(2)
        expect(screen.getAllByText('Giảng dạy').length).toBeGreaterThanOrEqual(
            1
        )
        expect(screen.getByText('Đề thi & Học liệu')).toBeTruthy()
        expect(screen.getByText('Cá nhân')).toBeTruthy()
        expect(
            screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
        ).toContain('Các lớp dạy')
    })

    it('renders teaching sidebar groups and role label for ta', () => {
        const groups = getAdminSidebarGroups('ta', '/teacher/grading', '')

        render(
            <MemoryRouter initialEntries={['/teacher/grading']}>
                <AdminSidebar
                    groups={groups}
                    userRole="ta"
                    collapsed={false}
                    onToggleCollapse={vi.fn()}
                    mobileOpen={false}
                    onCloseMobile={vi.fn()}
                />
                <AdminTopbar
                    groups={groups}
                    userRole="ta"
                    userId="ta-1"
                    userName="Trần Thị B"
                    userMenuItems={[]}
                    onOpenMobile={vi.fn()}
                />
            </MemoryRouter>
        )

        expect(
            screen.getByRole('complementary', { name: 'Điều hướng giảng dạy' })
        ).toBeTruthy()
        expect(screen.getAllByText('Trợ giảng').length).toBe(2)
        expect(
            screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
        ).toContain('Hàng đợi chấm bài')
    })

    it('shows route-derived breadcrumbs on /settings and /profile for teacher', () => {
        const settingsGroups = getAdminSidebarGroups('teacher', '/settings', '')

        const { unmount } = render(
            <MemoryRouter initialEntries={['/settings']}>
                <AdminTopbar
                    groups={settingsGroups}
                    userRole="teacher"
                    userId="teacher-1"
                    userName="Nguyễn Văn A"
                    userMenuItems={[]}
                    onOpenMobile={vi.fn()}
                />
            </MemoryRouter>
        )

        expect(
            screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
        ).toContain('Cài đặt')
        unmount()

        const profileGroups = getAdminSidebarGroups('ta', '/profile', '')
        render(
            <MemoryRouter initialEntries={['/profile']}>
                <AdminTopbar
                    groups={profileGroups}
                    userRole="ta"
                    userId="ta-1"
                    userName="Trần Thị B"
                    userMenuItems={[]}
                    onOpenMobile={vi.fn()}
                />
            </MemoryRouter>
        )

        expect(
            screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
        ).toContain('Hồ sơ cá nhân')
    })
})
