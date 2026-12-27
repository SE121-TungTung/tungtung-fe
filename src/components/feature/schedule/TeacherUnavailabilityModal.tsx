import React, { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getTeacherUnavailability } from '@/lib/ga-schedule'
import { listUsers } from '@/lib/users'
import { useDeleteTeacherUnavailability } from '@/hooks/domain/useGASchedule'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { inferSlotsFromTime } from './scheduleColors'
import type { TeacherUnavailabilityResponse } from '@/types/ga-schedule.types'
import s from './TeacherUnavailabilityModal.module.css'

const DAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const DAYS_OF_WEEK = [
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
    'Chủ nhật',
]

type FilterKind = 'all' | 'recurring' | 'once'
type ViewMode = 'by_teacher' | 'center_overview'

interface CellTeacherBusyItem {
    teacherId: string
    teacherName: string
    details: string[]
}

interface OnceRecordItem {
    id: string
    teacherName: string
    date: string
    timeText: string
    reason: string
}

interface TeacherGroup {
    teacherId: string
    teacherName: string
    teacherEmail: string
    records: TeacherUnavailabilityResponse[]
}

export interface TeacherUnavailabilityModalProps {
    isOpen: boolean
    onClose: () => void
}

function formatRecordSummaryTag(rec: TeacherUnavailabilityResponse): string {
    const dayShort =
        rec.is_recurring && rec.day_of_week != null
            ? (DAY_HEADERS[rec.day_of_week] ?? `T${rec.day_of_week}`)
            : (rec.unavailable_date?.slice(5).split('-').reverse().join('/') ??
              'Ngày cụ thể')
    if (rec.start_time && rec.end_time) {
        return `${dayShort} (${rec.start_time.slice(0, 5)}–${rec.end_time.slice(0, 5)})`
    }
    if (rec.time_slots && rec.time_slots.length > 0) {
        return `${dayShort} (Ca ${rec.time_slots.join(', ')})`
    }
    return `${dayShort} (Cả ngày)`
}

export const TeacherUnavailabilityModal: React.FC<
    TeacherUnavailabilityModalProps
> = ({ isOpen, onClose }) => {
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const { confirm, alert } = useDialog()
    const deleteMutation = useDeleteTeacherUnavailability()
    const { slots: configuredSlots } = useScheduleConfig()

    const [search, setSearch] = useState('')
    const [kind, setKind] = useState<FilterKind>('all')
    const [viewMode, setViewMode] = useState<ViewMode>('by_teacher')
    const [expandedTeachers, setExpandedTeachers] = useState<
        Record<string, boolean>
    >({})

    const { data: unavailData, isLoading } = useQuery({
        queryKey: ['teacher-unavailability', undefined, 1, 200],
        queryFn: () => getTeacherUnavailability(undefined, 1, 200),
        enabled: isOpen,
    })

    const { data: teachersData } = useQuery({
        queryKey: ['users', 'teachers', 'unavail-list'],
        queryFn: () => listUsers({ role: 'teacher', limit: 100 }),
        staleTime: 5 * 60_000,
        enabled: isOpen,
    })

    useEffect(() => {
        if (!isOpen) return
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handleKey)
        return () => window.removeEventListener('keydown', handleKey)
    }, [isOpen, onClose])

    const teacherById = useMemo(() => {
        const map = new Map<string, { name: string; email: string }>()
        for (const u of teachersData?.users ?? []) {
            const name =
                `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() ||
                u.email ||
                'Giáo viên'
            map.set(u.id, { name, email: u.email ?? '' })
        }
        return map
    }, [teachersData?.users])

    const records = useMemo(() => unavailData?.data ?? [], [unavailData?.data])

    const teacherGroups = useMemo<TeacherGroup[]>(() => {
        const needle = search.trim().toLocaleLowerCase('vi')
        const grouped = new Map<string, TeacherGroup>()

        for (const rec of records) {
            if (kind === 'recurring' && !rec.is_recurring) continue
            if (kind === 'once' && rec.is_recurring) continue

            const teacher = teacherById.get(rec.teacher_id)
            const teacherName =
                teacher?.name ?? `GV #${rec.teacher_id.slice(-6)}`
            const teacherEmail = teacher?.email ?? ''

            if (needle) {
                const dayLabel =
                    rec.is_recurring && rec.day_of_week != null
                        ? (DAYS_OF_WEEK[rec.day_of_week] ?? '')
                        : (rec.unavailable_date ?? '')
                const haystack = `${teacherName} ${teacherEmail} ${rec.reason ?? ''} ${dayLabel}`
                if (!haystack.toLocaleLowerCase('vi').includes(needle)) {
                    continue
                }
            }

            const existing = grouped.get(rec.teacher_id)
            if (existing) {
                existing.records.push(rec)
            } else {
                grouped.set(rec.teacher_id, {
                    teacherId: rec.teacher_id,
                    teacherName,
                    teacherEmail,
                    records: [rec],
                })
            }
        }

        return Array.from(grouped.values()).sort((a, b) =>
            a.teacherName.localeCompare(b.teacherName, 'vi')
        )
    }, [records, kind, search, teacherById])

    const filteredRecordCount = useMemo(
        () => teacherGroups.reduce((acc, g) => acc + g.records.length, 0),
        [teacherGroups]
    )

    const { centerGrid, onceRecords } = useMemo(() => {
        const cellMap = new Map<string, Map<string, CellTeacherBusyItem>>()
        const oneOffList: OnceRecordItem[] = []

        const addToCell = (
            dayIdx: number,
            slotNum: number,
            teacherId: string,
            teacherName: string,
            detail: string
        ) => {
            const key = `${dayIdx}-${slotNum}`
            let byTeacher = cellMap.get(key)
            if (!byTeacher) {
                byTeacher = new Map()
                cellMap.set(key, byTeacher)
            }
            const existing = byTeacher.get(teacherId)
            if (existing) {
                if (!existing.details.includes(detail)) {
                    existing.details.push(detail)
                }
            } else {
                byTeacher.set(teacherId, {
                    teacherId,
                    teacherName,
                    details: [detail],
                })
            }
        }

        for (const group of teacherGroups) {
            for (const rec of group.records) {
                const timeText =
                    rec.start_time && rec.end_time
                        ? `${rec.start_time.slice(0, 5)}–${rec.end_time.slice(0, 5)}`
                        : rec.time_slots && rec.time_slots.length > 0
                          ? `Ca ${rec.time_slots.join(', ')}`
                          : 'Cả ngày'
                const targetSlots =
                    rec.start_time && rec.end_time
                        ? inferSlotsFromTime(
                              rec.start_time,
                              rec.end_time,
                              configuredSlots,
                              false
                          )
                        : rec.time_slots && rec.time_slots.length > 0
                          ? rec.time_slots
                          : configuredSlots.map((sl) => sl.slot_number)

                if (rec.is_recurring && rec.day_of_week != null) {
                    const detail = rec.reason
                        ? `${timeText} · ${rec.reason}`
                        : timeText
                    for (const sl of targetSlots) {
                        addToCell(
                            rec.day_of_week,
                            sl,
                            group.teacherId,
                            group.teacherName,
                            detail
                        )
                    }
                } else if (rec.unavailable_date) {
                    const dParts = rec.unavailable_date.split('-')
                    const shortDate =
                        dParts.length === 3
                            ? `${dParts[2]}/${dParts[1]}`
                            : rec.unavailable_date
                    oneOffList.push({
                        id: rec.id,
                        teacherName: group.teacherName,
                        date: rec.unavailable_date,
                        timeText,
                        reason: rec.reason || '',
                    })
                    if (kind === 'once') {
                        const dt = new Date(`${rec.unavailable_date}T00:00:00`)
                        if (!Number.isNaN(dt.getTime())) {
                            const dayIdx = (dt.getDay() + 6) % 7
                            const detail = rec.reason
                                ? `${shortDate} · ${timeText} · ${rec.reason}`
                                : `${shortDate} · ${timeText}`
                            for (const sl of targetSlots) {
                                addToCell(
                                    dayIdx,
                                    sl,
                                    group.teacherId,
                                    group.teacherName,
                                    detail
                                )
                            }
                        }
                    }
                }
            }
        }

        const finalized = new Map<string, CellTeacherBusyItem[]>()
        for (const [key, byTeacher] of cellMap.entries()) {
            finalized.set(
                key,
                Array.from(byTeacher.values()).sort((a, b) =>
                    a.teacherName.localeCompare(b.teacherName, 'vi')
                )
            )
        }
        oneOffList.sort((a, b) => a.date.localeCompare(b.date))
        return { centerGrid: finalized, onceRecords: oneOffList }
    }, [teacherGroups, configuredSlots, kind])

    const toggleTeacher = (teacherId: string) => {
        setExpandedTeachers((prev) => ({
            ...prev,
            [teacherId]: !prev[teacherId],
        }))
    }

    const handleDelete = async (id: string, teacherName: string) => {
        const ok = await confirm({
            title: 'Xóa lịch bận giáo viên',
            message: `Bạn có chắc muốn xóa lịch bận này của ${teacherName}? Hệ thống có thể xếp giáo viên này dạy vào khung giờ đó ở lần chạy tới.`,
            confirmText: 'Xóa',
            cancelText: 'Hủy',
            type: 'danger',
        })
        if (!ok) return
        deleteMutation.mutate(id, {
            onError: (err: unknown) => {
                alert(
                    err instanceof Error
                        ? err.message
                        : 'Không thể xóa lịch bận lúc này.',
                    'Lỗi xóa lịch bận'
                )
            },
        })
    }

    if (!isOpen) return null

    const totalRecords = unavailData?.meta?.total ?? records.length
    const totalTeachers = new Set(records.map((r) => r.teacher_id)).size

    return (
        <div className={s.overlay} onClick={onClose}>
            <div
                className={s.modal}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Lịch bận giáo viên đã ghi nhận"
            >
                <div className={s.header}>
                    <div className={s.titleGroup}>
                        <h2 className={s.title}>
                            Lịch bận giáo viên đã ghi nhận
                        </h2>
                        <span className={s.countPill}>
                            {totalTeachers} giáo viên · {totalRecords} lịch bận
                        </span>
                    </div>
                    <button
                        type="button"
                        className={s.closeBtn}
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        &times;
                    </button>
                </div>

                <div className={s.filterBar}>
                    <input
                        type="search"
                        className={s.searchInput}
                        placeholder="Tìm theo tên giáo viên hoặc lý do..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    <div className={s.filterRight}>
                        <div className={s.viewModeGroup}>
                            <SegmentedControl
                                mode={cardMode}
                                variant="glass"
                                size="xs"
                                value={viewMode}
                                onChange={(val) => setViewMode(val as ViewMode)}
                                items={[
                                    {
                                        label: 'Theo giáo viên',
                                        value: 'by_teacher',
                                    },
                                    {
                                        label: 'Toàn trung tâm',
                                        value: 'center_overview',
                                    },
                                ]}
                            />
                            <SegmentedControl
                                mode={cardMode}
                                variant="glass"
                                size="xs"
                                value={kind}
                                onChange={(val) => setKind(val as FilterKind)}
                                items={[
                                    { label: 'Tất cả', value: 'all' },
                                    { label: 'Hàng tuần', value: 'recurring' },
                                    { label: 'Theo ngày', value: 'once' },
                                ]}
                            />
                        </div>
                        <span className={s.countHint}>
                            {teacherGroups.length} GV · {filteredRecordCount}{' '}
                            lịch bận
                        </span>
                    </div>
                </div>

                <div className={s.body}>
                    {viewMode === 'center_overview' ? (
                        <div className={s.centerOverview}>
                            <div className={s.centerHeaderRow}>
                                <div className={s.centerTitleBlock}>
                                    <h3 className={s.centerTitle}>
                                        Lưới lịch bận toàn trung tâm
                                    </h3>
                                    <p className={s.centerSubtitle}>
                                        {kind === 'once'
                                            ? 'Đang gom các lịch bận theo ngày cụ thể về thứ tương ứng trong tuần.'
                                            : 'Hiển thị các khung giờ lặp hàng tuần. Di chuột vào ô đỏ để xem danh sách giáo viên bận.'}
                                    </p>
                                </div>
                                <div className={s.centerLegend}>
                                    <span className={s.legendItem}>
                                        <span className={s.swatchFree} />
                                        Rảnh
                                    </span>
                                    <span className={s.legendItem}>
                                        <span className={s.legendSwatchLow} />1
                                        GV
                                    </span>
                                    <span className={s.legendItem}>
                                        <span className={s.legendSwatchMed} />2
                                        GV
                                    </span>
                                    <span className={s.legendItem}>
                                        <span className={s.legendSwatchHigh} />
                                        3+ GV
                                    </span>
                                </div>
                            </div>

                            {isLoading ? (
                                <div className={s.emptyState}>
                                    <p className={s.emptySubtitle}>
                                        Đang tải dữ liệu lịch bận toàn trung
                                        tâm...
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className={s.centerMatrixScroll}>
                                        <div className={s.centerMatrix}>
                                            <span
                                                className={s.centerMatrixCorner}
                                            >
                                                Ca học
                                            </span>
                                            {DAY_HEADERS.map((d, idx) => (
                                                <span
                                                    key={d}
                                                    className={s.centerDayHead}
                                                    title={DAYS_OF_WEEK[idx]}
                                                >
                                                    {d}
                                                </span>
                                            ))}

                                            {configuredSlots.map((slotDef) => {
                                                const slotNum =
                                                    slotDef.slot_number
                                                const slotLabel =
                                                    slotDef.label ||
                                                    `Ca ${slotNum}`
                                                return (
                                                    <React.Fragment
                                                        key={slotNum}
                                                    >
                                                        <div
                                                            className={
                                                                s.centerSlotMeta
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.centerSlotName
                                                                }
                                                            >
                                                                {slotLabel}
                                                            </span>
                                                            <span
                                                                className={
                                                                    s.centerSlotTime
                                                                }
                                                            >
                                                                {
                                                                    slotDef.start_time
                                                                }
                                                                –
                                                                {
                                                                    slotDef.end_time
                                                                }
                                                            </span>
                                                        </div>
                                                        {DAY_HEADERS.map(
                                                            (
                                                                dayShort,
                                                                dayIdx
                                                            ) => {
                                                                const busyList =
                                                                    centerGrid.get(
                                                                        `${dayIdx}-${slotNum}`
                                                                    ) ?? []
                                                                if (
                                                                    busyList.length ===
                                                                    0
                                                                ) {
                                                                    return (
                                                                        <div
                                                                            key={`${dayIdx}-${slotNum}`}
                                                                            className={
                                                                                s.centerCellFree
                                                                            }
                                                                            aria-label={`${DAYS_OF_WEEK[dayIdx]} ${slotLabel}: tất cả giáo viên rảnh`}
                                                                        >
                                                                            —
                                                                        </div>
                                                                    )
                                                                }
                                                                const intensityClass =
                                                                    busyList.length >=
                                                                    3
                                                                        ? s.centerCellHigh
                                                                        : busyList.length ===
                                                                            2
                                                                          ? s.centerCellMed
                                                                          : s.centerCellLow
                                                                const namesPreview =
                                                                    busyList
                                                                        .map(
                                                                            (
                                                                                t
                                                                            ) =>
                                                                                t.teacherName
                                                                        )
                                                                        .join(
                                                                            ', '
                                                                        )
                                                                return (
                                                                    <div
                                                                        key={`${dayIdx}-${slotNum}`}
                                                                        className={
                                                                            s.matrixCellWrap
                                                                        }
                                                                    >
                                                                        <StyledTooltip
                                                                            content={
                                                                                <div
                                                                                    className={
                                                                                        s.tooltipBox
                                                                                    }
                                                                                >
                                                                                    <div
                                                                                        className={
                                                                                            s.tooltipTitle
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            DAYS_OF_WEEK[
                                                                                                dayIdx
                                                                                            ]
                                                                                        }{' '}
                                                                                        ·{' '}
                                                                                        {
                                                                                            slotLabel
                                                                                        }{' '}
                                                                                        (
                                                                                        {
                                                                                            busyList.length
                                                                                        }{' '}
                                                                                        GV
                                                                                        bận)
                                                                                    </div>
                                                                                    <ul
                                                                                        className={
                                                                                            s.tooltipList
                                                                                        }
                                                                                    >
                                                                                        {busyList.map(
                                                                                            (
                                                                                                item
                                                                                            ) => (
                                                                                                <li
                                                                                                    key={
                                                                                                        item.teacherId
                                                                                                    }
                                                                                                    className={
                                                                                                        s.tooltipItem
                                                                                                    }
                                                                                                >
                                                                                                    <span
                                                                                                        className={
                                                                                                            s.tooltipTeacherName
                                                                                                        }
                                                                                                    >
                                                                                                        {
                                                                                                            item.teacherName
                                                                                                        }
                                                                                                    </span>
                                                                                                    <span
                                                                                                        className={
                                                                                                            s.tooltipDetail
                                                                                                        }
                                                                                                    >
                                                                                                        {item.details.join(
                                                                                                            ' / '
                                                                                                        )}
                                                                                                    </span>
                                                                                                </li>
                                                                                            )
                                                                                        )}
                                                                                    </ul>
                                                                                </div>
                                                                            }
                                                                        >
                                                                            <div
                                                                                className={`${s.centerCellBusy} ${intensityClass}`}
                                                                                tabIndex={
                                                                                    0
                                                                                }
                                                                                aria-label={`${dayShort} ${slotLabel}: ${busyList.length} giáo viên bận (${namesPreview})`}
                                                                            >
                                                                                {
                                                                                    busyList.length
                                                                                }{' '}
                                                                                GV
                                                                            </div>
                                                                        </StyledTooltip>
                                                                    </div>
                                                                )
                                                            }
                                                        )}
                                                    </React.Fragment>
                                                )
                                            })}
                                        </div>
                                    </div>

                                    {kind === 'all' &&
                                        onceRecords.length > 0 && (
                                            <div className={s.onceStrip}>
                                                <h4 className={s.panelTitle}>
                                                    Lịch bận theo ngày cụ thể (
                                                    {onceRecords.length})
                                                </h4>
                                                <div
                                                    className={s.onceStripList}
                                                >
                                                    {onceRecords.map((item) => (
                                                        <div
                                                            key={item.id}
                                                            className={
                                                                s.onceStripRow
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.onceStripDate
                                                                }
                                                            >
                                                                {item.date
                                                                    .split('-')
                                                                    .reverse()
                                                                    .join('/')}
                                                            </span>
                                                            <span
                                                                className={
                                                                    s.onceStripTeacher
                                                                }
                                                            >
                                                                {
                                                                    item.teacherName
                                                                }
                                                            </span>
                                                            <span
                                                                className={
                                                                    s.onceStripDetail
                                                                }
                                                            >
                                                                ·{' '}
                                                                {item.timeText}
                                                                {item.reason
                                                                    ? ` · ${item.reason}`
                                                                    : ''}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                </>
                            )}
                        </div>
                    ) : (
                        <div className={s.listContainer}>
                            {isLoading ? (
                                <div className={s.emptyState}>
                                    <p className={s.emptySubtitle}>
                                        Đang tải danh sách lịch bận giáo viên...
                                    </p>
                                </div>
                            ) : teacherGroups.length === 0 ? (
                                <div className={s.emptyState}>
                                    <p className={s.emptyTitle}>
                                        {records.length === 0
                                            ? 'Chưa có lịch bận giáo viên nào'
                                            : 'Không tìm thấy giáo viên phù hợp'}
                                    </p>
                                    <p className={s.emptySubtitle}>
                                        {records.length === 0
                                            ? 'Tất cả giáo viên hiện đều rảnh theo khung giờ hoạt động của trung tâm.'
                                            : 'Thử xóa từ khóa tìm kiếm hoặc đổi bộ lọc loại lịch bận.'}
                                    </p>
                                </div>
                            ) : (
                                teacherGroups.map((group) => {
                                    const isExpanded = Boolean(
                                        expandedTeachers[group.teacherId]
                                    )
                                    const visibleTags = group.records.slice(
                                        0,
                                        3
                                    )
                                    const extraTagCount =
                                        group.records.length -
                                        visibleTags.length

                                    // Map recurring blocked cells: "dayIdx-slot" -> reason[]
                                    const blockedReasons = new Map<
                                        string,
                                        string[]
                                    >()
                                    for (const rec of group.records) {
                                        if (
                                            !rec.is_recurring ||
                                            rec.day_of_week == null
                                        ) {
                                            continue
                                        }
                                        const targetSlots =
                                            rec.start_time && rec.end_time
                                                ? inferSlotsFromTime(
                                                      rec.start_time,
                                                      rec.end_time,
                                                      configuredSlots,
                                                      false
                                                  )
                                                : rec.time_slots &&
                                                    rec.time_slots.length > 0
                                                  ? rec.time_slots
                                                  : configuredSlots.map(
                                                        (sl) => sl.slot_number
                                                    )
                                        const reasonLabel =
                                            rec.start_time && rec.end_time
                                                ? `${rec.start_time.slice(0, 5)}–${rec.end_time.slice(0, 5)}${rec.reason ? ` · ${rec.reason}` : ''}`
                                                : rec.reason || 'Bận cố định'
                                        for (const sl of targetSlots) {
                                            const key = `${rec.day_of_week}-${sl}`
                                            const list =
                                                blockedReasons.get(key) ?? []
                                            list.push(reasonLabel)
                                            blockedReasons.set(key, list)
                                        }
                                    }

                                    return (
                                        <div
                                            key={group.teacherId}
                                            className={s.teacherGroup}
                                        >
                                            <button
                                                type="button"
                                                className={s.groupHeaderBtn}
                                                aria-expanded={isExpanded}
                                                onClick={() =>
                                                    toggleTeacher(
                                                        group.teacherId
                                                    )
                                                }
                                            >
                                                <span
                                                    className={`${s.chevron} ${isExpanded ? s.chevronOpen : ''}`}
                                                    aria-hidden="true"
                                                >
                                                    <svg
                                                        width="15"
                                                        height="15"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2.2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    >
                                                        <path d="m9 18 6-6-6-6" />
                                                    </svg>
                                                </span>

                                                <div className={s.teacherCell}>
                                                    <span
                                                        className={
                                                            s.teacherName
                                                        }
                                                    >
                                                        {group.teacherName}
                                                    </span>
                                                    {group.teacherEmail && (
                                                        <span
                                                            className={
                                                                s.teacherEmail
                                                            }
                                                        >
                                                            {group.teacherEmail}
                                                        </span>
                                                    )}
                                                </div>

                                                <span
                                                    className={s.groupCountPill}
                                                >
                                                    {group.records.length} lịch
                                                    bận
                                                </span>

                                                <div className={s.summaryTags}>
                                                    {visibleTags.map((rec) => (
                                                        <span
                                                            key={rec.id}
                                                            className={
                                                                s.summaryTag
                                                            }
                                                        >
                                                            {formatRecordSummaryTag(
                                                                rec
                                                            )}
                                                        </span>
                                                    ))}
                                                    {extraTagCount > 0 && (
                                                        <span
                                                            className={
                                                                s.summaryTag
                                                            }
                                                        >
                                                            +{extraTagCount}
                                                        </span>
                                                    )}
                                                </div>
                                            </button>

                                            {isExpanded && (
                                                <div
                                                    className={s.expandedPanel}
                                                >
                                                    {/* Visual weekly red grid */}
                                                    <div
                                                        className={s.matrixCard}
                                                    >
                                                        <div
                                                            className={
                                                                s.panelHeadingRow
                                                            }
                                                        >
                                                            <h3
                                                                className={
                                                                    s.panelTitle
                                                                }
                                                            >
                                                                Lưới lịch bận
                                                                tuần
                                                            </h3>
                                                            <span
                                                                className={
                                                                    s.legendRow
                                                                }
                                                            >
                                                                <span
                                                                    className={
                                                                        s.legendItem
                                                                    }
                                                                >
                                                                    <span
                                                                        className={
                                                                            s.swatchBlocked
                                                                        }
                                                                    />
                                                                    Bận
                                                                </span>
                                                                <span
                                                                    className={
                                                                        s.legendItem
                                                                    }
                                                                >
                                                                    <span
                                                                        className={
                                                                            s.swatchFree
                                                                        }
                                                                    />
                                                                    Rảnh
                                                                </span>
                                                            </span>
                                                        </div>

                                                        <div
                                                            className={
                                                                s.weeklyMatrix
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.matrixCorner
                                                                }
                                                            />
                                                            {DAY_HEADERS.map(
                                                                (d) => (
                                                                    <span
                                                                        key={d}
                                                                        className={
                                                                            s.matrixDayHead
                                                                        }
                                                                    >
                                                                        {d}
                                                                    </span>
                                                                )
                                                            )}
                                                            {configuredSlots.map(
                                                                (slotDef) => {
                                                                    const slot =
                                                                        slotDef.slot_number
                                                                    const slotLabel =
                                                                        slotDef.label ||
                                                                        `Ca ${slot}`
                                                                    return (
                                                                        <React.Fragment
                                                                            key={
                                                                                slot
                                                                            }
                                                                        >
                                                                            <span
                                                                                className={
                                                                                    s.matrixSlotLabel
                                                                                }
                                                                            >
                                                                                {
                                                                                    slotLabel
                                                                                }
                                                                            </span>
                                                                            {DAY_HEADERS.map(
                                                                                (
                                                                                    dayLabel,
                                                                                    dayIdx
                                                                                ) => {
                                                                                    const reasons =
                                                                                        blockedReasons.get(
                                                                                            `${dayIdx}-${slot}`
                                                                                        )
                                                                                    if (
                                                                                        !reasons
                                                                                    ) {
                                                                                        return (
                                                                                            <div
                                                                                                key={`${dayIdx}-${slot}`}
                                                                                                className={
                                                                                                    s.cellFree
                                                                                                }
                                                                                            />
                                                                                        )
                                                                                    }
                                                                                    return (
                                                                                        <div
                                                                                            key={`${dayIdx}-${slot}`}
                                                                                            className={
                                                                                                s.matrixCellWrap
                                                                                            }
                                                                                        >
                                                                                            <StyledTooltip
                                                                                                content={`${dayLabel} · ${slotLabel}: ${reasons.join('; ')}`}
                                                                                            >
                                                                                                <div
                                                                                                    className={
                                                                                                        s.cellBlocked
                                                                                                    }
                                                                                                    aria-label={`${dayLabel} ${slotLabel} bận: ${reasons.join('; ')}`}
                                                                                                >
                                                                                                    Bận
                                                                                                </div>
                                                                                            </StyledTooltip>
                                                                                        </div>
                                                                                    )
                                                                                }
                                                                            )}
                                                                        </React.Fragment>
                                                                    )
                                                                }
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Individual entries with delete */}
                                                    <div
                                                        className={
                                                            s.entriesCard
                                                        }
                                                    >
                                                        <h3
                                                            className={
                                                                s.panelTitle
                                                            }
                                                        >
                                                            Chi tiết các buổi
                                                            bận
                                                        </h3>
                                                        <div
                                                            className={
                                                                s.entryList
                                                            }
                                                        >
                                                            {group.records.map(
                                                                (rec) => {
                                                                    const dayLabel =
                                                                        rec.is_recurring
                                                                            ? rec.day_of_week !=
                                                                              null
                                                                                ? (DAYS_OF_WEEK[
                                                                                      rec
                                                                                          .day_of_week
                                                                                  ] ??
                                                                                  `Thứ ${rec.day_of_week}`)
                                                                                : '—'
                                                                            : (rec.unavailable_date ??
                                                                              '—')
                                                                    const slotLabel =
                                                                        rec.start_time &&
                                                                        rec.end_time
                                                                            ? `${rec.start_time.slice(0, 5)}–${rec.end_time.slice(0, 5)}`
                                                                            : rec.time_slots &&
                                                                                rec
                                                                                    .time_slots
                                                                                    .length >
                                                                                    0
                                                                              ? `Ca ${rec.time_slots.join(', ')}`
                                                                              : 'Cả ngày'

                                                                    return (
                                                                        <div
                                                                            key={
                                                                                rec.id
                                                                            }
                                                                            className={
                                                                                s.entryRow
                                                                            }
                                                                        >
                                                                            <div
                                                                                className={
                                                                                    s.entryInfo
                                                                                }
                                                                            >
                                                                                <div
                                                                                    className={
                                                                                        s.entryTopLine
                                                                                    }
                                                                                >
                                                                                    <span
                                                                                        className={`${s.typePill} ${rec.is_recurring ? '' : s.typePillOnce}`}
                                                                                    >
                                                                                        {rec.is_recurring
                                                                                            ? 'Hàng tuần'
                                                                                            : 'Theo ngày'}
                                                                                    </span>
                                                                                    <span
                                                                                        className={
                                                                                            s.timePrimary
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            dayLabel
                                                                                        }
                                                                                    </span>
                                                                                    <span
                                                                                        className={
                                                                                            s.slotText
                                                                                        }
                                                                                    >
                                                                                        ·{' '}
                                                                                        {
                                                                                            slotLabel
                                                                                        }
                                                                                    </span>
                                                                                </div>
                                                                                {rec.reason && (
                                                                                    <span
                                                                                        className={
                                                                                            s.reasonText
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            rec.reason
                                                                                        }
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                className={
                                                                                    s.deleteBtn
                                                                                }
                                                                                disabled={
                                                                                    deleteMutation.isPending
                                                                                }
                                                                                onClick={() =>
                                                                                    handleDelete(
                                                                                        rec.id,
                                                                                        group.teacherName
                                                                                    )
                                                                                }
                                                                            >
                                                                                Xóa
                                                                            </button>
                                                                        </div>
                                                                    )
                                                                }
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    )}
                </div>

                <div className={s.footer}>
                    <span className={s.footerNote}>
                        Hệ thống sẽ tự động tránh xếp giáo viên dạy vào các
                        khung giờ đã đánh dấu.
                    </span>
                    <button
                        type="button"
                        className={s.closeFooterBtn}
                        onClick={onClose}
                    >
                        Đóng
                    </button>
                </div>
            </div>
        </div>
    )
}

export default TeacherUnavailabilityModal
