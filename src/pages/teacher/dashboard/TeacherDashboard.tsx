import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import s from './TeacherDashboard.module.css'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'

import Card from '@/components/common/card/Card'
import StatCard from '@/components/common/card/StatCard'
import ScheduleTodayCard from '@/components/common/card/ScheduleToday'

import ChartBarIcon from '@/assets/Chart Bar.svg'
import ChatIcon from '@/assets/Chat Square Double Text.svg'
import DocumentIcon from '@/assets/Attachment 2.svg'
import BookOpenIcon from '@/assets/Book Open.svg'
import SettingsIcon from '@/assets/User Settings.svg'

import { TextHorizontal } from '@/components/common/text/TextHorizontal'
import TextType from '@/components/common/text/TextType'
import { getMe, getUserOverview } from '@/lib/users'
import { scheduleApi } from '@/lib/schedule'
import { getSubstitutionRequests } from '@/lib/substitutions'
import type { TeacherOverviewStats } from '@/types/user.types'
import type { Lesson } from '@/components/common/typography/LessonItem'
import Skeleton from '@/components/effect/Skeleton'

export default function TeacherDashboard() {
    const navigate = useNavigate()
    const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), [])

    // 1. Lấy thông tin User
    const { data: userData, isLoading: userLoading } = useQuery({
        queryKey: ['me'],
        queryFn: () => getMe(),
    })

    // 2. Lấy thông tin Overview thực tế từ API
    const { data: overviewData, isLoading: statsLoading } = useQuery({
        queryKey: ['user-overview'],
        queryFn: () => getUserOverview<TeacherOverviewStats>(),
    })

    // 3. Lấy lịch dạy hôm nay thực tế từ API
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

    // 4. Lấy danh sách yêu cầu dạy thay chờ xác nhận
    const { data: subRequests } = useQuery({
        queryKey: ['substitutions', 'list'],
        queryFn: getSubstitutionRequests,
        enabled: !!userData?.id,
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

    const greetingTexts = userData
        ? [
              `Xin chào thầy/cô ${userData.firstName} ${userData.lastName}!`,
              `Chúc thầy/cô một ngày giảng dạy hiệu quả!`,
          ]
        : ['Xin chào!', 'Chúc bạn một ngày làm việc hiệu quả!']

    const fullName = userData
        ? `${userData.firstName} ${userData.lastName}`
        : ''

    // 3. Map dữ liệu từ API vào format của StatCard
    const dynamicStats = [
        {
            id: 'active_classes',
            title: 'Lớp phụ trách',
            value: overviewData?.active_classes?.toString() || '0',
            unit: '',
            subtitle: 'Số lớp đang hoạt động bạn đang đứng lớp',
            active: true,
        },
        {
            id: 'total_students',
            title: 'Tổng số học viên',
            value: overviewData?.total_students?.toString() || '0',
            unit: '',
            subtitle: 'Tổng số học sinh trong các lớp bạn phụ trách',
        },
        {
            id: 'sessions_today',
            title: 'Buổi dạy hôm nay',
            value: overviewData?.sessions_today?.toString() || '0',
            unit: '',
            subtitle: 'Lịch dạy dự kiến trong ngày hôm nay',
        },
        {
            id: 'pending_grading',
            title: 'Bài chờ chấm',
            value: overviewData?.pending_grading_count?.toString() || '0',
            unit: '',
            subtitle: 'Số lượng bài thi học sinh đã nộp cần bạn chấm điểm',
        },
    ]

    return (
        <div className={s.dashboard}>
            <h1 className={s.welcomeMessage}>
                {userLoading ? (
                    <Skeleton
                        width="60%"
                        height="3rem"
                        style={{ margin: '0 auto' }}
                    />
                ) : (
                    !userLoading &&
                    userData && (
                        <TextType
                            text={greetingTexts}
                            typingSpeed={60}
                            pauseDuration={4000}
                            renderText={(text) => (
                                <>
                                    {text
                                        .split(fullName)
                                        .map((part, i, arr) => (
                                            <React.Fragment key={i}>
                                                {part}
                                                {i < arr.length - 1 && (
                                                    <span
                                                        className={
                                                            s.gradientText
                                                        }
                                                    >
                                                        {fullName}
                                                    </span>
                                                )}
                                            </React.Fragment>
                                        ))}
                                </>
                            )}
                        />
                    )
                )}
            </h1>

            <main className={s.mainContent}>
                <Card
                    title="Tổng quan giảng dạy"
                    subtitle="Số liệu thực tế từ hệ thống quản lý"
                    direction="horizontal"
                >
                    <div className={s.statsGrid}>
                        {statsLoading ? (
                            <Skeleton height={140} variant="rect" count={4} />
                        ) : (
                            dynamicStats.map((stat) => (
                                <StatCard
                                    key={stat.id}
                                    title={stat.title}
                                    value={stat.value}
                                    unit={stat.unit}
                                    subtitle={stat.subtitle}
                                    active={stat.active}
                                    icon={
                                        <img
                                            src={ChartBarIcon}
                                            alt="stat icon"
                                        />
                                    }
                                />
                            ))
                        )}
                    </div>
                </Card>

                <div className={s.mainRow}>
                    <ScheduleTodayCard
                        title="Lịch dạy hôm nay"
                        sessions={todayLessons}
                        isLoading={todayScheduleLoading}
                        onCheckIn={() => navigate('/teacher/classes')}
                    />

                    <Card
                        title="Thao tác nhanh"
                        subtitle="Truy cập trực tiếp các công việc giảng dạy chính"
                    >
                        <div className={s.suggestionBody}>
                            <div className={s.suggestionTip}>
                                {statsLoading ? (
                                    <div style={{ width: '100%' }}>
                                        <Skeleton
                                            height={20}
                                            width="40%"
                                            style={{ marginBottom: '10px' }}
                                        />
                                        <Skeleton height={60} variant="rect" />
                                    </div>
                                ) : (
                                    <TextHorizontal
                                        icon={
                                            <img src={ChatIcon} alt="grading" />
                                        }
                                        iconStyle="flat"
                                        title="Quản lý đề thi & chấm bài"
                                        description={
                                            overviewData?.pending_grading_count
                                                ? `Bạn đang có ${overviewData.pending_grading_count} bài nộp chờ chấm điểm.`
                                                : 'Xem đề thi đã xuất bản hoặc tạo đề thi mới.'
                                        }
                                        mode="light"
                                        onClick={() =>
                                            navigate('/teacher/grading')
                                        }
                                    />
                                )}
                            </div>

                            <TextHorizontal
                                icon={
                                    <img
                                        src={BookOpenIcon}
                                        alt="classes icon"
                                    />
                                }
                                iconStyle="flat"
                                title="Quản lý lớp & điểm danh"
                                description="Mở bảng tin lớp, điểm danh QR và xem báo cáo học tập."
                                mode="light"
                                onClick={() => navigate('/teacher/classes')}
                            />

                            <TextHorizontal
                                icon={
                                    <img
                                        src={SettingsIcon}
                                        alt="schedule icon"
                                    />
                                }
                                iconStyle="flat"
                                title="Lịch dạy & đăng ký lịch bận"
                                description={
                                    pendingSubCount > 0
                                        ? `Có ${pendingSubCount} yêu cầu dạy thế đang chờ bạn xác nhận.`
                                        : 'Xem thời khóa biểu tuần, dạy thế và khai báo lịch bận.'
                                }
                                mode="light"
                                onClick={() => navigate('/teacher/schedule')}
                            />

                            <TextHorizontal
                                icon={
                                    <img
                                        src={DocumentIcon}
                                        alt="flashcards icon"
                                    />
                                }
                                iconStyle="flat"
                                title="Quản lý Flashcards"
                                description="Tạo, chỉnh sửa và kiểm duyệt bộ thẻ từ vựng hệ thống."
                                mode="light"
                                onClick={() => navigate('/student/flashcards')}
                            />
                        </div>
                    </Card>
                </div>
            </main>
        </div>
    )
}
