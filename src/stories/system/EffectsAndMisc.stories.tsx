import type { Meta, StoryObj } from '@storybook/react-vite'
import BorderGlow from '@/components/effect/BorderGlow'
import ClickSpark from '@/components/effect/ClickSpark'
import EducationalBackground from '@/components/effect/EducationalBackground'
import StrokeText from '@/components/effect/StrokeText'
import ComingSoon from '@/components/core/ComingSoon'
import { StoryCanvas, StoryRow, StorySection } from './storyHelpers'

function InteractiveEffectsDemo() {
    return (
        <StoryCanvas
            title="Interactive Effects"
            subtitle="Các hiệu ứng đang dùng trong trang public và landing page (BorderGlow, ClickSpark, StrokeText, EducationalBackground)."
        >
            <StorySection title="BorderGlow (Di chuột quanh viền thẻ)">
                <StoryRow gap={20}>
                    <BorderGlow borderRadius={18} glowIntensity={0.9}>
                        <div style={{ padding: '24px 28px', width: 280 }}>
                            <div
                                style={{
                                    fontWeight: 600,
                                    fontSize: 15,
                                    marginBottom: 6,
                                }}
                            >
                                Hover BorderGlow
                            </div>
                            <div
                                style={{
                                    fontSize: 13,
                                    color: 'var(--color-text-secondary)',
                                }}
                            >
                                Di chuyển con trỏ gần cạnh card để thấy quầng
                                sáng.
                            </div>
                        </div>
                    </BorderGlow>
                    <BorderGlow borderRadius={18} animated glowIntensity={0.9}>
                        <div style={{ padding: '24px 28px', width: 280 }}>
                            <div
                                style={{
                                    fontWeight: 600,
                                    fontSize: 15,
                                    marginBottom: 6,
                                }}
                            >
                                Animated BorderGlow
                            </div>
                            <div
                                style={{
                                    fontSize: 13,
                                    color: 'var(--color-text-secondary)',
                                }}
                            >
                                Hiệu ứng sáng tự động chạy quanh viền.
                            </div>
                        </div>
                    </BorderGlow>
                </StoryRow>
            </StorySection>

            <StorySection title="ClickSpark (Nhấn bất kỳ điểm nào bên trong)">
                <ClickSpark
                    sparkColor="#d62839"
                    sparkSize={10}
                    sparkRadius={22}
                    sparkCount={8}
                    duration={420}
                >
                    <div
                        style={{
                            height: 150,
                            borderRadius: 14,
                            border: '1px dashed var(--glass-panel-border)',
                            background: 'var(--glass-subcard-bg)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 13.5,
                            color: 'var(--color-text-secondary)',
                            cursor: 'pointer',
                            userSelect: 'none',
                        }}
                    >
                        Nhấn chuột vào khu vực này để tạo tia sáng
                    </div>
                </ClickSpark>
            </StorySection>

            <StorySection title="StrokeText (GSAP SVG Draw)">
                <StoryRow gap={32}>
                    <StrokeText
                        text="TungTung"
                        trigger="mount"
                        fontSize={52}
                        fontWeight={700}
                        gradient={{ from: '#d62839', to: '#175676' }}
                    />
                    <StrokeText
                        text="Hover Me"
                        trigger="hover"
                        fontSize={44}
                        fontWeight={600}
                        strokeColor="#175676"
                        fillColor="#4ba3c3"
                    />
                </StoryRow>
            </StorySection>

            <StorySection title="EducationalBackground">
                <div
                    style={{
                        position: 'relative',
                        height: 280,
                        borderRadius: 14,
                        overflow: 'hidden',
                        border: '1px solid var(--glass-panel-border)',
                    }}
                >
                    <EducationalBackground />
                    <div
                        style={{
                            position: 'relative',
                            zIndex: 1,
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 14,
                            fontWeight: 500,
                            color: 'var(--color-text-primary)',
                        }}
                    >
                        Lớp nền trang trí dùng ở AuthLayout và PublicHomePage
                    </div>
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function ComingSoonDemo() {
    return (
        <StoryCanvas
            title="ComingSoon (core/ComingSoon)"
            subtitle="Sử dụng LiquidEther (Three.js WebGL fluid simulation). Có thể không hiển thị nền nếu trình duyệt tắt WebGL."
        >
            <div
                style={{
                    position: 'relative',
                    height: 520,
                    borderRadius: 18,
                    overflow: 'hidden',
                    border: '1px solid var(--glass-panel-border)',
                }}
            >
                <ComingSoon
                    title="Tính năng đang phát triển"
                    description="Bản xem trước trang ComingSoon có nền LiquidEther WebGL."
                    showBackButton
                />
            </div>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Effects & Misc',
    component: BorderGlow,
} satisfies Meta<typeof BorderGlow>

export default meta
type Story = StoryObj<typeof meta>

export const InteractiveEffects: Story = {
    render: () => <InteractiveEffectsDemo />,
}

export const ComingSoonPreview: Story = {
    render: () => <ComingSoonDemo />,
}
