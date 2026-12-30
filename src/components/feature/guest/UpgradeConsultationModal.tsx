import React, { useEffect, useState } from 'react'
import { publicApi } from '@/lib/public'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import InputField from '@/components/common/input/InputField'
import s from './UpgradeConsultationModal.module.css'

interface UpgradeConsultationModalProps {
    isOpen: boolean
    onClose: () => void
    sourceContext?: string
    initialNotes?: string
    initialTargetBand?: string
}

const BAND_OPTIONS = ['4.5+', '5.5+', '6.5+', '7.0+', '7.5+']

export default function UpgradeConsultationModal({
    isOpen,
    onClose,
    sourceContext = 'FREEMIUM_UPGRADE_MODAL',
    initialNotes = '',
    initialTargetBand,
}: UpgradeConsultationModalProps) {
    const user = useSession((state) => state.user)
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const { alert } = useDialog()

    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [phone, setPhone] = useState('')
    const [targetBand, setTargetBand] = useState('6.5+')
    const [notes, setNotes] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)

    useEffect(() => {
        if (isOpen) {
            if (user) {
                const derivedName =
                    `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
                setFullName((prev) => prev || derivedName)
                setEmail((prev) => prev || user.email || '')
                setPhone((prev) => prev || user.phone || '')
            }
            if (initialNotes) {
                setNotes(initialNotes)
            }
            if (initialTargetBand && BAND_OPTIONS.includes(initialTargetBand)) {
                setTargetBand(initialTargetBand)
            }
        }
    }, [isOpen, user, initialNotes, initialTargetBand])

    if (!isOpen) return null

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!fullName.trim() || !email.trim() || !phone.trim()) {
            await alert('Vui lòng điền đầy đủ họ tên, email và số điện thoại.')
            return
        }

        setSubmitting(true)
        try {
            const intentNote = notes.trim()
                ? `[${sourceContext}] ${notes.trim()}`
                : `[${sourceContext}] Yêu cầu tư vấn nâng cấp lộ trình học chính thức`

            await publicApi.submitLead({
                full_name: fullName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                target_band: targetBand,
                intent: intentNote,
            })
            setSubmitted(true)
        } catch (error: unknown) {
            const msg =
                error instanceof Error
                    ? error.message
                    : 'Không thể gửi yêu cầu tư vấn lúc này. Vui lòng thử lại.'
            await alert(msg)
        } finally {
            setSubmitting(false)
        }
    }

    const handleClose = () => {
        setSubmitted(false)
        onClose()
    }

    return (
        <div
            className={s.overlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-modal-title"
        >
            <div className={s.modal} data-mode={uiMode}>
                <button
                    type="button"
                    className={s.closeButton}
                    onClick={handleClose}
                    aria-label="Đóng hộp thoại"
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

                {submitted ? (
                    <div className={s.successState}>
                        <div className={s.successIcon} aria-hidden="true">
                            <svg
                                width="28"
                                height="28"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </div>
                        <h2 id="upgrade-modal-title" className={s.title}>
                            Đã ghi nhận yêu cầu tư vấn
                        </h2>
                        <p className={s.description}>
                            Cố vấn học tập của TungTung sẽ liên hệ qua số{' '}
                            <strong>{phone}</strong> trong vòng 24 giờ làm việc
                            để tư vấn lớp học và mở khóa toàn bộ quyền lợi học
                            viên chính thức.
                        </p>
                        <ButtonPrimary onClick={handleClose}>
                            Hoàn tất
                        </ButtonPrimary>
                    </div>
                ) : (
                    <>
                        <span className={s.badge}>
                            Nâng cấp học viên chính thức
                        </span>
                        <h2 id="upgrade-modal-title" className={s.title}>
                            Đăng ký lộ trình & Mở khóa toàn bộ tính năng
                        </h2>
                        <p className={s.description}>
                            Để lại thông tin để nhận lộ trình cá nhân hóa, mở
                            khóa chữa bài Writing/Speaking chuyên sâu, AI
                            Chatbot không giới hạn và lớp học cùng giảng viên
                            8.5+.
                        </p>

                        <form onSubmit={handleSubmit} className={s.form}>
                            <InputField
                                label="Họ và tên"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Nguyễn Văn A"
                                required
                            />
                            <InputField
                                label="Email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="email@example.com"
                                required
                            />
                            <InputField
                                label="Số điện thoại"
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0912345678"
                                required
                            />

                            <div className={s.fieldGroup}>
                                <label className={s.fieldLabel}>
                                    Mục tiêu Band IELTS
                                </label>
                                <div className={s.bandChips}>
                                    {BAND_OPTIONS.map((band) => (
                                        <button
                                            key={band}
                                            type="button"
                                            className={`${s.bandChip} ${
                                                targetBand === band
                                                    ? s.bandChipActive
                                                    : ''
                                            }`}
                                            onClick={() => setTargetBand(band)}
                                        >
                                            {band}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className={s.fieldGroup}>
                                <label
                                    htmlFor="upgrade-notes"
                                    className={s.fieldLabel}
                                >
                                    Nhu cầu học tập (không bắt buộc)
                                </label>
                                <textarea
                                    id="upgrade-notes"
                                    className={s.textarea}
                                    rows={2}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Ví dụ: Cần cải thiện Speaking & Writing cấp tốc trong 2 tháng"
                                />
                            </div>

                            <div className={s.actions}>
                                <ButtonGhost
                                    type="button"
                                    mode={uiMode}
                                    onClick={handleClose}
                                >
                                    Để sau
                                </ButtonGhost>
                                <ButtonPrimary
                                    type="submit"
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? 'Đang gửi yêu cầu...'
                                        : 'Nhận tư vấn nâng cấp'}
                                </ButtonPrimary>
                            </div>
                        </form>
                    </>
                )}
            </div>
        </div>
    )
}
