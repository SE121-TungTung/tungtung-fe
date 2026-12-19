import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { registerSchema, type RegisterValues } from '@/forms/register.schema'
import {
    registerAccount,
    requestRegisterOtp,
    type LoginResponse,
} from '@/lib/auth'
import { getMe } from '@/lib/users'
import { sanitizeRelativeRedirect } from '@/lib/supabase'
import { useSession } from '@/stores/session.store'
import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'
import { homePathByRole } from '@/utils/role'
import AuthLayout from './AuthLayout'
import FormCard from '@/components/common/form/FormCard'
import InputField from '@/components/common/input/InputField'
import Button from '@/components/common/button/Button'
import FieldMessage from '@/components/common/typography/FieldMessage'
import PasswordStrengthIndicator from '@/components/common/password/PasswordStrengthIndicator'
import PasswordRequirements from '@/components/common/password/PasswordRequirement'
import GoogleOAuthButton from '@/components/feature/auth/GoogleOAuthButton'
import ArrowIcon from '@/assets/arrow-left.svg'
import s from './RegisterPage.module.css'

type Step = 'details' | 'otp'

export function RegisterPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const loginStore = useSession((st) => st.login)
    const setUser = useSession((st) => st.setUser)
    const { guestSessionId, clearGuestSessionId } = useGuestSession()
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const safeRedirect = sanitizeRelativeRedirect(searchParams.get('redirect'))
    const fromGuestTest = searchParams.get('from') === 'guest_test'

    const [step, setStep] = useState<Step>('details')
    const [pendingDetails, setPendingDetails] = useState<RegisterValues | null>(
        null
    )
    const [sandboxMode, setSandboxMode] = useState(false)
    const [otpCode, setOtpCode] = useState('')
    const [otpError, setOtpError] = useState<string | undefined>()
    const [resendCooldown, setResendCooldown] = useState(0)
    const [isProcessing, setIsProcessing] = useState(false)
    const [apiError, setApiError] = useState<string | undefined>()

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
    } = useForm<z.input<typeof registerSchema>, unknown, RegisterValues>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            full_name: '',
            email: '',
            phone: '',
            password: '',
            confirmPassword: '',
        },
    })

    const passwordValue = watch('password') || ''

    useEffect(() => {
        if (resendCooldown <= 0) return
        const timer = window.setInterval(() => {
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0))
        }, 1000)
        return () => window.clearInterval(timer)
    }, [resendCooldown])

    const completeAuthenticatedSession = async (tokens: LoginResponse) => {
        loginStore(tokens.access_token, tokens.refresh_token, true)
        if (tokens.is_first_login) {
            localStorage.setItem('is_first_login', 'true')
        } else {
            localStorage.removeItem('is_first_login')
        }

        const me = await getMe()
        setUser(me)
        if (guestSessionId) {
            clearGuestSessionId()
        }
        navigate(safeRedirect || homePathByRole(me.role), { replace: true })
    }

    const handleDetailsSubmit = async (values: RegisterValues) => {
        setApiError(undefined)
        setOtpError(undefined)
        setIsProcessing(true)
        try {
            const otpMeta = await requestRegisterOtp({
                email: values.email,
                full_name: values.full_name,
            })

            if (otpMeta.mode === 'bypass' && !otpMeta.sent) {
                const tokens = await registerAccount({
                    full_name: values.full_name,
                    email: values.email,
                    password: values.password,
                    phone: values.phone || undefined,
                    guest_session_id: guestSessionId || undefined,
                })
                await completeAuthenticatedSession(tokens)
                return
            }

            setPendingDetails(values)
            setSandboxMode(Boolean(otpMeta.sandbox_mode))
            setOtpCode('')
            setResendCooldown(60)
            setStep('otp')
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'Không thể gửi mã xác thực. Vui lòng thử lại.'
            setApiError(message)
        } finally {
            setIsProcessing(false)
        }
    }

    const handleResendOtp = async () => {
        if (!pendingDetails || resendCooldown > 0 || isProcessing) return
        setApiError(undefined)
        setOtpError(undefined)
        setIsProcessing(true)
        try {
            const otpMeta = await requestRegisterOtp({
                email: pendingDetails.email,
                full_name: pendingDetails.full_name,
            })
            setSandboxMode(Boolean(otpMeta.sandbox_mode))
            setResendCooldown(60)
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'Không thể gửi lại mã OTP. Vui lòng thử lại.'
            setApiError(message)
        } finally {
            setIsProcessing(false)
        }
    }

    const handleOtpSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!pendingDetails) return

        const cleanedOtp = otpCode.trim()
        if (!/^\d{6}$/.test(cleanedOtp)) {
            setOtpError('Vui lòng nhập đầy đủ mã OTP gồm 6 chữ số')
            return
        }

        setOtpError(undefined)
        setApiError(undefined)
        setIsProcessing(true)
        try {
            const tokens = await registerAccount({
                full_name: pendingDetails.full_name,
                email: pendingDetails.email,
                password: pendingDetails.password,
                phone: pendingDetails.phone || undefined,
                otp_code: cleanedOtp,
                guest_session_id: guestSessionId || undefined,
            })
            await completeAuthenticatedSession(tokens)
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'Xác thực OTP thất bại. Vui lòng kiểm tra lại mã.'
            setApiError(message)
        } finally {
            setIsProcessing(false)
        }
    }

    const loginHref = safeRedirect
        ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
        : '/login'

    return (
        <AuthLayout
            headingPrimary="Đăng ký"
            headingSecondary="tài khoản miễn phí"
            headingTertiary="TungTung"
            infoDescription="Tạo tài khoản trải nghiệm miễn phí để lưu vĩnh viễn lịch sử bài thi IELTS, mở khóa đáp án chi tiết và luyện tập cùng hệ thống AI."
        >
            {step === 'details' ? (
                <FormCard
                    onSubmit={handleSubmit(handleDetailsSubmit)}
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
                                loading={isProcessing}
                                disabled={isProcessing}
                            >
                                Tiếp tục
                            </Button>
                            <div className={s.divider}>
                                <span>hoặc</span>
                            </div>
                            <GoogleOAuthButton
                                label="Tiếp tục với Google"
                                redirectAfterLogin={safeRedirect}
                                disabled={isProcessing}
                            />
                            <div className={s.footerLinkRow}>
                                <span>Đã có tài khoản?</span>
                                <Link to={loginHref} className={s.footerLink}>
                                    Đăng nhập
                                </Link>
                            </div>
                        </>
                    }
                >
                    {fromGuestTest && (
                        <>
                            <FieldMessage tone="info" variant="chip">
                                Tạo tài khoản miễn phí để mở khóa đáp án chi
                                tiết và tự động đồng bộ toàn bộ bài thi thử bạn
                                vừa làm.
                            </FieldMessage>
                            <div className={s.fieldSpacer} />
                        </>
                    )}

                    <InputField
                        label="Họ và tên"
                        type="text"
                        placeholder="Ví dụ: Nguyễn Minh Anh"
                        mode={uiMode}
                        autoComplete="name"
                        error={errors.full_name?.message}
                        {...register('full_name')}
                    />

                    <div className={s.fieldSpacer} />

                    <InputField
                        label="Email"
                        type="email"
                        placeholder="name@example.com"
                        mode={uiMode}
                        autoComplete="email"
                        error={errors.email?.message}
                        {...register('email')}
                    />

                    <div className={s.fieldSpacer} />

                    <InputField
                        label="Số điện thoại (tùy chọn)"
                        type="tel"
                        placeholder="0912345678"
                        mode={uiMode}
                        autoComplete="tel"
                        error={errors.phone?.message}
                        {...register('phone')}
                    />

                    <div className={s.fieldSpacer} />

                    <InputField
                        label="Mật khẩu"
                        type="password"
                        enablePasswordToggle
                        placeholder="Tối thiểu 8 ký tự"
                        mode={uiMode}
                        autoComplete="new-password"
                        error={errors.password?.message}
                        {...register('password')}
                    />

                    <PasswordStrengthIndicator password={passwordValue} />

                    <div className={s.fieldSpacer} />

                    <InputField
                        label="Xác nhận mật khẩu"
                        type="password"
                        enablePasswordToggle
                        placeholder="Nhập lại mật khẩu"
                        mode={uiMode}
                        autoComplete="new-password"
                        error={errors.confirmPassword?.message}
                        {...register('confirmPassword')}
                    />

                    <PasswordRequirements password={passwordValue} />

                    {apiError && (
                        <FieldMessage tone="error" variant="chip">
                            {apiError}
                        </FieldMessage>
                    )}
                </FormCard>
            ) : (
                <FormCard
                    onSubmit={handleOtpSubmit}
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
                                loading={isProcessing}
                                disabled={isProcessing}
                            >
                                Xác nhận &amp; Tạo tài khoản
                            </Button>
                            <div className={s.footerLinkRow}>
                                <span>Đã có tài khoản?</span>
                                <Link to={loginHref} className={s.footerLink}>
                                    Đăng nhập
                                </Link>
                            </div>
                        </>
                    }
                >
                    <div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            leftIcon={<img src={ArrowIcon} alt="" />}
                            onClick={() => {
                                setStep('details')
                                setApiError(undefined)
                                setOtpError(undefined)
                            }}
                            disabled={isProcessing}
                        >
                            Quay lại chỉnh sửa thông tin
                        </Button>
                    </div>

                    <div className={s.otpHeader}>
                        <h2 className={s.otpTitle}>Xác thực email đăng ký</h2>
                        <p className={s.otpSubtitle}>
                            Nhập mã OTP gồm 6 chữ số đã được gửi tới{' '}
                            <strong>{pendingDetails?.email}</strong>.
                        </p>
                    </div>

                    {sandboxMode && (
                        <>
                            <FieldMessage tone="info" variant="chip">
                                Hệ thống đang ở chế độ kiểm thử email (sandbox).
                                Mã OTP đã được gửi đến hộp thư quản trị thử
                                nghiệm.
                            </FieldMessage>
                            <div className={s.fieldSpacer} />
                        </>
                    )}

                    <InputField
                        label="Mã xác thực OTP (6 chữ số)"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Nhập 6 chữ số"
                        mode={uiMode}
                        value={otpCode}
                        onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '')
                            setOtpCode(digits.slice(0, 6))
                            if (otpError) setOtpError(undefined)
                        }}
                        error={otpError}
                    />

                    <div className={s.otpActionsRow}>
                        <button
                            type="button"
                            className={s.resendBtn}
                            onClick={handleResendOtp}
                            disabled={resendCooldown > 0 || isProcessing}
                        >
                            {resendCooldown > 0
                                ? `Gửi lại mã sau ${resendCooldown}s`
                                : 'Gửi lại mã OTP'}
                        </button>
                    </div>

                    {apiError && (
                        <FieldMessage tone="error" variant="chip">
                            {apiError}
                        </FieldMessage>
                    )}
                </FormCard>
            )}
        </AuthLayout>
    )
}

export default RegisterPage
