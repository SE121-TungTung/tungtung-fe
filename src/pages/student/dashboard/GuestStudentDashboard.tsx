import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { testApi } from '@/lib/test'
import { getMyQuotas } from '@/lib/users'
import { publicApi, type PublicClass, type PublicCourse } from '@/lib/public'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import { getMyEnrollments, selfEnrollClass } from '@/lib/enrollments'
import { getMyInvoices } from '@/lib/finance'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import type { TestAttemptHistoryResponse } from '@/types/test.types'
import Card from '@/components/common/card/Card'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import TextType from '@/components/common/text/TextType'
import UpgradeConsultationModal from '@/components/feature/guest/UpgradeConsultationModal'
import BookOpenIcon from '@/assets/Book Open.svg'
import MicrophoneIcon from '@/assets/Microphone.svg'
import ChartBarIcon from '@/assets/Chart Bar.svg'
import CardIcon from '@/assets/Card.svg'
import s from './GuestStudentDashboard.module.css'

interface LearningToolShortcut {
    id: string
    title: string
    subtitle: string
    href: string
    icon: string
    badge?: string
}

const FREE_LEARNING_TOOLS: LearningToolShortcut[] = [
    {
        id: 'tests',
        title: 'Luyện thi IELTS thử',
        subtitle: 'Listening, Reading, Writing chấm ngay',
        href: '/student/tests',
        icon: BookOpenIcon,
    },
    {
        id: 'flashcards',
        title: 'Flashcards FSRS',
        subtitle: 'Ôn từ vựng lặp lại ngắt quãng',
        href: '/student/flashcards',
        icon: CardIcon,
    },
    {
        id: 'pronunciation',
        title: 'Luyện phát âm AI',
        subtitle: 'Chấm điểm âm vị IPA chi tiết',
        href: '/student/pronunciation',
        icon: MicrophoneIcon,
        badge: '10 lượt/ngày',
    },
    {
        id: 'adaptive',
        title: 'Đánh giá năng lực CAT',
        subtitle: 'Ước lượng band điểm nhanh',
        href: '/student/adaptive-quiz',
        icon: ChartBarIcon,
    },
]

const UPGRADE_HIGHLIGHTS = [
    'Lớp học IELTS 8.5+',
    'Chấm Writing & Speaking đầy đủ',
    'Lộ trình AI cá nhân hóa',
]

const LEVEL_LABELS: Record<string, string> = {
    beginner: 'Beginner',
    elementary: 'Elementary',
    intermediate: 'Intermediate',
    upper_intermediate: 'Upper-Intermediate',
    advanced: 'Advanced',
    proficiency: 'Proficiency',
}

function formatLevel(level?: string): string {
    if (!level) return 'IELTS'
    return LEVEL_LABELS[level.toLowerCase()] || level
}

function formatVnd(amount: number): string {
    if (!Number.isFinite(amount) || amount <= 0) return 'Liên hệ'
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(amount)
}

function formatStartDate(dateStr?: string | null): string {
    if (!dateStr) return 'Đang cập nhật'
    const parsed = new Date(dateStr)
    if (Number.isNaN(parsed.getTime())) return dateStr
    return parsed.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}

function formatAttemptStatus(status: string): string {
    const normalized = status?.toLowerCase()
    if (normalized === 'graded') return 'Đã chấm'
    if (normalized === 'submitted') return 'Đã nộp'
    if (normalized === 'in_progress') return 'Đang làm'
    return status || 'Hoàn thành'
}

export default function GuestStudentDashboard() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { alert, confirm } = useDialog()
    const [searchParams, setSearchParams] = useSearchParams()
    const user = useSession((state) => state.user)
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [showUpgradeModal, setShowUpgradeModal] = useState(false)
    const [modalNotes, setModalNotes] = useState('')
    const [modalContext, setModalContext] = useState('GUEST_STUDENT_DASHBOARD')
    const [enrollingClassId, setEnrollingClassId] = useState<string | null>(
        null
    )

    useEffect(() => {
        if (searchParams.get('upgrade') === '1') {
            setModalContext('GUEST_STUDENT_DASHBOARD')
            setModalNotes('')
            setShowUpgradeModal(true)
            const next = new URLSearchParams(searchParams)
            next.delete('upgrade')
            setSearchParams(next, { replace: true })
        }
    }, [searchParams, setSearchParams])

    const { data: attemptsData, isLoading: attemptsLoading } = useQuery({
        queryKey: ['my_attempts', 'guest_student'],
        queryFn: () => testApi.getMyAttempts({ limit: 5 }),
    })

    const { data: quotasData, isLoading: quotasLoading } = useQuery({
        queryKey: ['my_quotas', user?.id],
        queryFn: getMyQuotas,
        enabled: !!user,
    })

    const { data: openClasses = [], isLoading: classesLoading } = useQuery({
        queryKey: ['public_classes_open'],
        queryFn: () => publicApi.getClasses(),
    })

    const { data: publicCourses = [] } = useQuery({
        queryKey: ['public_courses'],
        queryFn: () => publicApi.getCourses(),
    })

    const { data: adaptiveRes } = useQuery({
        queryKey: ['my_adaptive_sessions', user?.id],
        queryFn: () => adaptiveQuizApi.listSessions(undefined, 1, 20),
        enabled: !!user,
    })

    const { data: myEnrollments = [] } = useQuery({
        queryKey: ['my_enrollments', user?.id],
        queryFn: () => getMyEnrollments(),
        enabled: !!user,
    })

    const { data: invoicesRes } = useQuery({
        queryKey: ['my_invoices_preview', user?.id],
        queryFn: () => getMyInvoices(1, 5),
        enabled: !!user,
    })

    const latestPlacement = useMemo(() => {
        const list = adaptiveRes?.data ?? []
        return (
            list.find(
                (item) =>
                    item.purpose === 'placement' &&
                    item.status === 'completed' &&
                    item.items_administered > 0
            ) ?? null
        )
    }, [adaptiveRes])

    const suggestedCourse = latestPlacement?.report?.suggested_course ?? null

    const enrollmentStatusByClass = useMemo(() => {
        const map = new Map<string, string>()
        for (const e of myEnrollments) {
            if (e.status !== 'dropped' && e.status !== 'rejected') {
                map.set(e.class_id, e.status)
            }
        }
        return map
    }, [myEnrollments])

    const pendingApprovalEnrollments = useMemo(
        () => myEnrollments.filter((e) => e.status === 'pending_approval'),
        [myEnrollments]
    )

    const pendingInvoice = useMemo(() => {
        return (invoicesRes?.data ?? []).find(
            (inv) => String(inv.status).toLowerCase() === 'pending'
        )
    }, [invoicesRes])

    const sortedOpenClasses = useMemo(() => {
        if (!suggestedCourse) return openClasses
        const copy = [...openClasses]
        const isMatch = (cls: PublicClass) =>
            (suggestedCourse.id && cls.course_id === suggestedCourse.id) ||
            (suggestedCourse.level &&
                cls.course_level.toLowerCase() ===
                    suggestedCourse.level.toLowerCase())
        copy.sort((a, b) => Number(isMatch(b)) - Number(isMatch(a)))
        return copy
    }, [openClasses, suggestedCourse])

    const isClassRecommended = (cls: PublicClass): boolean => {
        if (!suggestedCourse) return false
        return Boolean(
            (suggestedCourse.id && cls.course_id === suggestedCourse.id) ||
            (suggestedCourse.level &&
                cls.course_level.toLowerCase() ===
                    suggestedCourse.level.toLowerCase())
        )
    }

    const openConsultFor = (context: string, note: string) => {
        setModalContext(context)
        setModalNotes(note)
        setShowUpgradeModal(true)
    }

    const handleSelfEnroll = async (cls: PublicClass) => {
        const accepted = await confirm({
            title: 'Gửi yêu cầu ghi danh lớp học',
            message: `Bạn muốn đăng ký lớp "${cls.name}" (khai giảng dự kiến ${formatStartDate(cls.start_date)}, học phí ${formatVnd(cls.fee_amount)})? Sau khi Học vụ duyệt, hóa đơn học phí sẽ xuất hiện ở mục Tài chính.`,
            confirmText: 'Gửi yêu cầu ghi danh',
            cancelText: 'Hủy',
            type: 'confirm',
        })
        if (!accepted) return

        setEnrollingClassId(cls.id)
        try {
            await selfEnrollClass({ class_id: cls.id })
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['my_enrollments', user?.id],
                }),
                queryClient.invalidateQueries({
                    queryKey: ['my_invoices_preview', user?.id],
                }),
                queryClient.invalidateQueries({
                    queryKey: ['public_classes_open'],
                }),
            ])
            await alert(
                'Đã gửi yêu cầu ghi danh! Vui lòng chờ Học vụ duyệt để nhận hóa đơn học phí và tiến hành thanh toán.',
                'Đang chờ duyệt'
            )
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể gửi yêu cầu ghi danh lúc này. Vui lòng thử lại.'
            await alert(msg, 'Không thể ghi danh')
        } finally {
            setEnrollingClassId(null)
        }
    }

    const handleApplyCourse = (course: PublicCourse) => {
        const params = new URLSearchParams({
            courseName: course.name,
            level: formatLevel(course.level),
        })
        navigate(`/student/placement-test?${params.toString()}`)
    }

    const attempts = (attemptsData?.items ?? []) as TestAttemptHistoryResponse[]
    const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()
    const displayName = fullName || 'Học viên trải nghiệm'

    const chatbotUsed = quotasData?.chatbot?.used ?? 0
    const chatbotLimit = quotasData?.chatbot?.limit ?? 10
    const pronUsed = quotasData?.pronunciation?.used ?? 0
    const pronLimit = quotasData?.pronunciation?.limit ?? 10

    const calcPct = (used: number, limit: number | null) => {
        if (!limit || limit <= 0) return 0
        return Math.min(100, Math.round((used / limit) * 100))
    }

    useRegisterPageContext({
        page_name: 'Bảng điều khiển tài khoản miễn phí',
        entity_type: 'dashboard',
        summary: `Đã làm ${attempts.length} bài thi thử gần đây. Hạn mức Chatbot ${chatbotUsed}/${chatbotLimit}, Phát âm AI ${pronUsed}/${pronLimit}. Có ${openClasses.length} lớp đang mở đăng ký.`,
        metrics: {
            'Bài thi gần đây': String(attempts.length),
            'Lớp đang mở': String(openClasses.length),
            'Chatbot hôm nay': `${chatbotUsed}/${chatbotLimit}`,
            'Phát âm hôm nay': `${pronUsed}/${pronLimit}`,
        },
        highlights: UPGRADE_HIGHLIGHTS,
    })

    return (
        <div className={s.dashboard}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                <span className={`${s.ambientOrb} ${s.orbCyan}`} />
            </div>

            <main className={s.mainContent}>
                <header className={s.heroHeader}>
                    <span className={s.roleBadge}>Tài khoản miễn phí</span>
                    <h1 className={s.welcomeMessage}>
                        <TextType
                            text="Xin chào, "
                            typingSpeed={42}
                            loop={false}
                            showCursor={false}
                        />
                        <span className={s.gradientText}>{displayName}</span>
                    </h1>
                </header>

                {pendingInvoice ? (
                    <div className={s.pendingInvoiceBar} role="status">
                        <div className={s.pendingInvoiceInfo}>
                            <span className={s.pendingInvoiceTitle}>
                                Bạn có hóa đơn học phí đang chờ thanh toán
                            </span>
                            <span className={s.pendingInvoiceSub}>
                                {pendingInvoice.course_name || 'Lớp học'} ·{' '}
                                {formatVnd(Number(pendingInvoice.final_amount))}
                            </span>
                        </div>
                        <ButtonPrimary
                            onClick={() =>
                                navigate('/student/finance/invoices')
                            }
                        >
                            Thanh toán hóa đơn ngay
                        </ButtonPrimary>
                    </div>
                ) : (
                    pendingApprovalEnrollments.length > 0 && (
                        <div className={s.pendingApprovalBar} role="status">
                            <div className={s.pendingInvoiceInfo}>
                                <span className={s.pendingInvoiceTitle}>
                                    Bạn có {pendingApprovalEnrollments.length}{' '}
                                    yêu cầu ghi danh đang chờ Học vụ duyệt
                                </span>
                                <span className={s.pendingInvoiceSub}>
                                    {pendingApprovalEnrollments
                                        .map((e) => e.class_name || 'Lớp học')
                                        .join(', ')}{' '}
                                    — Hóa đơn sẽ được phát hành ngay sau khi
                                    duyệt.
                                </span>
                            </div>
                        </div>
                    )
                )}

                <div className={s.catalogSection}>
                    <Card
                        variant="glass"
                        mode={uiMode}
                        title="Khóa học & Lớp đang mở đăng ký"
                        controls={
                            latestPlacement ? (
                                <ButtonGhost
                                    mode={uiMode}
                                    onClick={() =>
                                        navigate(
                                            `/student/adaptive-quiz/${latestPlacement.id}/result`
                                        )
                                    }
                                >
                                    Xem kết quả Placement
                                </ButtonGhost>
                            ) : (
                                <ButtonGhost
                                    mode={uiMode}
                                    onClick={() =>
                                        navigate('/student/placement-test')
                                    }
                                >
                                    Làm Placement Test
                                </ButtonGhost>
                            )
                        }
                    >
                        {latestPlacement ? (
                            <div className={s.placementStrip}>
                                <div className={s.placementSummary}>
                                    <span className={s.placementPill}>
                                        Band{' '}
                                        {latestPlacement.estimated_band
                                            ? latestPlacement.estimated_band.toFixed(
                                                  1
                                              )
                                            : '--'}
                                    </span>
                                    <span className={s.placementText}>
                                        {suggestedCourse
                                            ? `Khóa học đề xuất: ${suggestedCourse.name}`
                                            : 'Bạn đã hoàn thành Placement Test và có thể tự ghi danh lớp phù hợp bên dưới.'}
                                    </span>
                                </div>
                                <ButtonGhost
                                    mode={uiMode}
                                    onClick={() =>
                                        openConsultFor(
                                            'GUEST_PLACEMENT_CONSULT',
                                            `Đã hoàn thành Placement Test (Band ${
                                                latestPlacement.estimated_band?.toFixed(
                                                    1
                                                ) ?? '--'
                                            }). Nhờ Admin tư vấn lớp phù hợp.`
                                        )
                                    }
                                >
                                    Liên hệ Admin tư vấn
                                </ButtonGhost>
                            </div>
                        ) : (
                            <div className={s.placementStrip}>
                                <span className={s.placementText}>
                                    Hoàn thành kiểm tra xếp lớp để hệ thống gợi
                                    ý khóa học phù hợp và mở khóa tự ghi danh,
                                    hoặc liên hệ Admin để được ghi danh nhanh.
                                </span>
                                <div className={s.placementActions}>
                                    <ButtonPrimary
                                        onClick={() =>
                                            navigate('/student/placement-test')
                                        }
                                    >
                                        Làm Placement Test
                                    </ButtonPrimary>
                                    <ButtonGhost
                                        mode={uiMode}
                                        onClick={() =>
                                            openConsultFor(
                                                'GUEST_DASHBOARD_ADMIN_ENROLL',
                                                'Nhờ Admin tư vấn khóa học và hỗ trợ ghi danh / mở bài xếp lớp.'
                                            )
                                        }
                                    >
                                        Liên hệ Admin tư vấn
                                    </ButtonGhost>
                                </div>
                            </div>
                        )}

                        {classesLoading ? (
                            <p className={s.mutedText}>
                                Đang tải danh sách lớp đang mở...
                            </p>
                        ) : sortedOpenClasses.length > 0 ? (
                            <div className={s.classesGrid}>
                                {sortedOpenClasses.map((cls) => {
                                    const recommended = isClassRecommended(cls)
                                    const enrollStatus =
                                        enrollmentStatusByClass.get(cls.id)
                                    const isPendingApproval =
                                        enrollStatus === 'pending_approval'
                                    const enrolled = Boolean(
                                        enrollStatus &&
                                        enrollStatus !== 'pending_approval'
                                    )
                                    const isFull = cls.available_spots <= 0
                                    const isBusy = enrollingClassId === cls.id
                                    return (
                                        <div
                                            key={cls.id}
                                            className={s.classCard}
                                        >
                                            <div className={s.classHeader}>
                                                <div className={s.classBadges}>
                                                    <span
                                                        className={s.levelBadge}
                                                    >
                                                        {formatLevel(
                                                            cls.course_level
                                                        )}
                                                    </span>
                                                    <span
                                                        className={s.modeBadge}
                                                    >
                                                        {cls.is_online
                                                            ? 'Online'
                                                            : 'Offline'}
                                                    </span>
                                                    {recommended && (
                                                        <span
                                                            className={
                                                                s.recommendedBadge
                                                            }
                                                        >
                                                            Phù hợp trình độ
                                                        </span>
                                                    )}
                                                    {isPendingApproval && (
                                                        <span
                                                            className={
                                                                s.pendingApprovalBadge
                                                            }
                                                        >
                                                            Chờ duyệt ghi danh
                                                        </span>
                                                    )}
                                                    {enrolled && (
                                                        <span
                                                            className={
                                                                s.enrolledBadge
                                                            }
                                                        >
                                                            Đã ghi danh
                                                        </span>
                                                    )}
                                                </div>
                                                <h3 className={s.classTitle}>
                                                    {cls.name}
                                                </h3>
                                                <p className={s.classCourse}>
                                                    {cls.course_name}
                                                </p>
                                            </div>

                                            <div className={s.classDateRow}>
                                                <svg
                                                    width="14"
                                                    height="14"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.8"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    aria-hidden="true"
                                                >
                                                    <rect
                                                        x="3"
                                                        y="4"
                                                        width="18"
                                                        height="18"
                                                        rx="2"
                                                    />
                                                    <line
                                                        x1="16"
                                                        y1="2"
                                                        x2="16"
                                                        y2="6"
                                                    />
                                                    <line
                                                        x1="8"
                                                        y1="2"
                                                        x2="8"
                                                        y2="6"
                                                    />
                                                    <line
                                                        x1="3"
                                                        y1="10"
                                                        x2="21"
                                                        y2="10"
                                                    />
                                                </svg>
                                                <span>
                                                    Khai giảng dự kiến:{' '}
                                                    <strong>
                                                        {formatStartDate(
                                                            cls.start_date
                                                        )}
                                                    </strong>{' '}
                                                    · {cls.sessions_per_week}{' '}
                                                    buổi/tuần
                                                </span>
                                            </div>

                                            <div className={s.classMetaRow}>
                                                <span>
                                                    Học phí:{' '}
                                                    <strong>
                                                        {formatVnd(
                                                            cls.fee_amount
                                                        )}
                                                    </strong>
                                                </span>
                                                <span>
                                                    Còn trống:{' '}
                                                    <strong>
                                                        {cls.available_spots}/
                                                        {cls.max_students}
                                                    </strong>
                                                </span>
                                            </div>

                                            <div className={s.classActions}>
                                                {enrolled ? (
                                                    <ButtonPrimary
                                                        onClick={() =>
                                                            navigate(
                                                                '/student/finance/invoices'
                                                            )
                                                        }
                                                    >
                                                        Xem hóa đơn
                                                    </ButtonPrimary>
                                                ) : isPendingApproval ? (
                                                    <ButtonPrimary disabled>
                                                        Đang chờ Học vụ duyệt
                                                    </ButtonPrimary>
                                                ) : latestPlacement ? (
                                                    <ButtonPrimary
                                                        disabled={
                                                            isFull || isBusy
                                                        }
                                                        onClick={() =>
                                                            void handleSelfEnroll(
                                                                cls
                                                            )
                                                        }
                                                    >
                                                        {isBusy
                                                            ? 'Đang gửi...'
                                                            : isFull
                                                              ? 'Đã đủ sĩ số'
                                                              : 'Đăng ký chờ duyệt'}
                                                    </ButtonPrimary>
                                                ) : (
                                                    <ButtonPrimary
                                                        onClick={() =>
                                                            navigate(
                                                                `/student/placement-test?${new URLSearchParams(
                                                                    {
                                                                        courseName:
                                                                            cls.course_name,
                                                                        level: formatLevel(
                                                                            cls.course_level
                                                                        ),
                                                                    }
                                                                ).toString()}`
                                                            )
                                                        }
                                                    >
                                                        Đánh giá & Đăng ký
                                                    </ButtonPrimary>
                                                )}
                                                <ButtonGhost
                                                    mode={uiMode}
                                                    onClick={() =>
                                                        openConsultFor(
                                                            'GUEST_CLASS_INQUIRY',
                                                            `Quan tâm lớp "${cls.name}" (${cls.course_name}). Nhờ Admin tư vấn lịch học và thủ tục ghi danh.`
                                                        )
                                                    }
                                                >
                                                    {latestPlacement
                                                        ? 'Tư vấn'
                                                        : 'Hỏi tư vấn'}
                                                </ButtonGhost>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        ) : publicCourses.length > 0 ? (
                            <div className={s.classesGrid}>
                                {publicCourses.map((course) => (
                                    <div
                                        key={course.id}
                                        className={s.classCard}
                                    >
                                        <div className={s.classHeader}>
                                            <div className={s.classBadges}>
                                                <span className={s.levelBadge}>
                                                    {formatLevel(course.level)}
                                                </span>
                                            </div>
                                            <h3 className={s.classTitle}>
                                                {course.name}
                                            </h3>
                                            {course.description && (
                                                <p className={s.classCourse}>
                                                    {course.description}
                                                </p>
                                            )}
                                        </div>
                                        <div className={s.classMetaRow}>
                                            <span>
                                                Học phí:{' '}
                                                <strong>
                                                    {formatVnd(
                                                        course.fee_amount
                                                    )}
                                                </strong>
                                            </span>
                                            <span>
                                                Thời lượng:{' '}
                                                <strong>
                                                    {course.duration_hours} giờ
                                                </strong>
                                            </span>
                                        </div>
                                        <div className={s.classActions}>
                                            <ButtonPrimary
                                                onClick={() =>
                                                    handleApplyCourse(course)
                                                }
                                            >
                                                Đánh giá & Đăng ký
                                            </ButtonPrimary>
                                            <ButtonGhost
                                                mode={uiMode}
                                                onClick={() =>
                                                    openConsultFor(
                                                        'GUEST_COURSE_INQUIRY',
                                                        `Quan tâm khóa học "${course.name}". Hiện chưa có lớp mở, nhờ Admin tư vấn lịch khai giảng.`
                                                    )
                                                }
                                            >
                                                Hỏi tư vấn
                                            </ButtonGhost>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className={s.mutedText}>
                                Hiện chưa có lớp đang mở đăng ký. Bạn có thể gửi
                                yêu cầu tư vấn để Admin hỗ trợ xếp lớp.
                            </p>
                        )}
                    </Card>
                </div>

                <div className={s.mainGrid}>
                    <div className={s.leftColumn}>
                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Luyện tập nhanh"
                        >
                            <div className={s.toolsGrid}>
                                {FREE_LEARNING_TOOLS.map((tool) => (
                                    <button
                                        key={tool.id}
                                        type="button"
                                        className={s.toolCard}
                                        onClick={() => navigate(tool.href)}
                                    >
                                        <div className={s.toolHeader}>
                                            <img
                                                src={tool.icon}
                                                alt=""
                                                className={s.toolIcon}
                                                aria-hidden="true"
                                            />
                                            {tool.badge && (
                                                <span className={s.toolBadge}>
                                                    {tool.badge}
                                                </span>
                                            )}
                                        </div>
                                        <div className={s.toolTitle}>
                                            {tool.title}
                                        </div>
                                        <div className={s.toolSubtitle}>
                                            {tool.subtitle}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Nâng cấp tài khoản chính thức"
                        >
                            <div className={s.highlightChips}>
                                {UPGRADE_HIGHLIGHTS.map((label) => (
                                    <span
                                        key={label}
                                        className={s.highlightChip}
                                    >
                                        {label}
                                    </span>
                                ))}
                            </div>
                            <div className={s.upgradeActionRow}>
                                <ButtonPrimary
                                    onClick={() =>
                                        openConsultFor(
                                            'GUEST_STUDENT_DASHBOARD',
                                            ''
                                        )
                                    }
                                >
                                    Đăng ký tư vấn & Nâng cấp
                                </ButtonPrimary>
                            </div>
                        </Card>
                    </div>

                    <div className={s.rightColumn}>
                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Hạn mức miễn phí hôm nay"
                        >
                            {quotasLoading ? (
                                <p className={s.mutedText}>
                                    Đang tải thông tin hạn mức...
                                </p>
                            ) : (
                                <div className={s.quotaList}>
                                    <div className={s.quotaItem}>
                                        <div className={s.quotaHeader}>
                                            <span className={s.quotaLabel}>
                                                Trợ lý AI Chatbot
                                            </span>
                                            <span className={s.quotaValue}>
                                                {chatbotUsed}/{chatbotLimit}{' '}
                                                lượt
                                            </span>
                                        </div>
                                        <div className={s.progressTrack}>
                                            <div
                                                className={s.progressFill}
                                                style={{
                                                    width: `${calcPct(chatbotUsed, chatbotLimit)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div className={s.quotaItem}>
                                        <div className={s.quotaHeader}>
                                            <span className={s.quotaLabel}>
                                                Luyện phát âm IPA
                                            </span>
                                            <span className={s.quotaValue}>
                                                {pronUsed}/{pronLimit} lượt
                                            </span>
                                        </div>
                                        <div className={s.progressTrack}>
                                            <div
                                                className={s.progressFillAccent}
                                                style={{
                                                    width: `${calcPct(pronUsed, pronLimit)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </Card>

                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Lịch sử bài thi thử"
                            controls={
                                <ButtonGhost
                                    mode={uiMode}
                                    onClick={() => navigate('/student/tests')}
                                >
                                    Thi thử tiếp
                                </ButtonGhost>
                            }
                        >
                            {attemptsLoading ? (
                                <p className={s.mutedText}>
                                    Đang tải lịch sử bài thi...
                                </p>
                            ) : attempts.length === 0 ? (
                                <div className={s.emptyHistory}>
                                    <p className={s.mutedText}>
                                        Bạn chưa có bài thi thử nào trong tài
                                        khoản này.
                                    </p>
                                    <ButtonPrimary
                                        onClick={() =>
                                            navigate('/student/tests')
                                        }
                                    >
                                        Làm bài kiểm tra đầu tiên
                                    </ButtonPrimary>
                                </div>
                            ) : (
                                <div className={s.historyList}>
                                    {attempts.map((attempt) => (
                                        <button
                                            key={attempt.id}
                                            type="button"
                                            className={s.historyItem}
                                            onClick={() =>
                                                navigate(
                                                    `/student/tests/results/${attempt.id}`
                                                )
                                            }
                                        >
                                            <div className={s.historyMeta}>
                                                <div className={s.historyTitle}>
                                                    {attempt.test_title ||
                                                        'Bài kiểm tra IELTS'}
                                                </div>
                                                <div className={s.historySub}>
                                                    Điểm:{' '}
                                                    {attempt.score !== null &&
                                                    attempt.score !== undefined
                                                        ? Number(
                                                              attempt.score
                                                          ).toFixed(1)
                                                        : 'Đang cập nhật'}
                                                </div>
                                            </div>
                                            <span className={s.statusPill}>
                                                {formatAttemptStatus(
                                                    attempt.status
                                                )}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </div>
                </div>
            </main>

            <UpgradeConsultationModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                sourceContext={modalContext}
                initialNotes={modalNotes}
            />
        </div>
    )
}
