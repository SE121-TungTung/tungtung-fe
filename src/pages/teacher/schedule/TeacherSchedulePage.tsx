import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import TabMenu, { type TabItem } from '@/components/common/menu/TabMenu'
import TeacherUnavailabilityTab from '@/pages/admin/schedule/tabs/TeacherUnavailabilityTab'
import { scheduleApi } from '@/lib/schedule'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { startOfWeek, format, addWeeks, subWeeks } from 'date-fns'
import type { WeeklySession } from '@/types/schedule.types'
import { useSession } from '@/stores/session.store'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import {
    getSubstitutionRequests,
    acceptSubstitution,
    declineSubstitution,
    cancelSubstitution,
} from '@/lib/substitutions'
import {
    generateQrToken,
    startSession,
    completeSession,
    getAttendanceConfig,
    getAbsenceRequests,
    reviewAbsenceRequest,
    updateSessionJournal,
    createMakeupSession,
    getSessionFeedbackSummary,
    type QRTokenResult,
} from '@/lib/attendance'
import { type ClassMember } from '@/components/common/card/MemberCard'
import { Modal } from '@/components/core/Modal'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { SubstitutionRequestModal } from '@/pages/teacher/classes/modals/SubstitutionRequestModal'
import { QrCodeModal } from '@/pages/teacher/classes/modals/QrCodeModal'
import { AttendanceModal } from '@/pages/teacher/classes/modals/AttendanceModal'
import { listTeacherDirectory } from '@/lib/users'
import { useDialog } from '@/hooks/useDialog'

import ViewModeSelector, {
    type ViewMode,
} from '@/components/feature/schedule/ViewModeSelector'
import TimeGridView from '@/components/feature/schedule/views/TimeGridView'
import ScheduleListView from '@/components/feature/schedule/views/ScheduleListView'
import s from './TeacherSchedulePage.module.css'

const SCHEDULE_TABS: TabItem[] = [
    { label: 'Lịch dạy & Dạy thế', value: 'schedule' },
    { label: 'Đăng ký lịch bận', value: 'unavailability' },
]

interface QrModalData {
    id: string
    qr_token: string
    qr_expires_at: string
    qr_svg_data_uri?: string | null
    class_name?: string
    topic?: string | null
}

function parseLocalSessionDateTime(
    dateStr?: string,
    timeStr?: string
): Date | null {
    if (!dateStr || !timeStr) return null
    const [y, m, d] = dateStr.split('-').map(Number)
    const [hh, mm, ss = 0] = timeStr.split(':').map(Number)
    if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null
    return new Date(y, m - 1, d, hh, mm, ss)
}

function getSessionStatusBadge(status?: string): {
    label: string
    bg: string
    fg: string
} {
    switch ((status || 'scheduled').toLowerCase()) {
        case 'in_progress':
            return { label: 'Đang diễn ra', bg: '#dbeafe', fg: '#1e40af' }
        case 'completed':
            return { label: 'Đã hoàn thành', bg: '#dcfce7', fg: '#166534' }
        case 'cancelled':
            return { label: 'Đã hủy', bg: '#fee2e2', fg: '#991b1b' }
        default:
            return { label: 'Chưa bắt đầu', bg: '#f1f5f9', fg: '#475569' }
    }
}

export default function TeacherSchedulePage() {
    const { alert } = useDialog()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const user = useSession((st) => st.user)
    const [activeTab, setActiveTab] = useState('schedule')
    const [currentDate, setCurrentDate] = useState(new Date())
    const [viewMode, setViewMode] = useState<ViewMode>('time-grid')

    const [selectedSession, setSelectedSession] =
        useState<WeeklySession | null>(null)
    const [selectedSessionForSub, setSelectedSessionForSub] =
        useState<WeeklySession | null>(null)
    const [qrModalSession, setQrModalSession] = useState<QrModalData | null>(
        null
    )
    const [attendanceSession, setAttendanceSession] =
        useState<WeeklySession | null>(null)
    const [attendanceStudents, setAttendanceStudents] = useState<ClassMember[]>(
        []
    )
    const [journalSummary, setJournalSummary] = useState('')
    const [journalHomework, setJournalHomework] = useState('')
    const [makeupDate, setMakeupDate] = useState('')
    const [makeupStart, setMakeupStart] = useState('18:00')
    const [makeupEnd, setMakeupEnd] = useState('20:00')

    useEffect(() => {
        if (!selectedSession) return
        setJournalSummary(selectedSession.lesson_summary ?? '')
        setJournalHomework(selectedSession.homework_assigned ?? '')
    }, [selectedSession])

    const { data: sessionFeedbackSummary } = useQuery({
        queryKey: ['session-feedback-summary', selectedSession?.session_id],
        queryFn: () => getSessionFeedbackSummary(selectedSession!.session_id),
        enabled: Boolean(
            selectedSession?.session_id &&
            (selectedSession.status || '').toLowerCase() === 'completed'
        ),
    })

    const { data: attendanceConfig } = useQuery({
        queryKey: ['attendance-config'],
        queryFn: getAttendanceConfig,
        staleTime: 5 * 60 * 1000,
    })

    const earlyCheckinMin = attendanceConfig?.early_checkin_min ?? 15

    const { data: teachersData } = useQuery({
        queryKey: ['users', 'teachers', 'directory'],
        queryFn: () => listTeacherDirectory({ limit: 100 }),
        enabled: Boolean(selectedSessionForSub),
        staleTime: 5 * 60 * 1000,
    })

    const startWeek = startOfWeek(currentDate, { weekStartsOn: 1 })
    const endWeek = new Date(startWeek.getTime() + 6 * 24 * 60 * 60 * 1000)
    const startWeekStr = format(startWeek, 'yyyy-MM-dd')

    const scheduleCtx = useMemo(
        () => ({
            page_name: 'Lịch giảng dạy & dạy thế',
            entity_type: 'teacher_schedule',
            active_tab: activeTab,
            summary: selectedSession
                ? `Đang xem buổi học lớp ${selectedSession.class_name} (${selectedSession.session_date} ${selectedSession.start_time.slice(0, 5)}-${selectedSession.end_time.slice(0, 5)}).`
                : `Tuần bắt đầu ${startWeekStr}, chế độ hiển thị ${viewMode}, tab ${activeTab}.`,
            metrics: {
                'Tuần bắt đầu': startWeekStr,
                'Chế độ xem': viewMode,
                Tab: activeTab,
            },
        }),
        [activeTab, startWeekStr, viewMode, selectedSession]
    )
    useRegisterPageContext(scheduleCtx)

    const {
        data: weeklyData,
        isLoading: isScheduleLoading,
        error: scheduleError,
    } = useQuery({
        queryKey: [
            'teacher-schedule',
            user?.id,
            format(startWeek, 'yyyy-MM-dd'),
        ],
        queryFn: async () => {
            if (!user?.id) return { schedule: [] }
            return scheduleApi.getWeekly({
                start_date: format(startWeek, 'yyyy-MM-dd'),
                end_date: format(endWeek, 'yyyy-MM-dd'),
                user_id: user.id,
            })
        },
        enabled: !!user?.id,
    })

    const { data: subRequests } = useQuery({
        queryKey: ['substitutions', 'list'],
        queryFn: getSubstitutionRequests,
        enabled: Boolean(
            user?.id && (user.role === 'teacher' || user.role === 'ta')
        ),
    })

    const { data: pendingAbsenceRequests = [] } = useQuery({
        queryKey: ['absence-requests', 'pending'],
        queryFn: () => getAbsenceRequests({ status: 'pending' }),
        enabled: Boolean(
            user?.id && (user.role === 'teacher' || user.role === 'ta')
        ),
    })

    const reviewAbsenceMutation = useMutation({
        mutationFn: ({
            requestId,
            action,
        }: {
            requestId: string
            action: 'approve' | 'reject'
        }) => reviewAbsenceRequest(requestId, { action }),
        onSuccess: (_, vars) => {
            alert(
                vars.action === 'approve'
                    ? 'Đã duyệt đơn nghỉ phép (tự động ghi nhận EXCUSED).'
                    : 'Đã từ chối đơn nghỉ phép.',
                'Thành công'
            )
            queryClient.invalidateQueries({ queryKey: ['absence-requests'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể xử lý đơn xin nghỉ.', 'Thất bại')
        },
    })

    const journalMutation = useMutation({
        mutationFn: (sessionId: string) =>
            updateSessionJournal(sessionId, {
                lesson_summary: journalSummary,
                homework_assigned: journalHomework,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            alert('Đã lưu nhật ký buổi học.', 'Thành công')
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể lưu nhật ký buổi học.', 'Thất bại')
        },
    })

    const makeupMutation = useMutation({
        mutationFn: (sessionId: string) =>
            createMakeupSession(sessionId, {
                session_date: makeupDate,
                start_time: `${makeupStart}:00`,
                end_time: `${makeupEnd}:00`,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            setMakeupDate('')
            setSelectedSession(null)
            alert('Đã tạo buổi học bù thành công.', 'Thành công')
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể tạo buổi học bù.', 'Thất bại')
        },
    })

    const incomingRequests = useMemo(() => {
        if (!subRequests || !user?.id) return []
        return subRequests.filter((req) => {
            const isTargetedToMe =
                req.target_substitute_id === user.id &&
                (req.status === 'PENDING' || req.status === 'ADMIN_ASSIGNED')
            const isOpenRequest =
                req.target_substitute_id === null &&
                req.status === 'PENDING' &&
                req.requesting_teacher_id !== user.id
            return isTargetedToMe || isOpenRequest
        })
    }, [subRequests, user?.id])

    const myActiveSentRequests = useMemo(() => {
        if (!subRequests || !user?.id) return []
        return subRequests.filter(
            (req) =>
                req.requesting_teacher_id === user.id &&
                (req.status === 'PENDING' ||
                    req.status === 'ACCEPTED' ||
                    req.status === 'ADMIN_ASSIGNED')
        )
    }, [subRequests, user?.id])

    const acceptMutation = useMutation({
        mutationFn: (requestId: string) => acceptSubstitution(requestId),
        onSuccess: () => {
            alert('Đã xác nhận nhận dạy thế thành công!', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Có lỗi xảy ra khi xác nhận nhận lớp.')
        },
    })

    const declineMutation = useMutation({
        mutationFn: (requestId: string) => declineSubstitution(requestId),
        onSuccess: () => {
            alert('Đã từ chối dạy thế thành công!', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Có lỗi xảy ra khi từ chối nhận lớp.')
        },
    })

    const cancelMutation = useMutation({
        mutationFn: (requestId: string) => cancelSubstitution(requestId),
        onSuccess: () => {
            alert('Đã hủy yêu cầu dạy thế.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể hủy yêu cầu dạy thế.')
        },
    })

    const qrMutation = useMutation({
        mutationFn: (sessionId: string) => generateQrToken(sessionId),
        onSuccess: (res: QRTokenResult) => {
            if (!selectedSession) return
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            setQrModalSession({
                id: res.session_id,
                qr_token: res.qr_token,
                qr_expires_at: res.expires_at,
                qr_svg_data_uri: res.qr_svg_data_uri ?? null,
                class_name: selectedSession.class_name,
                topic: selectedSession.topic,
            })
            setSelectedSession(null)
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể tạo mã QR cho buổi học này.')
        },
    })

    const startMutation = useMutation({
        mutationFn: (sessionId: string) => startSession(sessionId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            setSelectedSession((prev) =>
                prev ? { ...prev, status: 'in_progress' } : prev
            )
            alert('Đã bắt đầu buổi học!', 'Thành công')
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể bắt đầu buổi học.')
        },
    })

    const completeMutation = useMutation({
        mutationFn: (sessionId: string) => completeSession(sessionId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            setSelectedSession((prev) =>
                prev ? { ...prev, status: 'completed' } : prev
            )
            alert(
                'Đã hoàn thành buổi học. Giờ dạy đã sẵn sàng tính KPI!',
                'Thành công'
            )
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể hoàn thành buổi học.')
        },
    })

    const handleOpenAttendance = (session: WeeklySession) => {
        setAttendanceStudents([])
        setAttendanceSession(session)
        setSelectedSession(null)
    }

    const sessions = useMemo(() => {
        return weeklyData?.schedule || []
    }, [weeklyData])

    const handlePrevWeek = () => setCurrentDate(subWeeks(currentDate, 1))
    const handleNextWeek = () => setCurrentDate(addWeeks(currentDate, 1))
    const handleToday = () => setCurrentDate(new Date())

    const handleSessionClick = (session: WeeklySession) => {
        setSelectedSession(session)
    }

    const renderScheduleView = () => {
        if (isScheduleLoading) {
            return (
                <div
                    style={{
                        padding: 40,
                        textAlign: 'center',
                        color: '#64748b',
                    }}
                >
                    Đang tải thời khóa biểu...
                </div>
            )
        }

        if (scheduleError) {
            return (
                <div
                    style={{
                        padding: 20,
                        textAlign: 'center',
                        color: '#991b1b',
                        background: '#fef2f2',
                        borderRadius: '12px',
                        border: '1px solid #fecaca',
                    }}
                >
                    Lỗi tải lịch dạy: {(scheduleError as Error).message}
                </div>
            )
        }

        if (sessions.length === 0) {
            return (
                <div
                    style={{
                        padding: '56px 24px',
                        textAlign: 'center',
                        background: '#f8fafc',
                        borderRadius: '16px',
                        border: '2px dashed #cbd5e1',
                    }}
                >
                    <svg
                        width="40"
                        height="40"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#64748b"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ marginBottom: '12px' }}
                        aria-hidden="true"
                    >
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <div
                        style={{
                            fontSize: '17px',
                            fontWeight: 600,
                            color: '#1e293b',
                            marginBottom: '6px',
                        }}
                    >
                        Không có lịch dạy trong tuần này
                    </div>
                    <p
                        style={{
                            color: '#64748b',
                            fontSize: '14px',
                            margin: 0,
                        }}
                    >
                        Hãy chọn tuần khác hoặc liên hệ admin nếu có thắc mắc.
                    </p>
                </div>
            )
        }

        if (viewMode === 'list') {
            return (
                <ScheduleListView
                    sessions={sessions}
                    onSessionClick={handleSessionClick}
                />
            )
        }

        return (
            <TimeGridView
                startDate={startWeek}
                sessions={sessions}
                onSessionClick={handleSessionClick}
            />
        )
    }

    const selectedStatusBadge = selectedSession
        ? getSessionStatusBadge(selectedSession.status)
        : null
    const isSelectedEnded =
        selectedSession?.status === 'completed' ||
        selectedSession?.status === 'cancelled'
    const selectedSessionStart = selectedSession
        ? parseLocalSessionDateTime(
              selectedSession.session_date,
              selectedSession.start_time
          )
        : null
    const selectedEarliestOpen = selectedSessionStart
        ? new Date(selectedSessionStart.getTime() - earlyCheckinMin * 60_000)
        : null
    const nowMs = Date.now()
    const isTooEarlyToOpen = Boolean(
        !isSelectedEnded &&
        selectedEarliestOpen &&
        nowMs < selectedEarliestOpen.getTime()
    )
    const isBeforeStartTime = Boolean(
        !isSelectedEnded &&
        selectedSessionStart &&
        nowMs < selectedSessionStart.getTime()
    )
    const earliestOpenLabel = selectedEarliestOpen
        ? format(selectedEarliestOpen, 'HH:mm dd/MM')
        : ''
    const tooEarlyTooltip = `Chưa đến giờ mở lớp. Mở được trước giờ học ${earlyCheckinMin} phút (từ ${earliestOpenLabel}).`
    const notStartedTooltip = selectedSessionStart
        ? `Buổi học chưa bắt đầu (lúc ${format(selectedSessionStart, 'HH:mm dd/MM')}), chưa thể đánh dấu hoàn thành.`
        : 'Buổi học chưa bắt đầu.'

    return (
        <div
            className={s.pageWrapperWithoutHeader}
            style={{ padding: '24px 16px' }}
        >
            <div className={s.mainContent} style={{ gap: '24px' }}>
                <div
                    style={{
                        textAlign: 'center',
                        width: '100%',
                        marginBottom: '4px',
                    }}
                >
                    <h1
                        className={s.pageTitle}
                        style={{
                            fontSize: '28px',
                            fontWeight: 700,
                            color: '#1e293b',
                            margin: '0 0 4px 0',
                        }}
                    >
                        Lịch dạy của tôi
                    </h1>
                    <p
                        style={{
                            color: '#64748b',
                            fontSize: '14px',
                            margin: 0,
                        }}
                    >
                        Xem thời khóa biểu, bật điểm danh QR, hoàn thành buổi
                        học, dạy thế và đăng ký lịch bận
                    </p>
                </div>

                <div style={{ width: '100%' }}>
                    <TabMenu
                        items={SCHEDULE_TABS}
                        value={activeTab}
                        onChange={setActiveTab}
                        variant="flat"
                    />
                </div>

                {activeTab === 'unavailability' ? (
                    <TeacherUnavailabilityTab selfMode />
                ) : (
                    <>
                        {/* Incoming & Open Substitution Requests */}
                        {incomingRequests.length > 0 && (
                            <div
                                style={{
                                    width: '100%',
                                    background: 'rgba(23, 86, 118, 0.06)',
                                    borderRadius: '16px',
                                    padding: '20px 24px',
                                    border: '1px solid rgba(23, 86, 118, 0.2)',
                                }}
                            >
                                <h2
                                    style={{
                                        fontSize: '16px',
                                        fontWeight: 600,
                                        color: '#175676',
                                        margin: '0 0 14px 0',
                                    }}
                                >
                                    Yêu cầu dạy thế đang chờ xác nhận (
                                    {incomingRequests.length})
                                </h2>

                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '12px',
                                    }}
                                >
                                    {incomingRequests.map((req) => {
                                        const reqDate = req.class_session
                                            ?.session_date
                                            ? new Date(
                                                  req.class_session.session_date
                                              ).toLocaleDateString('vi-VN')
                                            : ''
                                        const isOpen =
                                            req.target_substitute_id === null
                                        return (
                                            <div
                                                key={req.id}
                                                style={{
                                                    background: '#fff',
                                                    borderRadius: '12px',
                                                    padding: '16px',
                                                    border: '1px solid #e2e8f0',
                                                    display: 'flex',
                                                    justifyContent:
                                                        'space-between',
                                                    alignItems: 'center',
                                                    flexWrap: 'wrap',
                                                    gap: '12px',
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        textAlign: 'left',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            display: 'flex',
                                                            alignItems:
                                                                'center',
                                                            gap: '8px',
                                                            marginBottom: '6px',
                                                        }}
                                                    >
                                                        <span
                                                            style={{
                                                                fontSize:
                                                                    '11.5px',
                                                                fontWeight: 600,
                                                                padding:
                                                                    '2px 8px',
                                                                borderRadius:
                                                                    '999px',
                                                                backgroundColor:
                                                                    isOpen
                                                                        ? '#dbeafe'
                                                                        : '#fef3c7',
                                                                color: isOpen
                                                                    ? '#1e40af'
                                                                    : '#92400e',
                                                            }}
                                                        >
                                                            {isOpen
                                                                ? 'Yêu cầu mở'
                                                                : req.status ===
                                                                    'ADMIN_ASSIGNED'
                                                                  ? 'Admin chỉ định'
                                                                  : `Từ ${req.requesting_teacher_name || 'Đồng nghiệp'}`}
                                                        </span>
                                                    </div>
                                                    <h4
                                                        style={{
                                                            fontSize: '15px',
                                                            fontWeight: 600,
                                                            color: '#1e293b',
                                                            margin: '0 0 4px 0',
                                                        }}
                                                    >
                                                        Lớp:{' '}
                                                        {req.class_session
                                                            ?.class_name ||
                                                            'Đang cập nhật'}
                                                    </h4>
                                                    <div
                                                        style={{
                                                            fontSize: '13px',
                                                            color: '#64748b',
                                                            display: 'flex',
                                                            gap: '12px',
                                                            flexWrap: 'wrap',
                                                        }}
                                                    >
                                                        <span>
                                                            Ngày: {reqDate}
                                                        </span>
                                                        <span>
                                                            Giờ:{' '}
                                                            {req.class_session?.start_time?.slice(
                                                                0,
                                                                5
                                                            )}{' '}
                                                            -{' '}
                                                            {req.class_session?.end_time?.slice(
                                                                0,
                                                                5
                                                            )}
                                                        </span>
                                                    </div>
                                                    {req.reason && (
                                                        <div
                                                            style={{
                                                                marginTop:
                                                                    '6px',
                                                                fontSize:
                                                                    '13px',
                                                                color: '#475569',
                                                            }}
                                                        >
                                                            Lý do: {req.reason}
                                                        </div>
                                                    )}
                                                </div>

                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        gap: '8px',
                                                    }}
                                                >
                                                    {!isOpen && (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                declineMutation.isPending ||
                                                                acceptMutation.isPending
                                                            }
                                                            onClick={() =>
                                                                declineMutation.mutate(
                                                                    req.id
                                                                )
                                                            }
                                                            style={{
                                                                padding:
                                                                    '8px 14px',
                                                                borderRadius:
                                                                    '8px',
                                                                border: '1px solid #cbd5e1',
                                                                backgroundColor:
                                                                    '#fff',
                                                                color: '#475569',
                                                                fontSize:
                                                                    '13px',
                                                                fontWeight: 600,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            Từ chối
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            declineMutation.isPending ||
                                                            acceptMutation.isPending
                                                        }
                                                        onClick={() =>
                                                            acceptMutation.mutate(
                                                                req.id
                                                            )
                                                        }
                                                        style={{
                                                            padding: '8px 14px',
                                                            borderRadius: '8px',
                                                            border: 'none',
                                                            backgroundColor:
                                                                '#175676',
                                                            color: '#fff',
                                                            fontSize: '13px',
                                                            fontWeight: 600,
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        {req.status ===
                                                        'ADMIN_ASSIGNED'
                                                            ? 'Xác nhận nhận lớp'
                                                            : 'Nhận dạy thế'}
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Pending student absence requests */}
                        {pendingAbsenceRequests.length > 0 && (
                            <div
                                style={{
                                    width: '100%',
                                    background: '#f0fdfa',
                                    borderRadius: '14px',
                                    padding: '16px 20px',
                                    border: '1px solid #99f6e4',
                                    textAlign: 'left',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '14px',
                                        fontWeight: 600,
                                        color: '#115e59',
                                        marginBottom: '10px',
                                    }}
                                >
                                    Đơn xin nghỉ phép học viên chờ duyệt (
                                    {pendingAbsenceRequests.length})
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '8px',
                                    }}
                                >
                                    {pendingAbsenceRequests.map((req) => (
                                        <div
                                            key={req.id}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: '12px',
                                                flexWrap: 'wrap',
                                                background: '#fff',
                                                padding: '10px 14px',
                                                borderRadius: '10px',
                                                border: '1px solid #ccfbf1',
                                                fontSize: '13px',
                                            }}
                                        >
                                            <div>
                                                <strong>
                                                    {req.student_name ||
                                                        'Học viên'}
                                                </strong>{' '}
                                                · {req.class_name} ·{' '}
                                                {req.session_date} —{' '}
                                                {req.reason}
                                            </div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: '8px',
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    disabled={
                                                        reviewAbsenceMutation.isPending
                                                    }
                                                    onClick={() =>
                                                        reviewAbsenceMutation.mutate(
                                                            {
                                                                requestId:
                                                                    req.id,
                                                                action: 'reject',
                                                            }
                                                        )
                                                    }
                                                    style={{
                                                        padding: '6px 12px',
                                                        borderRadius: '8px',
                                                        border: '1px solid #cbd5e1',
                                                        background: '#fff',
                                                        color: '#475569',
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    Từ chối
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={
                                                        reviewAbsenceMutation.isPending
                                                    }
                                                    onClick={() =>
                                                        reviewAbsenceMutation.mutate(
                                                            {
                                                                requestId:
                                                                    req.id,
                                                                action: 'approve',
                                                            }
                                                        )
                                                    }
                                                    style={{
                                                        padding: '6px 12px',
                                                        borderRadius: '8px',
                                                        border: 'none',
                                                        background: '#0f766e',
                                                        color: '#fff',
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    Duyệt (EXCUSED)
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* My active sent substitution requests */}
                        {myActiveSentRequests.length > 0 && (
                            <div
                                style={{
                                    width: '100%',
                                    background: '#f8fafc',
                                    borderRadius: '14px',
                                    padding: '16px 20px',
                                    border: '1px solid #e2e8f0',
                                    textAlign: 'left',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '14px',
                                        fontWeight: 600,
                                        color: '#1e293b',
                                        marginBottom: '10px',
                                    }}
                                >
                                    Yêu cầu dạy thế tôi đã gửi (
                                    {myActiveSentRequests.length})
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '8px',
                                    }}
                                >
                                    {myActiveSentRequests.map((req) => (
                                        <div
                                            key={req.id}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: '12px',
                                                flexWrap: 'wrap',
                                                background: '#fff',
                                                padding: '10px 14px',
                                                borderRadius: '10px',
                                                border: '1px solid #e2e8f0',
                                                fontSize: '13px',
                                            }}
                                        >
                                            <div>
                                                <strong>
                                                    {req.class_session
                                                        ?.class_name || 'Lớp'}
                                                </strong>{' '}
                                                ·{' '}
                                                {
                                                    req.class_session
                                                        ?.session_date
                                                }{' '}
                                                (
                                                {req.class_session?.start_time?.slice(
                                                    0,
                                                    5
                                                )}
                                                –
                                                {req.class_session?.end_time?.slice(
                                                    0,
                                                    5
                                                )}
                                                ) ·{' '}
                                                <span
                                                    style={{
                                                        color: '#175676',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {req.status === 'ACCEPTED'
                                                        ? 'Chờ Admin duyệt'
                                                        : req.status ===
                                                            'ADMIN_ASSIGNED'
                                                          ? 'Chờ GV thay xác nhận'
                                                          : 'Đang chờ'}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={
                                                    cancelMutation.isPending
                                                }
                                                onClick={() =>
                                                    cancelMutation.mutate(
                                                        req.id
                                                    )
                                                }
                                                style={{
                                                    padding: '6px 12px',
                                                    borderRadius: '8px',
                                                    border: '1px solid #fecaca',
                                                    background: '#fef2f2',
                                                    color: '#991b1b',
                                                    fontSize: '12px',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                Hủy yêu cầu
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Control bar */}
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                width: '100%',
                                backgroundColor: '#fff',
                                padding: '16px 20px',
                                borderRadius: '16px',
                                border: '1px solid #e2e8f0',
                                flexWrap: 'wrap',
                                gap: '16px',
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    gap: '8px',
                                    alignItems: 'center',
                                }}
                            >
                                <ButtonPrimary
                                    size="sm"
                                    variant="outline"
                                    onClick={handlePrevWeek}
                                    disabled={isScheduleLoading}
                                >
                                    ←
                                </ButtonPrimary>
                                <div
                                    className={s.dateDisplay}
                                    style={{
                                        minWidth: '180px',
                                        fontWeight: 700,
                                    }}
                                >
                                    {format(startWeek, 'dd/MM')} -{' '}
                                    {format(endWeek, 'dd/MM/yyyy')}
                                </div>
                                <ButtonPrimary
                                    size="sm"
                                    variant="outline"
                                    onClick={handleNextWeek}
                                    disabled={isScheduleLoading}
                                >
                                    →
                                </ButtonPrimary>
                                <ButtonPrimary
                                    size="sm"
                                    variant="subtle"
                                    onClick={handleToday}
                                    disabled={isScheduleLoading}
                                >
                                    Hôm nay
                                </ButtonPrimary>
                            </div>

                            <ViewModeSelector
                                currentMode={viewMode}
                                onModeChange={(m) => setViewMode(m)}
                            />
                        </div>

                        <div
                            style={{
                                width: '100%',
                                background: '#fff',
                                padding: '24px',
                                borderRadius: '16px',
                                border: '1px solid #e2e8f0',
                            }}
                        >
                            {renderScheduleView()}
                        </div>
                    </>
                )}
            </div>

            {/* Session Action Modal */}
            <Modal
                isOpen={!!selectedSession}
                onClose={() => setSelectedSession(null)}
                hideHeader
                size="sm"
            >
                {selectedSession && selectedStatusBadge && (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '16px',
                            textAlign: 'left',
                            padding: '4px',
                        }}
                    >
                        <div>
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '8px',
                                    marginBottom: '6px',
                                }}
                            >
                                <h2
                                    style={{
                                        margin: 0,
                                        fontSize: '18px',
                                        fontWeight: 700,
                                        color: '#1e293b',
                                    }}
                                >
                                    {selectedSession.class_name}
                                </h2>
                                <span
                                    style={{
                                        fontSize: '11.5px',
                                        fontWeight: 600,
                                        padding: '3px 10px',
                                        borderRadius: '999px',
                                        background: selectedStatusBadge.bg,
                                        color: selectedStatusBadge.fg,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {selectedStatusBadge.label}
                                </span>
                            </div>
                            <div
                                style={{
                                    fontSize: '13px',
                                    color: '#64748b',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px',
                                }}
                            >
                                <div>
                                    Ngày: {selectedSession.session_date} ·{' '}
                                    {selectedSession.start_time.slice(0, 5)}–
                                    {selectedSession.end_time.slice(0, 5)}
                                </div>
                                <div>Phòng: {selectedSession.room_name}</div>
                                {selectedSession.topic && (
                                    <div>Chủ đề: {selectedSession.topic}</div>
                                )}
                                {selectedSession.makeup_for_session_id && (
                                    <div
                                        style={{
                                            display: 'inline-flex',
                                            width: 'fit-content',
                                            padding: '2px 8px',
                                            borderRadius: 999,
                                            fontSize: 11.5,
                                            fontWeight: 700,
                                            background: '#fef3c7',
                                            color: '#92400e',
                                        }}
                                    >
                                        Buổi học bù
                                    </div>
                                )}
                                {sessionFeedbackSummary &&
                                    sessionFeedbackSummary.total_responses >
                                        0 && (
                                        <div
                                            style={{
                                                padding: '6px 10px',
                                                borderRadius: 8,
                                                background: '#fefce8',
                                                border: '1px solid #fde68a',
                                                color: '#854d0e',
                                                fontSize: 12.5,
                                                fontWeight: 600,
                                            }}
                                        >
                                            Đánh giá HV:{' '}
                                            {sessionFeedbackSummary.average_rating ??
                                                '—'}
                                            /5 sao (
                                            {
                                                sessionFeedbackSummary.total_responses
                                            }{' '}
                                            lượt)
                                        </div>
                                    )}
                                {selectedSession.is_substitute && (
                                    <div
                                        style={{
                                            color: '#175676',
                                            fontWeight: 600,
                                        }}
                                    >
                                        Bạn đang dạy thay buổi học này
                                    </div>
                                )}
                                {selectedSession.substituted_by_name && (
                                    <div
                                        style={{
                                            color: '#92400e',
                                            fontWeight: 600,
                                        }}
                                    >
                                        Đã có GV dạy thay:{' '}
                                        {selectedSession.substituted_by_name}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px',
                            }}
                        >
                            {!isSelectedEnded && isTooEarlyToOpen && (
                                <div
                                    role="note"
                                    style={{
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '8px',
                                        padding: '10px 12px',
                                        borderRadius: '10px',
                                        fontSize: '12.5px',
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
                                        style={{
                                            flexShrink: 0,
                                            marginTop: '1px',
                                        }}
                                    >
                                        <circle cx="12" cy="12" r="10" />
                                        <polyline points="12 6 12 12 16 14" />
                                    </svg>
                                    <span>
                                        Chưa đến giờ mở lớp — bạn có thể bắt đầu
                                        và mở điểm danh trước giờ học{' '}
                                        {earlyCheckinMin} phút (từ{' '}
                                        {earliestOpenLabel}).
                                    </span>
                                </div>
                            )}

                            {!isSelectedEnded && (
                                <StyledTooltip
                                    content={tooEarlyTooltip}
                                    disabled={!isTooEarlyToOpen}
                                >
                                    <ButtonPrimary
                                        style={{ width: '100%' }}
                                        onClick={() =>
                                            qrMutation.mutate(
                                                selectedSession.session_id
                                            )
                                        }
                                        disabled={
                                            qrMutation.isPending ||
                                            isTooEarlyToOpen
                                        }
                                    >
                                        {qrMutation.isPending
                                            ? 'Đang tạo mã QR...'
                                            : 'Bật / Xem mã QR điểm danh'}
                                    </ButtonPrimary>
                                </StyledTooltip>
                            )}

                            <StyledTooltip
                                content={tooEarlyTooltip}
                                disabled={isSelectedEnded || !isTooEarlyToOpen}
                            >
                                <ButtonPrimary
                                    style={{ width: '100%' }}
                                    variant="outline"
                                    onClick={() =>
                                        handleOpenAttendance(selectedSession)
                                    }
                                    disabled={
                                        !isSelectedEnded && isTooEarlyToOpen
                                    }
                                >
                                    {isSelectedEnded
                                        ? 'Xem điểm danh & Ghi chú'
                                        : 'Điểm danh thủ công'}
                                </ButtonPrimary>
                            </StyledTooltip>

                            {selectedSession.status === 'scheduled' && (
                                <StyledTooltip
                                    content={tooEarlyTooltip}
                                    disabled={!isTooEarlyToOpen}
                                >
                                    <ButtonPrimary
                                        style={{ width: '100%' }}
                                        variant="outline"
                                        onClick={() =>
                                            startMutation.mutate(
                                                selectedSession.session_id
                                            )
                                        }
                                        disabled={
                                            startMutation.isPending ||
                                            isTooEarlyToOpen
                                        }
                                    >
                                        {startMutation.isPending
                                            ? 'Đang cập nhật...'
                                            : 'Bắt đầu buổi học'}
                                    </ButtonPrimary>
                                </StyledTooltip>
                            )}

                            {!isSelectedEnded && (
                                <StyledTooltip
                                    content={
                                        isTooEarlyToOpen
                                            ? tooEarlyTooltip
                                            : notStartedTooltip
                                    }
                                    disabled={
                                        !isBeforeStartTime && !isTooEarlyToOpen
                                    }
                                >
                                    <ButtonPrimary
                                        style={{ width: '100%' }}
                                        variant="outline"
                                        tone="success"
                                        onClick={() =>
                                            completeMutation.mutate(
                                                selectedSession.session_id
                                            )
                                        }
                                        disabled={
                                            completeMutation.isPending ||
                                            isBeforeStartTime ||
                                            isTooEarlyToOpen
                                        }
                                    >
                                        {completeMutation.isPending
                                            ? 'Đang hoàn thành...'
                                            : 'Hoàn thành buổi học'}
                                    </ButtonPrimary>
                                </StyledTooltip>
                            )}

                            {!isSelectedEnded &&
                                !selectedSession.is_substitute &&
                                !selectedSession.substituted_by_name && (
                                    <ButtonPrimary
                                        variant="subtle"
                                        onClick={() => {
                                            setSelectedSessionForSub(
                                                selectedSession
                                            )
                                            setSelectedSession(null)
                                        }}
                                    >
                                        Gửi yêu cầu dạy thay
                                    </ButtonPrimary>
                                )}

                            {selectedSession.class_id && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        navigate(
                                            `/teacher/classes/${selectedSession.class_id}`
                                        )
                                    }
                                    style={{
                                        padding: '9px 14px',
                                        borderRadius: '8px',
                                        border: '1px solid #cbd5e1',
                                        background: '#fff',
                                        color: '#175676',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    Mở trang lớp học
                                </button>
                            )}

                            {/* P2: Session Journal */}
                            <div
                                style={{
                                    marginTop: '8px',
                                    paddingTop: '12px',
                                    borderTop: '1px solid #e2e8f0',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '8px',
                                    textAlign: 'left',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '13px',
                                        fontWeight: 700,
                                        color: '#175676',
                                    }}
                                >
                                    Nhật ký buổi học
                                </div>
                                <textarea
                                    rows={2}
                                    placeholder="Tóm tắt nội dung đã giảng..."
                                    value={journalSummary}
                                    onChange={(e) =>
                                        setJournalSummary(e.target.value)
                                    }
                                    style={{
                                        padding: '7px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #cbd5e1',
                                        fontSize: '13px',
                                    }}
                                />
                                <input
                                    type="text"
                                    placeholder="Bài tập về nhà đã giao..."
                                    value={journalHomework}
                                    onChange={(e) =>
                                        setJournalHomework(e.target.value)
                                    }
                                    style={{
                                        padding: '7px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #cbd5e1',
                                        fontSize: '13px',
                                    }}
                                />
                                <button
                                    type="button"
                                    disabled={
                                        journalMutation.isPending ||
                                        (!journalSummary.trim() &&
                                            !journalHomework.trim())
                                    }
                                    onClick={() =>
                                        journalMutation.mutate(
                                            selectedSession.session_id
                                        )
                                    }
                                    style={{
                                        alignSelf: 'flex-end',
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: '#175676',
                                        color: '#fff',
                                        fontSize: '12.5px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    {journalMutation.isPending
                                        ? 'Đang lưu...'
                                        : 'Lưu nhật ký'}
                                </button>
                            </div>

                            {/* P2: Make-up session for cancelled/postponed */}
                            {['cancelled', 'postponed'].includes(
                                (selectedSession.status || '').toLowerCase()
                            ) && (
                                <div
                                    style={{
                                        marginTop: '6px',
                                        padding: '10px 12px',
                                        borderRadius: '8px',
                                        background: '#fef2f2',
                                        border: '1px solid #fecaca',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '8px',
                                        textAlign: 'left',
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: '12.5px',
                                            fontWeight: 700,
                                            color: '#991b1b',
                                        }}
                                    >
                                        Xếp lịch học bù
                                    </div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            gap: '6px',
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <input
                                            type="date"
                                            value={makeupDate}
                                            onChange={(e) =>
                                                setMakeupDate(e.target.value)
                                            }
                                            style={{
                                                flex: 1,
                                                padding: '6px 8px',
                                                borderRadius: 6,
                                                border: '1px solid #cbd5e1',
                                            }}
                                        />
                                        <input
                                            type="time"
                                            value={makeupStart}
                                            onChange={(e) =>
                                                setMakeupStart(e.target.value)
                                            }
                                            style={{
                                                padding: '6px 8px',
                                                borderRadius: 6,
                                                border: '1px solid #cbd5e1',
                                            }}
                                        />
                                        <input
                                            type="time"
                                            value={makeupEnd}
                                            onChange={(e) =>
                                                setMakeupEnd(e.target.value)
                                            }
                                            style={{
                                                padding: '6px 8px',
                                                borderRadius: 6,
                                                border: '1px solid #cbd5e1',
                                            }}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        disabled={
                                            !makeupDate ||
                                            makeupMutation.isPending
                                        }
                                        onClick={() =>
                                            makeupMutation.mutate(
                                                selectedSession.session_id
                                            )
                                        }
                                        style={{
                                            alignSelf: 'flex-end',
                                            padding: '6px 12px',
                                            borderRadius: 6,
                                            border: 'none',
                                            background: '#d62839',
                                            color: '#fff',
                                            fontSize: '12.5px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {makeupMutation.isPending
                                            ? 'Đang tạo...'
                                            : 'Tạo buổi học bù'}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

            {/* Substitution Request Modal */}
            <Modal
                isOpen={!!selectedSessionForSub}
                onClose={() => setSelectedSessionForSub(null)}
                hideHeader
                size="sm"
            >
                {selectedSessionForSub && (
                    <SubstitutionRequestModal
                        session={selectedSessionForSub}
                        teachers={teachersData || []}
                        onClose={() => setSelectedSessionForSub(null)}
                    />
                )}
            </Modal>

            {/* QR Code Modal */}
            <Modal
                isOpen={!!qrModalSession}
                onClose={() => setQrModalSession(null)}
                hideHeader
                size="sm"
            >
                {qrModalSession && (
                    <QrCodeModal
                        session={qrModalSession}
                        onClose={() => setQrModalSession(null)}
                    />
                )}
            </Modal>

            {/* Attendance Modal */}
            <Modal
                isOpen={!!attendanceSession}
                onClose={() => setAttendanceSession(null)}
                hideHeader
                size="lg"
            >
                {attendanceSession && (
                    <AttendanceModal
                        sessionId={attendanceSession.session_id}
                        sessionStatus={attendanceSession.status}
                        students={attendanceStudents}
                        onClose={() => setAttendanceSession(null)}
                    />
                )}
            </Modal>
        </div>
    )
}
