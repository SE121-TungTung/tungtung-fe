import { useState, useCallback, useMemo, useEffect } from 'react'
import { useSearchParams, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

import s from './Class.module.css'

// Components
import TabMenu, { type TabItem } from '@/components/common/menu/TabMenu'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import TextType from '@/components/common/text/TextType'
import ClassScheduleTab from './tabs/ClassScheduleTab'
import ClassNewsTab from './tabs/ClassNewsTab'
import ClassMembersTab from './tabs/ClassMembersTab'
import { ClassMaterialsLibraryTab } from '@/pages/teacher/classes/tabs/ClassMaterialsLibraryTab'
import QrScannerModal from './modals/QrScannerModal'

// Helpers & API
import {
    mapClassSessions,
    filterTodaySessions,
    mapClassMembers,
} from './helpers/class.helpers'
import { getMyClasses } from '@/lib/users'
import { selfCheckIn, qrCheckInGlobal } from '@/lib/attendance'
import type { MyClass } from '@/types/user.types'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'

type ClassTabValue = 'schedule' | 'news' | 'materials' | 'members'

const VALID_TABS: ClassTabValue[] = ['schedule', 'news', 'materials', 'members']

const tabItems: TabItem[] = [
    { label: 'Lịch học', value: 'schedule' },
    { label: 'Bảng tin', value: 'news' },
    { label: 'Kho học liệu', value: 'materials' },
    { label: 'Thành viên', value: 'members' },
]

const LockSvg = () => (
    <svg
        width="36"
        height="36"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
)

const SwitchClassSvg = () => (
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
        <path d="M16 3h5v5" />
        <path d="M4 20L21 3" />
        <path d="M21 16v5h-5" />
        <path d="M15 15l6 6" />
        <path d="M4 4l5 5" />
    </svg>
)

const CloseSvg = () => (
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
)

const CheckSvg = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <polyline points="20 6 9 17 4 12" />
    </svg>
)

export default function ClassPage() {
    const [searchParams, setSearchParams] = useSearchParams()
    const { classId: routeClassId } = useParams<{ classId?: string }>()
    const rawTab = searchParams.get('tab')
    const activeTab: ClassTabValue = VALID_TABS.includes(
        rawTab as ClassTabValue
    )
        ? (rawTab as ClassTabValue)
        : 'schedule'

    const [selectedClassId, setSelectedClassId] = useState<string>(
        () => searchParams.get('classId') ?? routeClassId ?? ''
    )
    const [isClassModalOpen, setIsClassModalOpen] = useState(false)
    const [showGradientName, setShowGradientName] = useState(false)
    const [isQRScannerOpen, setIsQRScannerOpen] = useState(false)
    const { alert } = useDialog()
    const queryClient = useQueryClient()
    const theme = useUIStore((state) => state.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    useEffect(() => {
        if (!isClassModalOpen) return
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsClassModalOpen(false)
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isClassModalOpen])

    const handleTabChange = useCallback(
        (val: string) => {
            const nextTab = VALID_TABS.includes(val as ClassTabValue)
                ? (val as ClassTabValue)
                : 'schedule'
            const nextParams = new URLSearchParams(searchParams)
            nextParams.set('tab', nextTab)
            setSearchParams(nextParams, { replace: true })
        },
        [searchParams, setSearchParams]
    )

    const handleSelectClass = useCallback(
        (classId: string) => {
            setSelectedClassId(classId)
            const nextParams = new URLSearchParams(searchParams)
            nextParams.set('classId', classId)
            setSearchParams(nextParams, { replace: true })
            setIsClassModalOpen(false)
        },
        [searchParams, setSearchParams]
    )

    // 1. Fetch lớp học của học viên
    const {
        data: myClasses,
        isLoading: classesLoading,
        error: classesError,
    } = useQuery({
        queryKey: ['my-classes'],
        queryFn: getMyClasses,
    })

    const classList = useMemo<MyClass[]>(() => {
        if (Array.isArray(myClasses)) return myClasses as MyClass[]
        const wrapped = myClasses as { classes?: MyClass[] } | undefined
        if (Array.isArray(wrapped?.classes)) return wrapped.classes
        return []
    }, [myClasses])

    const currentClass = useMemo(() => {
        if (classList.length === 0) return undefined
        if (selectedClassId) {
            return (
                classList.find((c) => c.id === selectedClassId) ?? classList[0]
            )
        }
        return classList[0]
    }, [classList, selectedClassId])

    // 2. Data transformation qua pure helpers
    const allSessions = useMemo(
        () => mapClassSessions(currentClass),
        [currentClass]
    )
    const todaySessions = useMemo(
        () => filterTodaySessions(allSessions),
        [allSessions]
    )
    const classMembers = useMemo(
        () => mapClassMembers(currentClass),
        [currentClass]
    )

    // 3. Mutation điểm danh
    const checkInMutation = useMutation({
        mutationFn: ({
            sessionId,
            qrToken,
        }: {
            sessionId?: string
            qrToken?: string
        }) =>
            qrToken
                ? qrCheckInGlobal(qrToken)
                : selfCheckIn(sessionId!, undefined),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['my-classes'] })
            queryClient.invalidateQueries({
                queryKey: ['student-attendance-summary'],
            })
            alert(res.message || 'Điểm danh thành công!', 'Thành công')
            setIsQRScannerOpen(false)
        },
        onError: (err: unknown) => {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Có lỗi xảy ra khi điểm danh. Vui lòng thử lại!'
            alert(msg, 'Thất bại')
        },
    })

    const handleCheckInToday = useCallback(() => {
        const checkInTarget = todaySessions.find((s) => !s.attendanceTaken)
        if (!checkInTarget) {
            if (todaySessions.length === 0) {
                alert(
                    'Hôm nay bạn không có lịch học để điểm danh.',
                    'Thông báo'
                )
            } else {
                alert(
                    'Bạn đã điểm danh cho tất cả các buổi học hôm nay rồi!',
                    'Thông báo'
                )
            }
            return
        }
        checkInMutation.mutate({ sessionId: checkInTarget.id })
    }, [todaySessions, checkInMutation, alert])

    const handleQrCheckIn = useCallback(
        (qrToken: string) => {
            checkInMutation.mutate({ qrToken })
        },
        [checkInMutation]
    )

    const handleGreetingComplete = useCallback(() => {
        setShowGradientName(true)
    }, [])

    const className = currentClass?.name || 'Lớp học của tôi'

    const errorStatus = (classesError as { status?: number } | null)?.status
    if (classesError && errorStatus === 403) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.mainContent}>
                    <div className={s.upgradePlaceholder}>
                        <div className={s.upgradeCard}>
                            <div className={s.upgradeIcon}>
                                <LockSvg />
                            </div>
                            <h2 className={s.upgradeTitle}>
                                Yêu cầu nâng cấp tài khoản
                            </h2>
                            <p className={s.upgradeDescription}>
                                Tính năng Quản lý Lớp học chỉ dành cho Học viên
                                chính thức. Vui lòng đăng ký khóa học để mở khóa
                                lớp học, bảng tin và kho tài liệu.
                            </p>
                            <ButtonGlow
                                type="button"
                                variant="glass"
                                size="sm"
                                mode={cardMode}
                                glow={false}
                                onClick={() =>
                                    alert(
                                        'Vui lòng liên hệ trung tâm để được tư vấn!',
                                        'Thông báo'
                                    )
                                }
                            >
                                Tư vấn ngay
                            </ButtonGlow>
                        </div>
                    </div>
                </main>
            </div>
        )
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                {classList.length > 1 && currentClass && (
                    <div className={s.topActionBar}>
                        <ButtonGlow
                            type="button"
                            variant="glass"
                            size="sm"
                            mode={cardMode}
                            glow={false}
                            leftIcon={<SwitchClassSvg />}
                            onClick={() => setIsClassModalOpen(true)}
                        >
                            Đổi lớp ({classList.length})
                        </ButtonGlow>
                    </div>
                )}

                <div className={s.titleRow}>
                    <h1 className={s.pageTitle}>
                        {!classesLoading && currentClass ? (
                            <>
                                <TextType
                                    text="Xin chào, đây là "
                                    typingSpeed={50}
                                    loop={false}
                                    showCursor={!showGradientName}
                                    onSentenceComplete={handleGreetingComplete}
                                />
                                {showGradientName && (
                                    <TextType
                                        key={currentClass.id}
                                        as="span"
                                        className={s.gradientText}
                                        text={className}
                                        typingSpeed={70}
                                        loop={false}
                                    />
                                )}
                            </>
                        ) : classesLoading ? (
                            <span>Đang tải dữ liệu...</span>
                        ) : (
                            <span>Bạn chưa tham gia lớp học nào</span>
                        )}
                    </h1>
                </div>

                {currentClass && (
                    <div className={s.tabs}>
                        <TabMenu
                            items={tabItems}
                            value={activeTab}
                            onChange={handleTabChange}
                            variant="glass"
                            mode={cardMode}
                            activeStyle="underline"
                            fullWidth
                        />
                    </div>
                )}

                {classesLoading ? (
                    <div className={s.placeholderContent}>
                        <div className={s.placeholderBox}>
                            <div className="spinner"></div>
                            <p>Đang tải thông tin lớp học...</p>
                        </div>
                    </div>
                ) : currentClass ? (
                    <div key={currentClass.id} className={s.tabContentWrapper}>
                        {activeTab === 'schedule' && (
                            <ClassScheduleTab
                                classId={currentClass.id}
                                rawSessions={(currentClass.sessions ?? []).map(
                                    (ses) => ({
                                        id: String(ses.id),
                                        session_date: ses.session_date,
                                        start_time: ses.start_time,
                                        end_time: ses.end_time,
                                        topic:
                                            (
                                                ses as {
                                                    topic?: string
                                                    title?: string
                                                }
                                            ).topic ??
                                            (ses as { title?: string }).title ??
                                            null,
                                        status: ses.status,
                                        lesson_summary:
                                            (
                                                ses as {
                                                    lesson_summary?:
                                                        string | null
                                                }
                                            ).lesson_summary ?? null,
                                        homework_assigned:
                                            (
                                                ses as {
                                                    homework_assigned?:
                                                        string | null
                                                }
                                            ).homework_assigned ?? null,
                                        makeup_for_session_id:
                                            (
                                                ses as {
                                                    makeup_for_session_id?:
                                                        string | null
                                                }
                                            ).makeup_for_session_id ?? null,
                                    })
                                )}
                                todaySessions={todaySessions}
                                allSessions={allSessions}
                                onOpenQrScanner={() => setIsQRScannerOpen(true)}
                                onCheckInToday={handleCheckInToday}
                            />
                        )}
                        {activeTab === 'news' && (
                            <ClassNewsTab classId={currentClass.id} />
                        )}
                        {activeTab === 'materials' && (
                            <ClassMaterialsLibraryTab
                                classId={currentClass.id}
                            />
                        )}
                        {activeTab === 'members' && (
                            <ClassMembersTab members={classMembers} />
                        )}
                    </div>
                ) : (
                    <div className={s.placeholderContent}>
                        <div className={s.placeholderBox}>
                            <h2>Chưa có lớp học</h2>
                            <p>
                                Hiện tại bạn chưa được thêm vào lớp học nào
                                trong hệ thống.
                            </p>
                        </div>
                    </div>
                )}
            </main>

            <QrScannerModal
                isOpen={isQRScannerOpen}
                onClose={() => setIsQRScannerOpen(false)}
                onCheckIn={handleQrCheckIn}
                isSubmitting={checkInMutation.isPending}
            />

            {isClassModalOpen && currentClass && (
                <div
                    className={s.classModalOverlay}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setIsClassModalOpen(false)
                        }
                    }}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="switch-class-modal-title"
                >
                    <div className={s.classModalBox}>
                        <div className={s.classModalHeader}>
                            <h2
                                id="switch-class-modal-title"
                                className={s.classModalTitle}
                            >
                                Chọn lớp học ({classList.length})
                            </h2>
                            <button
                                type="button"
                                className={s.classModalClose}
                                onClick={() => setIsClassModalOpen(false)}
                                aria-label="Đóng"
                            >
                                <CloseSvg />
                            </button>
                        </div>

                        <div className={s.classOptionList}>
                            {classList.map((cls) => {
                                const isSelected = cls.id === currentClass.id
                                const sessionCount = cls.sessions?.length ?? 0
                                return (
                                    <button
                                        key={cls.id}
                                        type="button"
                                        className={`${s.classOptionCard} ${isSelected ? s.classOptionActive : ''}`}
                                        onClick={() =>
                                            handleSelectClass(cls.id)
                                        }
                                    >
                                        <div className={s.classOptionInfo}>
                                            <div className={s.classOptionName}>
                                                {cls.name}
                                            </div>
                                            <div className={s.classOptionMeta}>
                                                {cls.course_name && (
                                                    <span>
                                                        {cls.course_name}
                                                    </span>
                                                )}
                                                {cls.teacher?.full_name && (
                                                    <span>
                                                        GV:{' '}
                                                        {cls.teacher.full_name}
                                                    </span>
                                                )}
                                                <span>
                                                    {sessionCount} buổi học
                                                </span>
                                            </div>
                                        </div>

                                        {isSelected && (
                                            <span
                                                className={s.classOptionBadge}
                                            >
                                                <CheckSvg />
                                                Đang xem
                                            </span>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
