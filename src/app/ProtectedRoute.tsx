import { Navigate, Outlet } from 'react-router-dom'
import { useSession } from '@/stores/session.store'
import type { Role } from '@/types/auth'
import { useCallback, useEffect, useState } from 'react'
import LoadingScreen from '@/components/core/LoadingPage'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { getMe } from '@/lib/users'
import { hasAnyAuthToken } from '@/lib/api'

interface ProtectedRouteProps {
    children?: React.ReactNode
    allowedRoles?: Role[]
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
    children,
    allowedRoles,
}) => {
    const hasTokens = hasAnyAuthToken()
    const user = useSession((state) => state.user)
    const setUser = useSession((state) => state.setUser)
    const clearSession = useSession((state) => state.clear)
    const [isChecking, setIsChecking] = useState(true)
    const [bootError, setBootError] = useState<string | null>(null)

    const checkAuth = useCallback(async () => {
        if (!hasAnyAuthToken()) {
            setIsChecking(false)
            return
        }

        if (user) {
            setBootError(null)
            setIsChecking(false)
            return
        }

        setIsChecking(true)
        setBootError(null)
        try {
            const me = await getMe()
            setUser(me)
        } catch (error: unknown) {
            console.error('Auth check failed:', error)
            if (hasAnyAuthToken()) {
                setBootError(
                    error instanceof Error
                        ? error.message
                        : 'Không thể kết nối máy chủ để xác thực phiên làm việc.'
                )
            }
        } finally {
            setIsChecking(false)
        }
    }, [user, setUser])

    useEffect(() => {
        void checkAuth()
    }, [hasTokens, checkAuth])

    if (isChecking) {
        return <LoadingScreen title="Đang tải dữ liệu..." />
    }

    const activeUser = useSession.getState().user ?? user
    if (!hasAnyAuthToken()) {
        return <Navigate to="/login" replace />
    }

    if (!activeUser) {
        if (bootError) {
            return (
                <div
                    style={{
                        minHeight: '60vh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '14px',
                        padding: '24px',
                        textAlign: 'center',
                    }}
                >
                    <p
                        style={{
                            margin: 0,
                            maxWidth: '420px',
                            color: 'var(--color-text-secondary)',
                        }}
                    >
                        {bootError}
                    </p>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <ButtonPrimary onClick={() => void checkAuth()}>
                            Thử kết nối lại
                        </ButtonPrimary>
                        <ButtonPrimary
                            variant="ghost"
                            onClick={() => {
                                clearSession()
                            }}
                        >
                            Đăng nhập lại
                        </ButtonPrimary>
                    </div>
                </div>
            )
        }
        return <Navigate to="/login" replace />
    }

    if (allowedRoles?.length && !allowedRoles.includes(activeUser.role)) {
        return <Navigate to="/" replace />
    }

    return children ? <>{children}</> : <Outlet />
}
