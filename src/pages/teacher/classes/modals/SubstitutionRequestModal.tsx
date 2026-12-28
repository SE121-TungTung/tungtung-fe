import React, { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createSubstitutionRequest } from '@/lib/substitutions'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import s from './SubstitutionRequestModal.module.css'

interface SubstitutionRequestModalProps {
    session: {
        id?: string
        session_id?: string
        topic?: string | null
        title?: string | null
        session_date: string
        start_time: string
        end_time: string
    }
    teachers: Array<{
        id: string
        fullName: string
        email: string
    }>
    onClose: () => void
}

export function SubstitutionRequestModal({
    session,
    teachers,
    onClose,
}: SubstitutionRequestModalProps) {
    const [subId, setSubId] = useState<string>('')
    const [reason, setReason] = useState<string>('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const { alert } = useDialog()
    const queryClient = useQueryClient()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const teacherOptions = useMemo(
        () =>
            teachers.map((t) => ({
                value: String(t.id),
                label: `${t.fullName} (${t.email})`,
            })),
        [teachers]
    )

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!reason.trim()) {
            alert('Vui lòng nhập lý do vắng mặt/dạy thế', 'Yêu cầu nhập lý do')
            return
        }

        const sessionId = session.session_id || session.id
        if (!sessionId) {
            alert('Không xác định được buổi học cần dạy thế.')
            return
        }

        setIsSubmitting(true)
        try {
            await createSubstitutionRequest({
                class_session_id: sessionId,
                target_substitute_id: subId || null,
                reason: reason.trim(),
            })
            alert(
                'Gửi yêu cầu dạy thế thành công! Đang chờ phê duyệt/xác nhận.',
                'Thành công'
            )
            queryClient.invalidateQueries({ queryKey: ['my-classes'] })
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
            onClose()
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo yêu cầu dạy thế'
            alert(msg)
        } finally {
            setIsSubmitting(false)
        }
    }

    const sessionDate = new Date(session.session_date)

    return (
        <form onSubmit={handleSubmit} className={s.form}>
            <h2 className={s.title}>Yêu cầu dạy thế</h2>

            <div className={s.infoCard}>
                <div className={s.infoRow}>
                    <strong>Buổi học:</strong>{' '}
                    {session.topic || session.title || 'Tổng quan'}
                </div>
                <div className={s.infoRow}>
                    <strong>Ngày học:</strong>{' '}
                    {sessionDate.toLocaleDateString('vi-VN')}
                </div>
                <div className={s.infoRow}>
                    <strong>Thời gian:</strong> {session.start_time.slice(0, 5)}{' '}
                    - {session.end_time.slice(0, 5)}
                </div>
            </div>

            <SelectField
                label="Đề xuất giáo viên dạy thế (Tùy chọn)"
                variant="glass"
                mode={cardMode}
                value={subId}
                onChange={(e) => setSubId(e.target.value)}
                placeholder="-- Để trống (Admin tự chỉ định) --"
                placeholderDisabled={false}
                options={teacherOptions}
            />

            <div className={s.fieldGroup}>
                <label htmlFor="sub-reason" className={s.label}>
                    Lý do vắng mặt / dạy thế{' '}
                    <span className={s.required}>*</span>
                </label>
                <textarea
                    id="sub-reason"
                    className={s.textarea}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Nhập lý do chi tiết..."
                    rows={4}
                />
            </div>

            <div className={s.actions}>
                <ButtonGhost
                    type="button"
                    size="md"
                    onClick={onClose}
                    disabled={isSubmitting}
                >
                    Hủy
                </ButtonGhost>
                <ButtonPrimary
                    type="submit"
                    size="md"
                    variant="solid"
                    loading={isSubmitting}
                    loadingText="Đang gửi..."
                >
                    Gửi yêu cầu
                </ButtonPrimary>
            </div>
        </form>
    )
}

export default SubstitutionRequestModal
