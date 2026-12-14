import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useMemo, Suspense } from 'react'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import NavigationMenu from '@/components/common/menu/NavigationMenu'
import Chatbot from '@/components/feature/chatbot/Chatbot'
import PageSkeleton from '@/components/core/PageSkeleton'
import { getNavItems, getUserMenuItems } from '@/config/navigation.config'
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

export const MainLayout = () => {
    const navigate = useNavigate()
    const location = useLocation()
    const user = useSession((state) => state.user)
    const currentUserId = user?.id

    const { isChatOpen, setChatOpen, theme } = useUIStore()

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme)
    }, [theme])

    const userRole = (user?.role as Role) || 'student'
    const isLearner = userRole === 'student' || userRole === 'guest_student'
    const { data: systemStreak } = useSystemStreak(isLearner)
    const streakFrame = toAvatarFrameProp(systemStreak?.current_tier)
    const currentPath = location.pathname
    const isMessagesRoute =
        currentPath.startsWith('/messages') ||
        currentPath.startsWith('/student/messages')
    const navItems = useMemo(
        () => getNavItems(userRole, currentPath, navigate),
        [userRole, currentPath, navigate]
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
                            name={
                                user
                                    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
                                      user.email
                                    : 'User'
                            }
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

            {/* 3. Floating Pomodoro (dành cho học viên, ẩn khi mở Chatbot) */}
            {isLearner && <FloatingPomodoro hidden={isChatOpen} />}

            {/* 4. Global Chatbot (ẩn trên trang /messages vì đã tích hợp trực tiếp) */}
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
        </div>
    )
}
