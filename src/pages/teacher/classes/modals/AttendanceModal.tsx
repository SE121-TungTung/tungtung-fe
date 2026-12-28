import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    getSessionAttendance,
    markAttendance,
    updateAttendanceNotes,
    adminOverrideAttendance,
    type AttendanceStatus,
} from '@/lib/attendance'
import { useSession } from '@/stores/session.store'
import { type ClassMember } from '@/components/common/card/MemberCard'
import { UserAvatar } from '@/components/common/avatar'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'

interface AttendanceModalProps {
    sessionId: string
    sessionStatus?: string
    students: ClassMember[]
    onClose: () => void
}

export function AttendanceModal({
    sessionId,
    sessionStatus,
    students,
    onClose,
}: AttendanceModalProps) {
    const { alert } = useDialog()
    const queryClient = useQueryClient()
    const currentUser = useSession((st) => st.user)
    const isAdmin =
        currentUser?.role === 'center_admin' ||
        currentUser?.role === 'system_admin'
    const [overrideStudentId, setOverrideStudentId] = useState('')
    const [overrideStatus, setOverrideStatus] =
        useState<AttendanceStatus>('present')
    const [overrideReason, setOverrideReason] = useState('')

    const normalizedStatus = (sessionStatus || '').toLowerCase()
    const isNotesOnly = Boolean(
        normalizedStatus &&
        normalizedStatus !== 'scheduled' &&
        normalizedStatus !== 'in_progress'
    )

    const { data: attendanceRecords, isLoading } = useQuery({
        queryKey: ['session-attendance', sessionId],
        queryFn: () => getSessionAttendance(sessionId),
        enabled: !!sessionId,
    })

    const effectiveStudents = useMemo<ClassMember[]>(() => {
        const baseList = students || []
        const byId = new Map<string, ClassMember>()
        baseList.forEach((st) => {
            if (st.id) byId.set(st.id, st)
        })
        ;(attendanceRecords || []).forEach((rec) => {
            if (!rec.student_id) return
            const existing = byId.get(rec.student_id)
            if (existing) {
                if (!existing.avatarUrl && rec.avatar_url) {
                    byId.set(rec.student_id, {
                        ...existing,
                        avatarUrl: rec.avatar_url,
                    })
                }
                return
            }
            byId.set(rec.student_id, {
                id: rec.student_id,
                firstName: rec.student_name || 'Học viên',
                lastName: '',
                email: rec.student_code || '',
                avatarUrl: rec.avatar_url ?? undefined,
                role: 'student',
                isOnline: false,
            })
        })
        return Array.from(byId.values())
    }, [students, attendanceRecords])

    const [records, setRecords] = useState<
        Record<string, { status: AttendanceStatus; notes: string }>
    >({})
    const [markCompleted, setMarkCompleted] = useState(false)

    useEffect(() => {
        const initialRecords: Record<
            string,
            { status: AttendanceStatus; notes: string }
        > = {}
        effectiveStudents.forEach((student) => {
            const matchedRecord = attendanceRecords?.find(
                (r) => r.student_id === student.id
            )
            initialRecords[student.id] = {
                status: matchedRecord
                    ? (matchedRecord.status as AttendanceStatus)
                    : 'present',
                notes: matchedRecord?.notes ?? matchedRecord?.remarks ?? '',
            }
        })
        setRecords(initialRecords)
    }, [attendanceRecords, effectiveStudents])

    const submitMutation = useMutation({
        mutationFn: (
            items: {
                student_id: string
                status: AttendanceStatus
                notes: string
            }[]
        ) =>
            isNotesOnly
                ? updateAttendanceNotes(
                      sessionId,
                      items.map(({ student_id, notes }) => ({
                          student_id,
                          notes: notes ?? '',
                      }))
                  )
                : markAttendance(sessionId, items, markCompleted),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['my-classes'] })
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            queryClient.invalidateQueries({
                queryKey: ['session-attendance', sessionId],
            })
            alert(
                res.message ||
                    (isNotesOnly
                        ? 'Cập nhật ghi chú thành công!'
                        : 'Lưu điểm danh thành công!'),
                'Thành công'
            )
            onClose()
        },
        onError: (err: any) => {
            alert(
                err?.message ||
                    (isNotesOnly
                        ? 'Có lỗi xảy ra khi cập nhật ghi chú.'
                        : 'Có lỗi xảy ra khi lưu điểm danh.'),
                'Thất bại'
            )
        },
    })

    const handleStatusChange = (
        studentId: string,
        status: AttendanceStatus
    ) => {
        if (isNotesOnly) return
        setRecords((prev) => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                status,
            },
        }))
    }

    const handleNotesChange = (studentId: string, notes: string) => {
        setRecords((prev) => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                notes,
            },
        }))
    }

    const overrideMutation = useMutation({
        mutationFn: () =>
            adminOverrideAttendance(sessionId, {
                student_id: overrideStudentId,
                status: overrideStatus,
                reason: overrideReason.trim(),
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['session-attendance', sessionId],
            })
            setOverrideStudentId('')
            setOverrideReason('')
            alert('Đã điều chỉnh điểm danh và ghi nhật ký audit.', 'Thành công')
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể điều chỉnh điểm danh.', 'Thất bại')
        },
    })

    const handleSave = () => {
        const payload = Object.entries(records).map(([studentId, data]) => ({
            student_id: studentId,
            status: data.status,
            notes: data.notes,
        }))
        submitMutation.mutate(payload)
    }

    if (isLoading) {
        return (
            <div style={{ padding: '40px', textAlign: 'center' }}>
                <div className="spinner"></div>
                <p style={{ marginTop: '12px' }}>
                    Đang tải danh sách điểm danh...
                </p>
            </div>
        )
    }

    return (
        <div style={{ textAlign: 'left' }}>
            <h2
                style={{
                    fontSize: '19px',
                    fontWeight: 700,
                    margin: isNotesOnly ? '0 0 12px' : '0 0 18px',
                    color: 'var(--color-text-primary, #0f172a)',
                }}
            >
                {isNotesOnly
                    ? 'Xem điểm danh & Cập nhật ghi chú'
                    : 'Chi tiết điểm danh buổi học'}
            </h2>

            {isNotesOnly && (
                <div
                    role="note"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '16px',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        fontSize: '13px',
                        lineHeight: 1.45,
                        color: 'var(--color-brand-primary, #175676)',
                        background: 'rgba(36, 132, 181, 0.08)',
                        border: '1px solid rgba(36, 132, 181, 0.22)',
                    }}
                >
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        style={{ flexShrink: 0 }}
                    >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                    <span>
                        Buổi học đã kết thúc — trạng thái điểm danh đã khóa, bạn
                        chỉ có thể cập nhật ghi chú.
                    </span>
                </div>
            )}

            <div
                style={{
                    maxHeight: '400px',
                    overflowY: 'auto',
                    marginBottom: '20px',
                    paddingRight: '8px',
                }}
            >
                {effectiveStudents.length === 0 ? (
                    <div
                        style={{
                            padding: '28px 16px',
                            textAlign: 'center',
                            color: 'var(--color-text-secondary, #64748b)',
                            fontSize: '14px',
                        }}
                    >
                        Lớp học chưa có học viên đang theo học.
                    </div>
                ) : (
                    effectiveStudents.map((student) => {
                        const rec = records[student.id] || {
                            status: 'present',
                            notes: '',
                        }
                        return (
                            <div
                                key={student.id}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px',
                                    padding: '14px 12px',
                                    borderBottom: '1px solid #f1f5f9',
                                    backgroundColor: 'transparent',
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        flexWrap: 'wrap',
                                        gap: '12px',
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                        }}
                                    >
                                        <UserAvatar
                                            userId={student.id}
                                            src={student.avatarUrl}
                                            name={`${student.firstName || ''} ${student.lastName || ''}`.trim()}
                                            size={40}
                                        />
                                        <div>
                                            <div
                                                style={{
                                                    fontWeight: 600,
                                                    color: 'var(--color-text-primary, #1e293b)',
                                                }}
                                            >
                                                {student.lastName}{' '}
                                                {student.firstName}
                                            </div>
                                            <div
                                                style={{
                                                    fontSize: '12px',
                                                    color: 'var(--color-text-secondary, #64748b)',
                                                }}
                                            >
                                                {student.email}
                                            </div>
                                        </div>
                                    </div>

                                    <div
                                        style={{ display: 'flex', gap: '6px' }}
                                    >
                                        {(
                                            [
                                                'present',
                                                'late',
                                                'absent',
                                                'excused',
                                            ] as AttendanceStatus[]
                                        ).map((status) => {
                                            const isSelected =
                                                rec.status === status
                                            let label = 'Có mặt'
                                            let activeBg = '#d1fae5'
                                            let activeColor = '#065f46'
                                            if (status === 'late') {
                                                label = 'Muộn'
                                                activeBg = '#fef3c7'
                                                activeColor = '#92400e'
                                            } else if (status === 'absent') {
                                                label = 'Vắng'
                                                activeBg = '#fee2e2'
                                                activeColor = '#991b1b'
                                            } else if (status === 'excused') {
                                                label = 'Phép'
                                                activeBg = '#dbeafe'
                                                activeColor = '#1e40af'
                                            }

                                            return (
                                                <button
                                                    key={status}
                                                    type="button"
                                                    disabled={isNotesOnly}
                                                    onClick={() =>
                                                        handleStatusChange(
                                                            student.id,
                                                            status
                                                        )
                                                    }
                                                    style={{
                                                        padding: '6px 12px',
                                                        borderRadius: '6px',
                                                        border: isSelected
                                                            ? 'none'
                                                            : '1px solid #cbd5e1',
                                                        backgroundColor:
                                                            isSelected
                                                                ? activeBg
                                                                : '#fff',
                                                        color: isSelected
                                                            ? activeColor
                                                            : '#64748b',
                                                        fontSize: '12px',
                                                        fontWeight: 600,
                                                        opacity: isNotesOnly
                                                            ? isSelected
                                                                ? 1
                                                                : 0.45
                                                            : 1,
                                                        cursor: isNotesOnly
                                                            ? 'not-allowed'
                                                            : 'pointer',
                                                        transition: 'all 0.2s',
                                                    }}
                                                >
                                                    {label}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontSize: '12px',
                                            color: 'var(--color-text-secondary, #64748b)',
                                            minWidth: '60px',
                                        }}
                                    >
                                        Ghi chú:
                                    </span>
                                    <input
                                        type="text"
                                        placeholder="Lý do vắng, đi muộn..."
                                        value={rec.notes}
                                        onChange={(e) =>
                                            handleNotesChange(
                                                student.id,
                                                e.target.value
                                            )
                                        }
                                        style={{
                                            flex: 1,
                                            padding: '7px 12px',
                                            borderRadius: '8px',
                                            border: '1px solid #cbd5e1',
                                            fontSize: '13px',
                                            outline: 'none',
                                        }}
                                    />
                                </div>
                            </div>
                        )
                    })
                )}
            </div>

            {!isNotesOnly && (
                <label
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '13px',
                        color: 'var(--color-text-primary, #1e293b)',
                        marginBottom: '12px',
                        cursor: 'pointer',
                    }}
                >
                    <input
                        type="checkbox"
                        checked={markCompleted}
                        onChange={(e) => setMarkCompleted(e.target.checked)}
                    />
                    <span>
                        Đánh dấu hoàn thành buổi học sau khi lưu điểm danh (ghi
                        nhận giờ dạy KPI)
                    </span>
                </label>
            )}

            {isNotesOnly && isAdmin && effectiveStudents.length > 0 && (
                <div
                    style={{
                        marginBottom: '14px',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        background: '#fff7ed',
                        border: '1px solid #fed7aa',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                    }}
                >
                    <div
                        style={{
                            fontSize: '12.5px',
                            fontWeight: 700,
                            color: '#9a3412',
                        }}
                    >
                        Admin điều chỉnh điểm danh sau buổi học (ghi audit log)
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            gap: '8px',
                            flexWrap: 'wrap',
                        }}
                    >
                        <select
                            value={overrideStudentId}
                            onChange={(e) =>
                                setOverrideStudentId(e.target.value)
                            }
                            style={{
                                flex: 1,
                                minWidth: 140,
                                padding: '6px 8px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                fontSize: 13,
                            }}
                        >
                            <option value="">Chọn học viên</option>
                            {effectiveStudents.map((st) => (
                                <option key={st.id} value={st.id}>
                                    {`${st.lastName} ${st.firstName}`.trim()}
                                </option>
                            ))}
                        </select>
                        <select
                            value={overrideStatus}
                            onChange={(e) =>
                                setOverrideStatus(
                                    e.target.value as AttendanceStatus
                                )
                            }
                            style={{
                                padding: '6px 8px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                fontSize: 13,
                            }}
                        >
                            <option value="present">Có mặt</option>
                            <option value="late">Đi trễ</option>
                            <option value="absent">Vắng</option>
                            <option value="excused">Có phép</option>
                        </select>
                    </div>
                    <input
                        type="text"
                        placeholder="Lý do điều chỉnh bắt buộc (tối thiểu 5 ký tự)..."
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        style={{
                            padding: '6px 10px',
                            borderRadius: 6,
                            border: '1px solid #cbd5e1',
                            fontSize: 13,
                        }}
                    />
                    <div
                        style={{ display: 'flex', justifyContent: 'flex-end' }}
                    >
                        <ButtonPrimary
                            type="button"
                            size="sm"
                            disabled={
                                !overrideStudentId ||
                                overrideReason.trim().length < 5 ||
                                overrideMutation.isPending
                            }
                            onClick={() => overrideMutation.mutate()}
                        >
                            {overrideMutation.isPending
                                ? 'Đang cập nhật...'
                                : 'Ghi đè có audit'}
                        </ButtonPrimary>
                    </div>
                </div>
            )}

            <div
                style={{
                    display: 'flex',
                    gap: '10px',
                    justifyContent: 'flex-end',
                    paddingTop: '12px',
                    borderTop: '1px solid rgba(23, 86, 118, 0.1)',
                }}
            >
                <ButtonGhost type="button" size="md" onClick={onClose}>
                    Hủy
                </ButtonGhost>
                <ButtonPrimary
                    type="button"
                    size="md"
                    variant="solid"
                    onClick={handleSave}
                    loading={submitMutation.isPending}
                    loadingText="Đang lưu..."
                >
                    {isNotesOnly ? 'Lưu ghi chú' : 'Lưu điểm danh'}
                </ButtonPrimary>
            </div>
        </div>
    )
}

export default AttendanceModal
