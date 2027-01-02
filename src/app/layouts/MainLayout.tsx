import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useMemo, useState, Suspense } from 'react'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import NavigationMenu from '@/components/common/menu/NavigationMenu'
import {
    AdminSidebar,
    AdminTopbar,
} from '@/components/common/menu/AdminSidebar'
import Chatbot from '@/components/feature/chatbot/Chatbot'
import PageSkeleton from '@/components/core/PageSkeleton'
import {
    getAdminSidebarGroups,
    getNavItems,
    getUserMenuItems,
    usesSidebarNav,
} from '@/config/navigation.config'
import { UserAvatar } from '@/components/common/avatar'
import type { Role } from '@/types/auth'
import s from './MainLayout.module.css'
import RobotIcon from '@/assets/Robot.svg'
import { useWebSocketConnection } from '@/hooks/useWebSocketConnection'
import ActiveExamEntryPrompt from '@/components/feature/exams/shared/ActiveExamEntryPrompt'
import { GlobalStreakPill } from '@/components/feature/streak/GlobalStreakPill'
import { FloatingPomodoro } from '@/components/self-study/FloatingPomodoro'
import { useSystemStreak } from '@/hooks/useSystemStreak'
import { toAvatarFrameProp } from '@/lib/streak'

const SIDEBAR_STORAGE_KEY = 'tungtung_admin_sidebar_collapsed'

export const MainLayout = () => {
    const navigate = useNavigate()
    const location = useLocation()
    const user = useSession((state) => state.user)
    const currentUserId = user?.id

    const { isChatOpen, setChatOpen, theme } = useUIStore()

    const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false
        try {
            return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
        } catch {
            return false
        }
    })
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false)

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme)
    }, [theme])

    useEffect(() => {
        setMobileSidebarOpen(false)
    }, [location.pathname, location.search])

    const handleToggleSidebar = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev
            try {
                window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
            } catch {
                // Ignore storage errors (private mode, quota exceeded)
            }
            return next
        })
    }

    const userRole = (user?.role as Role) || 'student'
    const isSidebarRole = usesSidebarNav(userRole)
    const isLearner = userRole === 'student' || userRole === 'guest_student'
    const { data: systemStreak } = useSystemStreak(isLearner)
    const streakFrame = toAvatarFrameProp(systemStreak?.current_tier)
    const currentPath = location.pathname
    const currentSearch = location.search
    const isMessagesRoute =
        currentPath.startsWith('/messages') ||
        currentPath.startsWith('/student/messages')
    const displayName = user
        ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
        : 'User'

    const navItems = useMemo(
        () =>
            isSidebarRole ? [] : getNavItems(userRole, currentPath, navigate),
        [isSidebarRole, userRole, currentPath, navigate]
    )
    const sidebarGroups = useMemo(
        () =>
            isSidebarRole
                ? getAdminSidebarGroups(userRole, currentPath, currentSearch)
                : [],
        [isSidebarRole, userRole, currentPath, currentSearch]
    )
    const userMenuItems = useMemo(
        () => getUserMenuItems(userRole, navigate),
        [userRole, navigate]
    )

    useWebSocketConnection({
        currentUserId: currentUserId || undefined,
        onError: (error) => {
            console.error('WebSocket Error:', error)
        },
        onAuthError: (error) => {
            console.error('WebSocket Auth Error:', error)
        },
    })

    const sharedOverlays = (
        <>
            {/* Floating Pomodoro (dành cho học viên, ẩn khi mở Chatbot) */}
            {isLearner && <FloatingPomodoro hidden={isChatOpen} />}

            {/* Global Chatbot (ẩn trên trang /messages vì đã tích hợp trực tiếp) */}
            {!isMessagesRoute && (
                <>
                    <button
                        className={s.floatingBtn}
                        onClick={() => setChatOpen(!isChatOpen)}
                        title="Chat với AI"
                        aria-label="Chat với AI"
                    >
                        <img src={RobotIcon} alt="Chatbot" />
                    </button>

                    <Chatbot
                        isOpen={isChatOpen}
                        onClose={() => setChatOpen(false)}
                    />
                </>
            )}

            {/* Hỏi làm tiếp nếu có phiên thi đang làm dở */}
            <ActiveExamEntryPrompt />
        </>
    )

    if (isSidebarRole) {
        return (
            <div className={s.adminShell}>
                <AdminSidebar
                    groups={sidebarGroups}
                    userRole={userRole}
                    collapsed={sidebarCollapsed}
                    onToggleCollapse={handleToggleSidebar}
                    mobileOpen={mobileSidebarOpen}
                    onCloseMobile={() => setMobileSidebarOpen(false)}
                />

                <div className={s.adminContentColumn}>
                    <AdminTopbar
                        groups={sidebarGroups}
                        userRole={userRole}
                        userId={user?.id}
                        userName={displayName}
                        userAvatarUrl={user?.avatarUrl}
                        userMenuItems={userMenuItems}
                        onOpenMobile={() => setMobileSidebarOpen(true)}
                    />

                    <main className={s.adminMain}>
                        <Suspense fallback={<PageSkeleton />}>
                            <Outlet />
                        </Suspense>
                    </main>
                </div>

                {sharedOverlays}
            </div>
        )
    }

    return (
        <div className={s.pageWrapper}>
            {/* 1. Global Header */}
            <header className={s.header}>
                {' '}
                {/* Import style header chung */}
                <NavigationMenu
                    items={navItems}
                    beforeRightSlot={
                        isLearner ? <GlobalStreakPill /> : undefined
                    }
                    rightSlotDropdownItems={userMenuItems}
                    rightSlot={
                        <UserAvatar
                            userId={user?.id}
                            src={user?.avatarUrl}
                            name={displayName}
                            alt="User"
                            className={s.avatar}
                            size={36}
                            streakFrame={isLearner ? streakFrame : null}
                        />
                    }
                />
            </header>

            {/* 2. Nội dung thay đổi của từng trang */}
            <main>
                <Suspense fallback={<PageSkeleton />}>
                    <Outlet />
                </Suspense>
            </main>

            {sharedOverlays}
        </div>
    )
}
