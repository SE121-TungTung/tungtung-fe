import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    addDays,
    addMonths,
    addWeeks,
    eachDayOfInterval,
    endOfMonth,
    endOfWeek,
    format,
    isSameDay,
    isSameMonth,
    isWithinInterval,
    startOfMonth,
    startOfWeek,
    subMonths,
    subWeeks,
} from 'date-fns'
import { vi } from 'date-fns/locale'
import { scheduleApi } from '@/lib/schedule'
import {
    getSubstitutionRequests,
    approveSubstitution,
    rejectSubstitution,
} from '@/lib/substitutions'
import {
    getAbsenceRequests,
    reviewAbsenceRequest,
    createMakeupSession,
} from '@/lib/attendance'
import { listClasses, getClass } from '@/lib/classes'
import { Modal } from '@/components/core/Modal'
import { AttendanceModal } from '@/pages/teacher/classes/modals/AttendanceModal'
import type { ClassMember } from '@/components/common/card/MemberCard'
import { listUsers } from '@/lib/users'
import { listRooms, type Room } from '@/lib/rooms'
import { useTeacherUnavailability } from '@/hooks/domain/useGASchedule'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { SelectField } from '@/components/common/input/SelectField'
import ViewModeSelector, {
    type ViewMode,
} from '@/components/feature/schedule/ViewModeSelector'
import TimeGridView from '@/components/feature/schedule/views/TimeGridView'
import RoomGridView from '@/components/feature/schedule/views/RoomGridView'
import ScheduleListView from '@/components/feature/schedule/views/ScheduleListView'
import PeriodGridView, {
    type PeriodGridSessionItem,
    type SchedulePerspective,
    type UnavailableOverlayRule,
} from '@/components/feature/schedule/views/PeriodGridView'
import CreateSessionModal from '@/components/feature/schedule/CreateSessionModal'
import ScheduleFullCalendar from '@/components/feature/schedule/ScheduleFullCalendar'
import ProposalReviewModal, {
    type ProposalReviewTab,
} from '@/components/feature/schedule/ProposalReviewModal'
import { formatSessionStatus } from '@/components/feature/schedule/scheduleColors'
import type { CalendarSession, WeeklySession } from '@/types/schedule.types'
import s from './ScheduleStudio.module.css'

const TeacherUnavailabilityTab = lazy(
    () => import('./tabs/TeacherUnavailabilityTab')
)

type RightDrawerMode =
    'closed' | 'substitutions' | 'absences' | 'unavailability'

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback
}

const MINI_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

const DAY_NAME_TO_IDX: Record<string, number> = {
    monday: 0,
    tuesday: 1,
    wednesday: 2,
    thursday: 3,
    friday: 4,
    saturday: 5,
    sunday: 6,
}

export interface ScheduleManagementPageProps {
    onNavigate?: (path: string) => void
}

export default function ScheduleManagementPage({
    onNavigate,
}: ScheduleManagementPageProps = {}) {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const [searchParams, setSearchParams] = useSearchParams()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [currentDate, setCurrentDate] = useState(new Date())
    const [miniMonth, setMiniMonth] = useState(new Date())
    const [perspective, setPerspective] = useState<SchedulePerspective>('class')
    const [viewMode, setViewMode] = useState<ViewMode>('period-grid')
    const [calendarSubView, setCalendarSubView] = useState<
        'timeGridWeek' | 'dayGridMonth'
    >('timeGridWeek')
    const [drawerMode, setDrawerMode] = useState<RightDrawerMode>('closed')
    const [sessionPopover, setSessionPopover] =
        useState<PeriodGridSessionItem | null>(null)

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [reviewRunId, setReviewRunId] = useState<string | null>(null)
    const [reviewInitialTab, setReviewInitialTab] =
        useState<ProposalReviewTab>('calendar')
    const [savedRunIds, setSavedRunIds] = useState<string[]>(() => {
        try {
            const raw = sessionStorage.getItem('tungtung_schedule_compare_runs')
            return raw ? (JSON.parse(raw) as string[]) : []
        } catch {
            return []
        }
    })

    const goTo = (path: string) => {
        if (onNavigate) {
            onNavigate(path)
            return
        }
        navigate(path)
    }

    const handleOpenAutoSchedule = () => goTo('/admin/schedule/auto/new')

    // Substitution states
    const [selectedSubs, setSelectedSubs] = useState<Record<string, string>>({})
    const [adminNotes, setAdminNotes] = useState<Record<string, string>>({})
    const [attendanceTarget, setAttendanceTarget] = useState<{
        sessionId: string
        status?: string
        students: ClassMember[]
    } | null>(null)
    const [isLoadingAttendance, setIsLoadingAttendance] = useState(false)
    const [makeupDate, setMakeupDate] = useState('')
    const [makeupStart, setMakeupStart] = useState('18:00')
    const [makeupEnd, setMakeupEnd] = useState('20:00')

    // Filter states
    const [selectedRoom, setSelectedRoom] = useState<string>('')
    const [selectedClass, setSelectedClass] = useState<string>('')
    const [selectedTeacher, setSelectedTeacher] = useState<string>('')

    const startWeek = startOfWeek(currentDate, { weekStartsOn: 1 })
    const endWeek = addDays(startWeek, 6)

    const [calendarDates, setCalendarDates] = useState<{
        startStr: string
        endStr: string
    }>({
        startStr: format(startWeek, 'yyyy-MM-dd'),
        endStr: format(endWeek, 'yyyy-MM-dd'),
    })

    useEffect(() => {
        try {
            sessionStorage.setItem(
                'tungtung_schedule_compare_runs',
                JSON.stringify(savedRunIds)
            )
        } catch {
            // ignore storage errors
        }
    }, [savedRunIds])

    useEffect(() => {
        const drawerParam = searchParams.get('drawer')
        if (
            drawerParam === 'substitutions' ||
            drawerParam === 'absences' ||
            drawerParam === 'unavailability'
        ) {
            setDrawerMode(drawerParam)
            const nextParams = new URLSearchParams(searchParams)
            nextParams.delete('drawer')
            setSearchParams(nextParams, { replace: true })
            return
        }
        const runParam = searchParams.get('run')
        if (runParam !== 'cp-sat' && runParam !== 'auto') return
        const nextParams = new URLSearchParams(searchParams)
        nextParams.delete('run')
        setSearchParams(nextParams, { replace: true })
        handleOpenAutoSchedule()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams, setSearchParams])

    // Queries
    const { data: subRequests } = useQuery({
        queryKey: ['substitutions', 'list'],
        queryFn: getSubstitutionRequests,
    })

    const { data: pendingAbsenceRequests = [] } = useQuery({
        queryKey: ['absence-requests', 'pending'],
        queryFn: () => getAbsenceRequests({ status: 'pending' }),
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
        onError: (err: unknown) => {
            alert(
                errorMessage(err, 'Không thể xử lý đơn xin nghỉ phép.'),
                'Thất bại'
            )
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
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
            queryClient.invalidateQueries({ queryKey: ['calendar-schedule'] })
            setMakeupDate('')
            setSessionPopover(null)
            alert('Đã tạo buổi học bù thành công.', 'Thành công')
        },
        onError: (err: unknown) => {
            alert(errorMessage(err, 'Không thể tạo buổi học bù.'), 'Thất bại')
        },
    })

    const handleOpenAdminAttendance = async (item: PeriodGridSessionItem) => {
        if (!item.class_id) return
        setIsLoadingAttendance(true)
        try {
            const cls = await getClass(item.class_id)
            const rawStudents =
                (
                    cls as unknown as {
                        students?: Array<{
                            id: string
                            first_name?: string
                            last_name?: string
                            firstName?: string
                            lastName?: string
                            email?: string
                            avatar_url?: string
                            is_online?: boolean
                            isOnline?: boolean
                        }>
                    }
                ).students ?? []
            const students: ClassMember[] = rawStudents.map((st) => ({
                id: st.id,
                firstName: st.firstName ?? st.first_name ?? '',
                lastName: st.lastName ?? st.last_name ?? '',
                email: st.email,
                avatarUrl: st.avatar_url,
                role: 'student',
                isOnline: Boolean(st.is_online ?? st.isOnline),
            }))
            setAttendanceTarget({
                sessionId: item.id,
                status: item.status,
                students,
            })
            setSessionPopover(null)
        } catch (err) {
            alert(
                errorMessage(err, 'Không thể tải danh sách học viên lớp.'),
                'Thất bại'
            )
        } finally {
            setIsLoadingAttendance(false)
        }
    }

    const {
        data: weeklyData,
        isLoading,
        error,
    } = useQuery({
        queryKey: [
            'schedule',
            format(startWeek, 'yyyy-MM-dd'),
            selectedRoom,
            selectedClass,
            selectedTeacher,
        ],
        queryFn: () =>
            scheduleApi.getWeekly({
                start_date: format(startWeek, 'yyyy-MM-dd'),
                end_date: format(endWeek, 'yyyy-MM-dd'),
            }),
    })

    const { data: calendarData, isLoading: isLoadingCalendar } = useQuery({
        queryKey: [
            'calendar-schedule',
            calendarDates.startStr,
            calendarDates.endStr,
            selectedRoom,
            selectedClass,
            selectedTeacher,
        ],
        queryFn: () =>
            scheduleApi.getCalendar({
                start_date: calendarDates.startStr,
                end_date: calendarDates.endStr,
                teacher_id: selectedTeacher || undefined,
                room_id: selectedRoom || undefined,
                class_id: selectedClass || undefined,
            }),
    })

    const { data: classesData } = useQuery({
        queryKey: ['classes', 'active', 'list'],
        queryFn: () => listClasses({ limit: 100 }),
        staleTime: 5 * 60 * 1000,
    })

    const { data: teachersData } = useQuery({
        queryKey: ['users', 'teachers', 'list'],
        queryFn: () => listUsers({ role: 'teacher', limit: 100 }),
        staleTime: 5 * 60 * 1000,
    })

    const { data: roomsData } = useQuery({
        queryKey: ['rooms', 'all', 'list'],
        queryFn: () => listRooms({ limit: 100 }),
        staleTime: 10 * 60 * 1000,
    })

    const { data: teacherUnavailData } = useTeacherUnavailability(
        selectedTeacher || undefined,
        1,
        100
    )

    // Substitution mutations
    const approveMutation = useMutation({
        mutationFn: ({
            requestId,
            targetSubId,
            note,
        }: {
            requestId: string
            targetSubId?: string | null
            note?: string
        }) => approveSubstitution(requestId, targetSubId, note),
        onSuccess: () => {
            alert('Đã xử lý phê duyệt dạy thế thành công.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
        },
        onError: (err: unknown) => {
            alert(errorMessage(err, 'Có lỗi xảy ra khi phê duyệt.'))
        },
    })

    const rejectMutation = useMutation({
        mutationFn: ({
            requestId,
            note,
        }: {
            requestId: string
            note?: string
        }) => rejectSubstitution(requestId, note),
        onSuccess: () => {
            alert('Đã từ chối yêu cầu dạy thế.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
        },
        onError: (err: unknown) => {
            alert(errorMessage(err, 'Có lỗi xảy ra khi từ chối.'))
        },
    })

    const classOptions = useMemo(
        () =>
            (classesData?.items ?? []).map((c) => ({
                label: c.name,
                value: c.id,
            })),
        [classesData]
    )

    const teacherOptions = useMemo(
        () =>
            (teachersData?.users ?? []).map((t) => ({
                label: t.fullName,
                value: t.id,
            })),
        [teachersData]
    )

    const roomOptions = useMemo(
        () =>
            (roomsData?.items ?? []).map((r: Room) => ({
                label: r.name,
                value: r.id,
            })),
        [roomsData]
    )

    const pendingRequests = useMemo(
        () =>
            (subRequests ?? []).filter(
                (req) =>
                    req.status === 'PENDING' ||
                    req.status === 'ACCEPTED' ||
                    req.status === 'ADMIN_ASSIGNED'
            ),
        [subRequests]
    )

    const sessions = useMemo<WeeklySession[]>(
        () => weeklyData?.schedule ?? [],
        [weeklyData]
    )

    const calendarSessions = useMemo<CalendarSession[]>(() => {
        let list = calendarData?.sessions ?? []
        if (selectedClass) {
            list = list.filter((x) => x.class_id === selectedClass)
        }
        if (selectedTeacher) {
            list = list.filter((x) => x.teacher_id === selectedTeacher)
        }
        if (selectedRoom) {
            list = list.filter((x) => x.room_id === selectedRoom)
        }
        return list
    }, [calendarData, selectedClass, selectedTeacher, selectedRoom])

    const filteredSessions = useMemo(() => {
        let list = sessions
        const selClassName = classesData?.items.find(
            (c) => c.id === selectedClass
        )?.name
        const selTeacherObj = teachersData?.users.find(
            (t) => t.id === selectedTeacher
        )
        const selRoomName = roomsData?.items.find(
            (r) => r.id === selectedRoom
        )?.name
        if (selectedClass && selClassName) {
            list = list.filter((x) => x.class_name === selClassName)
        }
        if (selectedTeacher && selTeacherObj) {
            const forward = selTeacherObj.fullName.trim().toLowerCase()
            const reversed =
                `${selTeacherObj.lastName} ${selTeacherObj.firstName}`
                    .trim()
                    .toLowerCase()
            list = list.filter((x) => {
                const tn = (x.teacher_name || '').trim().toLowerCase()
                return tn === forward || tn === reversed
            })
        }
        if (selectedRoom && selRoomName) {
            list = list.filter((x) => x.room_name === selRoomName)
        }
        return list
    }, [
        sessions,
        selectedClass,
        selectedTeacher,
        selectedRoom,
        classesData?.items,
        teachersData?.users,
        roomsData?.items,
    ])

    const periodGridSessions = useMemo<PeriodGridSessionItem[]>(
        () =>
            filteredSessions.map((item) => ({
                id: item.session_id,
                class_id: item.class_id,
                class_name: item.class_name,
                teacher_name: item.teacher_name,
                room_name: item.room_name,
                session_date: item.session_date,
                start_time: item.start_time,
                end_time: item.end_time,
                status: item.status,
                lesson_summary: item.lesson_summary,
                homework_assigned: item.homework_assigned,
                makeup_for_session_id: item.makeup_for_session_id,
                is_conflict: item.is_conflict,
            })),
        [filteredSessions]
    )

    const unavailableOverlay = useMemo<UnavailableOverlayRule[]>(() => {
        const rules: UnavailableOverlayRule[] = []
        if (selectedTeacher && teacherUnavailData?.data) {
            for (const rec of teacherUnavailData.data) {
                if (rec.is_recurring && rec.day_of_week != null) {
                    rules.push({
                        dayOfWeek: rec.day_of_week,
                        slots: rec.time_slots ?? [],
                        start_time: rec.start_time ?? undefined,
                        end_time: rec.end_time ?? undefined,
                        label: rec.reason || 'GV bận',
                    })
                } else if (rec.unavailable_date) {
                    const dt = new Date(`${rec.unavailable_date}T00:00:00`)
                    if (
                        isWithinInterval(dt, { start: startWeek, end: endWeek })
                    ) {
                        const weekdayIdx = (dt.getDay() + 6) % 7
                        rules.push({
                            dayOfWeek: weekdayIdx,
                            slots: rec.time_slots ?? [],
                            start_time: rec.start_time ?? undefined,
                            end_time: rec.end_time ?? undefined,
                            label: rec.reason || 'GV bận',
                        })
                    }
                }
            }
        }
        if (selectedRoom) {
            const roomObj = roomsData?.items.find((r) => r.id === selectedRoom)
            for (const slot of roomObj?.unavailableSlots ?? []) {
                if (
                    slot.day &&
                    DAY_NAME_TO_IDX[slot.day.toLowerCase()] != null
                ) {
                    const slotRec = slot as {
                        day: string
                        slots?: number[]
                        reason?: string
                        start_time?: string | null
                        end_time?: string | null
                    }
                    rules.push({
                        dayOfWeek: DAY_NAME_TO_IDX[slotRec.day.toLowerCase()],
                        slots: slotRec.slots ?? [],
                        start_time: slotRec.start_time ?? undefined,
                        end_time: slotRec.end_time ?? undefined,
                        label: slotRec.reason || 'Phòng chặn',
                    })
                }
            }
        }
        if (selectedClass) {
            const classObj = classesData?.items.find(
                (c) => c.id === selectedClass
            )
            const rawUnavail = Array.isArray(classObj?.unavailableSlots)
                ? (classObj.unavailableSlots as Array<{
                      day?: string
                      slots?: number[]
                      start_time?: string | null
                      end_time?: string | null
                  }>)
                : []
            for (const slot of rawUnavail) {
                if (
                    slot.day &&
                    DAY_NAME_TO_IDX[slot.day.toLowerCase()] != null
                ) {
                    rules.push({
                        dayOfWeek: DAY_NAME_TO_IDX[slot.day.toLowerCase()],
                        slots: slot.slots ?? [],
                        start_time: slot.start_time ?? undefined,
                        end_time: slot.end_time ?? undefined,
                        label: 'Lớp bận',
                    })
                }
            }
        }
        return rules
    }, [
        selectedTeacher,
        selectedRoom,
        selectedClass,
        teacherUnavailData?.data,
        roomsData?.items,
        classesData?.items,
        startWeek,
        endWeek,
    ])

    const miniDays = useMemo(() => {
        const mStart = startOfWeek(startOfMonth(miniMonth), { weekStartsOn: 1 })
        const mEnd = endOfWeek(endOfMonth(miniMonth), { weekStartsOn: 1 })
        return eachDayOfInterval({ start: mStart, end: mEnd })
    }, [miniMonth])

    const handleClearFilters = () => {
        setSelectedClass('')
        setSelectedTeacher('')
        setSelectedRoom('')
    }

    const renderCenterContent = () => {
        if (isLoading && viewMode !== 'full-calendar') {
            return (
                <div className={s.emptyState}>
                    <p className={s.emptyDesc}>Đang tải thời khóa biểu...</p>
                </div>
            )
        }

        if (error) {
            return (
                <div className={s.emptyState} role="alert">
                    <p className={s.emptyTitle}>Không thể tải lịch học</p>
                    <p className={s.emptyDesc}>{(error as Error).message}</p>
                </div>
            )
        }

        if (viewMode === 'full-calendar') {
            return (
                <ScheduleFullCalendar
                    sessions={calendarSessions}
                    currentView={calendarSubView}
                    perspective={perspective}
                    onViewChange={(v) => setCalendarSubView(v)}
                    onDatesSet={(d) => {
                        const endInc = new Date(d.end)
                        endInc.setDate(endInc.getDate() - 1)
                        setCalendarDates({
                            startStr: d.startStr,
                            endStr: format(endInc, 'yyyy-MM-dd'),
                        })
                    }}
                    onEventClick={(ev) =>
                        setSessionPopover({
                            id: ev.session_id,
                            class_name: ev.class_name,
                            class_id: ev.class_id,
                            teacher_name: ev.teacher_name,
                            room_name: ev.room_name,
                            session_date: ev.session_date,
                            start_time: ev.start_time,
                            end_time: ev.end_time,
                            status: ev.status,
                            lesson_summary: ev.lesson_summary,
                            homework_assigned: ev.homework_assigned,
                            makeup_for_session_id: ev.makeup_for_session_id,
                        })
                    }
                    isLoading={isLoadingCalendar}
                />
            )
        }

        if (viewMode === 'period-grid') {
            return (
                <PeriodGridView
                    startDate={startWeek}
                    sessions={periodGridSessions}
                    perspective={perspective}
                    unavailableOverlay={unavailableOverlay}
                    onSessionClick={(item) => setSessionPopover(item)}
                />
            )
        }

        if (filteredSessions.length === 0) {
            return (
                <div className={s.emptyState}>
                    <p className={s.emptyTitle}>
                        Chưa có lịch học trong tuần này
                    </p>
                    <p className={s.emptyDesc}>
                        Mở trang xếp lịch tự động để hệ thống đề xuất phương án
                        tối ưu hoặc thêm buổi học thủ công.
                    </p>
                    <ButtonPrimary onClick={handleOpenAutoSchedule}>
                        Mở xếp lịch tự động
                    </ButtonPrimary>
                </div>
            )
        }

        const handleWeeklyClick = (item: WeeklySession) =>
            setSessionPopover({
                id: item.session_id,
                class_id: item.class_id,
                class_name: item.class_name,
                teacher_name: item.teacher_name,
                room_name: item.room_name,
                session_date: item.session_date,
                start_time: item.start_time,
                end_time: item.end_time,
                status: item.status,
                lesson_summary: item.lesson_summary,
                homework_assigned: item.homework_assigned,
                makeup_for_session_id: item.makeup_for_session_id,
            })

        if (viewMode === 'time-grid') {
            return (
                <TimeGridView
                    startDate={startWeek}
                    sessions={filteredSessions}
                    perspective={perspective}
                    onSessionClick={handleWeeklyClick}
                />
            )
        }
        if (viewMode === 'room-grid') {
            return (
                <RoomGridView
                    startDate={startWeek}
                    sessions={filteredSessions}
                    perspective={perspective}
                    onSessionClick={handleWeeklyClick}
                />
            )
        }
        return (
            <ScheduleListView
                sessions={filteredSessions}
                perspective={perspective}
                onSessionClick={handleWeeklyClick}
            />
        )
    }

    const showDrawer = drawerMode !== 'closed'

    return (
        <div className={s.pageShell}>
            {/* Studio Header */}
            <header className={s.studioHeader}>
                <div>
                    <h1 className={s.pageTitle}>Quản lý Thời khóa biểu</h1>
                </div>
                <div className={s.headerActions}>
                    {savedRunIds.length > 0 && (
                        <ButtonGhost
                            onClick={() => {
                                setReviewInitialTab('compare')
                                setReviewRunId(
                                    savedRunIds[savedRunIds.length - 1]
                                )
                            }}
                        >
                            So sánh ({savedRunIds.length})
                        </ButtonGhost>
                    )}
                    <ButtonGhost onClick={() => goTo('/admin/schedule/auto')}>
                        Hàng đợi xếp lịch
                    </ButtonGhost>
                    <ButtonGhost onClick={() => setIsCreateModalOpen(true)}>
                        Thêm buổi học
                    </ButtonGhost>
                    <ButtonPrimary onClick={handleOpenAutoSchedule}>
                        Xếp lịch tự động
                    </ButtonPrimary>
                </div>
            </header>

            {/* 3-Pane Floating Glass Layout */}
            <div
                className={`${s.studioGrid} ${showDrawer ? s.studioGridWithDrawer : ''}`}
            >
                {/* Left Glass Rail */}
                <aside
                    className={s.glassPane}
                    aria-label="Bộ lọc và điều hướng lịch"
                >
                    {/* Mini Month Calendar */}
                    <div className={s.subCard}>
                        <div className={s.miniHeader}>
                            <span className={s.miniMonthLabel}>
                                {format(miniMonth, 'MMMM yyyy', { locale: vi })}
                            </span>
                            <div style={{ display: 'flex', gap: 4 }}>
                                <button
                                    type="button"
                                    className={s.iconBtn}
                                    aria-label="Tháng trước"
                                    onClick={() =>
                                        setMiniMonth((m) => subMonths(m, 1))
                                    }
                                >
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        aria-hidden="true"
                                    >
                                        <path d="M15 18l-6-6 6-6" />
                                    </svg>
                                </button>
                                <button
                                    type="button"
                                    className={s.iconBtn}
                                    aria-label="Tháng sau"
                                    onClick={() =>
                                        setMiniMonth((m) => addMonths(m, 1))
                                    }
                                >
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        aria-hidden="true"
                                    >
                                        <path d="M9 18l6-6-6-6" />
                                    </svg>
                                </button>
                            </div>
                        </div>

                        <div className={s.miniGrid}>
                            {MINI_WEEKDAYS.map((wd) => (
                                <span key={wd} className={s.miniWeekday}>
                                    {wd}
                                </span>
                            ))}
                            {miniDays.map((day) => {
                                const inMonth = isSameMonth(day, miniMonth)
                                const inWeek = isWithinInterval(day, {
                                    start: startWeek,
                                    end: endWeek,
                                })
                                const isSelected = isSameDay(day, currentDate)
                                return (
                                    <button
                                        key={day.toISOString()}
                                        type="button"
                                        className={[
                                            s.miniDay,
                                            !inMonth ? s.miniDayOutside : '',
                                            inWeek ? s.miniDayInWeek : '',
                                            isSelected ? s.miniDaySelected : '',
                                        ]
                                            .filter(Boolean)
                                            .join(' ')}
                                        onClick={() => setCurrentDate(day)}
                                    >
                                        {format(day, 'd')}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {/* Filters */}
                    <div className={s.subCard}>
                        <div className={s.drawerHeader}>
                            <h2 className={s.sectionLabel}>Bộ lọc</h2>
                            {(selectedClass ||
                                selectedTeacher ||
                                selectedRoom) && (
                                <button
                                    type="button"
                                    className={s.iconBtn}
                                    style={{
                                        width: 'auto',
                                        padding: '0 8px',
                                        fontSize: 11,
                                    }}
                                    onClick={handleClearFilters}
                                >
                                    Đặt lại
                                </button>
                            )}
                        </div>

                        <div className={s.filterGroup}>
                            <div className={s.filterRow}>
                                <span className={s.filterDotLabel}>
                                    <span
                                        className={s.dot}
                                        style={{
                                            background:
                                                'var(--color-brand-accent)',
                                        }}
                                    />
                                    Lớp học
                                </span>
                                <span className={s.countBadge}>
                                    {classOptions.length}
                                </span>
                            </div>
                            <SelectField
                                variant="glass"
                                uiSize="sm"
                                mode={cardMode}
                                placeholder="Tất cả lớp"
                                placeholderDisabled={false}
                                value={selectedClass}
                                onChange={(e) =>
                                    setSelectedClass(e.target.value)
                                }
                                options={classOptions}
                                aria-label="Lọc theo lớp học"
                            />
                        </div>

                        <div className={s.filterGroup}>
                            <div className={s.filterRow}>
                                <span className={s.filterDotLabel}>
                                    <span
                                        className={s.dot}
                                        style={{
                                            background:
                                                'var(--color-brand-primary)',
                                        }}
                                    />
                                    Giáo viên
                                </span>
                                <span className={s.countBadge}>
                                    {teacherOptions.length}
                                </span>
                            </div>
                            <SelectField
                                variant="glass"
                                uiSize="sm"
                                mode={cardMode}
                                placeholder="Tất cả giáo viên"
                                placeholderDisabled={false}
                                value={selectedTeacher}
                                onChange={(e) =>
                                    setSelectedTeacher(e.target.value)
                                }
                                options={teacherOptions}
                                aria-label="Lọc theo giáo viên"
                            />
                        </div>

                        <div className={s.filterGroup}>
                            <div className={s.filterRow}>
                                <span className={s.filterDotLabel}>
                                    <span
                                        className={s.dot}
                                        style={{
                                            background:
                                                'var(--primitive-rose-500)',
                                        }}
                                    />
                                    Phòng học
                                </span>
                                <span className={s.countBadge}>
                                    {roomOptions.length}
                                </span>
                            </div>
                            <SelectField
                                variant="glass"
                                uiSize="sm"
                                mode={cardMode}
                                placeholder="Tất cả phòng"
                                placeholderDisabled={false}
                                value={selectedRoom}
                                onChange={(e) =>
                                    setSelectedRoom(e.target.value)
                                }
                                options={roomOptions}
                                aria-label="Lọc theo phòng học"
                            />
                        </div>
                    </div>

                    {/* Quick Contextual Drawer Triggers */}
                    <div className={s.subCard}>
                        <h2 className={s.sectionLabel}>Điều phối nhanh</h2>
                        <button
                            type="button"
                            className={s.railButton}
                            onClick={() =>
                                setDrawerMode((m) =>
                                    m === 'substitutions'
                                        ? 'closed'
                                        : 'substitutions'
                                )
                            }
                        >
                            <span>Yêu cầu dạy thay</span>
                            <span
                                className={`${s.countBadge} ${pendingRequests.length > 0 ? s.countBadgeDanger : ''}`}
                            >
                                {pendingRequests.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            className={s.railButton}
                            onClick={() =>
                                setDrawerMode((m) =>
                                    m === 'absences' ? 'closed' : 'absences'
                                )
                            }
                        >
                            <span>Đơn xin nghỉ phép HV</span>
                            <span
                                className={`${s.countBadge} ${pendingAbsenceRequests.length > 0 ? s.countBadgeDanger : ''}`}
                            >
                                {pendingAbsenceRequests.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            className={s.railButton}
                            onClick={() =>
                                setDrawerMode((m) =>
                                    m === 'unavailability'
                                        ? 'closed'
                                        : 'unavailability'
                                )
                            }
                        >
                            <span>Lịch bận giáo viên</span>
                            <span className={s.countBadge}>
                                {teacherUnavailData?.meta?.total ??
                                    teacherUnavailData?.data?.length ??
                                    0}
                            </span>
                        </button>
                    </div>
                </aside>

                {/* Center Frosted Timetable Canvas */}
                <main className={s.glassPane}>
                    <div className={s.toolbar}>
                        <SegmentedControl
                            mode={cardMode}
                            variant="glass"
                            size="sm"
                            value={perspective}
                            onChange={(val) =>
                                setPerspective(val as SchedulePerspective)
                            }
                            items={[
                                { label: 'Lớp học', value: 'class' },
                                { label: 'Giáo viên', value: 'teacher' },
                                { label: 'Phòng học', value: 'room' },
                            ]}
                        />

                        <div className={s.dateNav}>
                            <button
                                type="button"
                                className={s.iconBtn}
                                aria-label="Tuần trước"
                                onClick={() =>
                                    setCurrentDate((d) => subWeeks(d, 1))
                                }
                            >
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <path d="M15 18l-6-6 6-6" />
                                </svg>
                            </button>
                            <span className={s.dateRangeLabel}>
                                {format(startWeek, 'dd/MM')} –{' '}
                                {format(endWeek, 'dd/MM/yyyy')}
                            </span>
                            <button
                                type="button"
                                className={s.iconBtn}
                                aria-label="Tuần sau"
                                onClick={() =>
                                    setCurrentDate((d) => addWeeks(d, 1))
                                }
                            >
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <path d="M9 18l6-6-6-6" />
                                </svg>
                            </button>
                            <ButtonGhost
                                onClick={() => {
                                    const now = new Date()
                                    setCurrentDate(now)
                                    setMiniMonth(now)
                                }}
                            >
                                Hôm nay
                            </ButtonGhost>
                        </div>
                    </div>

                    <div className={s.toolbarRow}>
                        <ViewModeSelector
                            currentMode={viewMode}
                            onModeChange={setViewMode}
                        />
                        <span className={s.pageSubtitle}>
                            {filteredSessions.length} buổi học trong tuần
                        </span>
                    </div>

                    {renderCenterContent()}
                </main>

                {/* Right Contextual Glass Drawer */}
                {showDrawer && (
                    <aside
                        className={`${s.glassPane} ${s.drawerPane}`}
                        aria-label={
                            drawerMode === 'substitutions'
                                ? 'Yêu cầu dạy thay chờ duyệt'
                                : drawerMode === 'absences'
                                  ? 'Đơn xin nghỉ phép chờ duyệt'
                                  : 'Quản lý lịch bận giáo viên'
                        }
                    >
                        <div className={s.drawerHeader}>
                            <h2 className={s.drawerTitle}>
                                {drawerMode === 'substitutions'
                                    ? `Yêu cầu dạy thay (${pendingRequests.length})`
                                    : drawerMode === 'absences'
                                      ? `Đơn xin nghỉ phép (${pendingAbsenceRequests.length})`
                                      : 'Lịch bận giáo viên'}
                            </h2>
                            <button
                                type="button"
                                className={s.iconBtn}
                                aria-label="Đóng bảng phụ"
                                onClick={() => setDrawerMode('closed')}
                            >
                                &times;
                            </button>
                        </div>

                        {drawerMode === 'substitutions' && (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 10,
                                }}
                            >
                                {pendingRequests.length === 0 ? (
                                    <p className={s.pageSubtitle}>
                                        Không có yêu cầu dạy thay nào đang chờ
                                        duyệt.
                                    </p>
                                ) : (
                                    pendingRequests.map((req) => {
                                        const isFlowB = req.status === 'PENDING'
                                        const isAwaitingTeacher =
                                            req.status === 'ADMIN_ASSIGNED'
                                        return (
                                            <div
                                                key={req.id}
                                                className={s.subReqCard}
                                            >
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent:
                                                            'space-between',
                                                        alignItems: 'center',
                                                        gap: '8px',
                                                    }}
                                                >
                                                    <strong>
                                                        {
                                                            req.class_session
                                                                ?.class_name
                                                        }
                                                    </strong>
                                                    <span
                                                        style={{
                                                            fontSize: '11px',
                                                            fontWeight: 600,
                                                            padding: '2px 8px',
                                                            borderRadius:
                                                                '999px',
                                                            background:
                                                                isAwaitingTeacher
                                                                    ? '#dbeafe'
                                                                    : req.status ===
                                                                        'ACCEPTED'
                                                                      ? '#dcfce7'
                                                                      : '#fef3c7',
                                                            color: isAwaitingTeacher
                                                                ? '#1e40af'
                                                                : req.status ===
                                                                    'ACCEPTED'
                                                                  ? '#166534'
                                                                  : '#92400e',
                                                        }}
                                                    >
                                                        {isAwaitingTeacher
                                                            ? 'Chờ GV xác nhận'
                                                            : req.status ===
                                                                'ACCEPTED'
                                                              ? 'GV đã nhận'
                                                              : 'Chờ xử lý'}
                                                    </span>
                                                </div>
                                                <span>
                                                    GV gửi:{' '}
                                                    {
                                                        req.requesting_teacher_name
                                                    }
                                                </span>
                                                <span>
                                                    {
                                                        req.class_session
                                                            ?.session_date
                                                    }{' '}
                                                    ·{' '}
                                                    {req.class_session?.start_time?.slice(
                                                        0,
                                                        5
                                                    )}
                                                    –
                                                    {req.class_session?.end_time?.slice(
                                                        0,
                                                        5
                                                    )}
                                                </span>
                                                {req.reason && (
                                                    <span
                                                        style={{
                                                            color: 'var(--color-text-muted)',
                                                        }}
                                                    >
                                                        {req.reason}
                                                    </span>
                                                )}
                                                <input
                                                    type="text"
                                                    placeholder="Ghi chú admin..."
                                                    value={
                                                        adminNotes[req.id] || ''
                                                    }
                                                    onChange={(e) =>
                                                        setAdminNotes({
                                                            ...adminNotes,
                                                            [req.id]:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={s.filterSelect}
                                                />
                                                {isFlowB && (
                                                    <select
                                                        value={
                                                            selectedSubs[
                                                                req.id
                                                            ] || ''
                                                        }
                                                        onChange={(e) =>
                                                            setSelectedSubs({
                                                                ...selectedSubs,
                                                                [req.id]:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        className={
                                                            s.filterSelect
                                                        }
                                                    >
                                                        <option value="">
                                                            Chọn giáo viên dạy
                                                            thế
                                                        </option>
                                                        {teacherOptions.map(
                                                            (t) => (
                                                                <option
                                                                    key={
                                                                        t.value
                                                                    }
                                                                    value={
                                                                        t.value
                                                                    }
                                                                >
                                                                    {t.label}
                                                                </option>
                                                            )
                                                        )}
                                                    </select>
                                                )}
                                                <div
                                                    className={s.subReqActions}
                                                >
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.btnDangerOutline
                                                        }
                                                        disabled={
                                                            rejectMutation.isPending
                                                        }
                                                        onClick={() =>
                                                            rejectMutation.mutate(
                                                                {
                                                                    requestId:
                                                                        req.id,
                                                                    note: adminNotes[
                                                                        req.id
                                                                    ],
                                                                }
                                                            )
                                                        }
                                                    >
                                                        Từ chối
                                                    </button>
                                                    {!isAwaitingTeacher && (
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.btnPrimarySmall
                                                            }
                                                            disabled={
                                                                approveMutation.isPending
                                                            }
                                                            onClick={() => {
                                                                const targetSubId =
                                                                    isFlowB
                                                                        ? selectedSubs[
                                                                              req
                                                                                  .id
                                                                          ]
                                                                        : req.target_substitute_id
                                                                if (
                                                                    isFlowB &&
                                                                    !targetSubId
                                                                ) {
                                                                    alert(
                                                                        'Vui lòng chọn giáo viên dạy thế.'
                                                                    )
                                                                    return
                                                                }
                                                                approveMutation.mutate(
                                                                    {
                                                                        requestId:
                                                                            req.id,
                                                                        targetSubId,
                                                                        note: adminNotes[
                                                                            req
                                                                                .id
                                                                        ],
                                                                    }
                                                                )
                                                            }}
                                                        >
                                                            {isFlowB
                                                                ? 'Chỉ định'
                                                                : 'Duyệt'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        )}

                        {drawerMode === 'absences' && (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 10,
                                }}
                            >
                                {pendingAbsenceRequests.length === 0 ? (
                                    <p className={s.pageSubtitle}>
                                        Không có đơn xin nghỉ phép chờ duyệt.
                                    </p>
                                ) : (
                                    pendingAbsenceRequests.map((req) => (
                                        <div
                                            key={req.id}
                                            className={s.subCard}
                                            style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: 6,
                                                fontSize: 13,
                                            }}
                                        >
                                            <div style={{ fontWeight: 700 }}>
                                                {req.student_name || 'Học viên'}{' '}
                                                · {req.class_name}
                                            </div>
                                            <div style={{ color: '#64748b' }}>
                                                Buổi: {req.session_date}
                                            </div>
                                            <div>Lý do: {req.reason}</div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: 8,
                                                    justifyContent: 'flex-end',
                                                }}
                                            >
                                                <ButtonGhost
                                                    size="sm"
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
                                                >
                                                    Từ chối
                                                </ButtonGhost>
                                                <ButtonPrimary
                                                    size="sm"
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
                                                >
                                                    Duyệt (EXCUSED)
                                                </ButtonPrimary>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {drawerMode === 'unavailability' && (
                            <Suspense
                                fallback={
                                    <p className={s.pageSubtitle}>
                                        Đang tải lịch bận giáo viên...
                                    </p>
                                }
                            >
                                <TeacherUnavailabilityTab />
                            </Suspense>
                        )}
                    </aside>
                )}
            </div>

            {/* Floating Frosted Session Detail Popover */}
            {sessionPopover && (
                <div
                    className={s.popoverOverlay}
                    onClick={() => setSessionPopover(null)}
                >
                    <div
                        className={s.popoverCard}
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Chi tiết buổi học"
                    >
                        <div className={s.drawerHeader}>
                            <h3 className={s.drawerTitle}>
                                {sessionPopover.class_name}
                            </h3>
                            <button
                                type="button"
                                className={s.iconBtn}
                                aria-label="Đóng"
                                onClick={() => setSessionPopover(null)}
                            >
                                &times;
                            </button>
                        </div>
                        <div className={s.detailList}>
                            <div className={s.detailItem}>
                                <span className={s.detailKey}>Ngày học</span>
                                <span className={s.detailVal}>
                                    {sessionPopover.session_date}
                                </span>
                            </div>
                            <div className={s.detailItem}>
                                <span className={s.detailKey}>Khung giờ</span>
                                <span className={s.detailVal}>
                                    {sessionPopover.start_time.slice(0, 5)} –{' '}
                                    {sessionPopover.end_time.slice(0, 5)}
                                </span>
                            </div>
                            <div className={s.detailItem}>
                                <span className={s.detailKey}>Giáo viên</span>
                                <span className={s.detailVal}>
                                    {sessionPopover.teacher_name}
                                </span>
                            </div>
                            <div className={s.detailItem}>
                                <span className={s.detailKey}>Phòng học</span>
                                <span className={s.detailVal}>
                                    {sessionPopover.room_name}
                                </span>
                            </div>
                            {sessionPopover.status && (
                                <div className={s.detailItem}>
                                    <span className={s.detailKey}>
                                        Trạng thái
                                    </span>
                                    <span className={s.detailVal}>
                                        {formatSessionStatus(
                                            sessionPopover.status
                                        )}
                                    </span>
                                </div>
                            )}
                            {sessionPopover.makeup_for_session_id && (
                                <div className={s.detailItem}>
                                    <span className={s.detailKey}>Loại</span>
                                    <span
                                        className={s.detailVal}
                                        style={{ color: '#92400e' }}
                                    >
                                        Buổi học bù
                                    </span>
                                </div>
                            )}
                            {sessionPopover.lesson_summary && (
                                <div className={s.detailItem}>
                                    <span className={s.detailKey}>
                                        Nội dung
                                    </span>
                                    <span className={s.detailVal}>
                                        {sessionPopover.lesson_summary}
                                    </span>
                                </div>
                            )}
                            {sessionPopover.homework_assigned && (
                                <div className={s.detailItem}>
                                    <span className={s.detailKey}>BTVN</span>
                                    <span className={s.detailVal}>
                                        {sessionPopover.homework_assigned}
                                    </span>
                                </div>
                            )}
                        </div>
                        {['cancelled', 'postponed'].includes(
                            (sessionPopover.status || '').toLowerCase()
                        ) && (
                            <div
                                style={{
                                    marginTop: 10,
                                    padding: 10,
                                    borderRadius: 8,
                                    background: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 6,
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: 12.5,
                                        fontWeight: 700,
                                        color: '#991b1b',
                                    }}
                                >
                                    Xếp lịch học bù
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        gap: 6,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <input
                                        type="date"
                                        value={makeupDate}
                                        onChange={(e) =>
                                            setMakeupDate(e.target.value)
                                        }
                                        style={{ flex: 1, padding: '4px 6px' }}
                                    />
                                    <input
                                        type="time"
                                        value={makeupStart}
                                        onChange={(e) =>
                                            setMakeupStart(e.target.value)
                                        }
                                        style={{ padding: '4px 6px' }}
                                    />
                                    <input
                                        type="time"
                                        value={makeupEnd}
                                        onChange={(e) =>
                                            setMakeupEnd(e.target.value)
                                        }
                                        style={{ padding: '4px 6px' }}
                                    />
                                </div>
                                <ButtonPrimary
                                    size="sm"
                                    disabled={
                                        !makeupDate || makeupMutation.isPending
                                    }
                                    onClick={() =>
                                        makeupMutation.mutate(sessionPopover.id)
                                    }
                                >
                                    {makeupMutation.isPending
                                        ? 'Đang tạo...'
                                        : 'Tạo buổi học bù'}
                                </ButtonPrimary>
                            </div>
                        )}
                        <div className={s.subReqActions}>
                            {sessionPopover.class_id && (
                                <ButtonGhost
                                    size="sm"
                                    disabled={isLoadingAttendance}
                                    onClick={() =>
                                        handleOpenAdminAttendance(
                                            sessionPopover
                                        )
                                    }
                                >
                                    {isLoadingAttendance
                                        ? 'Đang tải...'
                                        : 'Điểm danh / Override'}
                                </ButtonGhost>
                            )}
                            <ButtonPrimary
                                size="sm"
                                onClick={() => setSessionPopover(null)}
                            >
                                Đóng
                            </ButtonPrimary>
                        </div>
                    </div>
                </div>
            )}

            <Modal
                isOpen={!!attendanceTarget}
                onClose={() => setAttendanceTarget(null)}
                hideHeader
                size="lg"
            >
                {attendanceTarget && (
                    <AttendanceModal
                        sessionId={attendanceTarget.sessionId}
                        sessionStatus={attendanceTarget.status}
                        students={attendanceTarget.students}
                        onClose={() => setAttendanceTarget(null)}
                    />
                )}
            </Modal>

            <CreateSessionModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                classes={classOptions}
                teachers={teacherOptions}
                rooms={roomOptions}
            />

            <ProposalReviewModal
                isOpen={!!reviewRunId}
                onClose={() => setReviewRunId(null)}
                runId={reviewRunId}
                initialTab={reviewInitialTab}
                savedRunIds={savedRunIds}
                onSelectRunId={(id) => {
                    setReviewInitialTab('calendar')
                    setReviewRunId(id)
                }}
                onRemoveSavedRun={(id) => {
                    setSavedRunIds((prev) => {
                        const next = prev.filter((x) => x !== id)
                        if (reviewRunId === id) {
                            setReviewRunId(
                                next.length > 0 ? next[next.length - 1] : null
                            )
                        }
                        return next
                    })
                }}
                onClearSavedRuns={() => {
                    setSavedRunIds([])
                    setReviewInitialTab('calendar')
                }}
                onBackToAlgorithmSelect={() => {
                    setReviewRunId(null)
                    handleOpenAutoSchedule()
                }}
                onAppliedSuccess={() => {
                    queryClient.invalidateQueries({
                        queryKey: ['calendar-schedule'],
                    })
                    queryClient.invalidateQueries({ queryKey: ['schedule'] })
                }}
            />
        </div>
    )
}
