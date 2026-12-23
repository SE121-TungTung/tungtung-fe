import type { NavItem } from '@/components/common/menu/NavigationMenu'
import type { SideMenuItem } from '@/components/common/menu/SideMenuSet'
import type { Role } from '@/types/auth.ts'
import type { NavigateFunction } from 'react-router-dom'
import IconLogout from '@/assets/Action Dislike.svg'
import { UnreadBadge } from '@/components/feature/messages/UnreadBadge'
import { ThemeSwitcher } from '@/components/common/theme/ThemeSwitcher'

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
                href: '/teacher/tests',
                allowedRoles: ['office_admin', 'center_admin', 'system_admin'],
            },
            {
                id: 'schedules',
                label: 'Quản lý lịch học',
                href: '/admin/schedule',
            },
            {
                id: 'schedule-auto',
                label: 'Chạy xếp lịch tự động',
                href: '/admin/schedule?run=auto',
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
                href: '/teacher/tests',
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
                href: '/student/flashcards',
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
