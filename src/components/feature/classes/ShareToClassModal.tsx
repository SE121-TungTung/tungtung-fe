import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createClassPost, type SharedResourceType } from '@/lib/classes'
import { getMyClasses } from '@/lib/users'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { queryKeys } from '@/lib/queryKeys'
import { useDialog } from '@/hooks/useDialog'
import s from './ShareToClassModal.module.css'

interface ShareToClassModalProps {
    isOpen: boolean
    onClose: () => void
    resourceType: SharedResourceType
    resourceId?: string
    resourceTitle: string
    resourceMeta?: Record<string, unknown>
}

export function ShareToClassModal({
    isOpen,
    onClose,
    resourceType,
    resourceId,
    resourceTitle,
    resourceMeta,
}: ShareToClassModalProps) {
    const { alert } = useDialog()
    const queryClient = useQueryClient()

    const [selectedClassIds, setSelectedClassIds] = useState<string[]>([])
    const [postTitle, setPostTitle] = useState('')
    const [content, setContent] = useState('')
    const [dueDate, setDueDate] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    useEffect(() => {
        if (isOpen) {
            const prefix =
                resourceType === 'flashcard_deck'
                    ? 'Ôn tập Flashcards'
                    : resourceType === 'test'
                      ? 'Bài luyện thi'
                      : 'Luyện phát âm'
            setPostTitle(`${prefix}: ${resourceTitle}`)
            setContent('')
            setDueDate('')
            setSelectedClassIds([])
        }
    }, [isOpen, resourceTitle, resourceType])

    const { data: myClasses = [], isLoading } = useQuery({
        queryKey: ['my-classes'],
        queryFn: getMyClasses,
        enabled: isOpen,
    })

    const shareableClasses = myClasses.filter((cls) => {
        const st = String(
            cls.effective_status ?? cls.status ?? ''
        ).toLowerCase()
        return st !== 'completed' && st !== 'cancelled'
    })

    if (!isOpen) return null

    const toggleClass = (classId: string) => {
        setSelectedClassIds((prev) =>
            prev.includes(classId)
                ? prev.filter((id) => id !== classId)
                : [...prev, classId]
        )
    }

    const handleShare = async () => {
        if (selectedClassIds.length === 0) {
            alert('Vui lòng chọn ít nhất một lớp học để chia sẻ.', 'Thông báo')
            return
        }
        if (!postTitle.trim()) {
            alert('Vui lòng nhập tiêu đề bài đăng.', 'Thông báo')
            return
        }

        setIsSubmitting(true)
        try {
            await Promise.all(
                selectedClassIds.map((cid) => {
                    const formData = new FormData()
                    formData.append('title', postTitle.trim())
                    if (content.trim()) {
                        formData.append('content', content.trim())
                    }
                    formData.append('post_type', 'practice_share')
                    formData.append('shared_resource_type', resourceType)
                    if (resourceId) {
                        formData.append('shared_resource_id', resourceId)
                    }
                    if (resourceMeta) {
                        formData.append(
                            'shared_resource_meta',
                            JSON.stringify(resourceMeta)
                        )
                    }
                    if (dueDate) {
                        formData.append(
                            'due_date',
                            new Date(dueDate).toISOString()
                        )
                    }
                    return createClassPost(cid, formData)
                })
            )

            selectedClassIds.forEach((cid) => {
                queryClient.invalidateQueries({
                    queryKey: queryKeys.classes.posts(cid),
                })
            })

            alert(
                `Đã chia sẻ thành công lên ${selectedClassIds.length} lớp học!`,
                'Thành công'
            )
            onClose()
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể chia sẻ lên lớp học. Vui lòng thử lại!',
                'Thất bại'
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className={s.backdrop} onClick={onClose}>
            <div className={s.modal} onClick={(e) => e.stopPropagation()}>
                <div>
                    <h3 className={s.title}>Chia sẻ lên bảng tin lớp học</h3>
                    <p className={s.subtitle}>{resourceTitle}</p>
                </div>

                <div className={s.field}>
                    <label className={s.label}>Chọn lớp học *</label>
                    <div className={s.classList}>
                        {isLoading ? (
                            <div className={s.emptyText}>
                                Đang tải danh sách lớp...
                            </div>
                        ) : shareableClasses.length === 0 ? (
                            <div className={s.emptyText}>
                                Không có lớp đang dạy hoặc sắp diễn ra để chia
                                sẻ.
                            </div>
                        ) : (
                            shareableClasses.map((cls) => (
                                <label key={cls.id} className={s.classOption}>
                                    <input
                                        type="checkbox"
                                        checked={selectedClassIds.includes(
                                            cls.id
                                        )}
                                        onChange={() => toggleClass(cls.id)}
                                    />
                                    <span>{cls.name}</span>
                                </label>
                            ))
                        )}
                    </div>
                </div>

                <div className={s.field}>
                    <label className={s.label}>Tiêu đề bài đăng *</label>
                    <input
                        className={s.input}
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="Nhập tiêu đề bài đăng..."
                    />
                </div>

                <div className={s.field}>
                    <label className={s.label}>Hạn hoàn thành (tùy chọn)</label>
                    <input
                        type="datetime-local"
                        className={s.input}
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                    />
                </div>

                <div className={s.field}>
                    <label className={s.label}>Lời nhắn cho lớp</label>
                    <textarea
                        className={s.textarea}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Hướng dẫn học viên cách hoàn thành bài luyện tập..."
                    />
                </div>

                <div className={s.footer}>
                    <ButtonGhost onClick={onClose} disabled={isSubmitting}>
                        Hủy
                    </ButtonGhost>
                    <ButtonPrimary
                        onClick={() => void handleShare()}
                        loading={isSubmitting}
                        disabled={myClasses.length === 0}
                    >
                        Chia sẻ ({selectedClassIds.length})
                    </ButtonPrimary>
                </div>
            </div>
        </div>
    )
}
