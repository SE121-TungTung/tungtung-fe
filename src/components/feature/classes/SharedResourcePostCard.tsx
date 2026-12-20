import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
    getPostCompletion,
    type ClassPost,
    type SharedResourceType,
} from '@/lib/classes'
import s from './SharedResourcePostCard.module.css'

interface SharedResourcePostCardProps {
    post: ClassPost
    classId: string
    canTrackCompletion: boolean
}

const RESOURCE_META: Record<
    SharedResourceType,
    { label: string; className: string; ctaLabel: string }
> = {
    flashcard_deck: {
        label: 'Bộ thẻ Flashcard',
        className: s.badgeFlashcard,
        ctaLabel: 'Học bộ thẻ ngay',
    },
    test: {
        label: 'Đề thi IELTS',
        className: s.badgeTest,
        ctaLabel: 'Vào làm đề ngay',
    },
    pronunciation: {
        label: 'Luyện phát âm AI',
        className: s.badgePronunciation,
        ctaLabel: 'Luyện phát âm ngay',
    },
}

const ArrowRightIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
    </svg>
)

export function SharedResourcePostCard({
    post,
    classId,
    canTrackCompletion,
}: SharedResourcePostCardProps) {
    const navigate = useNavigate()
    const [showCompletion, setShowCompletion] = useState(false)

    const resourceType = post.shared_resource_type
    const meta = (post.shared_resource_meta ?? {}) as Record<string, unknown>

    const {
        data: completion,
        isLoading,
        isError,
        error,
    } = useQuery({
        queryKey: ['post-completion', classId, post.id],
        queryFn: () => getPostCompletion(classId, post.id),
        enabled: canTrackCompletion && showCompletion && !!resourceType,
    })

    if (!resourceType) return null

    const info = RESOURCE_META[resourceType]

    const displayTitle =
        resourceType === 'pronunciation'
            ? String(meta.target_text ?? post.title)
            : String(meta.title ?? post.title)

    const metaChips: string[] = []
    if (resourceType === 'flashcard_deck') {
        if (typeof meta.card_count === 'number') {
            metaChips.push(`${meta.card_count} thẻ`)
        }
        if (typeof meta.level === 'string' && meta.level) {
            metaChips.push(`Trình độ: ${meta.level.toUpperCase()}`)
        }
        if (typeof meta.topic_tag === 'string' && meta.topic_tag) {
            metaChips.push(`Chủ đề: ${meta.topic_tag}`)
        }
    } else if (resourceType === 'test') {
        if (typeof meta.skill_area === 'string' && meta.skill_area) {
            metaChips.push(`Kỹ năng: ${meta.skill_area.toUpperCase()}`)
        }
        if (typeof meta.time_limit_minutes === 'number') {
            metaChips.push(`${meta.time_limit_minutes} phút`)
        }
        if (typeof meta.test_type === 'string' && meta.test_type) {
            metaChips.push(meta.test_type)
        }
    } else {
        const targetType = String(meta.target_type ?? 'sentence')
        metaChips.push(targetType === 'word' ? 'Luyện từ đơn' : 'Luyện câu')
        if (typeof meta.ipa_hint === 'string' && meta.ipa_hint.trim()) {
            metaChips.push(`IPA: ${meta.ipa_hint}`)
        }
    }

    const handleOpenResource = () => {
        if (resourceType === 'flashcard_deck' && post.shared_resource_id) {
            navigate(`/student/flashcards/${post.shared_resource_id}`)
            return
        }
        if (resourceType === 'test') {
            if (canTrackCompletion && post.shared_resource_id) {
                navigate(`/teacher/tests/${post.shared_resource_id}/view`)
            } else {
                navigate(
                    post.shared_resource_id
                        ? `/student/tests?testId=${post.shared_resource_id}`
                        : '/student/tests'
                )
            }
            return
        }
        const text = encodeURIComponent(String(meta.target_text ?? ''))
        const type = encodeURIComponent(String(meta.target_type ?? 'sentence'))
        navigate(`/student/pronunciation?text=${text}&type=${type}`)
    }

    const formattedDueDate = post.due_date
        ? new Date(post.due_date).toLocaleString('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : null

    return (
        <div className={s.wrapper}>
            <div className={s.headerRow}>
                <span className={`${s.typeBadge} ${info.className}`}>
                    {info.label}
                </span>
                {formattedDueDate && (
                    <span className={s.dueText}>Hạn: {formattedDueDate}</span>
                )}
            </div>

            <h4 className={s.resourceTitle}>{displayTitle}</h4>

            {metaChips.length > 0 && (
                <div className={s.metaRow}>
                    {metaChips.map((chip) => (
                        <span key={chip} className={s.metaChip}>
                            {chip}
                        </span>
                    ))}
                </div>
            )}

            <div className={s.actionsRow}>
                <button
                    type="button"
                    className={s.ctaBtn}
                    onClick={handleOpenResource}
                >
                    <span>
                        {canTrackCompletion && resourceType === 'test'
                            ? 'Xem đề thi'
                            : info.ctaLabel}
                    </span>
                    <ArrowRightIcon />
                </button>

                {canTrackCompletion && (
                    <button
                        type="button"
                        className={s.secondaryBtn}
                        onClick={() => setShowCompletion((prev) => !prev)}
                    >
                        {showCompletion
                            ? 'Ẩn tiến độ lớp'
                            : 'Xem tiến độ hoàn thành'}
                    </button>
                )}
            </div>

            {canTrackCompletion && showCompletion && (
                <div className={s.completionPanel}>
                    {isLoading ? (
                        <span className={s.statusPending}>
                            Đang tải tiến độ hoàn thành...
                        </span>
                    ) : isError ? (
                        <span className={s.errorText}>
                            {error instanceof Error
                                ? error.message
                                : 'Không thể tải tiến độ hoàn thành.'}
                        </span>
                    ) : completion ? (
                        <>
                            <div className={s.progressHeader}>
                                <span>
                                    Đã hoàn thành: {completion.completed_count}/
                                    {completion.total_students} học viên
                                </span>
                                <span>{completion.completion_rate}%</span>
                            </div>
                            <div className={s.progressTrack}>
                                <div
                                    className={s.progressFill}
                                    style={{
                                        width: `${Math.min(100, Math.max(0, completion.completion_rate))}%`,
                                    }}
                                />
                            </div>
                            <div className={s.studentList}>
                                {completion.students.map((st) => (
                                    <div
                                        key={st.student_id}
                                        className={s.studentRow}
                                    >
                                        <span className={s.studentName}>
                                            {st.student_name}
                                        </span>
                                        {st.completed ? (
                                            <span className={s.statusDone}>
                                                {st.score !== null &&
                                                st.score !== undefined
                                                    ? `Đã làm (${st.score})`
                                                    : 'Đã làm'}
                                            </span>
                                        ) : (
                                            <span className={s.statusPending}>
                                                Chưa làm
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : null}
                </div>
            )}
        </div>
    )
}
