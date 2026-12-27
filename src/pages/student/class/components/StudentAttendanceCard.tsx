import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    getMyClassAttendanceSummary,
    getAbsenceRequests,
    createAbsenceRequest,
    submitSessionFeedback,
    type AbsenceRequestItem,
} from '@/lib/attendance'
import { Modal } from '@/components/core/Modal'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'

export interface StudentClassRawSession {
    id: string
    session_date?: string
    start_time?: string
    end_time?: string
    topic?: string | null
    status?: string
    lesson_summary?: string | null
    homework_assigned?: string | null
    makeup_for_session_id?: string | null
}

interface StudentAttendanceCardProps {
    classId: string
    sessions: StudentClassRawSession[]
}

const StarIcon = ({ filled }: { filled: boolean }) => (
    <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill={filled ? '#f59e0b' : 'none'}
        stroke={filled ? '#f59e0b' : '#94a3b8'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
)

const statusBadgeMeta = (status: AbsenceRequestItem['status']) => {
    if (status === 'approved') {
        return { label: 'Đã duyệt', bg: '#dcfce7', fg: '#166534' }
    }
    if (status === 'rejected') {
        return { label: 'Từ chối', bg: '#fee2e2', fg: '#991b1b' }
    }
    return { label: 'Chờ duyệt', bg: '#fef3c7', fg: '#92400e' }
}

export default function StudentAttendanceCard({
    classId,
    sessions,
}: StudentAttendanceCardProps) {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((state) => state.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [isAbsenceOpen, setIsAbsenceOpen] = useState(false)
    const [selectedSessionId, setSelectedSessionId] = useState('')
    const [absenceReason, setAbsenceReason] = useState('')

    const [isFeedbackOpen, setIsFeedbackOpen] = useState(false)
    const [feedbackSessionId, setFeedbackSessionId] = useState('')
    const [rating, setRating] = useState(5)
    const [comment, setComment] = useState('')

    const { data: summary } = useQuery({
        queryKey: ['student-attendance-summary', classId],
        queryFn: () => getMyClassAttendanceSummary(classId),
        enabled: Boolean(classId),
    })

    const { data: absenceRequests = [] } = useQuery({
        queryKey: ['absence-requests', classId],
        queryFn: () => getAbsenceRequests({ class_id: classId }),
        enabled: Boolean(classId),
    })

    const upcomingSessions = sessions.filter(
        (ses) => (ses.status || 'scheduled').toLowerCase() === 'scheduled'
    )
    const completedSessions = sessions.filter(
        (ses) => (ses.status || '').toLowerCase() === 'completed'
    )

    const absenceMutation = useMutation({
        mutationFn: () =>
            createAbsenceRequest({
                session_id: selectedSessionId,
                reason: absenceReason.trim(),
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['absence-requests', classId],
            })
            setIsAbsenceOpen(false)
            setSelectedSessionId('')
            setAbsenceReason('')
            alert(
                'Đã gửi đơn xin nghỉ phép. Giáo viên sẽ xem xét và phản hồi.',
                'Thành công'
            )
        },
        onError: (err: Error) => {
            alert(
                err?.message || 'Không thể gửi đơn xin nghỉ phép.',
                'Thất bại'
            )
        },
    })

    const feedbackMutation = useMutation({
        mutationFn: () =>
            submitSessionFeedback(feedbackSessionId, {
                rating,
                comment: comment.trim() || undefined,
            }),
        onSuccess: () => {
            setIsFeedbackOpen(false)
            setFeedbackSessionId('')
            setRating(5)
            setComment('')
            alert('Cảm ơn bạn đã gửi đánh giá buổi học.', 'Thành công')
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể gửi đánh giá.', 'Thất bại')
        },
    })

    const rate = summary?.attendance_rate ?? 100
    const minRate = summary?.min_required_rate ?? 80
    const isAtRisk = rate < minRate

    return (
        <div
            style={{
                gridColumn: '1 / -1',
                borderRadius: 16,
                padding: '18px 20px',
                background:
                    cardMode === 'dark'
                        ? 'rgba(15, 23, 42, 0.72)'
                        : 'rgba(255, 255, 255, 0.92)',
                border: `1px solid ${
                    isAtRisk
                        ? 'rgba(214, 40, 57, 0.35)'
                        : 'rgba(23, 86, 118, 0.16)'
                }`,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                    flexWrap: 'wrap',
                }}
            >
                <div>
                    <div
                        style={{
                            fontSize: 13,
                            fontWeight: 600,
                            color: '#64748b',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                        }}
                    >
                        Chuyên cần cá nhân
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            gap: 10,
                            marginTop: 4,
                            flexWrap: 'wrap',
                        }}
                    >
                        <span
                            style={{
                                fontSize: 28,
                                fontWeight: 700,
                                color: isAtRisk ? '#d62839' : '#175676',
                            }}
                        >
                            {summary ? `${rate}%` : '—'}
                        </span>
                        {summary && (
                            <span
                                style={{
                                    fontSize: 13,
                                    fontWeight: 600,
                                    color: isAtRisk ? '#991b1b' : '#166534',
                                    background: isAtRisk
                                        ? '#fee2e2'
                                        : '#dcfce7',
                                    padding: '3px 10px',
                                    borderRadius: 999,
                                }}
                            >
                                Còn được nghỉ tối đa{' '}
                                {summary.remaining_allowed_absences} buổi
                            </span>
                        )}
                    </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <ButtonGlow
                        type="button"
                        variant="glass"
                        size="sm"
                        mode={cardMode}
                        glow={false}
                        onClick={() => {
                            if (upcomingSessions[0]) {
                                setSelectedSessionId(upcomingSessions[0].id)
                            }
                            setIsAbsenceOpen(true)
                        }}
                    >
                        Xin nghỉ phép
                    </ButtonGlow>
                    <ButtonGlow
                        type="button"
                        variant="glass"
                        size="sm"
                        mode={cardMode}
                        glow={false}
                        onClick={() => {
                            if (completedSessions[0]) {
                                setFeedbackSessionId(completedSessions[0].id)
                            }
                            setIsFeedbackOpen(true)
                        }}
                    >
                        Đánh giá buổi học
                    </ButtonGlow>
                </div>
            </div>

            {summary && (
                <>
                    <div
                        style={{
                            height: 8,
                            width: '100%',
                            background: '#e2e8f0',
                            borderRadius: 999,
                            overflow: 'hidden',
                        }}
                    >
                        <div
                            style={{
                                height: '100%',
                                width: `${Math.min(100, Math.max(0, rate))}%`,
                                background: isAtRisk ? '#d62839' : '#175676',
                                transition: 'width 0.3s ease',
                            }}
                        />
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            gap: 16,
                            flexWrap: 'wrap',
                            fontSize: 13,
                            color: '#475569',
                        }}
                    >
                        <span>
                            Có mặt: <strong>{summary.present_count}</strong>
                        </span>
                        <span>
                            Đi trễ: <strong>{summary.late_count}</strong>
                        </span>
                        <span>
                            Vắng: <strong>{summary.absent_count}</strong>
                        </span>
                        <span>
                            Có phép: <strong>{summary.excused_count}</strong>
                        </span>
                        <span>
                            Ngưỡng chứng chỉ:{' '}
                            <strong>{summary.min_required_rate}%</strong> (
                            {summary.certificate_eligible ? 'Đạt' : 'Chưa đạt'})
                        </span>
                    </div>
                </>
            )}

            {(() => {
                const journalSessions = sessions.filter(
                    (ses) =>
                        Boolean(ses.lesson_summary?.trim()) ||
                        Boolean(ses.homework_assigned?.trim())
                )
                const latest = journalSessions[journalSessions.length - 1]
                if (!latest) return null
                return (
                    <div
                        style={{
                            borderTop: '1px solid #e2e8f0',
                            paddingTop: 10,
                            fontSize: 12.5,
                            color: '#334155',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                        }}
                    >
                        <div style={{ fontWeight: 700, color: '#175676' }}>
                            Nhật ký &amp; bài tập buổi học (
                            {latest.session_date})
                            {latest.makeup_for_session_id ? ' · [Học bù]' : ''}
                        </div>
                        {latest.lesson_summary && (
                            <div>
                                <strong>Nội dung:</strong>{' '}
                                {latest.lesson_summary}
                            </div>
                        )}
                        {latest.homework_assigned && (
                            <div>
                                <strong>Bài tập về nhà:</strong>{' '}
                                {latest.homework_assigned}
                            </div>
                        )}
                    </div>
                )
            })()}

            {absenceRequests.length > 0 && (
                <div
                    style={{
                        borderTop: '1px solid #e2e8f0',
                        paddingTop: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                    }}
                >
                    <div
                        style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: '#64748b',
                        }}
                    >
                        Đơn xin nghỉ phép gần đây ({absenceRequests.length})
                    </div>
                    {absenceRequests.slice(0, 3).map((req) => {
                        const badge = statusBadgeMeta(req.status)
                        return (
                            <div
                                key={req.id}
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 10,
                                    fontSize: 12.5,
                                    padding: '6px 10px',
                                    borderRadius: 8,
                                    background: '#f8fafc',
                                }}
                            >
                                <span>
                                    <strong>{req.session_date}</strong> ·{' '}
                                    {req.reason}
                                </span>
                                <span
                                    style={{
                                        background: badge.bg,
                                        color: badge.fg,
                                        padding: '2px 8px',
                                        borderRadius: 999,
                                        fontWeight: 600,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {badge.label}
                                </span>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* Absence Request Modal */}
            <Modal
                isOpen={isAbsenceOpen}
                onClose={() => setIsAbsenceOpen(false)}
                hideHeader
                size="sm"
            >
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        textAlign: 'left',
                    }}
                >
                    <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                        Gửi đơn xin nghỉ phép
                    </h3>
                    {upcomingSessions.length === 0 ? (
                        <p style={{ fontSize: 13.5, color: '#64748b' }}>
                            Hiện không có buổi học sắp diễn ra nào để xin nghỉ.
                        </p>
                    ) : (
                        <>
                            <label style={{ fontSize: 13, fontWeight: 600 }}>
                                Chọn buổi học
                                <select
                                    value={selectedSessionId}
                                    onChange={(e) =>
                                        setSelectedSessionId(e.target.value)
                                    }
                                    style={{
                                        width: '100%',
                                        marginTop: 6,
                                        padding: '8px 10px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                    }}
                                >
                                    {upcomingSessions.map((ses) => (
                                        <option key={ses.id} value={ses.id}>
                                            {ses.session_date}{' '}
                                            {ses.start_time?.slice(0, 5)}–
                                            {ses.end_time?.slice(0, 5)}{' '}
                                            {ses.topic ? `· ${ses.topic}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label style={{ fontSize: 13, fontWeight: 600 }}>
                                Lý do xin nghỉ (tối thiểu 5 ký tự)
                                <textarea
                                    rows={3}
                                    value={absenceReason}
                                    onChange={(e) =>
                                        setAbsenceReason(e.target.value)
                                    }
                                    placeholder="Ví dụ: Bị ốm / Trùng lịch thi học kỳ..."
                                    style={{
                                        width: '100%',
                                        marginTop: 6,
                                        padding: '8px 10px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                        resize: 'vertical',
                                    }}
                                />
                            </label>
                        </>
                    )}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: 8,
                            marginTop: 6,
                        }}
                    >
                        <ButtonGhost
                            type="button"
                            onClick={() => setIsAbsenceOpen(false)}
                        >
                            Hủy
                        </ButtonGhost>
                        <ButtonPrimary
                            type="button"
                            disabled={
                                !selectedSessionId ||
                                absenceReason.trim().length < 5 ||
                                absenceMutation.isPending
                            }
                            onClick={() => absenceMutation.mutate()}
                        >
                            {absenceMutation.isPending
                                ? 'Đang gửi...'
                                : 'Gửi đơn'}
                        </ButtonPrimary>
                    </div>
                </div>
            </Modal>

            {/* Session Feedback Modal */}
            <Modal
                isOpen={isFeedbackOpen}
                onClose={() => setIsFeedbackOpen(false)}
                hideHeader
                size="sm"
            >
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        textAlign: 'left',
                    }}
                >
                    <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                        Đánh giá buổi học
                    </h3>
                    {completedSessions.length === 0 ? (
                        <p style={{ fontSize: 13.5, color: '#64748b' }}>
                            Chưa có buổi học đã hoàn thành để đánh giá.
                        </p>
                    ) : (
                        <>
                            <label style={{ fontSize: 13, fontWeight: 600 }}>
                                Chọn buổi học đã hoàn thành
                                <select
                                    value={feedbackSessionId}
                                    onChange={(e) =>
                                        setFeedbackSessionId(e.target.value)
                                    }
                                    style={{
                                        width: '100%',
                                        marginTop: 6,
                                        padding: '8px 10px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                    }}
                                >
                                    {completedSessions.map((ses) => (
                                        <option key={ses.id} value={ses.id}>
                                            {ses.session_date}{' '}
                                            {ses.topic ? `· ${ses.topic}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <div>
                                <div
                                    style={{
                                        fontSize: 13,
                                        fontWeight: 600,
                                        marginBottom: 6,
                                    }}
                                >
                                    Mức độ hài lòng ({rating}/5)
                                </div>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            aria-label={`Đánh giá ${star} sao`}
                                            onClick={() => setRating(star)}
                                            style={{
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer',
                                                padding: 2,
                                            }}
                                        >
                                            <StarIcon filled={star <= rating} />
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <label style={{ fontSize: 13, fontWeight: 600 }}>
                                Nhận xét (tuỳ chọn)
                                <textarea
                                    rows={3}
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder="Chia sẻ cảm nhận của bạn về bài giảng..."
                                    style={{
                                        width: '100%',
                                        marginTop: 6,
                                        padding: '8px 10px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                    }}
                                />
                            </label>
                        </>
                    )}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: 8,
                            marginTop: 6,
                        }}
                    >
                        <ButtonGhost
                            type="button"
                            onClick={() => setIsFeedbackOpen(false)}
                        >
                            Hủy
                        </ButtonGhost>
                        <ButtonPrimary
                            type="button"
                            disabled={
                                !feedbackSessionId || feedbackMutation.isPending
                            }
                            onClick={() => feedbackMutation.mutate()}
                        >
                            {feedbackMutation.isPending
                                ? 'Đang gửi...'
                                : 'Gửi đánh giá'}
                        </ButtonPrimary>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
