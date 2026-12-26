import { useEffect, useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { EmptyState } from '@/components/common/state/EmptyState'
import { ErrorState } from '@/components/common/state/ErrorState'
import Skeleton from '@/components/effect/Skeleton'
import PageSkeleton from '@/components/core/PageSkeleton'
import { MascotActivityLoader } from '@/components/core/RunningMascotLoader'
import {
    MASCOT_ACTIVITIES,
    MASCOT_ACTIVITY_META,
    type MascotActivity,
} from '@/components/core/loadingTips'
import LoadingPage from '@/components/core/LoadingPage'
import { AsyncJobCard } from '@/components/common/async/AsyncJobCard'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import {
    StoryCanvas,
    StoryIcons,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const BADGE_VARIANTS: StatusBadgeVariant[] = [
    'success',
    'warning',
    'danger',
    'neutral',
    'info',
    'accent',
]

function StatusBadgesDemo() {
    return (
        <StoryCanvas
            title="StatusBadge (Upgraded)"
            subtitle="Đã mở rộng 6 variant (success | warning | danger | neutral | info | accent), size='sm'|'md', icon và dot={false}."
        >
            <StorySection
                title="All 6 Variants (size='md' & 'sm')"
                tag={<StoryTag tone="info">WCAG AA Contrast</StoryTag>}
            >
                <StoryRow label="size='md'" gap={14}>
                    {BADGE_VARIANTS.map((variant) => (
                        <StatusBadge
                            key={variant}
                            variant={variant}
                            label={
                                variant === 'success'
                                    ? 'Đã duyệt'
                                    : variant === 'warning'
                                      ? 'Chờ xử lý'
                                      : variant === 'danger'
                                        ? 'Từ chối'
                                        : variant === 'info'
                                          ? 'Đang chạy'
                                          : variant === 'accent'
                                            ? 'Đã áp dụng'
                                            : 'Bản nháp'
                            }
                        />
                    ))}
                </StoryRow>
                <StoryRow label="size='sm' + dot=false + icon" gap={12}>
                    {BADGE_VARIANTS.map((variant) => (
                        <StatusBadge
                            key={variant}
                            variant={variant}
                            size="sm"
                            dot={false}
                            label={variant}
                        />
                    ))}
                    <StatusBadge
                        variant="success"
                        size="sm"
                        icon={StoryIcons.check}
                        label="Có icon"
                    />
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

function EmptyAndErrorStatesDemo() {
    return (
        <StoryCanvas
            title="EmptyState & ErrorState"
            subtitle="Hai component trạng thái chuẩn trong common/state/ — hiện có 0 feature component nào dùng và hơn 30 trang tự vẽ lại."
        >
            <StorySection
                title="EmptyState"
                tag={<StoryTag tone="warning">0 feature importers</StoryTag>}
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: 16,
                    }}
                >
                    <EmptyState title="Chưa có dữ liệu" />
                    <EmptyState
                        icon={StoryIcons.inbox}
                        title="Không có bài tập nào"
                        description="Tất cả bài tập trong lớp này đã được hoàn thành."
                    />
                </div>
            </StorySection>

            <StorySection
                title="ErrorState"
                tag={<StoryTag tone="warning">Only 2 page importers</StoryTag>}
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(320px, 1fr))',
                        gap: 16,
                    }}
                >
                    <ErrorState
                        compact
                        title="Không thể tải dữ liệu"
                        message="Kết nối máy chủ tạm thời gián đoạn. Vui lòng thử lại."
                        primaryAction={{
                            label: 'Thử lại',
                            onClick: () => undefined,
                        }}
                        secondaryAction={{
                            label: 'Quay lại',
                            onClick: () => undefined,
                        }}
                    />
                    <ErrorState
                        compact
                        status={403}
                        message="Bạn không có quyền xem báo cáo tài chính này."
                        primaryAction={{
                            label: 'Về trang chủ',
                            onClick: () => undefined,
                        }}
                    />
                    <ErrorState
                        compact
                        status={404}
                        message="Lớp học hoặc bài thi yêu cầu không tồn tại."
                        primaryAction={{
                            label: 'Quay lại danh sách',
                            onClick: () => undefined,
                        }}
                    />
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function SkeletonsDemo() {
    return (
        <StoryCanvas
            title="Skeleton & PageSkeleton"
            subtitle="Skeleton nằm trong src/components/effect/ và phụ thuộc class global .skeleton-loader."
        >
            <StorySection title="Skeleton Variants (text / rect / circle)">
                <div
                    style={{
                        display: 'flex',
                        gap: 20,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                    }}
                >
                    <Skeleton variant="circle" width={56} height={56} />
                    <div
                        style={{
                            flex: '1 1 260px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                        }}
                    >
                        <Skeleton variant="text" width="60%" height={18} />
                        <Skeleton
                            variant="text"
                            count={2}
                            width="100%"
                            height={14}
                        />
                    </div>
                    <Skeleton variant="rect" width={220} height={88} />
                </div>
            </StorySection>

            <StorySection title="PageSkeleton (Full Layout Placeholder)">
                <PageSkeleton />
            </StorySection>
        </StoryCanvas>
    )
}

function MascotAndLoadingPageDemo() {
    const mode = useStoryMode()
    const [activePose, setActivePose] = useState<MascotActivity>('running')
    const [overlayOpen, setOverlayOpen] = useState(false)
    const [progress, setProgress] = useState(64)

    useEffect(() => {
        if (!overlayOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOverlayOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [overlayOpen])

    return (
        <StoryCanvas
            title="Mascot Loaders & LoadingPage"
            subtitle="5 tư thế hoạt họa của mascot TungTung và overlay LoadingPage."
        >
            <StorySection title="MascotActivityLoader — All 5 Activities + Completed">
                <StoryRow gap={24} align="end">
                    {MASCOT_ACTIVITIES.map((activity) => (
                        <div
                            key={activity}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 8,
                                minWidth: 110,
                            }}
                        >
                            <MascotActivityLoader activity={activity} />
                            <span style={{ fontSize: 12, fontWeight: 500 }}>
                                {MASCOT_ACTIVITY_META[activity].label}
                            </span>
                        </div>
                    ))}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 8,
                            minWidth: 110,
                        }}
                    >
                        <MascotActivityLoader activity="running" isCompleted />
                        <span style={{ fontSize: 12, fontWeight: 600 }}>
                            100% Completed
                        </span>
                    </div>
                </StoryRow>
                <StoryRow label="Interactive Pose Switcher">
                    <MascotActivityLoader
                        activity={activePose}
                        onCycleActivity={() => {
                            const idx = MASCOT_ACTIVITIES.indexOf(activePose)
                            setActivePose(
                                MASCOT_ACTIVITIES[
                                    (idx + 1) % MASCOT_ACTIVITIES.length
                                ]
                            )
                        }}
                    />
                    <span
                        style={{
                            fontSize: 12.5,
                            color: 'var(--color-text-secondary)',
                        }}
                    >
                        Nhấn vào mascot để chuyển tư thế (hiện tại:{' '}
                        <strong>{activePose}</strong>)
                    </span>
                </StoryRow>
            </StorySection>

            <StorySection title="LoadingPage (Full-Screen Overlay)">
                <StoryRow gap={16}>
                    <label
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 13,
                        }}
                    >
                        Tiến độ: {progress}%
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={progress}
                            onChange={(e) =>
                                setProgress(Number(e.target.value))
                            }
                        />
                    </label>
                    <ButtonPrimary onClick={() => setOverlayOpen(true)}>
                        Mở LoadingPage (Esc để đóng)
                    </ButtonPrimary>
                </StoryRow>
            </StorySection>

            {overlayOpen && (
                <>
                    <LoadingPage
                        title="Đang tải dữ liệu học tập"
                        subtitle="Bản xem trước full-screen overlay trong Storybook"
                        progress={progress}
                    />
                    <div
                        style={{
                            position: 'fixed',
                            top: 20,
                            right: 20,
                            zIndex: 100001,
                        }}
                    >
                        <ButtonGhost
                            mode={mode}
                            onClick={() => setOverlayOpen(false)}
                        >
                            Đóng Preview (Esc)
                        </ButtonGhost>
                    </div>
                </>
            )}
        </StoryCanvas>
    )
}

function AsyncJobCardDemo() {
    const tickRef = useRef<Record<string, number>>({})

    return (
        <StoryCanvas
            title="AsyncJobCard"
            subtitle="Thẻ theo dõi tác vụ nền bất đồng bộ (hiện chỉ dùng ở AdminPayrollRunPage)."
            maxWidth={720}
        >
            <StorySection
                title="Mock Success & Failure Flows"
                tag={
                    <StoryTag tone="info">Domain-specific in common/</StoryTag>
                }
            >
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 16,
                    }}
                >
                    <AsyncJobCard
                        title="Tính bảng lương tháng 12/2026"
                        description="Mô phỏng polling mỗi 3s tiến độ từ 0% -> 50% -> 100%."
                        buttonText="Chạy mô phỏng (Success)"
                        onStart={async () => {
                            const id = `ok-${Date.now()}`
                            tickRef.current[id] = 0
                            return id
                        }}
                        pollJob={async (id) => {
                            const next = (tickRef.current[id] ?? 0) + 1
                            tickRef.current[id] = next
                            if (next === 1) {
                                return {
                                    status: 'PROCESSING',
                                    processed: 12,
                                    total: 24,
                                }
                            }
                            return {
                                status: 'COMPLETED',
                                processed: 24,
                                total: 24,
                            }
                        }}
                        onSuccess={() => undefined}
                    />

                    <AsyncJobCard
                        title="Đồng bộ KPI (Mô phỏng lỗi)"
                        description="Kiểm tra giao diện khi server trả về trạng thái FAILED."
                        buttonText="Chạy mô phỏng (Fail)"
                        onStart={async () => `fail-${Date.now()}`}
                        pollJob={async () => ({
                            status: 'FAILED',
                            processed: 3,
                            total: 20,
                            error: 'Không tìm thấy cấu hình lương cho 2 giáo viên.',
                        })}
                        onSuccess={() => undefined}
                    />
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Feedback & States',
    component: StatusBadge,
    args: {
        variant: 'success',
        label: 'Hoàn thành',
    },
} satisfies Meta<typeof StatusBadge>

export default meta
type Story = StoryObj<typeof meta>

export const StatusBadges: Story = {
    render: () => <StatusBadgesDemo />,
}

export const EmptyAndErrorStates: Story = {
    render: () => <EmptyAndErrorStatesDemo />,
}

export const Skeletons: Story = {
    render: () => <SkeletonsDemo />,
}

export const MascotAndLoadingPage: Story = {
    render: () => <MascotAndLoadingPageDemo />,
}

export const AsyncJobDemo: Story = {
    render: () => <AsyncJobCardDemo />,
}
