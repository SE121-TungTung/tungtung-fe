import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import TabMenu, { type TabItem } from '@/components/common/menu/TabMenu'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import Pagination from '@/components/common/menu/Pagination'
import NavigationOutline from '@/components/common/menu/NavigationOutline'
import SideMenuSet, {
    type SideMenuItem,
} from '@/components/common/menu/SideMenuSet'
import NavigationMenu, {
    type NavItem,
} from '@/components/common/menu/NavigationMenu'
import { ThemeSwitcher } from '@/components/common/theme/ThemeSwitcher'
import { UserAvatar } from '@/components/common/avatar/UserAvatar'
import type { Notification } from '@/types/notification.types'
import {
    SeededQueryProvider,
    StoryCanvas,
    StoryIcons,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const TAB_ITEMS: TabItem[] = [
    { label: 'Tổng quan', value: 'overview' },
    { label: 'Buổi học', value: 'sessions' },
    { label: 'Học viên', value: 'students' },
    { label: 'Báo cáo', value: 'reports' },
    { label: 'Bị khóa', value: 'locked', disabled: true },
]

const SEG_ITEMS: SegItem[] = [
    { label: 'Tuần', value: 'week' },
    { label: 'Tháng', value: 'month' },
    { label: 'Quý', value: 'quarter' },
]

const SIDE_MENU_ITEMS: SideMenuItem[] = [
    {
        id: 'dash',
        label: 'Bảng điều khiển',
        icon: StoryIcons.chart,
        active: true,
    },
    {
        id: 'academic',
        label: 'Học vụ',
        icon: StoryIcons.book,
        subItems: [
            { id: 'classes', label: 'Danh sách lớp' },
            { id: 'schedule', label: 'Thời khóa biểu' },
            { id: 'rooms', label: 'Phòng học' },
        ],
    },
    { id: 'students', label: 'Học viên', icon: StoryIcons.users },
    { id: 'calendar', label: 'Lịch thi', icon: StoryIcons.calendar },
]

const MOCK_NOTIFICATIONS: Notification[] = [
    {
        id: 'n1',
        user_id: 'u1',
        title: 'Lớp IELTS 6.5 sắp bắt đầu',
        content: 'Buổi học lúc 18:00 tại phòng A101.',
        notification_type: 'schedule_change',
        priority: 'high',
        channels: ['in_app'],
        read_at: null,
        created_at: '2026-12-26T07:00:00Z',
    },
    {
        id: 'n2',
        user_id: 'u1',
        title: 'Kết quả chấm bài Writing Task 2',
        content: 'Bài của bạn đạt band 7.0 — xem nhận xét chi tiết.',
        notification_type: 'grade',
        priority: 'normal',
        channels: ['in_app'],
        read_at: '2026-12-25T10:00:00Z',
        created_at: '2026-12-25T09:00:00Z',
    },
]

const NAV_ITEMS: NavItem[] = [
    { id: 'home', label: 'Tổng quan', active: true },
    {
        id: 'classes',
        label: 'Lớp học',
        dropdownItems: [
            { id: 'c1', label: 'Lớp của tôi', icon: StoryIcons.book },
            { id: 'c2', label: 'Lịch học tuần', icon: StoryIcons.calendar },
        ],
    },
    { id: 'exams', label: 'Luyện thi' },
    { id: 'flashcards', label: 'Flashcards' },
]

function TabsVsSegmentedDemo() {
    const mode = useStoryMode()
    const [tab, setTab] = useState('overview')
    const [seg, setSeg] = useState('week')
    const [shared, setShared] = useState('overview')

    return (
        <StoryCanvas
            title="TabMenu vs SegmentedControl"
            subtitle="Hai component chuyển đổi tab/chế độ xem có API gần như giống hệt nhau (cùng dùng role='tablist' và role='tab')."
        >
            <StorySection
                title="So sánh trực tiếp với cùng tập items"
                tag={<StoryTag tone="warning">Overlap</StoryTag>}
            >
                <StoryRow label="TabMenu (activeStyle='underline')">
                    <TabMenu
                        items={TAB_ITEMS}
                        value={shared}
                        onChange={(v) => setShared(v)}
                        mode={mode}
                        variant="glass"
                        activeStyle="underline"
                    />
                </StoryRow>
                <StoryRow label="TabMenu (activeStyle='filled')">
                    <TabMenu
                        items={TAB_ITEMS}
                        value={shared}
                        onChange={(v) => setShared(v)}
                        mode={mode}
                        variant="glass"
                        activeStyle="filled"
                    />
                </StoryRow>
                <StoryRow label="SegmentedControl (variant='glass')">
                    <SegmentedControl
                        items={TAB_ITEMS}
                        value={shared}
                        onChange={(v) => setShared(v)}
                        mode={mode}
                        variant="glass"
                    />
                </StoryRow>
            </StorySection>

            <StorySection title="TabMenu — Variants & Sizes">
                <StoryRow label="variant='flat' + size='sm' / 'md' / 'lg'">
                    {(['sm', 'md', 'lg'] as const).map((size) => (
                        <TabMenu
                            key={size}
                            items={SEG_ITEMS}
                            value={seg}
                            onChange={(v) => setSeg(v)}
                            mode={mode}
                            variant="flat"
                            size={size}
                        />
                    ))}
                </StoryRow>
                <StoryRow label="fullWidth=true">
                    <div style={{ width: '100%' }}>
                        <TabMenu
                            items={TAB_ITEMS.slice(0, 4)}
                            value={tab}
                            onChange={(v) => setTab(v)}
                            mode={mode}
                            fullWidth
                        />
                    </div>
                </StoryRow>
            </StorySection>

            <StorySection title="SegmentedControl — Variants & Sizes">
                <StoryRow label="Sizes xs / sm / md / lg">
                    {(['xs', 'sm', 'md', 'lg'] as const).map((size) => (
                        <SegmentedControl
                            key={size}
                            items={SEG_ITEMS}
                            value={seg}
                            onChange={(v) => setSeg(v)}
                            mode={mode}
                            size={size}
                        />
                    ))}
                </StoryRow>
                <StoryRow label="variant='flat' + fullWidth">
                    <div style={{ width: '100%' }}>
                        <SegmentedControl
                            items={SEG_ITEMS}
                            value={seg}
                            onChange={(v) => setSeg(v)}
                            mode={mode}
                            variant="flat"
                            fullWidth
                        />
                    </div>
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

function PaginationAndOutlineDemo() {
    const mode = useStoryMode()
    const [page5, setPage5] = useState(1)
    const [page15, setPage15] = useState(6)
    const [activeDir, setActiveDir] = useState<'prev' | 'next' | null>('next')

    return (
        <StoryCanvas
            title="Pagination & NavigationOutline"
            subtitle="Pagination dùng chỉ số 0-indexed (12 pages đang dùng, 14 pages khác tự viết riêng)."
        >
            <StorySection title="Pagination (5 trang)">
                <StoryRow label={`Trang hiện tại: ${page5 + 1} / 5`}>
                    <Pagination
                        currentPage={page5}
                        totalPages={5}
                        onPageChange={setPage5}
                    />
                </StoryRow>
            </StorySection>

            <StorySection title="Pagination (15 trang — rút gọn)">
                <StoryRow label={`Trang hiện tại: ${page15 + 1} / 15`}>
                    <Pagination
                        currentPage={page15}
                        totalPages={15}
                        onPageChange={setPage15}
                    />
                </StoryRow>
            </StorySection>

            <StorySection title="NavigationOutline (prev/next)">
                <StoryRow label="Sizes sm / md / lg / xl">
                    {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                        <NavigationOutline
                            key={size}
                            mode={mode}
                            size={size}
                            active={activeDir}
                            onPrev={() => setActiveDir('prev')}
                            onNext={() => setActiveDir('next')}
                        />
                    ))}
                </StoryRow>
                <StoryRow label="Disabled states">
                    <NavigationOutline mode={mode} disabledPrev active="next" />
                    <NavigationOutline mode={mode} disabledNext active="prev" />
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

function SideMenuDemo() {
    const mode = useStoryMode()

    return (
        <StoryCanvas
            title="SideMenuSet"
            subtitle="Menu dọc hỗ trợ submenu khi hover (subItems)."
        >
            <StorySection title="Variants: glass / outline / flat">
                <StoryRow align="start" gap={20}>
                    {(['glass', 'outline', 'flat'] as const).map((variant) => (
                        <SideMenuSet
                            key={variant}
                            title={`Variant: ${variant}`}
                            titleIcon={StoryIcons.sparkles}
                            items={SIDE_MENU_ITEMS}
                            mode={mode}
                            variant={variant}
                            width={250}
                        />
                    ))}
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

function NavigationMenuDemo() {
    return (
        <SeededQueryProvider
            entries={[
                { queryKey: ['notifications', 'unread-count'], data: 3 },
                {
                    queryKey: ['notifications', 'recent'],
                    data: { notifications: MOCK_NOTIFICATIONS, total: 2 },
                },
            ]}
        >
            <StoryCanvas
                title="NavigationMenu"
                subtitle="Top navigation bar có tích hợp sẵn NotificationBell (trong story này đã seed TanStack Query mock để không gọi API thật)."
                maxWidth={1280}
            >
                <StorySection
                    title="Top Bar Preview"
                    tag={
                        <StoryTag tone="info">
                            Coupled with NotificationBell
                        </StoryTag>
                    }
                >
                    <div style={{ minHeight: 160 }}>
                        <NavigationMenu
                            items={NAV_ITEMS}
                            beforeRightSlot={<ThemeSwitcher />}
                            rightSlot={
                                <UserAvatar
                                    userId="sb-user-1"
                                    name="Nguyễn Minh Anh"
                                    size={34}
                                />
                            }
                            rightSlotDropdownItems={[
                                { id: 'profile', label: 'Hồ sơ cá nhân' },
                                { id: 'settings', label: 'Cài đặt' },
                                { id: 'logout', label: 'Đăng xuất' },
                            ]}
                        />
                    </div>
                </StorySection>
            </StoryCanvas>
        </SeededQueryProvider>
    )
}

const meta = {
    title: 'System/Navigation & Menus',
    component: TabMenu,
    args: {
        items: TAB_ITEMS,
    },
} satisfies Meta<typeof TabMenu>

export default meta
type Story = StoryObj<typeof meta>

export const TabsVsSegmented: Story = {
    render: () => <TabsVsSegmentedDemo />,
}

export const PaginationAndOutline: Story = {
    render: () => <PaginationAndOutlineDemo />,
}

export const SideMenu: Story = {
    render: () => <SideMenuDemo />,
}

export const TopNavigationMenu: Story = {
    render: () => <NavigationMenuDemo />,
}
