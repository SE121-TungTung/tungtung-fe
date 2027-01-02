import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    OAUTH_INTENT_KEY,
    POST_AUTH_REDIRECT_KEY,
    sanitizeRelativeRedirect,
    supabase,
} from '@/lib/supabase'
import { exchangeSupabaseOAuth } from '@/lib/auth'
import { getMe, linkGoogleAccount } from '@/lib/users'
import { useSession } from '@/stores/session.store'
import { useGuestSession } from '@/stores/guestSession.store'
import { homePathByRole } from '@/utils/role'
import AuthLayout from './AuthLayout'
import FormCard from '@/components/common/form/FormCard'
import Button from '@/components/common/button/Button'
import FieldMessage from '@/components/common/typography/FieldMessage'
import s from './AuthCallbackPage.module.css'

function extractOAuthError(search: string, hash: string): string | null {
    const searchParams = new URLSearchParams(search)
    const rawHash = hash.startsWith('#') ? hash.slice(1) : hash
    const hashParams = new URLSearchParams(rawHash)
    const rawError =
        searchParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error')
    const trimmed = rawError?.trim()
    return trimmed || null
}

export function AuthCallbackPage() {
    const navigate = useNavigate()
    const loginStore = useSession((st) => st.login)
    const setUser = useSession((st) => st.setUser)

    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [isLinkIntent, setIsLinkIntent] = useState(false)
    const hasProcessedRef = useRef(false)
    const isMountedRef = useRef(true)

    useEffect(() => {
        isMountedRef.current = true
        return () => {
            isMountedRef.current = false
        }
    }, [])

    useEffect(() => {
        if (hasProcessedRef.current) return
        hasProcessedRef.current = true

        const runCallback = async () => {
            if (!supabase) {
                if (isMountedRef.current) {
                    setErrorMsg(
                        'Đăng nhập Google chưa được cấu hình trên môi trường này.'
                    )
                }
                return
            }

            let hasStoredAppSession = false
            const intent = sessionStorage.getItem(OAUTH_INTENT_KEY)
            sessionStorage.removeItem(OAUTH_INTENT_KEY)
            const hasAppToken = Boolean(
                localStorage.getItem('access_token') ||
                sessionStorage.getItem('access_token')
            )
            const linkingMode = intent === 'link' && hasAppToken
            if (isMountedRef.current) {
                setIsLinkIntent(linkingMode)
            }

            try {
                const oauthErrorDesc = extractOAuthError(
                    window.location.search,
                    window.location.hash
                )
                if (oauthErrorDesc) {
                    throw new Error(oauthErrorDesc)
                }

                const params = new URLSearchParams(window.location.search)
                const { data: initialSessionData, error: sessionError } =
                    await supabase.auth.getSession()

                if (sessionError) {
                    throw sessionError
                }

                let session = initialSessionData.session

                const code = params.get('code')
                if (!session && code) {
                    const { data: exchanged, error: exchangeError } =
                        await supabase.auth.exchangeCodeForSession(code)
                    if (exchangeError) {
                        throw exchangeError
                    }
                    session = exchanged.session
                }

                if (!session?.access_token) {
                    throw new Error(
                        'Không tìm thấy phiên xác thực Google hợp lệ. Vui lòng thử lại.'
                    )
                }

                if (linkingMode) {
                    await linkGoogleAccount(session.access_token)
                    const me = await getMe()
                    if (!isMountedRef.current) return
                    setUser(me)
                    try {
                        await supabase.auth.signOut({ scope: 'local' })
                    } catch {
                        /* ignore local supabase signOut failure */
                    }
                    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
                    navigate('/profile?google=linked', { replace: true })
                    return
                }

                const activeGuestSessionId =
                    useGuestSession.getState().guestSessionId ||
                    localStorage.getItem('guest_session_id') ||
                    undefined

                const tokens = await exchangeSupabaseOAuth(
                    session.access_token,
                    activeGuestSessionId
                )

                if (!isMountedRef.current) return

                hasStoredAppSession = true
                loginStore(tokens.access_token, tokens.refresh_token, true)
                if (tokens.is_first_login) {
                    localStorage.setItem('is_first_login', 'true')
                } else {
                    localStorage.removeItem('is_first_login')
                }

                const me = await getMe()
                if (!isMountedRef.current) return

                setUser(me)

                try {
                    await supabase.auth.signOut({ scope: 'local' })
                } catch {
                    /* ignore local supabase signOut failure */
                }

                if (activeGuestSessionId) {
                    useGuestSession.getState().clearGuestSessionId()
                }

                const storedRedirect = sessionStorage.getItem(
                    POST_AUTH_REDIRECT_KEY
                )
                sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
                const safeTarget =
                    sanitizeRelativeRedirect(storedRedirect) ||
                    homePathByRole(me.role)

                navigate(safeTarget, { replace: true })
            } catch (err: unknown) {
                if (hasStoredAppSession && !linkingMode) {
                    useSession.getState().clear()
                }
                try {
                    await supabase.auth.signOut({ scope: 'local' })
                } catch {
                    /* ignore local supabase signOut failure */
                }
                sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
                if (!isMountedRef.current) return
                const message =
                    err instanceof Error
                        ? err.message
                        : 'Xác thực Google thất bại. Vui lòng thử lại.'
                setErrorMsg(message)
            }
        }

        void runCallback()
    }, [loginStore, navigate, setUser])

    return (
        <AuthLayout
            headingPrimary="Xác thực"
            headingSecondary="tài khoản"
            headingTertiary="Google"
            hideInfoOnMobile
        >
            <FormCard
                onSubmit={(e) => e.preventDefault()}
                hideActions={!errorMsg}
                actionsAlign="stretch"
                actions={
                    errorMsg ? (
                        <Button
                            type="button"
                            tone="brand"
                            variant="gradient"
                            size="lg"
                            shape="rounded"
                            onClick={() =>
                                navigate(isLinkIntent ? '/profile' : '/login', {
                                    replace: true,
                                })
                            }
                        >
                            {isLinkIntent
                                ? 'Quay lại hồ sơ'
                                : 'Quay lại đăng nhập'}
                        </Button>
                    ) : undefined
                }
            >
                {errorMsg ? (
                    <div className={s.cardBox}>
                        <h2 className={s.title}>
                            Không thể hoàn tất đăng nhập
                        </h2>
                        <FieldMessage tone="error" variant="chip">
                            {errorMsg}
                        </FieldMessage>
                    </div>
                ) : (
                    <div className={s.cardBox} role="status" aria-live="polite">
                        <div className={s.spinner} aria-hidden="true" />
                        <h2 className={s.title}>
                            Đang đồng bộ tài khoản Google...
                        </h2>
                        <p className={s.subtitle}>
                            Hệ thống đang hoàn tất đăng nhập và chuyển hướng bạn
                            vào không gian học tập TungTung.
                        </p>
                    </div>
                )}
            </FormCard>
        </AuthLayout>
    )
}

export default AuthCallbackPage
