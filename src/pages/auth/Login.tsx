import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema, type LoginValues } from '@/forms/login.schema'
import { useMutation } from '@tanstack/react-query'
import { login } from '@/lib/auth'
import { useSession } from '@/stores/session.store'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { homePathByRole } from '@/utils/role'
import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'
import { useState } from 'react'
import InputField from '@/components/common/input/InputField'
import Button from '@/components/common/button/Button'
import TextCheck from '@/components/common/text/TextCheck'
import FieldMessage from '@/components/common/typography/FieldMessage'
import FormCard from '@/components/common/form/FormCard'
import AuthLayout from './AuthLayout'
import s from './Login.module.css'
import { getMe } from '@/lib/users'
import { sanitizeRelativeRedirect } from '@/lib/supabase'
import GoogleOAuthButton from '@/components/feature/auth/GoogleOAuthButton'

const emailMsgId = 'email-msg'
const passMsgId = 'pass-msg'

export function LoginPage() {
    const loginStore = useSession((st) => st.login)
    const setUser = useSession((st) => st.setUser)
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { guestSessionId, clearGuestSessionId } = useGuestSession()
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const [apiError, setApiError] = useState<string | undefined>()
    const safeRedirect = sanitizeRelativeRedirect(searchParams.get('redirect'))
    const registerHref = safeRedirect
        ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
        : '/register'

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm<LoginValues>({
        resolver: zodResolver(loginSchema),
        defaultValues: { remember: true },
    })

    const mutation = useMutation({
        mutationFn: login,
        onSuccess: async (data, variables) => {
            // Clear any previous errors
            setApiError(undefined)

            // Save tokens
            const isRemember = !!variables.remember
            console.log(
                'Login successful, tokens received. Remember:',
                isRemember
            )
            loginStore(data.access_token, data.refresh_token, isRemember)

            if (data.is_first_login) {
                localStorage.setItem('is_first_login', 'true')
            } else {
                localStorage.removeItem('is_first_login')
            }

            try {
                // Fetch full user info
                const me = await getMe()

                // Update user in store
                setUser(me)

                if (guestSessionId) {
                    clearGuestSessionId()
                }

                // Navigate to safe redirect target or role dashboard
                const redirectPath = safeRedirect || homePathByRole(me.role)
                navigate(redirectPath, { replace: true })
            } catch (e: unknown) {
                console.error('Failed to fetch user info', e)
                setApiError(
                    'Không thể tải thông tin người dùng. Vui lòng thử lại.'
                )
            }
        },
        onError: (error: unknown) => {
            console.error('Login error:', error)

            const errObj = error as {
                status?: number
                code?: string
                message?: string
            }

            // Parse error message
            let errorMessage = 'Đăng nhập thất bại'

            if (errObj?.code === 'OAUTH_ONLY_ACCOUNT') {
                errorMessage =
                    errObj.message ||
                    'Tài khoản này đăng nhập bằng Google. Vui lòng tiếp tục với Google hoặc dùng Quên mật khẩu để thiết lập mật khẩu.'
            } else if (errObj?.status === 401) {
                // Unauthorized - wrong credentials
                errorMessage = 'Email hoặc mật khẩu không chính xác'
            } else if (errObj?.status === 403) {
                // Forbidden - account not active
                errorMessage = 'Tài khoản chưa được kích hoạt hoặc đã bị khóa'
            } else if (errObj?.message) {
                // Use backend error message if available
                const msg = errObj.message.toLowerCase()

                if (msg.includes('google') || msg.includes('oauth')) {
                    errorMessage = errObj.message
                } else if (
                    msg.includes('email') ||
                    msg.includes('password') ||
                    msg.includes('incorrect')
                ) {
                    errorMessage = 'Email hoặc mật khẩu không chính xác'
                } else if (msg.includes('account') || msg.includes('active')) {
                    errorMessage = 'Tài khoản chưa được kích hoạt'
                } else if (msg.includes('network') || msg.includes('fetch')) {
                    errorMessage =
                        'Lỗi kết nối. Vui lòng kiểm tra internet và thử lại.'
                } else {
                    errorMessage = errObj.message
                }
            } else if (!navigator.onLine) {
                errorMessage =
                    'Không có kết nối internet. Vui lòng kiểm tra và thử lại.'
            }

            setApiError(errorMessage)
        },
    })

    const onSubmit = (v: LoginValues) => {
        // Clear previous errors before submitting
        setApiError(undefined)
        mutation.mutate({
            ...v,
            ...(guestSessionId ? { guest_session_id: guestSessionId } : {}),
        })
    }

    return (
        <AuthLayout
            headingPrimary="Đăng nhập"
            headingSecondary="để truy cập"
            headingTertiary="TungTung"
        >
            <FormCard
                onSubmit={handleSubmit(onSubmit)}
                actionsAlign="stretch"
                actions={
                    <>
                        <Button
                            type="submit"
                            tone="brand"
                            variant="gradient"
                            size="lg"
                            shape="rounded"
                            glow
                            loading={isSubmitting || mutation.isPending}
                            disabled={isSubmitting || mutation.isPending}
                        >
                            Đăng nhập
                        </Button>
                        <div className={s.divider}>
                            <span>hoặc</span>
                        </div>
                        <GoogleOAuthButton
                            label="Tiếp tục với Google"
                            redirectAfterLogin={safeRedirect}
                            disabled={isSubmitting || mutation.isPending}
                        />
                        <div className={s.registerRow}>
                            <span>Chưa có tài khoản?</span>
                            <Link to={registerHref} className={s.registerLink}>
                                Đăng ký miễn phí
                            </Link>
                        </div>
                    </>
                }
            >
                {/* Email Field */}
                <InputField
                    label="Email"
                    type="email"
                    placeholder="Nhập email của bạn"
                    mode={uiMode}
                    aria-describedby={errors.email ? emailMsgId : undefined}
                    {...register('email', {
                        required: 'Email không hợp lệ',
                    })}
                />
                {errors.email && (
                    <FieldMessage
                        tone="error"
                        variant="chip"
                        messageId={emailMsgId}
                    >
                        {errors.email.message || 'Email không hợp lệ'}
                    </FieldMessage>
                )}

                <div style={{ height: 'var(--primitive-space-8)' }} />

                {/* Password Field */}
                <InputField
                    label="Mật khẩu"
                    type="password"
                    enablePasswordToggle={true}
                    placeholder="Nhập mật khẩu"
                    mode={uiMode}
                    aria-describedby={errors.password ? passMsgId : undefined}
                    {...register('password')}
                />
                {errors.password && (
                    <FieldMessage
                        tone="error"
                        variant="chip"
                        messageId={passMsgId}
                    >
                        {errors.password.message || 'Vui lòng nhập mật khẩu'}
                    </FieldMessage>
                )}

                <div style={{ height: 'var(--primitive-space-8)' }} />

                {/* Remember & Forgot Password Row */}
                <div className={s.rememberRow}>
                    <TextCheck
                        className={s.rememberCheck}
                        variant="glass"
                        size="sm"
                        checked={watch('remember')}
                        onCheckedChange={(val) =>
                            setValue('remember', val, { shouldDirty: true })
                        }
                    >
                        Ghi nhớ đăng nhập
                    </TextCheck>

                    <Link to="/forgot-password" className={s.forgotLink}>
                        Quên mật khẩu?
                    </Link>
                </div>

                {/* API Error Message */}
                {apiError && (
                    <FieldMessage tone="error" variant="chip">
                        {apiError}
                    </FieldMessage>
                )}
            </FormCard>
        </AuthLayout>
    )
}
