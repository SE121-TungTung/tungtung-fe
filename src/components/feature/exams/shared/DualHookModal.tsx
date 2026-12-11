import React, { useMemo, useState } from 'react'
import s from './DualHookModal.module.css'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import InputField from '@/components/common/input/InputField'
import { submitDualHook } from '@/lib/auth'
import { getMe } from '@/lib/users'
import { useGuestSession } from '@/stores/guestSession.store'
import { useSession } from '@/stores/session.store'
import { useNavigate } from 'react-router-dom'

interface DualHookModalProps {
    isOpen: boolean
    onClose?: () => void
    attemptId: string
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const VN_PHONE_REGEX = /^0\d{9}$/

export default function DualHookModal({
    isOpen,
    onClose,
    attemptId,
}: DualHookModalProps) {
    const { getGuestSessionId, clearGuestSessionId } = useGuestSession()
    const { login, setUser } = useSession()
    const navigate = useNavigate()

    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [phoneNumber, setPhoneNumber] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [touchedSubmit, setTouchedSubmit] = useState(false)
    const [loading, setLoading] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)
    const [existingEmailNotice, setExistingEmailNotice] = useState<
        string | null
    >(null)

    const passwordChecks = useMemo(
        () => [
            {
                id: 'len',
                label: 'Tối thiểu 8 ký tự',
                passed: password.length >= 8,
            },
            {
                id: 'upper',
                label: 'Ít nhất 1 chữ in hoa (A–Z)',
                passed: /[A-Z]/.test(password),
            },
            {
                id: 'lower',
                label: 'Ít nhất 1 chữ thường (a–z)',
                passed: /[a-z]/.test(password),
            },
            {
                id: 'digit',
                label: 'Ít nhất 1 chữ số (0–9)',
                passed: /\d/.test(password),
            },
        ],
        [password]
    )

    const allPasswordRulesPass = passwordChecks.every((c) => c.passed)

    if (!isOpen) return null

    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim()
    const trimmedPhone = phoneNumber.trim()

    const fieldErrors = {
        fullName:
            touchedSubmit && !trimmedName ? 'Vui lòng nhập họ và tên' : '',
        email:
            touchedSubmit && !EMAIL_REGEX.test(trimmedEmail)
                ? 'Vui lòng nhập địa chỉ email hợp lệ'
                : '',
        phone:
            trimmedPhone.length > 0 && !VN_PHONE_REGEX.test(trimmedPhone)
                ? 'Số điện thoại gồm 10 chữ số (bắt đầu bằng 0)'
                : '',
        password:
            (touchedSubmit || password.length > 0) && !allPasswordRulesPass
                ? 'Mật khẩu chưa đáp ứng đủ các yêu cầu bên dưới'
                : '',
        confirmPassword:
            (touchedSubmit || confirmPassword.length > 0) &&
            confirmPassword !== password
                ? 'Mật khẩu xác nhận không khớp'
                : '',
    }

    const isFormValid =
        trimmedName.length > 0 &&
        EMAIL_REGEX.test(trimmedEmail) &&
        (trimmedPhone.length === 0 || VN_PHONE_REGEX.test(trimmedPhone)) &&
        allPasswordRulesPass &&
        confirmPassword === password

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setTouchedSubmit(true)
        setFormError(null)
        setExistingEmailNotice(null)

        if (!isFormValid) return

        const guestSessionId = getGuestSessionId()
        if (!guestSessionId) {
            setFormError(
                'Không tìm thấy phiên làm bài. Vui lòng tải lại trang.'
            )
            return
        }

        setLoading(true)
        try {
            const res = await submitDualHook({
                guest_session_id: guestSessionId,
                full_name: trimmedName,
                email: trimmedEmail,
                ...(trimmedPhone ? { phone: trimmedPhone } : {}),
                password,
                intent: 'GUEST_EXAM_CONVERSION',
            })

            login(res.access_token, res.refresh_token, true)
            try {
                const me = await getMe()
                setUser(me)
            } catch (userErr) {
                console.error('Failed to get me:', userErr)
            }

            clearGuestSessionId()
            navigate(`/student/tests/results/${attemptId}`)
        } catch (error: unknown) {
            const errObj = error as {
                status?: number
                code?: string
                message?: string
            }
            if (
                errObj?.status === 409 ||
                errObj?.code === 'EMAIL_ALREADY_REGISTERED'
            ) {
                setExistingEmailNotice(
                    errObj.message ||
                        'Email này đã được đăng ký. Vui lòng đăng nhập để lưu và xem chi tiết kết quả bài thi.'
                )
            } else {
                const msg =
                    error instanceof Error
                        ? error.message
                        : 'Có lỗi xảy ra, vui lòng thử lại sau.'
                setFormError(msg)
            }
        } finally {
            setLoading(false)
        }
    }

    const handleLoginRedirect = () => {
        const target = `/student/tests/results/${attemptId}`
        navigate(`/login?redirect=${encodeURIComponent(target)}`)
    }

    return (
        <div
            className={s.overlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dual-hook-title"
        >
            <div className={s.modal}>
                {onClose && (
                    <button
                        type="button"
                        className={s.closeButton}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                )}
                <h2 id="dual-hook-title" className={s.title}>
                    Mở Khóa Giải Thích Chi Tiết
                </h2>
                <p className={s.description}>
                    Tạo tài khoản trải nghiệm miễn phí để xem đáp án từng câu,
                    lưu lịch sử thi và nhận gợi ý cải thiện band điểm.
                </p>

                {existingEmailNotice && (
                    <div className={s.noticeBox} role="alert">
                        <p className={s.noticeText}>{existingEmailNotice}</p>
                        <ButtonGhost
                            type="button"
                            size="sm"
                            onClick={handleLoginRedirect}
                        >
                            Đăng nhập ngay để xem kết quả
                        </ButtonGhost>
                    </div>
                )}

                {formError && (
                    <div className={s.noticeBox} role="alert">
                        <p className={s.noticeText}>{formError}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className={s.form} noValidate>
                    <InputField
                        label="Họ và tên"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        error={fieldErrors.fullName}
                        required
                    />
                    <InputField
                        label="Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@example.com"
                        error={fieldErrors.email}
                        required
                    />
                    <InputField
                        label="Số điện thoại (không bắt buộc)"
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="0912345678 (để nhận tư vấn lộ trình)"
                        error={fieldErrors.phone}
                    />
                    <div>
                        <InputField
                            label="Mật khẩu đăng nhập"
                            type="password"
                            enablePasswordToggle
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Nhập mật khẩu để đăng nhập lại sau"
                            error={fieldErrors.password}
                            required
                        />
                        <ul
                            className={s.passwordChecklist}
                            aria-label="Yêu cầu mật khẩu"
                        >
                            {passwordChecks.map((rule) => (
                                <li
                                    key={rule.id}
                                    className={`${s.checkItem} ${
                                        rule.passed ? s.checkPassed : ''
                                    }`}
                                >
                                    <span
                                        className={s.checkIcon}
                                        aria-hidden="true"
                                    >
                                        {rule.passed ? (
                                            <svg
                                                width="13"
                                                height="13"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.6"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg>
                                        ) : (
                                            <span className={s.checkDot} />
                                        )}
                                    </span>
                                    <span>{rule.label}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <InputField
                        label="Xác nhận mật khẩu"
                        type="password"
                        enablePasswordToggle
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu"
                        error={fieldErrors.confirmPassword}
                        required
                    />
                    <ButtonPrimary
                        type="submit"
                        size="md"
                        disabled={loading}
                        className={s.submitBtn}
                    >
                        {loading
                            ? 'Đang tạo tài khoản...'
                            : 'Xem đáp án & Tạo tài khoản'}
                    </ButtonPrimary>
                </form>
            </div>
        </div>
    )
}
