import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import Card from '@/components/common/card/Card'
import StatCard from '@/components/common/card/StatCard'
import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import MemberCard from '@/components/common/card/MemberCard'
import SkillCard from '@/components/common/card/SkillCard'
import {
    SkillIllustration,
    type SkillAccent,
} from '@/components/common/card/SkillIllustrations'
import ScheduleTodayCard from '@/components/common/card/ScheduleToday'
import LessonItem, {
    type Lesson,
} from '@/components/common/typography/LessonItem'
import { KpiBreakdownCard } from '@/components/common/card/KpiBreakdownCard'
import { SalaryBreakdownPanel } from '@/components/common/card/SalaryBreakdownPanel'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import InfoHint from '@/components/common/tooltip/InfoHint'
import type { KPIRecordDetail, Salary } from '@/types/kpi.types'
import {
    StoryCanvas,
    StoryIcons,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const SAMPLE_LESSONS: Lesson[] = [
    {
        id: 'l1',
        sessionDate: '2026-12-26',
        startTime: '08:00',
        endTime: '09:30',
        className: 'IELTS 6.5 Intensive (IEL-65A)',
        courseName: 'IELTS Academic',
        roomName: 'A101 - Tầng 1',
        teacherName: 'Nguyễn Minh Anh',
        status: 'completed',
        attendanceTaken: true,
    },
    {
        id: 'l2',
        sessionDate: '2026-12-26',
        startTime: '13:30',
        endTime: '15:00',
        className: 'TOEIC 750 Target (TOE-75B)',
        courseName: 'TOEIC Pro',
        roomName: 'Lab-201 - Tầng 2',
        teacherName: 'Trần Thu Hà',
        status: 'in_progress',
        attendanceTaken: false,
    },
    {
        id: 'l3',
        sessionDate: '2099-01-01',
        startTime: '18:00',
        endTime: '19:30',
        className: 'Business English Pro (BIZ-01)',
        roomName: 'A102 - Tầng 1',
        teacherName: 'David Thompson',
        status: 'scheduled',
        attendanceTaken: false,
    },
    {
        id: 'l4',
        sessionDate: '2026-12-26',
        startTime: '19:45',
        endTime: '21:15',
        className: 'General English B1 (GEN-B1)',
        roomName: 'A203 - Tầng 2',
        teacherName: 'Sarah Jenkins',
        status: 'postponed',
    },
    {
        id: 'l5',
        sessionDate: '2026-12-26',
        startTime: '20:00',
        endTime: '21:30',
        className: 'Speaking Club (SPK-02)',
        roomName: 'A204 - Tầng 2',
        status: 'cancelled',
    },
]

const MOCK_KPI_RECORD: KPIRecordDetail = {
    id: 'rec-01',
    staff_id: 'staff-01',
    staff_name: 'Nguyễn Minh Anh',
    staff_contract: 'FULL_TIME',
    period: {
        id: 'kpi-2026-q4',
        name: 'Quý 4 / 2026',
        period_type: 'QUARTERLY',
        start_date: '2026-10-01',
        end_date: '2026-12-31',
        is_active: true,
    },
    template: {
        id: 'tpl-01',
        name: 'KPI Giáo viên Full-time v2',
        contract_type: 'FULL_TIME',
        max_bonus_amount: 5000000,
        bonus_type: 'FIXED_PER_PERIOD',
        version: 2,
        is_active: true,
    },
    total_score: 0.91,
    bonus_amount: 4550000,
    teaching_hours: 68,
    approval_status: 'SUBMITTED',
    metrics: [
        {
            id: 'm1',
            metric_code: 'GRP_ACADEMIC',
            metric_name: 'Chất lượng giảng dạy',
            is_group_header: true,
            group_weight: 0.6,
            converted_score: 0.54,
        },
        {
            id: 'm2',
            metric_code: 'ATTENDANCE_RATE',
            metric_name: 'Tỷ lệ chuyên cần lớp phụ trách',
            is_group_header: false,
            unit: '%',
            target_min: 85,
            target_max: 100,
            weight: 0.3,
            actual_value: 94,
            converted_score: 0.28,
            data_source: 'AUTO_SYNC',
        },
        {
            id: 'm3',
            metric_code: 'STUDENT_SAT',
            metric_name: 'Điểm hài lòng học viên',
            is_group_header: false,
            unit: 'score',
            target_min: 4,
            target_max: 5,
            weight: 0.3,
            actual_value: 4.7,
            converted_score: 0.26,
            data_source: 'MANUAL',
        },
    ],
}

const MOCK_SALARY: Salary = {
    id: 'sal-01',
    teacher_id: 'staff-01',
    teacher_name: 'Nguyễn Minh Anh',
    period: '2026-12',
    contract_type: 'FULL_TIME',
    lesson_count: 42,
    base_salary_calc: 14000000,
    kpi_bonus_calc: 4550000,
    fixed_allowance: 1200000,
    total_adjustments: 300000,
    net_salary: 20050000,
    status: 'APPROVED',
}

function CardVariantsDemo() {
    const mode = useStoryMode()

    return (
        <StoryCanvas
            title="System Cards"
            subtitle="Card gốc (variant: glass | outline | flat) và StatCard."
        >
            <StorySection title="Card Variants">
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: 16,
                    }}
                >
                    {(['glass', 'outline', 'flat'] as const).map((variant) => (
                        <Card
                            key={variant}
                            variant={variant}
                            mode={mode}
                            title={`Card variant="${variant}"`}
                            subtitle="Mô tả ngắn gọn của thẻ"
                            controls={
                                <StatusBadge variant="success" label="Active" />
                            }
                            footer={
                                <ButtonPrimary size="sm" variant="subtle">
                                    Xem chi tiết
                                </ButtonPrimary>
                            }
                        >
                            <p
                                style={{
                                    margin: 0,
                                    fontSize: 13.5,
                                    lineHeight: 1.5,
                                }}
                            >
                                Nội dung mẫu bên trong thẻ. Tuân thủ khoảng cách
                                tối thiểu 16px giữa header và nội dung.
                            </p>
                        </Card>
                    ))}
                </div>
            </StorySection>

            <StorySection
                title="StatCard (Glassmorphism KPI Standard)"
                description="Đã chuẩn hóa theo mẫu của AdminDashboard / TeacherDashboard / Student Dashboard: 3 tầng sạch (label + unboxed icon, số KPI + unit, subtitle + trend pill), tự thích ứng Light / Dark / Monochrome, hỗ trợ loading skeleton và keyboard focus."
                tag={<StoryTag tone="info">Unified Standard</StoryTag>}
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(230px, 1fr))',
                        gap: 16,
                    }}
                >
                    <StatCard
                        title="Học viên đang học"
                        value="1,248"
                        subtitle="Tỷ lệ tham gia tuần"
                        trend="92%"
                        trendTone="primary"
                        icon={StoryIcons.users}
                        onClick={() => undefined}
                    />
                    <StatCard
                        active
                        title="Chuyên cần trung bình"
                        value="94.2"
                        unit="%"
                        subtitle="Đang chọn (active)"
                        trend="Ổn định"
                        trendTone="success"
                        icon={StoryIcons.check}
                        onClick={() => undefined}
                    />
                    <StatCard
                        title="Buổi học hôm nay"
                        value="18"
                        unit="buổi"
                        subtitle="Lớp đang vận hành"
                        trend="12 lớp"
                        trendTone="cyan"
                        icon={StoryIcons.calendar}
                        onClick={() => undefined}
                    />
                    <StatCard
                        title="Việc chờ phê duyệt"
                        value="7"
                        subtitle="Học viên cần hỗ trợ"
                        trend="3 At-Risk"
                        trendTone="secondary"
                        icon={StoryIcons.chart}
                        onClick={() => undefined}
                    />
                </div>
                <StoryRow label="Trend Tones & Loading Skeleton">
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: 16,
                            width: '100%',
                        }}
                    >
                        <StatCard
                            title="Trạng thái Warning"
                            value="4"
                            subtitle="Sắp đến hạn"
                            trend="Cần chú ý"
                            trendTone="warning"
                        />
                        <StatCard
                            title="Trạng thái Danger"
                            value="2"
                            subtitle="Lỗi đồng bộ"
                            trend="Kiểm tra"
                            trendTone="danger"
                        />
                        <StatCard
                            title="Trạng thái Neutral"
                            value="12"
                            subtitle="Bản nháp"
                            trend="Chưa gửi"
                            trendTone="neutral"
                        />
                        <StatCard title="Loading" value="0" loading />
                    </div>
                </StoryRow>
            </StorySection>

            <StorySection
                title="StatCard — Nested Inset & Compact (variant='inset', size='sm')"
                description="Dùng khi lồng bên trong Card/Modal (bề mặt đặc không blur lồng) kèm InfoHint và semantic valueColor."
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: 12,
                    }}
                >
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Doanh thu tháng"
                        hint={
                            <InfoHint text="Tổng các hóa đơn đã thu trong kỳ hiện tại." />
                        }
                        value="245,000,000 đ"
                        valueColor="var(--color-status-success)"
                    />
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Chi phí vận hành"
                        value="82,500,000 đ"
                        valueColor="var(--color-status-danger)"
                    />
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Band mục tiêu"
                        value="7.5"
                        subtitle="IELTS Academic"
                    />
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Loading (sm)"
                        value="0"
                        loading
                    />
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function CollapsibleAndMembersDemo() {
    return (
        <StoryCanvas
            title="CollapsibleCard & MemberCard"
            subtitle="Thẻ thu gọn nhiều cấp và thẻ thành viên lớp học (đã bọc MemoryRouter trong Storybook preview)."
        >
            <StorySection title="CollapsibleCard — Levels & States">
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                    }}
                >
                    <CollapsibleCard
                        level="section"
                        title="Section 1 — Reading Passage"
                        badge={<StatusBadge variant="neutral" label="13 câu" />}
                        defaultOpen
                    >
                        <p style={{ margin: 0, fontSize: 13 }}>
                            Nội dung cấp section đang mở mặc định.
                        </p>
                    </CollapsibleCard>
                    <CollapsibleCard
                        level="part"
                        title="Part 2 — Sentence Completion"
                        badge={
                            <StatusBadge
                                variant="warning"
                                label="Chưa đủ đáp án"
                            />
                        }
                        hasError
                        defaultOpen={false}
                    >
                        <p style={{ margin: 0, fontSize: 13 }}>
                            Nội dung có cờ hasError=true.
                        </p>
                    </CollapsibleCard>
                    <CollapsibleCard
                        level="group"
                        title="Group 3 — True / False / Not Given"
                        actions={
                            <ButtonPrimary size="xs" variant="subtle">
                                Thêm câu
                            </ButtonPrimary>
                        }
                        defaultOpen
                    >
                        <p style={{ margin: 0, fontSize: 13 }}>
                            Nhóm câu hỏi có action button ở header.
                        </p>
                    </CollapsibleCard>
                </div>
            </StorySection>

            <StorySection
                title="MemberCard"
                tag={
                    <StoryTag tone="info">Domain-specific in common/</StoryTag>
                }
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(290px, 1fr))',
                        gap: 14,
                    }}
                >
                    <MemberCard
                        member={{
                            id: 'u-teacher-1',
                            firstName: 'Nguyễn',
                            lastName: 'Minh Anh',
                            role: 'teacher',
                            isOnline: true,
                            email: 'minhanh@tungtung.edu.vn',
                        }}
                    />
                    <MemberCard
                        member={{
                            id: 'u-student-1',
                            firstName: 'Trần',
                            lastName: 'Gia Huy',
                            role: 'student',
                            isOnline: false,
                            email: 'giahuy@tungtung.edu.vn',
                        }}
                    />
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function SkillCardsDemo() {
    const skills: {
        kind: SkillAccent
        label: string
        count: string
        sub: string
    }[] = [
        {
            kind: 'listening',
            label: 'Listening',
            count: '42 đề luyện',
            sub: '4 sections chuẩn Cambridge với audio bản ngữ',
        },
        {
            kind: 'reading',
            label: 'Reading',
            count: '38 đề luyện',
            sub: 'Academic & General, hỗ trợ highlight từ mới',
        },
        {
            kind: 'writing',
            label: 'Writing',
            count: '26 đề luyện',
            sub: 'Task 1 & Task 2 kèm AI chấm band chi tiết',
        },
        {
            kind: 'speaking',
            label: 'Speaking',
            count: '30 đề luyện',
            sub: 'Ghi âm trực tiếp và phân tích phát âm IPA',
        },
    ]

    return (
        <StoryCanvas
            title="SkillCard & SkillIllustrations"
            subtitle="Thẻ 4 kỹ năng IELTS (domain-specific trong common/card/)."
        >
            <StorySection
                title="4 IELTS Skills"
                tag={
                    <StoryTag tone="info">Domain-specific in common/</StoryTag>
                }
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(240px, 1fr))',
                        gap: 16,
                    }}
                >
                    {skills.map((sk) => (
                        <SkillCard
                            key={sk.kind}
                            skillName={sk.label}
                            eyebrow="IELTS Practice"
                            subtitle={sk.sub}
                            countLabel={sk.count}
                            ctaLabel="Bắt đầu luyện"
                            accent={sk.kind}
                            illustration={<SkillIllustration kind={sk.kind} />}
                            onClick={() => undefined}
                        />
                    ))}
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function ScheduleAndLessonsDemo() {
    const mode = useStoryMode()
    const [loading, setLoading] = useState(false)

    return (
        <StoryCanvas
            title="ScheduleTodayCard & LessonItem"
            subtitle="Widget lịch học trong ngày và các trạng thái của LessonItem."
        >
            <StorySection
                title="ScheduleTodayCard"
                tag={
                    <StoryTag tone="info">Domain-specific in common/</StoryTag>
                }
            >
                <ScheduleTodayCard
                    mode={mode}
                    sessions={SAMPLE_LESSONS.slice(0, 3)}
                    isLoading={loading}
                    onCheckIn={() => undefined}
                    controls={
                        <ButtonGlow
                            size="sm"
                            variant="glass"
                            mode={mode}
                            glow={false}
                            onClick={() => setLoading((v) => !v)}
                        >
                            {loading ? 'Hiện dữ liệu' : 'Xem Skeleton'}
                        </ButtonGlow>
                    }
                />
            </StorySection>

            <StorySection title="LessonItem — All Statuses">
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                    }}
                >
                    {SAMPLE_LESSONS.map((lesson) => (
                        <LessonItem key={lesson.id} {...lesson} mode={mode} />
                    ))}
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function DomainCardsInCommonDemo() {
    const [readOnly, setReadOnly] = useState(true)

    return (
        <StoryCanvas
            title="Domain Cards in common/"
            subtitle="KpiBreakdownCard và SalaryBreakdownPanel đang đặt trong src/components/common/card/ dù chỉ dùng cho nghiệp vụ HR/KPI/Payroll."
        >
            <StorySection
                title="KpiBreakdownCard"
                tag={<StoryTag tone="info">Domain-specific (KPI)</StoryTag>}
            >
                <StoryRow>
                    <ButtonPrimary
                        size="sm"
                        variant="subtle"
                        onClick={() => setReadOnly((v) => !v)}
                    >
                        Chế độ:{' '}
                        {readOnly ? 'Chỉ đọc (readOnly=true)' : 'Chỉnh sửa'}
                    </ButtonPrimary>
                </StoryRow>
                <KpiBreakdownCard
                    data={MOCK_KPI_RECORD}
                    readOnly={readOnly}
                    onSaveMetrics={() => undefined}
                    onSaveTeachingHours={() => undefined}
                />
            </StorySection>

            <StorySection
                title="SalaryBreakdownPanel"
                tag={<StoryTag tone="info">Domain-specific (Payroll)</StoryTag>}
            >
                <SalaryBreakdownPanel
                    data={MOCK_SALARY}
                    readOnly={false}
                    onApprove={() => undefined}
                    onPay={() => undefined}
                />
            </StorySection>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Cards',
    component: Card,
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const CardVariants: Story = {
    render: () => <CardVariantsDemo />,
}

export const CollapsibleAndMembers: Story = {
    render: () => <CollapsibleAndMembersDemo />,
}

export const SkillCardsAndIllustrations: Story = {
    render: () => <SkillCardsDemo />,
}

export const ScheduleAndLessons: Story = {
    render: () => <ScheduleAndLessonsDemo />,
}

export const DomainCardsInCommon: Story = {
    render: () => <DomainCardsInCommonDemo />,
}
