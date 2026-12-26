import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import s from './TeacherDashboard.module.css'

import Card from '@/components/common/card/Card'
import ScheduleTodayCard from '@/components/common/card/ScheduleToday'
import { TextHorizontal } from '@/components/common/text/TextHorizontal'
import TextType from '@/components/common/text/TextType'
import Skeleton from '@/components/effect/Skeleton'
import { useUIStore } from '@/stores/ui.store'

// Assets (SVG only — no emojis)
import ChartBarIcon from '@/assets/Chart Bar.svg'
import UserIcon from '@/assets/User.svg'
import ChatIcon from '@/assets/Chat Square Double Text.svg'
import DocumentIcon from '@/assets/Attachment 2.svg'
import BookOpenIcon from '@/assets/Book Open.svg'
import SettingsIcon from '@/assets/User Settings.svg'

import { getMe, getUserOverview } from '@/lib/users'
import { scheduleApi } from '@/lib/schedule'
import { getSubstitutionRequests } from '@/lib/substitutions'
import type { TeacherOverviewStats } from '@/types/user.types'
import type { Lesson } from '@/components/common/typography/LessonItem'

function formatCompactVnd(amount: number): string {
    const abs = Math.abs(amount)
    if (abs >= 1_000_000) {
        const millions = amount / 1_000_000
        return `${millions.toLocaleString('vi-VN', {
            maximumFractionDigits: 1,
        })} tr`
    }
    if (abs >= 1_000) {
        return `${Math.round(amount / 1_000).toLocaleString('vi-VN')}k đ`
    }
    return `${amount.toLocaleString('vi-VN')} đ`
}

interface TeacherKpiCardProps {
    label: string
    value: string | number
    footText: string
    trendText: string
    trendTone: 'primary' | 'secondary' | 'cyan'
    icon: string
    mode: 'light' | 'dark'
    onClick: () => void
    loading?: boolean
}

const TeacherKpiCard = ({
    label,
    value,
    footText,
    trendText,
    trendTone,
    icon,
    mode,
    onClick,
    loading,
}: TeacherKpiCardProps) => {
    const trendClass =
        trendTone === 'secondary'
            ? s.trendSecondary
            : trendTone === 'cyan'
              ? s.trendCyan
              : s.trendPrimary

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
        }
    }

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onClick}
            onKeyDown={handleKeyDown}
            className={s.clickableCard}
            style={{ borderRadius: 20 }}
        >
            <Card variant="glass" mode={mode} className={s.summaryCard}>
                {loading ? (
                    <Skeleton height={92} variant="rect" />
                ) : (
                    <div className={s.kpiCardInner}>
                        <div className={s.kpiTopRow}>
                            <span className={s.sectionLabel}>{label}</span>
                            <img
                                src={icon}
                                alt=""
                                className={s.kpiHeaderIcon}
                            />
                        </div>
                        <div className={s.kpiValue}>{value}</div>
                        <div className={s.kpiFootRow}>
                            <span className={s.kpiFootText}>{footText}</span>
                            <span className={`${s.kpiTrend} ${trendClass}`}>
                                {trendText}
                            </span>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    )
}

export default function TeacherDashboard() {
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), [])

    const { data: userData, isLoading: userLoading } = useQuery({
        queryKey: ['me'],
        queryFn: () => getMe(),
    })

    const { data: overviewData, isLoading: statsLoading } = useQuery({
        queryKey: ['user-overview'],
        queryFn: () => getUserOverview<TeacherOverviewStats>(),
    })

    const { data: todayScheduleData, isLoading: todayScheduleLoading } =
        useQuery({
            queryKey: ['teacher-schedule-today', userData?.id, todayStr],
            queryFn: () =>
                scheduleApi.getWeekly({
                    start_date: todayStr,
                    end_date: todayStr,
                    user_id: userData!.id,
                }),
            enabled: !!userData?.id,
        })

    const { data: subRequests } = useQuery({
        queryKey: ['substitutions', 'list'],
        queryFn: getSubstitutionRequests,
        enabled: Boolean(
            userData?.id &&
                (userData.role === 'teacher' || userData.role === 'ta')
        ),
    })

    const todayLessons = useMemo<Lesson[]>(() => {
        const list = todayScheduleData?.schedule ?? []
        return list.map((session) => ({
            id: session.session_id,
            sessionDate: session.session_date,
            startTime: session.start_time.slice(0, 5),
            endTime: session.end_time.slice(0, 5),
            className: session.class_name,
            roomName: session.room_name,
            teacherName: session.teacher_name,
            status: 'scheduled',
        }))
    }, [todayScheduleData])

    const pendingSubCount = useMemo(() => {
        if (!subRequests || !userData?.id) return 0
        return subRequests.filter(
            (req) =>
                req.target_substitute_id === userData.id &&
                (req.status === 'PENDING' || req.status === 'ACCEPTED')
        ).length
    }, [subRequests, userData?.id])

    const fullName = userData
        ? `${userData.firstName} ${userData.lastName}`.trim()
        : ''

    const greetingTexts = useMemo(() => {
        if (!userData)
            return ['Xin chào!', 'Chúc bạn một ngày giảng dạy hiệu quả!']
        return [
            `Xin chào thầy/cô ${fullName}!`,
            'Chúc thầy/cô một ngày giảng dạy hiệu quả!',
        ]
    }, [userData, fullName])

    const pendingGradingCount = overviewData?.pending_grading_count ?? 0

    const kpiStatusLabel = (() => {
        const st = overviewData?.latest_kpi_status?.toUpperCase()
        if (st === 'APPROVED') return 'Đã duyệt'
        if (st === 'SUBMITTED') return 'Chờ duyệt'
        if (st === 'REJECTED') return 'Cần sửa'
        if (st === 'DRAFT') return 'Nháp'
        return 'Xem KPI'
    })()

    const salaryStatusLabel = (() => {
        const st = overviewData?.latest_salary_status?.toUpperCase()
        if (st === 'PAID') return 'Đã chi'
        if (st === 'APPROVED') return 'Đã duyệt'
        if (st === 'DRAFT') return 'Nháp'
        return 'Phiếu lương'
    })()

    return (
        <div className={s.dashboard}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                <span className={`${s.ambientOrb} ${s.orbCyan}`} />
            </div>

            <main className={s.mainContent}>
                <h1 className={s.welcomeMessage}>
                    {userLoading ? (
                        <Skeleton
                            width="55%"
                            height="3rem"
                            style={{ margin: '0 auto' }}
                        />
                    ) : (
                        userData && (
                            <TextType
                                text={greetingTexts}
                                typingSpeed={60}
                                pauseDuration={4000}
                                renderText={(text) => (
                                    <>
                                        {fullName
                                            ? text
                                                  .split(fullName)
                                                  .map((part, i, arr) => (
                                                      <React.Fragment key={i}>
                                                          {part}
                                                          {i <
                                                              arr.length -
                                                                  1 && (
                                                              <span
                                                                  className={
                                                                      s.gradientText
                                                                  }
                                                              >
                                                                  {fullName}
                                                              </span>
                                                          )}
                                                      </React.Fragment>
                                                  ))
                                            : text}
                                    </>
                                )}
                            />
                        )
                    )}
                </h1>

                <section
                    className={s.topSummaryRow}
                    aria-label="Tổng quan giảng dạy"
                >
                    <TeacherKpiCard
                        label="LỚP PHỤ TRÁCH"
                        value={overviewData?.active_classes ?? 0}
                        footText={`${overviewData?.total_students ?? 0} học viên đang học`}
                        trendText="Xem lớp"
                        trendTone="primary"
                        icon={BookOpenIcon}
                        mode={cardMode}
                        loading={statsLoading}
                        onClick={() => navigate('/teacher/classes')}
                    />
                    <TeacherKpiCard
                        label="BUỔI DẠY HÔM NAY"
                        value={
                            overviewData?.sessions_today ?? todayLessons.length
                        }
                        footText="Yêu cầu dạy thay"
                        trendText={`${pendingSubCount} chờ`}
                        trendTone={pendingSubCount > 0 ? 'secondary' : 'cyan'}
                        icon={ChartBarIcon}
                        mode={cardMode}
                        loading={statsLoading && todayScheduleLoading}
                        onClick={() => navigate('/teacher/schedule')}
                    />
                    <TeacherKpiCard
                        label="BÀI CHỜ CHẤM"
                        value={pendingGradingCount}
                        footText="Hàng đợi chấm bài"
                        trendText={
                            pendingGradingCount > 0 ? 'Cần chấm' : 'Đã xong'
                        }
                        trendTone={
                            pendingGradingCount > 0 ? 'secondary' : 'primary'
                        }
                        icon={DocumentIcon}
                        mode={cardMode}
                        loading={statsLoading}
                        onClick={() => navigate('/teacher/grading')}
                    />
                    <TeacherKpiCard
                        label="KPI KỲ GẦN NHẤT"
                        value={
                            overviewData?.latest_kpi_score != null
                                ? `${overviewData.latest_kpi_score}%`
                                : '—'
                        }
                        footText={
                            overviewData?.latest_kpi_period || 'Chưa có kỳ KPI'
                        }
                        trendText={kpiStatusLabel}
                        trendTone={
                            overviewData?.latest_kpi_status?.toUpperCase() ===
                            'REJECTED'
                                ? 'secondary'
                                : 'cyan'
                        }
                        icon={UserIcon}
                        mode={cardMode}
                        loading={statsLoading}
                        onClick={() => navigate('/teacher/kpi')}
                    />
                    <TeacherKpiCard
                        label="LƯƠNG GẦN NHẤT"
                        value={
                            overviewData?.latest_salary_net != null
                                ? formatCompactVnd(
                                      overviewData.latest_salary_net
                                  )
                                : '—'
                        }
                        footText={
                            overviewData?.latest_salary_period
                                ? `Kỳ ${overviewData.latest_salary_period}`
                                : 'Chưa có phiếu lương'
                        }
                        trendText={salaryStatusLabel}
                        trendTone="primary"
                        icon={SettingsIcon}
                        mode={cardMode}
                        loading={statsLoading}
                        onClick={() => navigate('/teacher/salary')}
                    />
                </section>

                <div className={s.dashboardLayout}>
                    <div className={s.leftColumn}>
                        <ScheduleTodayCard
                            title="Lịch dạy hôm nay"
                            sessions={todayLessons}
                            mode={cardMode}
                            isLoading={todayScheduleLoading}
                            emptyText="Hôm nay bạn không có lịch dạy."
                            onCheckIn={() => navigate('/teacher/classes')}
                        />
                    </div>

                    <aside className={s.rightColumn}>
                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.glassSection}
                        >
                            <div className={s.sectionHeader}>
                                <div className={s.sectionTitleGroup}>
                                    <h2 className={s.sectionHeading}>
                                        Thao tác nhanh
                                    </h2>
                                    <p className={s.sectionSubtitle}>
                                        Truy cập trực tiếp công việc giảng dạy
                                    </p>
                                </div>
                            </div>

                            <div className={s.shortcutList}>
                                {statsLoading ? (
                                    <Skeleton height={64} variant="rect" />
                                ) : (
                                    <TextHorizontal
                                        icon={<img src={ChatIcon} alt="" />}
                                        iconStyle="flat"
                                        title="Quản lý đề thi & chấm bài"
                                        description={
                                            pendingGradingCount > 0
                                                ? `Bạn đang có ${pendingGradingCount} bài nộp chờ chấm điểm.`
                                                : 'Xem đề thi đã xuất bản hoặc tạo đề thi mới.'
                                        }
                                        mode={cardMode}
                                        onClick={() =>
                                            navigate('/teacher/grading')
                                        }
                                    />
                                )}

                                <TextHorizontal
                                    icon={<img src={BookOpenIcon} alt="" />}
                                    iconStyle="flat"
                                    title="Quản lý lớp & điểm danh"
                                    description="Mở bảng tin lớp, điểm danh QR và xem báo cáo học lực."
                                    mode={cardMode}
                                    onClick={() => navigate('/teacher/classes')}
                                />

                                <TextHorizontal
                                    icon={<img src={SettingsIcon} alt="" />}
                                    iconStyle="flat"
                                    title="Lịch dạy & đăng ký lịch bận"
                                    description={
                                        pendingSubCount > 0
                                            ? `Có ${pendingSubCount} yêu cầu dạy thế đang chờ bạn xác nhận.`
                                            : 'Xem thời khóa biểu tuần, dạy thế và khai báo lịch bận.'
                                    }
                                    mode={cardMode}
                                    onClick={() =>
                                        navigate('/teacher/schedule')
                                    }
                                />

                                <TextHorizontal
                                    icon={<img src={DocumentIcon} alt="" />}
                                    iconStyle="flat"
                                    title="Quản lý Flashcards"
                                    description="Tạo, chỉnh sửa và kiểm duyệt bộ thẻ từ vựng hệ thống."
                                    mode={cardMode}
                                    onClick={() =>
                                        navigate('/student/flashcards')
                                    }
                                />
                            </div>
                        </Card>
                    </aside>
                </div>
            </main>
        </div>
    )
}
