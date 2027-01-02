import type React from 'react'
import type { NavItem } from '@/components/common/menu/NavigationMenu'
import type { SideMenuItem } from '@/components/common/menu/SideMenuSet'
import type { Role } from '@/types/auth.ts'
import type { NavigateFunction } from 'react-router-dom'
import IconLogout from '@/assets/Action Dislike.svg'
import { UnreadBadge } from '@/components/feature/messages/UnreadBadge'
import { ThemeSwitcher } from '@/components/common/theme/ThemeSwitcher'

export type AdminNavIconKey =
    | 'dashboard'
    | 'analytics'
    | 'messages'
    | 'management'
    | 'schedule'
    | 'kpi'
    | 'finance'
    | 'system'
    | 'users'
    | 'shield'
    | 'health'
    | 'audit'
    | 'settings'
    | 'classes'
    | 'exams'
    | 'grading'
    | 'flashcards'
    | 'salary'

export interface AdminSidebarSubItem {
    id: string
    label: string
    href: string
    active?: boolean
}

export interface AdminSidebarItem {
    id: string
    label: string
    icon: AdminNavIconKey
    href?: string
    badge?: React.ReactNode
    active?: boolean
    subItems?: AdminSidebarSubItem[]
}

export interface AdminSidebarGroup {
    id: string
    label?: string
    items: AdminSidebarItem[]
}

export const isAdminRole = (role?: Role | null): boolean =>
    role === 'office_admin' ||
    role === 'center_admin' ||
    role === 'system_admin'

export const usesSidebarNav = (role?: Role | null): boolean =>
    role === 'teacher' || role === 'ta' || isAdminRole(role)

type RawAdminSubItem = {
    id: string
    label: string
    href: string
    allowedRoles?: Role[]
}

type RawAdminItem = {
    id: string
    label: string
    icon: AdminNavIconKey
    href?: string
    badge?: React.ReactNode
    allowedRoles?: Role[]
    subItems?: RawAdminSubItem[]
}

type RawAdminGroup = {
    id: string
    label?: string
    allowedRoles?: Role[]
    items: RawAdminItem[]
}

const isHrefActive = (
    href: string,
    pathname: string,
    search: string,
    allHrefs: string[] = []
): boolean => {
    const queryIndex = href.indexOf('?')
    if (queryIndex >= 0) {
        const basePath = href.slice(0, queryIndex)
        const targetParams = new URLSearchParams(href.slice(queryIndex + 1))
        const currentParams = new URLSearchParams(search)
        if (pathname !== basePath) return false
        for (const [key, value] of targetParams.entries()) {
            if (currentParams.get(key) !== value) return false
        }
        return true
    }

    if (href === '/admin/schedule') {
        const currentParams = new URLSearchParams(search)
        return pathname === '/admin/schedule' && !currentParams.get('run')
    }

    if (pathname === href) {
        return true
    }

    if (href !== '/dashboard' && pathname.startsWith(`${href}/`)) {
        // Longest-prefix match: do not mark a parent route active when a more specific sibling route matches
        const hasMoreSpecificMatch = allHrefs.some((other) => {
            if (other === href) return false
            const otherBase = other.split('?')[0]
            if (otherBase.length <= href.length) return false
            return (
                pathname === otherBase || pathname.startsWith(`${otherBase}/`)
            )
        })
        return !hasMoreSpecificMatch
    }

    return false
}

const adminSidebarGroupsRaw: RawAdminGroup[] = [
    {
        id: 'overview',
        items: [
            {
                id: 'dashboard',
                label: 'Tổng quan',
                icon: 'dashboard',
                href: '/dashboard',
            },
            {
                id: 'center-analytics',
                label: 'Báo cáo Trung tâm',
                icon: 'analytics',
                href: '/admin/analytics',
            },
            {
                id: 'messages',
                label: 'Tin nhắn',
                icon: 'messages',
                href: '/messages',
                badge: <UnreadBadge />,
            },
        ],
    },
    {
        id: 'academic',
        label: 'Quản lý đào tạo',
        items: [
            {
                id: 'management',
                label: 'Quản lý chung',
                icon: 'management',
                subItems: [
                    {
                        id: 'users',
                        label: 'Người dùng',
                        href: '/admin/users',
                    },
                    {
                        id: 'leads',
                        label: 'Khách hàng tiềm năng',
                        href: '/admin/leads',
                    },
                    {
                        id: 'rooms',
                        label: 'Phòng học',
                        href: '/admin/rooms',
                    },
                    {
                        id: 'courses',
                        label: 'Khóa học',
                        href: '/admin/courses',
                    },
                    {
                        id: 'classes',
                        label: 'Lớp học',
                        href: '/admin/classes',
                    },
                    {
                        id: 'manage-tests',
                        label: 'Đề thi',
                        href: '/admin/tests',
                    },
                    {
                        id: 'cat-calibration',
                        label: 'Hiệu chỉnh IRT (CAT)',
                        href: '/admin/adaptive-quiz/calibration',
                    },
                    {
                        id: 'flashcards',
                        label: 'Flashcards',
                        href: '/admin/flashcards',
                        allowedRoles: ['center_admin'],
                    },
                ],
            },
            {
                id: 'schedule-group',
                label: 'Lịch học & Xếp lịch',
                icon: 'schedule',
                subItems: [
                    {
                        id: 'schedules',
                        label: 'Quản lý lịch học',
                        href: '/admin/schedule',
                    },
                    {
                        id: 'schedule-runs',
                        label: 'Hàng đợi xếp lịch',
                        href: '/admin/schedule/auto',
                    },
                    {
                        id: 'schedule-substitutions',
                        label: 'Yêu cầu dạy thay',
                        href: '/admin/schedule/substitutions',
                    },
                    {
                        id: 'schedule-config',
                        label: 'Khung giờ học',
                        href: '/admin/schedule/config',
                        allowedRoles: ['center_admin', 'system_admin'],
                    },
                ],
            },
        ],
    },
    {
        id: 'operations',
        label: 'Nhân sự & Tài chính',
        items: [
            {
                id: 'operations-overview',
                label: 'Trung tâm Vận hành',
                icon: 'analytics',
                href: '/admin/operations',
            },
            {
                id: 'kpi-payroll',
                label: 'KPI & Lương',
                icon: 'kpi',
                subItems: [
                    {
                        id: 'kpi',
                        label: 'Quản lý KPI',
                        href: '/admin/kpi',
                    },
                    {
                        id: 'kpi-templates',
                        label: 'Template KPI',
                        href: '/admin/kpi/templates',
                        allowedRoles: ['center_admin'],
                    },
                    {
                        id: 'kpi-support-calc',
                        label: 'Hỗ trợ tính A1/A2',
                        href: '/admin/kpi/support-calc',
                    },
                    {
                        id: 'kpi-disputes',
                        label: 'Khiếu nại KPI',
                        href: '/admin/kpi/disputes',
                    },
                    {
                        id: 'salary',
                        label: 'Quản lý Lương',
                        href: '/admin/payroll',
                    },
                ],
            },
            {
                id: 'finance',
                label: 'Tài chính',
                icon: 'finance',
                subItems: [
                    {
                        id: 'invoices',
                        label: 'Quản lý Tài chính',
                        href: '/admin/finance/invoices',
                    },
                    {
                        id: 'finance-reports',
                        label: 'Báo cáo Tài chính',
                        href: '/admin/finance/reports',
                        allowedRoles: ['center_admin'],
                    },
                    {
                        id: 'wallet-admin',
                        label: 'Duyệt Ví điện tử',
                        href: '/finance/wallet',
                    },
                ],
            },
        ],
    },
    {
        id: 'system',
        label: 'Hệ thống',
        allowedRoles: ['center_admin'],
        items: [
            {
                id: 'system-settings',
                label: 'Cấu hình hệ thống',
                icon: 'settings',
                href: '/admin/system',
                allowedRoles: ['center_admin'],
            },
            {
                id: 'streak-settings',
                label: 'Chuỗi học tập',
                icon: 'system',
                href: '/admin/system/streak',
                allowedRoles: ['center_admin'],
            },
            {
                id: 'chatbot-documents',
                label: 'Tài liệu Chatbot',
                icon: 'system',
                href: '/admin/system/chatbot-documents',
                allowedRoles: ['center_admin'],
            },
            {
                id: 'audit',
                label: 'Nhật ký hệ thống',
                icon: 'audit',
                href: '/admin/audit-logs',
                allowedRoles: ['center_admin', 'system_admin'],
            },
        ],
    },
]

const systemAdminSidebarGroupsRaw: RawAdminGroup[] = [
    {
        id: 'overview',
        items: [
            {
                id: 'dashboard',
                label: 'Tổng quan Hệ thống',
                icon: 'dashboard',
                href: '/dashboard',
            },
            {
                id: 'audit',
                label: 'Nhật ký hệ thống',
                icon: 'audit',
                href: '/admin/audit-logs',
            },
        ],
    },
    {
        id: 'access-system',
        label: 'Tài khoản & Hệ thống',
        items: [
            {
                id: 'users',
                label: 'Quản lý người dùng',
                icon: 'users',
                href: '/admin/users',
            },
            {
                id: 'rbac-matrix',
                label: 'Ma trận phân quyền',
                icon: 'shield',
                href: '/admin/system/roles',
            },
            {
                id: 'system-health',
                label: 'Sức khỏe Hệ thống & AI',
                icon: 'health',
                href: '/admin/system/health',
            },
            {
                id: 'system-config',
                label: 'Cấu hình & AI',
                icon: 'system',
                subItems: [
                    {
                        id: 'system-settings',
                        label: 'Cấu hình hệ thống',
                        href: '/admin/system',
                    },
                    {
                        id: 'streak-settings',
                        label: 'Chuỗi học tập',
                        href: '/admin/system/streak',
                    },
                    {
                        id: 'chatbot-documents',
                        label: 'Tài liệu Chatbot',
                        href: '/admin/system/chatbot-documents',
                    },
                    {
                        id: 'cat-calibration',
                        label: 'Hiệu chỉnh IRT (CAT)',
                        href: '/admin/adaptive-quiz/calibration',
                    },
                ],
            },
        ],
    },
    {
        id: 'support-ops',
        label: 'Hỗ trợ vận hành',
        items: [
            {
                id: 'center-analytics',
                label: 'Báo cáo Trung tâm',
                icon: 'analytics',
                href: '/admin/analytics',
            },
            {
                id: 'management',
                label: 'Quản lý chung',
                icon: 'management',
                subItems: [
                    {
                        id: 'classes',
                        label: 'Lớp học',
                        href: '/admin/classes',
                    },
                    {
                        id: 'manage-tests',
                        label: 'Đề thi',
                        href: '/admin/tests',
                    },
                    {
                        id: 'flashcards',
                        label: 'Flashcards',
                        href: '/admin/flashcards',
                    },
                    {
                        id: 'messages',
                        label: 'Tin nhắn',
                        href: '/messages',
                    },
                ],
            },
            {
                id: 'schedule-group',
                label: 'Lịch học & Xếp lịch',
                icon: 'schedule',
                subItems: [
                    {
                        id: 'schedules',
                        label: 'Quản lý lịch học',
                        href: '/admin/schedule',
                    },
                    {
                        id: 'schedule-runs',
                        label: 'Hàng đợi xếp lịch',
                        href: '/admin/schedule/auto',
                    },
                    {
                        id: 'schedule-substitutions',
                        label: 'Yêu cầu dạy thay',
                        href: '/admin/schedule/substitutions',
                    },
                    {
                        id: 'schedule-config',
                        label: 'Khung giờ học',
                        href: '/admin/schedule/config',
                        allowedRoles: ['center_admin', 'system_admin'],
                    },
                ],
            },
            {
                id: 'kpi-finance',
                label: 'KPI & Tài chính',
                icon: 'finance',
                subItems: [
                    {
                        id: 'operations-overview',
                        label: 'Trung tâm Vận hành',
                        href: '/admin/operations',
                    },
                    {
                        id: 'kpi',
                        label: 'Quản lý KPI',
                        href: '/admin/kpi',
                    },
                    {
                        id: 'kpi-templates',
                        label: 'Template KPI',
                        href: '/admin/kpi/templates',
                    },
                    {
                        id: 'kpi-disputes',
                        label: 'Khiếu nại KPI & Lương',
                        href: '/admin/kpi/disputes',
                    },
                    {
                        id: 'kpi-support-calc',
                        label: 'Hỗ trợ tính A1/A2',
                        href: '/admin/kpi/support-calc',
                    },
                    {
                        id: 'salary',
                        label: 'Quản lý Lương',
                        href: '/admin/payroll',
                    },
                    {
                        id: 'invoices',
                        label: 'Quản lý Tài chính',
                        href: '/admin/finance/invoices',
                    },
                ],
            },
        ],
    },
]

const teacherSidebarGroupsRaw: RawAdminGroup[] = [
    {
        id: 'overview',
        items: [
            {
                id: 'dashboard',
                label: 'Tổng quan',
                icon: 'dashboard',
                href: '/dashboard',
            },
            {
                id: 'messages',
                label: 'Tin nhắn',
                icon: 'messages',
                href: '/messages',
                badge: <UnreadBadge />,
            },
        ],
    },
    {
        id: 'teaching',
        label: 'Giảng dạy',
        items: [
            {
                id: 'classes',
                label: 'Các lớp dạy',
                icon: 'classes',
                href: '/teacher/classes',
            },
            {
                id: 'schedule',
                label: 'Lịch dạy của tôi',
                icon: 'schedule',
                href: '/teacher/schedule',
            },
        ],
    },
    {
        id: 'exams-materials',
        label: 'Đề thi & Học liệu',
        items: [
            {
                id: 'exams',
                label: 'Quản lý đề thi',
                icon: 'exams',
                subItems: [
                    {
                        id: 'manage-tests',
                        label: 'Danh sách đề thi',
                        href: '/teacher/tests',
                    },
                    {
                        id: 'create-test',
                        label: 'Tạo đề thi mới',
                        href: '/teacher/tests/create',
                    },
                ],
            },
            {
                id: 'grading-queue',
                label: 'Hàng đợi chấm bài',
                icon: 'grading',
                href: '/teacher/grading',
            },
            {
                id: 'cat-calibration',
                label: 'Hiệu chỉnh IRT (CAT)',
                icon: 'analytics',
                href: '/admin/adaptive-quiz/calibration',
            },
            {
                id: 'flashcards',
                label: 'Quản lý Flashcards',
                icon: 'flashcards',
                href: '/student/flashcards',
            },
        ],
    },
    {
        id: 'personal',
        label: 'Cá nhân',
        items: [
            {
                id: 'kpi',
                label: 'KPI của tôi',
                icon: 'kpi',
                href: '/teacher/kpi',
            },
            {
                id: 'salary',
                label: 'Lịch sử lương',
                icon: 'salary',
                href: '/teacher/salary',
            },
            {
                id: 'wallet',
                label: 'Ví điện tử nội bộ',
                icon: 'finance',
                href: '/finance/wallet',
            },
        ],
    },
]

export const getAdminSidebarGroups = (
    role: Role,
    pathname: string,
    search = ''
): AdminSidebarGroup[] => {
    const rawGroups =
        role === 'system_admin'
            ? systemAdminSidebarGroupsRaw
            : role === 'office_admin' || role === 'center_admin'
              ? adminSidebarGroupsRaw
              : role === 'teacher' || role === 'ta'
                ? teacherSidebarGroupsRaw
                : []

    const filteredGroups = rawGroups
        .filter(
            (group) => !group.allowedRoles || group.allowedRoles.includes(role)
        )
        .map((group) => ({
            ...group,
            items: group.items
                .filter(
                    (item) =>
                        !item.allowedRoles || item.allowedRoles.includes(role)
                )
                .map((item) => ({
                    ...item,
                    subItems: item.subItems?.filter(
                        (sub) =>
                            !sub.allowedRoles || sub.allowedRoles.includes(role)
                    ),
                })),
        }))
        .filter((group) => group.items.length > 0)

    const allHrefs: string[] = []
    for (const group of filteredGroups) {
        for (const item of group.items) {
            if (item.href) allHrefs.push(item.href)
            if (item.subItems) {
                for (const sub of item.subItems) {
                    allHrefs.push(sub.href)
                }
            }
        }
    }

    return filteredGroups.map((group): AdminSidebarGroup => {
        const items = group.items.map((item): AdminSidebarItem => {
            const mappedSubItems = item.subItems?.map(
                (sub): AdminSidebarSubItem => ({
                    id: sub.id,
                    label: sub.label,
                    href: sub.href,
                    active: isHrefActive(sub.href, pathname, search, allHrefs),
                })
            )

            const isSelfActive = item.href
                ? isHrefActive(item.href, pathname, search, allHrefs)
                : false
            const isChildActive = Boolean(
                mappedSubItems?.some((sub) => sub.active)
            )

            return {
                id: item.id,
                label: item.label,
                icon: item.icon,
                href: item.href,
                badge: item.badge,
                active: isSelfActive || isChildActive,
                ...(mappedSubItems ? { subItems: mappedSubItems } : {}),
            }
        })

        return {
            id: group.id,
            label: group.label,
            items,
        }
    })
}

export const getAdminPageTitle = (
    groups: AdminSidebarGroup[],
    role?: Role
): { section?: string; title: string } => {
    for (const group of groups) {
        for (const item of group.items) {
            if (item.subItems) {
                const activeSub = item.subItems.find((sub) => sub.active)
                if (activeSub) {
                    return {
                        section: item.label,
                        title: activeSub.label,
                    }
                }
            }
            if (item.active) {
                return {
                    section: group.label,
                    title: item.label,
                }
            }
        }
    }
    return {
        title:
            role === 'teacher' || role === 'ta'
                ? 'Cổng Giảng dạy'
                : 'Quản trị hệ thống',
    }
}

export interface AdminBreadcrumbItem {
    label: string
    to?: string
}

export const getAdminBreadcrumbs = (
    groups: AdminSidebarGroup[],
    role?: Role,
    pathname?: string
): AdminBreadcrumbItem[] => {
    for (const group of groups) {
        for (const item of group.items) {
            if (item.subItems) {
                const activeSub = item.subItems.find((sub) => sub.active)
                if (activeSub) {
                    const parentHref = item.href ?? item.subItems[0]?.href
                    return [
                        {
                            label: item.label,
                            ...(parentHref ? { to: parentHref } : {}),
                        },
                        {
                            label: activeSub.label,
                            to: activeSub.href,
                        },
                    ]
                }
            }
            if (item.active) {
                return [
                    ...(group.label ? [{ label: group.label }] : []),
                    {
                        label: item.label,
                        ...(item.href ? { to: item.href } : {}),
                    },
                ]
            }
        }
    }

    if (pathname) {
        if (pathname === '/settings' || pathname.startsWith('/settings/')) {
            return [{ label: 'Cài đặt', to: '/settings' }]
        }
        if (pathname === '/profile' || pathname.startsWith('/profile/')) {
            return [{ label: 'Hồ sơ cá nhân', to: '/profile' }]
        }
        if (
            pathname === '/notifications' ||
            pathname.startsWith('/notifications/')
        ) {
            return [{ label: 'Thông báo', to: '/notifications' }]
        }
    }

    return [
        {
            label:
                role === 'teacher' || role === 'ta'
                    ? 'Cổng Giảng dạy'
                    : 'Quản trị hệ thống',
            to: '/dashboard',
        },
    ]
}

type ExtendedSideMenuItem = Omit<SideMenuItem, 'subItems'> & {
    allowedRoles?: Role[]
    subItems?: ExtendedSideMenuItem[]
}

type AppNavItem = Omit<NavItem, 'dropdownItems'> & {
    allowedRoles?: Role[]
    dropdownItems?: ExtendedSideMenuItem[]
}

const isPathActive = (
    href: string | undefined,
    activeHref: string | undefined
): boolean => {
    if (!href || !activeHref) return false
    if (href === activeHref) return true
    return href !== '/dashboard' && activeHref.startsWith(`${href}/`)
}

const studyMenuItems: ExtendedSideMenuItem[] = [
    {
        id: 'classes',
        label: 'Lớp học',
        href: '/student/class',
    },
    {
        id: 'exams',
        label: 'Luyện thi',
        href: '/student/tests',
    },
    {
        id: 'adaptive-quiz',
        label: 'Đánh giá năng lực thích ứng',
        href: '/student/adaptive-quiz',
    },
    {
        id: 'roadmap',
        label: 'Lộ trình',
        href: '/student/roadmap',
    },
    {
        id: 'pronunciation',
        label: 'Luyện phát âm',
        href: '/student/pronunciation',
    },
    {
        id: 'flashcards',
        label: 'Flashcards',
        href: '/student/flashcards',
    },
    {
        id: 'mistakes',
        label: 'Sổ tay lỗi sai',
        href: '/student/mistakes',
    },
]

const guestStudyMenuItems: ExtendedSideMenuItem[] = [
    {
        id: 'exams',
        label: 'Luyện thi thử',
        href: '/student/tests',
    },
    {
        id: 'placement-test',
        label: 'Kiểm tra xếp lớp',
        href: '/student/placement-test',
    },
    {
        id: 'adaptive-quiz',
        label: 'Đánh giá năng lực thích ứng',
        href: '/student/adaptive-quiz',
    },
    {
        id: 'pronunciation',
        label: 'Luyện phát âm',
        href: '/student/pronunciation',
    },
    {
        id: 'flashcards',
        label: 'Flashcards',
        href: '/student/flashcards',
    },
]

const guestStudentNavItems: AppNavItem[] = [
    {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
    },
    {
        id: 'study',
        label: 'Học tập miễn phí',
        dropdownItems: guestStudyMenuItems,
    },
    {
        id: 'messages',
        label: 'Tin nhắn Trung tâm',
        href: '/messages',
        rightIcon: <UnreadBadge />,
    },
    {
        id: 'finance',
        label: 'Tài chính',
        dropdownItems: [
            {
                id: 'invoices',
                label: 'Hóa đơn học phí',
                href: '/student/finance/invoices',
            },
            {
                id: 'wallet',
                label: 'Ví điện tử nội bộ',
                href: '/finance/wallet',
            },
        ],
    },
]

const studentNavItems: AppNavItem[] = [
    {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
    },
    {
        id: 'study',
        label: 'Học tập',
        dropdownItems: studyMenuItems,
    },
    {
        id: 'messages',
        label: 'Tin nhắn',
        href: '/messages',
    },
    {
        id: 'finance',
        label: 'Tài chính',
        dropdownItems: [
            {
                id: 'invoices',
                label: 'Hóa đơn học phí',
                href: '/student/finance/invoices',
            },
            {
                id: 'wallet',
                label: 'Ví điện tử nội bộ',
                href: '/finance/wallet',
            },
        ],
    },
]

const teacherNavItems: AppNavItem[] = [
    {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
    },
    {
        id: 'teaching',
        label: 'Giảng dạy',
        dropdownItems: [
            {
                id: 'classes',
                label: 'Các lớp dạy',
                href: '/teacher/classes',
            },
            {
                id: 'schedule',
                label: 'Lịch dạy của tôi',
                href: '/teacher/schedule',
            },
        ],
    },
    {
        id: 'exams',
        label: 'Quản lý đề thi',
        dropdownItems: [
            {
                id: 'create-test',
                label: 'Tạo đề thi mới',
                href: '/teacher/tests/create',
            },
            {
                id: 'manage-tests',
                label: 'Quản lý đề thi',
                href: '/teacher/tests',
            },
            {
                id: 'grading-queue',
                label: 'Hàng đợi chấm bài',
                href: '/teacher/grading',
            },
            {
                id: 'cat-calibration',
                label: 'Hiệu chỉnh IRT (CAT)',
                href: '/admin/adaptive-quiz/calibration',
            },
            {
                id: 'flashcards',
                label: 'Quản lý Flashcards',
                href: '/student/flashcards',
            },
        ],
    },
    {
        id: 'messages',
        label: 'Tin nhắn',
        href: '/messages',
    },
    {
        id: 'personal',
        label: 'Cá nhân',
        dropdownItems: [
            {
                id: 'kpi',
                label: 'KPI của tôi',
                href: '/teacher/kpi',
            },
            {
                id: 'salary',
                label: 'Lịch sử lương',
                href: '/teacher/salary',
            },
            {
                id: 'wallet',
                label: 'Ví điện tử nội bộ',
                href: '/finance/wallet',
            },
        ],
    },
]

const adminNavItems: AppNavItem[] = [
    {
        id: 'dashboard',
        label: 'Tổng quan',
        href: '/dashboard',
        allowedRoles: ['office_admin', 'center_admin', 'system_admin'],
    },
    {
        id: 'center-analytics',
        label: 'Báo cáo Trung tâm',
        href: '/admin/analytics',
        allowedRoles: ['office_admin', 'center_admin'],
    },
    {
        id: 'management',
        label: 'Quản lí chung',
        allowedRoles: ['office_admin', 'center_admin', 'system_admin'],
        dropdownItems: [
            {
                id: 'users',
                label: 'Quản lý người dùng',
                href: '/admin/users',
            },
            {
                id: 'leads',
                label: 'Khách hàng tiềm năng',
                href: '/admin/leads',
                allowedRoles: ['office_admin', 'center_admin', 'system_admin'],
            },
            {
                id: 'rooms',
                label: 'Quản lý phòng học',
                href: '/admin/rooms',
            },
            {
                id: 'courses',
                label: 'Quản lý khóa học',
                href: '/admin/courses',
            },
            {
                id: 'classes',
                label: 'Quản lý lớp học',
                href: '/admin/classes',
            },
            {
                id: 'manage-tests',
                label: 'Quản lý đề thi',
                href: '/admin/tests',
                allowedRoles: ['office_admin', 'center_admin', 'system_admin'],
            },
            {
                id: 'schedules',
                label: 'Quản lý lịch học',
                href: '/admin/schedule',
            },
            {
                id: 'schedule-substitutions',
                label: 'Yêu cầu dạy thay',
                href: '/admin/schedule/substitutions',
            },
            {
                id: 'cat-calibration',
                label: 'Hiệu chỉnh IRT (CAT)',
                href: '/admin/adaptive-quiz/calibration',
            },
            {
                id: 'flashcards',
                label: 'Quản lý Flashcards',
                href: '/admin/flashcards',
                allowedRoles: ['center_admin', 'system_admin'],
            },
            {
                id: 'kpi-payroll',
                label: 'KPI & Lương',
                subItems: [
                    {
                        id: 'kpi',
                        label: 'Quản lý KPI',
                        href: '/admin/kpi',
                    },
                    {
                        id: 'kpi-templates',
                        label: 'Template KPI',
                        href: '/admin/kpi/templates',
                        allowedRoles: ['center_admin', 'system_admin'],
                    },
                    {
                        id: 'kpi-support-calc',
                        label: 'Hỗ trợ tính A1/A2',
                        href: '/admin/kpi/support-calc',
                    },
                    {
                        id: 'kpi-disputes',
                        label: 'Khiếu nại KPI',
                        href: '/admin/kpi/disputes',
                    },
                    {
                        id: 'salary',
                        label: 'Quản lý Lương',
                        href: '/admin/payroll',
                    },
                ],
            },
            {
                id: 'finance',
                label: 'Tài chính',
                subItems: [
                    {
                        id: 'invoices',
                        label: 'Quản lý Tài chính',
                        href: '/admin/finance/invoices',
                    },
                    {
                        id: 'finance-reports',
                        label: 'Báo cáo Tài chính',
                        href: '/admin/finance/reports',
                        allowedRoles: ['center_admin', 'system_admin'],
                    },
                    {
                        id: 'wallet-admin',
                        label: 'Duyệt Ví điện tử',
                        href: '/finance/wallet',
                    },
                ],
            },
        ],
    },
    {
        id: 'system',
        label: 'Hệ thống',
        allowedRoles: ['center_admin'],
        dropdownItems: [
            {
                id: 'system-settings',
                label: 'Cấu hình',
                href: '/admin/system',
                allowedRoles: ['center_admin'],
            },
            {
                id: 'streak-settings',
                label: 'Quản lý Chuỗi học tập',
                href: '/admin/system/streak',
                allowedRoles: ['center_admin'],
            },
            {
                id: 'chatbot-documents',
                label: 'Tài liệu Chatbot',
                href: '/admin/system/chatbot-documents',
                allowedRoles: ['center_admin'],
            },
        ],
    },
    {
        id: 'messages',
        label: 'Tin nhắn',
        href: '/messages',
        allowedRoles: ['office_admin', 'center_admin'],
        rightIcon: <UnreadBadge />,
    },
]

const systemAdminNavItems: AppNavItem[] = [
    {
        id: 'dashboard',
        label: 'Tổng quan Hệ thống',
        href: '/dashboard',
    },
    {
        id: 'access',
        label: 'Tài khoản & Phân quyền',
        dropdownItems: [
            {
                id: 'users',
                label: 'Quản lý người dùng',
                href: '/admin/users',
            },
            {
                id: 'rbac-matrix',
                label: 'Ma trận phân quyền',
                href: '/admin/system/roles',
            },
        ],
    },
    {
        id: 'system-ai',
        label: 'Hệ thống & AI',
        dropdownItems: [
            {
                id: 'system-health',
                label: 'Sức khỏe Hệ thống & AI',
                href: '/admin/system/health',
            },
            {
                id: 'system-settings',
                label: 'Cấu hình hệ thống',
                href: '/admin/system',
            },
            {
                id: 'streak-settings',
                label: 'Quản lý Chuỗi học tập',
                href: '/admin/system/streak',
            },
            {
                id: 'chatbot-documents',
                label: 'Tài liệu Chatbot',
                href: '/admin/system/chatbot-documents',
            },
            {
                id: 'cat-calibration',
                label: 'Hiệu chỉnh IRT (CAT)',
                href: '/admin/adaptive-quiz/calibration',
            },
        ],
    },
    {
        id: 'audit',
        label: 'Nhật ký hệ thống',
        href: '/admin/audit-logs',
    },
    {
        id: 'support-ops',
        label: 'Hỗ trợ kỹ thuật',
        dropdownItems: [
            {
                id: 'center-analytics',
                label: 'Báo cáo Trung tâm',
                href: '/admin/analytics',
            },
            {
                id: 'classes',
                label: 'Quản lý lớp học',
                href: '/admin/classes',
            },
            {
                id: 'manage-tests',
                label: 'Quản lý đề thi',
                href: '/admin/tests',
                allowedRoles: ['office_admin', 'center_admin', 'system_admin'],
            },
            {
                id: 'schedules',
                label: 'Quản lý lịch học',
                href: '/admin/schedule',
            },
            {
                id: 'kpi',
                label: 'Quản lý KPI',
                href: '/admin/kpi',
            },
            {
                id: 'salary',
                label: 'Quản lý Lương',
                href: '/admin/payroll',
            },
            {
                id: 'invoices',
                label: 'Quản lý Tài chính',
                href: '/admin/finance/invoices',
            },
            {
                id: 'flashcards',
                label: 'Quản lý Flashcards',
                href: '/admin/flashcards',
            },
            {
                id: 'messages',
                label: 'Tin nhắn',
                href: '/messages',
            },
        ],
    },
]

const commonUserMenu: ExtendedSideMenuItem[] = [
    {
        id: 'theme-switcher',
        label: <ThemeSwitcher />,
        onClick: (e) => e?.stopPropagation(), // Prevent close popup
    },
    {
        id: 'profile',
        label: 'Hồ sơ',
        href: '/profile',
    },
    {
        id: 'settings',
        label: 'Cài đặt',
        href: '/settings',
    },
    {
        id: 'help',
        label: 'Trợ giúp',
        href: '/coming-soon',
    },
    {
        id: 'logout',
        label: 'Đăng xuất',
        href: '/logout',
    },
]

export const getNavItems = (
    role: Role,
    activeHref: string | undefined,
    navigate: NavigateFunction
): NavItem[] => {
    let navs: AppNavItem[] = []

    switch (role) {
        case 'student':
            navs = studentNavItems
            break
        case 'guest_student':
        case 'guest':
            navs = guestStudentNavItems
            break
        case 'teacher':
        case 'ta':
            navs = teacherNavItems
            break
        case 'office_admin':
        case 'center_admin':
            navs = adminNavItems.filter(
                (route) =>
                    !route.allowedRoles || route.allowedRoles.includes(role)
            )
            break
        case 'system_admin':
            navs = systemAdminNavItems
            break
        default:
            navs = []
    }

    return navs.map((item): NavItem => {
        const { dropdownItems, rightIcon, ...restOfItem } = item

        const mapSubItem = (sub: ExtendedSideMenuItem): SideMenuItem => {
            const { href, subItems, ...restOfSub } = sub
            const mappedSubItems = subItems
                ?.filter(
                    (nested) =>
                        !nested.allowedRoles ||
                        nested.allowedRoles.includes(role)
                )
                .map(mapSubItem)
            const subActive =
                isPathActive(href, activeHref) ||
                Boolean(mappedSubItems?.some((s) => s.active))

            return {
                ...restOfSub,
                href,
                active: subActive,
                ...(href ? { onClick: () => navigate(href) } : {}),
                ...(mappedSubItems ? { subItems: mappedSubItems } : {}),
            }
        }

        const finalDropdownItems = dropdownItems
            ?.filter(
                (sub) => !sub.allowedRoles || sub.allowedRoles.includes(role)
            )
            .map(mapSubItem)

        return {
            ...restOfItem,
            rightIcon,
            active:
                isPathActive(item.href, activeHref) ||
                Boolean(finalDropdownItems?.some((sub) => sub.active)),
            dropdownItems: finalDropdownItems,
        }
    })
}

export const getUserMenuItems = (
    role: Role,
    navigate: NavigateFunction
): SideMenuItem[] => {
    let menu: ExtendedSideMenuItem[] = []

    switch (role) {
        case 'student':
        case 'guest_student':
        case 'guest':
        case 'teacher':
        case 'ta':
        case 'office_admin':
        case 'center_admin':
        case 'system_admin':
            menu = commonUserMenu
            break
        default:
            menu = [
                {
                    id: 'logout',
                    label: 'Đăng xuất',
                    icon: <img src={IconLogout} alt="Logout" />,
                    href: '/logout',
                },
            ]
    }

    return menu.map((item) => {
        const { href, onClick, ...restOfItem } = item
        return {
            ...restOfItem,
            onClick: (e) => {
                onClick?.(e)
                if (href) {
                    navigate(href)
                }
            },
        }
    })
}
