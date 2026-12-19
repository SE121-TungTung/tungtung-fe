import { useState } from 'react'
import { isSupabaseOAuthConfigured, startGoogleOAuth } from '@/lib/supabase'
import FieldMessage from '@/components/common/typography/FieldMessage'
import s from './GoogleOAuthButton.module.css'

export interface GoogleOAuthButtonProps {
    label?: string
    redirectAfterLogin?: string | null
    disabled?: boolean
    className?: string
}

const GoogleGIcon = () => (
    <svg className={s.googleIcon} viewBox="0 0 24 24" aria-hidden="true">
        <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.86c2.26-2.08 3.58-5.15 3.58-8.85z"
        />
        <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.86-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.09A12 12 0 0 0 12 24z"
        />
        <path
            fill="#FBBC05"
            d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l3.99-3.09z"
        />
        <path
            fill="#EA4335"
            d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
    </svg>
)

export default function GoogleOAuthButton({
    label = 'Tiếp tục với Google',
    redirectAfterLogin,
    disabled = false,
    className = '',
}: GoogleOAuthButtonProps) {
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const isUnavailable = !isSupabaseOAuthConfigured

    const handleClick = async () => {
        if (isUnavailable || disabled || loading) return
        setErrorMsg(null)
        setLoading(true)
        try {
            await startGoogleOAuth(redirectAfterLogin || undefined)
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể khởi tạo đăng nhập Google. Vui lòng thử lại.'
            setErrorMsg(msg)
            setLoading(false)
        }
    }

    return (
        <div className={`${s.wrapper} ${className}`}>
            <button
                type="button"
                className={s.googleBtn}
                onClick={handleClick}
                disabled={isUnavailable || disabled || loading}
                aria-busy={loading || undefined}
                title={
                    isUnavailable
                        ? 'Đăng nhập Google chưa được cấu hình (thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY)'
                        : label
                }
            >
                {loading ? (
                    <span className={s.spinner} aria-hidden="true" />
                ) : (
                    <GoogleGIcon />
                )}
                <span>
                    {loading ? 'Đang chuyển hướng tới Google...' : label}
                </span>
            </button>

            {isUnavailable && (
                <FieldMessage tone="info" variant="text" size="sm">
                    Đăng nhập Google chưa khả dụng trên môi trường này (chưa cấu
                    hình Supabase OAuth).
                </FieldMessage>
            )}

            {errorMsg && (
                <FieldMessage tone="error" variant="chip" size="sm">
                    {errorMsg}
                </FieldMessage>
            )}
        </div>
    )
}
