import React, { useEffect, useRef, useState } from 'react'
import s from './ProfileEditor.module.css'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import type { User } from '@/types/auth'
import type { UserFormValues } from '@/forms/user.schema'
import { SelectField } from '@/components/common/input/SelectField'
import { useForm } from 'react-hook-form'
import {
    changePassword,
    confirmPasswordSetup,
    getMe,
    requestPasswordSetupOtp,
    unlinkGoogleAccount,
} from '@/lib/users'
import { startGoogleOAuth } from '@/lib/supabase'
import { useSession } from '@/stores/session.store'
import { useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useUIStore } from '@/stores/ui.store'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import FieldMessage from '@/components/common/typography/FieldMessage'
import { UserAvatar } from '@/components/common/avatar'
import { useDialog } from '@/hooks/useDialog'

interface ProfileEditorProps {
    user?: User | null
    isSubmitting?: boolean
    onSubmit: (
        v: UserFormValues & { avatarFile?: File | null }
    ) => Promise<void> | void
}

const passwordSchema = z
    .object({
        currentPassword: z.string().min(1, 'Bắt buộc'),
        newPassword: z
            .string()
            .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
            .regex(/[A-Z]/, 'Phải có ít nhất 1 chữ hoa')
            .regex(/[a-z]/, 'Phải có ít nhất 1 chữ thường')
            .regex(/[0-9]/, 'Phải có ít nhất 1 chữ số'),
        confirmPassword: z.string().min(1, 'Bắt buộc'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Mật khẩu xác nhận không khớp',
        path: ['confirmPassword'],
    })

const setupPasswordSchema = z
    .object({
        otpCode: z
            .string()
            .trim()
            .regex(/^\d{6}$/, 'Mã OTP gồm đúng 6 chữ số'),
        newPassword: z
            .string()
            .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
            .regex(/[A-Z]/, 'Phải có ít nhất 1 chữ hoa')
            .regex(/[a-z]/, 'Phải có ít nhất 1 chữ thường')
            .regex(/[0-9]/, 'Phải có ít nhất 1 chữ số'),
        confirmPassword: z.string().min(1, 'Bắt buộc'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Mật khẩu xác nhận không khớp',
        path: ['confirmPassword'],
    })

type PasswordFormValues = z.infer<typeof passwordSchema>
type SetupPasswordFormValues = z.infer<typeof setupPasswordSchema>

const formatDateForInput = (isoString?: string | null) => {
    if (!isoString) return ''
    try {
        return isoString.split('T')[0]
    } catch {
        return ''
    }
}

export const ProfileEditor: React.FC<ProfileEditorProps> = ({
    user,
    isSubmitting,
    onSubmit,
}) => {
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const setSessionUser = useSession((st) => st.setUser)
    const [searchParams, setSearchParams] = useSearchParams()
    const fileInputRef = useRef<HTMLInputElement | null>(null)

    const [avatarFile, setAvatarFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [passwordMessage, setPasswordMessage] = useState<{
        type: 'success' | 'error'
        text: string
    } | null>(null)
    const [googleMessage, setGoogleMessage] = useState<{
        type: 'success' | 'error'
        text: string
    } | null>(null)
    const [otpCooldown, setOtpCooldown] = useState(0)
    const [isSendingOtp, setIsSendingOtp] = useState(false)
    const [isLinkingGoogle, setIsLinkingGoogle] = useState(false)
    const [isUnlinkingGoogle, setIsUnlinkingGoogle] = useState(false)
    const isOAuthOnly = user?.hasPassword === false
    const isGoogleLinked = Boolean(user?.googleLinked)

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<UserFormValues>({
        defaultValues: {
            firstName: user?.firstName ?? '',
            lastName: user?.lastName ?? '',
            phone: user?.phone ?? '',
            address: user?.address ?? '',
            dateOfBirth: formatDateForInput(user?.dateOfBirth),
            preferences: {
                target_band: user?.preferences?.target_band ?? '',
                expected_exam_date: user?.preferences?.expected_exam_date ?? '',
            },
        },
    })

    const {
        register: registerPassword,
        handleSubmit: handlePasswordSubmit,
        reset: resetPassword,
        watch: watchPassword,
        formState: { errors: passwordErrors, isDirty: isPasswordDirty },
    } = useForm<PasswordFormValues>({
        resolver: zodResolver(passwordSchema),
        defaultValues: {
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        },
    })

    const newPassword = watchPassword('newPassword')

    const {
        register: registerSetup,
        handleSubmit: handleSetupSubmit,
        reset: resetSetup,
        watch: watchSetup,
        formState: { errors: setupErrors, isDirty: isSetupDirty },
    } = useForm<SetupPasswordFormValues>({
        resolver: zodResolver(setupPasswordSchema),
        defaultValues: {
            otpCode: '',
            newPassword: '',
            confirmPassword: '',
        },
    })
    const setupNewPassword = watchSetup('newPassword')
    const activePasswordForMeter = isOAuthOnly ? setupNewPassword : newPassword

    useEffect(() => {
        if (searchParams.get('google') === 'linked') {
            setGoogleMessage({
                type: 'success',
                text: 'Đã liên kết Google thành công.',
            })
            const next = new URLSearchParams(searchParams)
            next.delete('google')
            setSearchParams(next, { replace: true })
        }
    }, [searchParams, setSearchParams])

    useEffect(() => {
        if (otpCooldown <= 0) return
        const timer = window.setInterval(() => {
            setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0))
        }, 1000)
        return () => window.clearInterval(timer)
    }, [otpCooldown])

    const { mutateAsync: setupPasswordMutate, isPending: isSettingPassword } =
        useMutation({
            mutationFn: (payload: { otp_code: string; new_password: string }) =>
                confirmPasswordSetup(payload),
            onSuccess: async () => {
                const me = await getMe()
                setSessionUser(me)
                setPasswordMessage({
                    type: 'success',
                    text: 'Thiết lập mật khẩu thành công! Bạn đã có thể đăng nhập bằng email và mật khẩu.',
                })
                resetSetup()
                setOtpCooldown(0)
            },
            onError: (error: unknown) => {
                const msg =
                    error instanceof Error && error.message
                        ? error.message
                        : 'Thiết lập mật khẩu thất bại. Vui lòng kiểm tra mã OTP.'
                setPasswordMessage({ type: 'error', text: msg })
            },
        })

    const handleSendSetupOtp = async () => {
        setPasswordMessage(null)
        setIsSendingOtp(true)
        try {
            await requestPasswordSetupOtp()
            setOtpCooldown(60)
            setPasswordMessage({
                type: 'success',
                text: 'Đã gửi mã xác thực 6 chữ số tới email của bạn.',
            })
        } catch (error: unknown) {
            const msg =
                error instanceof Error && error.message
                    ? error.message
                    : 'Không thể gửi mã xác thực lúc này.'
            setPasswordMessage({ type: 'error', text: msg })
        } finally {
            setIsSendingOtp(false)
        }
    }

    const onSetupPasswordSubmit = async (values: SetupPasswordFormValues) => {
        setPasswordMessage(null)
        try {
            await setupPasswordMutate({
                otp_code: values.otpCode.trim(),
                new_password: values.newPassword,
            })
        } catch {
            /* handled in onError */
        }
    }

    const handleLinkGoogle = async () => {
        setGoogleMessage(null)
        setIsLinkingGoogle(true)
        try {
            await startGoogleOAuth('/profile', 'link')
        } catch (error: unknown) {
            const msg =
                error instanceof Error && error.message
                    ? error.message
                    : 'Không thể khởi tạo liên kết Google.'
            setGoogleMessage({ type: 'error', text: msg })
            setIsLinkingGoogle(false)
        }
    }

    const { confirm } = useDialog()
    const handleUnlinkGoogle = async () => {
        const confirmed = await confirm({
            title: 'Hủy liên kết Google',
            message: 'Bạn có chắc muốn hủy liên kết tài khoản Google?',
            confirmText: 'Hủy liên kết',
            cancelText: 'Đóng',
            type: 'warning',
        })
        if (!confirmed) {
            return
        }
        setGoogleMessage(null)
        setIsUnlinkingGoogle(true)
        try {
            const updated = await unlinkGoogleAccount()
            setSessionUser(updated)
            setGoogleMessage({
                type: 'success',
                text: 'Đã hủy liên kết tài khoản Google.',
            })
        } catch (error: unknown) {
            const msg =
                error instanceof Error && error.message
                    ? error.message
                    : 'Không thể hủy liên kết Google.'
            setGoogleMessage({ type: 'error', text: msg })
        } finally {
            setIsUnlinkingGoogle(false)
        }
    }

    const { mutateAsync: changePasswordMutate, isPending: isChangingPassword } =
        useMutation({
            mutationFn: (payload: {
                current_password: string
                new_password: string
            }) => changePassword(payload),
            onSuccess: () => {
                setPasswordMessage({
                    type: 'success',
                    text: 'Đổi mật khẩu thành công!',
                })
                resetPassword()
                setTimeout(() => setPasswordMessage(null), 5000)
            },
            onError: (error: unknown) => {
                const msg =
                    error instanceof Error && error.message
                        ? error.message
                        : 'Đổi mật khẩu thất bại. Vui lòng kiểm tra mật khẩu cũ.'
                setPasswordMessage({
                    type: 'error',
                    text: msg,
                })
                setTimeout(() => setPasswordMessage(null), 5000)
            },
        })

    useEffect(() => {
        reset({
            firstName: user?.firstName ?? '',
            lastName: user?.lastName ?? '',
            phone: user?.phone ?? '',
            address: user?.address ?? '',
            dateOfBirth: formatDateForInput(user?.dateOfBirth),
            preferences: {
                target_band: user?.preferences?.target_band ?? '',
                expected_exam_date: user?.preferences?.expected_exam_date ?? '',
            },
        })
    }, [user, reset])

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl)
            }
        }
    }, [previewUrl])

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null
        setAvatarFile(file)

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl)
        }

        if (file) {
            setPreviewUrl(URL.createObjectURL(file))
        } else {
            setPreviewUrl(null)
        }
    }

    const handleClearAvatar = () => {
        setAvatarFile(null)
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl)
            setPreviewUrl(null)
        }
    }

    const onPasswordSubmit = async (values: PasswordFormValues) => {
        setPasswordMessage(null)
        try {
            await changePasswordMutate({
                current_password: values.currentPassword,
                new_password: values.newPassword,
            })
        } catch (error) {
            console.error('Password change error:', error)
        }
    }

    const getPasswordStrength = (pwd: string) => {
        if (!pwd) return { label: '', percent: 0, tone: 'neutral' as const }

        let strength = 0
        if (pwd.length >= 8) strength += 25
        if (/[A-Z]/.test(pwd)) strength += 25
        if (/[a-z]/.test(pwd)) strength += 25
        if (/[0-9]/.test(pwd)) strength += 25

        if (strength <= 25)
            return { label: 'Yếu', percent: 25, tone: 'danger' as const }
        if (strength <= 50)
            return {
                label: 'Trung bình',
                percent: 50,
                tone: 'warning' as const,
            }
        if (strength <= 75)
            return { label: 'Khá', percent: 75, tone: 'success' as const }
        return { label: 'Mạnh', percent: 100, tone: 'success' as const }
    }

    const strength = getPasswordStrength(activePasswordForMeter || '')
    const showIeltsGoals =
        user?.role === 'student' || user?.role === 'guest_student'

    const fullName = user
        ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
        : 'User'

    const RequirementItem = ({
        isValid,
        text,
    }: {
        isValid: boolean
        text: string
    }) => (
        <li className={`${s.reqItem} ${isValid ? s.reqValid : ''}`}>
            <span className={s.reqDot} aria-hidden="true" />
            <span>{text}</span>
        </li>
    )

    return (
        <div className={s.settingsGrid}>
            {/* Left Column: Profile Identity & Preferences */}
            <Card title="Hồ sơ cá nhân" variant="glass" mode={uiMode}>
                <form
                    onSubmit={handleSubmit((v) =>
                        onSubmit({
                            ...v,
                            avatarFile: avatarFile,
                        })
                    )}
                    className={s.editorForm}
                >
                    <div className={s.avatarBanner}>
                        <button
                            type="button"
                            className={s.avatarTrigger}
                            onClick={() => fileInputRef.current?.click()}
                            aria-label="Chọn ảnh đại diện mới"
                        >
                            <UserAvatar
                                userId={user?.id}
                                src={previewUrl || user?.avatarUrl}
                                name={fullName}
                                className={s.avatar}
                                alt="Avatar preview"
                                size={72}
                                animate
                            />
                            <span className={s.avatarOverlay}>Đổi ảnh</span>
                        </button>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarChange}
                            className={s.hiddenInput}
                        />

                        <div className={s.avatarMeta}>
                            <div className={s.avatarName}>{fullName}</div>
                            <div
                                className={s.emailPill}
                                title="Email tài khoản"
                            >
                                {user?.email ?? ''}
                            </div>
                        </div>

                        <div className={s.avatarActions}>
                            <ButtonGlow
                                type="button"
                                size="sm"
                                variant="glass"
                                mode={uiMode}
                                glow={false}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                Tải ảnh lên
                            </ButtonGlow>
                            {(avatarFile || previewUrl) && (
                                <button
                                    type="button"
                                    className={s.clearAvatarBtn}
                                    onClick={handleClearAvatar}
                                >
                                    Hoàn tác
                                </button>
                            )}
                        </div>
                    </div>

                    <div className={s.sectionBlock}>
                        <div className={s.formGrid}>
                            <InputField
                                id="lastName"
                                label="Họ"
                                variant="soft"
                                mode={uiMode}
                                {...register('lastName', {
                                    required: 'Bắt buộc',
                                })}
                                error={errors.lastName?.message}
                            />

                            <InputField
                                id="firstName"
                                label="Tên"
                                variant="soft"
                                mode={uiMode}
                                {...register('firstName', {
                                    required: 'Bắt buộc',
                                })}
                                error={errors.firstName?.message}
                            />

                            <InputField
                                id="phone"
                                label="Số điện thoại"
                                variant="soft"
                                mode={uiMode}
                                {...register('phone')}
                            />

                            <InputField
                                id="dateOfBirth"
                                label="Ngày sinh"
                                type="date"
                                variant="soft"
                                mode={uiMode}
                                {...register('dateOfBirth')}
                            />

                            <InputField
                                id="address"
                                label="Địa chỉ"
                                variant="soft"
                                mode={uiMode}
                                className={s.fullWidth}
                                {...register('address')}
                            />
                        </div>
                    </div>

                    {showIeltsGoals && (
                        <div className={s.sectionBlock}>
                            <div className={s.subSectionLabel}>
                                Mục tiêu IELTS
                            </div>
                            <div className={s.formGrid}>
                                <SelectField
                                    id="targetBand"
                                    label="Band mục tiêu"
                                    variant="soft"
                                    mode={uiMode}
                                    options={[
                                        {
                                            label: 'Chọn band...',
                                            value: '',
                                        },
                                        ...[
                                            4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0,
                                            7.5, 8.0, 8.5, 9.0,
                                        ].map((val) => ({
                                            label: val.toFixed(1),
                                            value: val,
                                        })),
                                    ]}
                                    registration={register(
                                        'preferences.target_band'
                                    )}
                                    error={
                                        (
                                            errors.preferences as
                                                | {
                                                      target_band?: {
                                                          message?: string
                                                      }
                                                  }
                                                | undefined
                                        )?.target_band?.message
                                    }
                                />

                                <InputField
                                    id="expectedExamDate"
                                    label="Ngày dự kiến thi"
                                    type="date"
                                    variant="soft"
                                    mode={uiMode}
                                    {...register(
                                        'preferences.expected_exam_date'
                                    )}
                                    error={
                                        (
                                            errors.preferences as
                                                | {
                                                      expected_exam_date?: {
                                                          message?: string
                                                      }
                                                  }
                                                | undefined
                                        )?.expected_exam_date?.message
                                    }
                                />
                            </div>
                        </div>
                    )}

                    <div className={s.formActions}>
                        <ButtonPrimary
                            type="submit"
                            disabled={(!isDirty && !avatarFile) || isSubmitting}
                        >
                            {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
                        </ButtonPrimary>
                    </div>
                </form>
            </Card>

            {/* Right Column: Security & Password + Linked Accounts */}
            <div className={s.sideStack}>
                <Card title="Bảo mật & Mật khẩu" variant="glass" mode={uiMode}>
                    {passwordMessage && (
                        <div
                            className={`${s.alertMessage} ${
                                passwordMessage.type === 'success'
                                    ? s.alertSuccess
                                    : s.alertError
                            }`}
                            role="alert"
                        >
                            {passwordMessage.text}
                        </div>
                    )}

                    {isOAuthOnly ? (
                        <form
                            onSubmit={handleSetupSubmit(onSetupPasswordSubmit)}
                            className={s.editorForm}
                        >
                            <p className={s.securityNote}>
                                Tài khoản đang đăng nhập bằng Google. Đặt mật
                                khẩu để có thể đăng nhập bằng email + mật khẩu.
                            </p>

                            <div className={s.otpActionRow}>
                                <ButtonGlow
                                    type="button"
                                    size="sm"
                                    disabled={isSendingOtp || otpCooldown > 0}
                                    onClick={handleSendSetupOtp}
                                >
                                    {isSendingOtp
                                        ? 'Đang gửi...'
                                        : otpCooldown > 0
                                          ? `Gửi lại (${otpCooldown}s)`
                                          : 'Gửi mã xác thực'}
                                </ButtonGlow>
                            </div>

                            <div className={s.passwordFields}>
                                <InputField
                                    id="setupOtpCode"
                                    label="Mã OTP (6 chữ số)"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    variant="soft"
                                    mode={uiMode}
                                    placeholder="Nhập mã OTP từ email"
                                    {...registerSetup('otpCode')}
                                />
                                {setupErrors.otpCode && (
                                    <FieldMessage tone="error" variant="chip">
                                        {setupErrors.otpCode.message}
                                    </FieldMessage>
                                )}

                                <InputField
                                    id="setupNewPassword"
                                    label="Mật khẩu mới"
                                    type="password"
                                    variant="soft"
                                    mode={uiMode}
                                    enablePasswordToggle
                                    {...registerSetup('newPassword')}
                                />

                                {setupNewPassword && (
                                    <div
                                        className={s.passwordStrengthContainer}
                                    >
                                        <div className={s.strengthHeader}>
                                            <span className={s.strengthLabel}>
                                                Độ mạnh mật khẩu
                                            </span>
                                            <span
                                                className={`${s.strengthValue} ${s[`tone_${strength.tone}`]}`}
                                            >
                                                {strength.label}
                                            </span>
                                        </div>
                                        <div className={s.strengthBarBg}>
                                            <div
                                                className={`${s.strengthBarFill} ${s[`fill_${strength.tone}`]}`}
                                                style={{
                                                    width: `${strength.percent}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {setupErrors.newPassword && (
                                    <FieldMessage tone="error" variant="chip">
                                        {setupErrors.newPassword.message}
                                    </FieldMessage>
                                )}

                                <InputField
                                    id="setupConfirmPassword"
                                    label="Xác nhận mật khẩu"
                                    type="password"
                                    variant="soft"
                                    mode={uiMode}
                                    enablePasswordToggle
                                    {...registerSetup('confirmPassword')}
                                />
                                {setupErrors.confirmPassword && (
                                    <FieldMessage tone="error" variant="chip">
                                        {setupErrors.confirmPassword.message}
                                    </FieldMessage>
                                )}
                            </div>

                            <div className={s.passwordRequirements}>
                                <div className={s.reqTitle}>
                                    Yêu cầu mật khẩu
                                </div>
                                <ul className={s.reqList}>
                                    <RequirementItem
                                        isValid={Boolean(
                                            setupNewPassword &&
                                            setupNewPassword.length >= 8
                                        )}
                                        text="Tối thiểu 8 ký tự"
                                    />
                                    <RequirementItem
                                        isValid={Boolean(
                                            setupNewPassword &&
                                            /[A-Z]/.test(setupNewPassword)
                                        )}
                                        text="Ít nhất 1 chữ hoa (A-Z)"
                                    />
                                    <RequirementItem
                                        isValid={Boolean(
                                            setupNewPassword &&
                                            /[a-z]/.test(setupNewPassword)
                                        )}
                                        text="Ít nhất 1 chữ thường (a-z)"
                                    />
                                    <RequirementItem
                                        isValid={Boolean(
                                            setupNewPassword &&
                                            /[0-9]/.test(setupNewPassword)
                                        )}
                                        text="Ít nhất 1 chữ số (0-9)"
                                    />
                                </ul>
                            </div>

                            <div className={s.formActions}>
                                <ButtonPrimary
                                    type="submit"
                                    disabled={
                                        !isSetupDirty || isSettingPassword
                                    }
                                >
                                    {isSettingPassword
                                        ? 'Đang thiết lập...'
                                        : 'Đặt mật khẩu'}
                                </ButtonPrimary>
                            </div>
                        </form>
                    ) : (
                        <form
                            onSubmit={handlePasswordSubmit(onPasswordSubmit)}
                            className={s.editorForm}
                        >
                            <div className={s.passwordFields}>
                                <InputField
                                    id="currentPassword"
                                    label="Mật khẩu hiện tại"
                                    type="password"
                                    variant="soft"
                                    mode={uiMode}
                                    enablePasswordToggle
                                    {...registerPassword('currentPassword')}
                                />
                                {passwordErrors.currentPassword && (
                                    <FieldMessage tone="error" variant="chip">
                                        {passwordErrors.currentPassword.message}
                                    </FieldMessage>
                                )}

                                <InputField
                                    id="newPassword"
                                    label="Mật khẩu mới"
                                    type="password"
                                    variant="soft"
                                    mode={uiMode}
                                    enablePasswordToggle
                                    {...registerPassword('newPassword')}
                                />

                                {newPassword && (
                                    <div
                                        className={s.passwordStrengthContainer}
                                    >
                                        <div className={s.strengthHeader}>
                                            <span className={s.strengthLabel}>
                                                Độ mạnh mật khẩu
                                            </span>
                                            <span
                                                className={`${s.strengthValue} ${s[`tone_${strength.tone}`]}`}
                                            >
                                                {strength.label}
                                            </span>
                                        </div>
                                        <div className={s.strengthBarBg}>
                                            <div
                                                className={`${s.strengthBarFill} ${s[`fill_${strength.tone}`]}`}
                                                style={{
                                                    width: `${strength.percent}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {passwordErrors.newPassword && (
                                    <FieldMessage tone="error" variant="chip">
                                        {passwordErrors.newPassword.message}
                                    </FieldMessage>
                                )}

                                <InputField
                                    id="confirmPassword"
                                    label="Xác nhận mật khẩu mới"
                                    type="password"
                                    variant="soft"
                                    mode={uiMode}
                                    enablePasswordToggle
                                    {...registerPassword('confirmPassword')}
                                />
                                {passwordErrors.confirmPassword && (
                                    <FieldMessage tone="error" variant="chip">
                                        {passwordErrors.confirmPassword.message}
                                    </FieldMessage>
                                )}
                            </div>

                            <div className={s.passwordRequirements}>
                                <div className={s.reqTitle}>
                                    Yêu cầu mật khẩu
                                </div>
                                <ul className={s.reqList}>
                                    <RequirementItem
                                        isValid={Boolean(
                                            newPassword &&
                                            newPassword.length >= 8
                                        )}
                                        text="Tối thiểu 8 ký tự"
                                    />
                                    <RequirementItem
                                        isValid={Boolean(
                                            newPassword &&
                                            /[A-Z]/.test(newPassword)
                                        )}
                                        text="Ít nhất 1 chữ hoa (A-Z)"
                                    />
                                    <RequirementItem
                                        isValid={Boolean(
                                            newPassword &&
                                            /[a-z]/.test(newPassword)
                                        )}
                                        text="Ít nhất 1 chữ thường (a-z)"
                                    />
                                    <RequirementItem
                                        isValid={Boolean(
                                            newPassword &&
                                            /[0-9]/.test(newPassword)
                                        )}
                                        text="Ít nhất 1 chữ số (0-9)"
                                    />
                                </ul>
                            </div>

                            <div className={s.formActions}>
                                <ButtonPrimary
                                    type="submit"
                                    disabled={
                                        !isPasswordDirty || isChangingPassword
                                    }
                                >
                                    {isChangingPassword
                                        ? 'Đang cập nhật...'
                                        : 'Đổi mật khẩu'}
                                </ButtonPrimary>
                            </div>
                        </form>
                    )}
                </Card>

                <Card title="Tài khoản liên kết" variant="glass" mode={uiMode}>
                    {googleMessage && (
                        <div
                            className={`${s.alertMessage} ${
                                googleMessage.type === 'success'
                                    ? s.alertSuccess
                                    : s.alertError
                            }`}
                            role="alert"
                        >
                            {googleMessage.text}
                        </div>
                    )}

                    <div className={s.linkedRow}>
                        <div className={s.linkedInfo}>
                            <span className={s.googleBadge} aria-hidden="true">
                                G
                            </span>
                            <div className={s.linkedMeta}>
                                <div className={s.linkedName}>Google</div>
                                <span
                                    className={`${s.statusPill} ${
                                        isGoogleLinked
                                            ? s.statusPillLinked
                                            : s.statusPillUnlinked
                                    }`}
                                >
                                    {isGoogleLinked
                                        ? 'Đã liên kết'
                                        : 'Chưa liên kết'}
                                </span>
                            </div>
                        </div>

                        {isGoogleLinked ? (
                            <ButtonGlow
                                type="button"
                                size="sm"
                                disabled={isOAuthOnly || isUnlinkingGoogle}
                                title={
                                    isOAuthOnly
                                        ? 'Đặt mật khẩu trước khi hủy liên kết'
                                        : undefined
                                }
                                onClick={handleUnlinkGoogle}
                            >
                                {isUnlinkingGoogle
                                    ? 'Đang hủy...'
                                    : 'Hủy liên kết'}
                            </ButtonGlow>
                        ) : (
                            <ButtonPrimary
                                type="button"
                                disabled={isLinkingGoogle}
                                onClick={handleLinkGoogle}
                            >
                                {isLinkingGoogle
                                    ? 'Đang chuyển hướng...'
                                    : 'Liên kết Google'}
                            </ButtonPrimary>
                        )}
                    </div>

                    {isGoogleLinked && isOAuthOnly && (
                        <p className={s.linkedHint}>
                            Đặt mật khẩu ở mục phía trên trước khi hủy liên kết
                            Google để tránh mất quyền truy cập tài khoản.
                        </p>
                    )}
                </Card>
            </div>
        </div>
    )
}
