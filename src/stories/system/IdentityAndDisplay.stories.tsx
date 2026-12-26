import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BrandLogo } from '@/components/common/brand/BrandLogo'
import { ThemeSwitcher } from '@/components/common/theme/ThemeSwitcher'
import { UserAvatar } from '@/components/common/avatar/UserAvatar'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import { TextHorizontal } from '@/components/common/text/TextHorizontal'
import TextType from '@/components/common/text/TextType'
import { NotificationItem } from '@/components/common/list/NotificationItem'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import type { StreakAvatarFrameProp } from '@/types/streak'
import type { NotificationUI } from '@/types/notification.types'
import {
    StoryCanvas,
    StoryIcons,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const STREAK_FRAMES: { label: string; frame: StreakAvatarFrameProp }[] = [
    {
        label: 'cyan_ring',
        frame: {
            style: 'cyan_ring',
            color: '#4ba3c3',
            badgeIconKey: 'flame',
            badgeColor: '#4ba3c3',
            tierName: 'Khởi động',
        },
    },
    {
        label: 'crimson_flame',
        frame: {
            style: 'crimson_flame',
            color: '#d62839',
            badgeIconKey: 'flame',
            badgeColor: '#d62839',
            tierName: 'Bền bỉ',
        },
    },
    {
        label: 'aurora_prism',
        frame: {
            style: 'aurora_prism',
            color: '#175676',
            badgeIconKey: 'shield',
            badgeColor: '#ba324f',
            tierName: 'Kỷ luật',
        },
    },
    {
        label: 'gold_laurel',
        frame: {
            style: 'gold_laurel',
            color: '#d4a017',
            badgeIconKey: 'crown',
            badgeColor: '#d4a017',
            tierName: 'Xuất sắc',
        },
    },
    {
        label: 'royal_crest',
        frame: {
            style: 'royal_crest',
            color: '#ba324f',
            badgeIconKey: 'diamond',
            badgeColor: '#175676',
            tierName: 'Huyền thoại',
        },
    },
]

const MOCK_NOTIFICATION_ITEMS: NotificationUI[] = [
    {
        id: 'ni-1',
        user_id: 'u1',
        title: 'Thông báo đổi phòng học lớp IELTS 6.5',
        content: 'Buổi học ngày 28/12 chuyển từ phòng A101 sang Lab-201.',
        notification_type: 'system',
        priority: 'high',
        channels: ['in_app'],
        read_at: null,
        created_at: '2026-12-26T06:00:00Z',
        isRead: false,
        timestamp: '10 phút trước',
    },
    {
        id: 'ni-2',
        user_id: 'u1',
        title: 'Ưu đãi đăng ký khóa Intensive quý 1/2027',
        content: 'Giảm 15% học phí cho học viên hoàn thành đúng lộ trình.',
        notification_type: 'promotion',
        priority: 'normal',
        channels: ['in_app'],
        read_at: '2026-12-25T10:00:00Z',
        created_at: '2026-12-25T08:00:00Z',
        isRead: true,
        timestamp: 'Hôm qua',
    },
]

function BrandAndThemeDemo() {
    const mode = useStoryMode()
    return (
        <StoryCanvas
            title="BrandLogo & ThemeSwitcher"
            subtitle="Logo thương hiệu thích ứng theo chế độ sáng/tối và nút chuyển đổi 3 theme (light / dark / monochrome)."
        >
            <StorySection title="BrandLogo — Heights">
                <StoryRow gap={28}>
                    {[28, 38, 52].map((h) => (
                        <div
                            key={h}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            <BrandLogo height={h} mode={mode} />
                            <span
                                style={{
                                    fontSize: 11,
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                height={h}
                            </span>
                        </div>
                    ))}
                </StoryRow>
            </StorySection>

            <StorySection
                title="ThemeSwitcher"
                description="Bấm để chuyển trực tiếp theme của toàn Storybook (PublicHeader và AuthLayout đang tự code lại nút Sun/Moon thay vì dùng component này)."
            >
                <StoryRow>
                    <ThemeSwitcher />
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

function UserAvatarsDemo() {
    return (
        <StoryCanvas
            title="UserAvatar"
            subtitle="Avatar deterministic dùng @doan-labs/peek với 6 bảng màu thương hiệu và khung streak tier."
        >
            <StorySection title="Sizes & Shapes">
                <StoryRow gap={20}>
                    {[28, 36, 48, 64, 80].map((size) => (
                        <div
                            key={size}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            <UserAvatar
                                userId={`seed-${size}`}
                                name={`User ${size}`}
                                size={size}
                            />
                            <span
                                style={{
                                    fontSize: 11,
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                {size}px
                            </span>
                        </div>
                    ))}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 6,
                        }}
                    >
                        <UserAvatar
                            userId="square-seed"
                            name="Square Avatar"
                            size={56}
                            square
                        />
                        <span
                            style={{
                                fontSize: 11,
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            square
                        </span>
                    </div>
                </StoryRow>
            </StorySection>

            <StorySection
                title="Streak Tier Frames"
                description="Tất cả 5 khung tier đều dùng sculpted SVG overlay căn giữa tuyệt đối theo tâm (50, 50) và hiển thị rõ ở nhiều kích thước."
            >
                {([84, 56, 36] as const).map((sz) => (
                    <StoryRow
                        key={sz}
                        label={`size=${sz}px`}
                        gap={sz >= 80 ? 44 : sz >= 50 ? 36 : 26}
                    >
                        {STREAK_FRAMES.map((item) => (
                            <div
                                key={`${sz}-${item.label}`}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 14,
                                    padding:
                                        sz >= 80
                                            ? '14px 10px 6px'
                                            : '10px 6px 4px',
                                }}
                            >
                                <UserAvatar
                                    userId={`streak-${item.label}`}
                                    name={item.frame.tierName}
                                    size={sz}
                                    streakFrame={item.frame}
                                />
                                <span
                                    style={{
                                        fontSize: 11.5,
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    {item.label}
                                </span>
                            </div>
                        ))}
                    </StoryRow>
                ))}
            </StorySection>
        </StoryCanvas>
    )
}

function StudentPageHeaderDemo() {
    const mode = useStoryMode()
    return (
        <StoryCanvas
            title="StudentPageHeader"
            subtitle="Header chuẩn cho các trang học viên (hiện 6 trang dùng, 9 trang khác tự viết hero header riêng)."
        >
            <StorySection title="Centered Hero Header">
                <StudentPageHeader
                    badge="Phương pháp ôn tập ngắt quãng"
                    badgeIcon={StoryIcons.sparkles}
                    title="Chinh phục từ vựng với"
                    gradientTitle="Flashcard FSRS"
                    description="Thuật toán lặp lại ngắt quãng giúp bạn ghi nhớ dài hạn và giảm 40% thời gian ôn tập mỗi ngày."
                    topLeft={
                        <ButtonGhost mode={mode} size="sm">
                            Quay lại
                        </ButtonGhost>
                    }
                    topRight={
                        <ButtonGhost mode={mode} size="sm">
                            Thống kê
                        </ButtonGhost>
                    }
                    actions={
                        <>
                            <ButtonPrimary leftIcon={StoryIcons.plus}>
                                Tạo bộ thẻ mới
                            </ButtonPrimary>
                            <ButtonGhost mode={mode}>
                                Khám phá thư viện
                            </ButtonGhost>
                        </>
                    }
                />
            </StorySection>
        </StoryCanvas>
    )
}

function TextComponentsDemo() {
    const mode = useStoryMode()
    return (
        <StoryCanvas
            title="TextHorizontal & TextType"
            subtitle="Khối hiển thị thông điệp kèm icon/CTA và hiệu ứng gõ chữ (GSAP)."
        >
            <StorySection title="TextHorizontal — iconStyle: glass / outline / flat">
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 16,
                    }}
                >
                    {(['glass', 'outline', 'flat'] as const).map(
                        (iconStyle) => (
                            <TextHorizontal
                                key={iconStyle}
                                mode={mode}
                                icon={StoryIcons.book}
                                iconStyle={iconStyle}
                                title={`Chiến lược học (${iconStyle})`}
                                description="Dành 20 phút mỗi ngày luyện phát âm và ôn lại thẻ sắp đến hạn để giữ chuỗi học tập."
                                ctaText="Xem chi tiết"
                                onCtaClick={() => undefined}
                            />
                        )
                    )}
                </div>
            </StorySection>

            <StorySection title="TextType (Typing Animation)">
                <div style={{ fontSize: 22, fontWeight: 700, minHeight: 36 }}>
                    <TextType
                        text={[
                            'Chào mừng bạn trở lại TungTung',
                            'Sẵn sàng cho mục tiêu IELTS 7.5+',
                        ]}
                        typingSpeed={55}
                        pauseDuration={1800}
                        showCursor
                        cursorCharacter="|"
                    />
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function ListItemsDemo() {
    const [items, setItems] = useState(MOCK_NOTIFICATION_ITEMS)

    return (
        <StoryCanvas
            title="List Items"
            subtitle="NotificationItem (đang dùng trong NotificationPage). Đã gỡ bỏ ExamItem cũ (đã thay bằng ExamCard)."
        >
            <StorySection
                title="NotificationItem"
                tag={
                    <StoryTag tone="info">Domain-specific in common/</StoryTag>
                }
            >
                <ul
                    style={{
                        listStyle: 'none',
                        padding: 0,
                        margin: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                    }}
                >
                    {items.map((item) => (
                        <NotificationItem
                            key={item.id}
                            notification={item}
                            onClick={() => undefined}
                            onMarkAsRead={(e) => {
                                e.stopPropagation()
                                setItems((prev) =>
                                    prev.map((n) =>
                                        n.id === item.id
                                            ? { ...n, isRead: true }
                                            : n
                                    )
                                )
                            }}
                        />
                    ))}
                </ul>
            </StorySection>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Identity & Display',
    component: BrandLogo,
} satisfies Meta<typeof BrandLogo>

export default meta
type Story = StoryObj<typeof meta>

export const BrandAndTheme: Story = {
    render: () => <BrandAndThemeDemo />,
}

export const UserAvatars: Story = {
    render: () => <UserAvatarsDemo />,
}

export const StudentHeader: Story = {
    render: () => <StudentPageHeaderDemo />,
}

export const TextHorizontalAndType: Story = {
    render: () => <TextComponentsDemo />,
}

export const ListItems: Story = {
    render: () => <ListItemsDemo />,
}
