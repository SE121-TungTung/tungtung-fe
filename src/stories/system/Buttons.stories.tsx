import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
    Button,
    type ButtonShape,
    type ButtonSize,
    type ButtonTone,
    type ButtonVariant,
} from '@/components/common/button/Button'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { ButtonCheck } from '@/components/common/button/ButtonCheck'
import { ButtonLogo } from '@/components/common/button/ButtonLogo'
import TextCheck from '@/components/common/text/TextCheck'
import {
    StoryCanvas,
    StoryIcons,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const VARIANTS: ButtonVariant[] = [
    'solid',
    'subtle',
    'outline',
    'ghost',
    'gradient',
    'glass',
]
const TONES: ButtonTone[] = ['brand', 'neutral', 'success', 'danger', 'accent']
const SIZES: ButtonSize[] = ['xs', 'sm', 'md', 'lg', 'xl']
const SHAPES: ButtonShape[] = ['default', 'rounded', 'pill', 'square']

function AllButtonsShowcase() {
    const mode = useStoryMode()
    const [checked, setChecked] = useState(true)
    const [textChecked, setTextChecked] = useState(false)

    return (
        <StoryCanvas
            title="System Buttons"
            subtitle="Tổng hợp toàn bộ 7 component button trong src/components/common/button/ và TextCheck để kiểm tra sự đồng nhất về màu sắc, kích thước và trạng thái."
        >
            <StorySection
                title="Button (Unified Primitive)"
                description="Component chuẩn nên ưu tiên dùng cho mọi nút hành động mới. Hỗ trợ 6 variant, 5 tone, 5 size, 4 shape."
                tag={<StoryTag tone="info">Recommended</StoryTag>}
            >
                <StoryRow label="Variants (tone=brand)">
                    {VARIANTS.map((variant) => (
                        <Button key={variant} variant={variant} tone="brand">
                            {variant}
                        </Button>
                    ))}
                </StoryRow>
                <StoryRow label="Tones (variant=solid)">
                    {TONES.map((tone) => (
                        <Button key={tone} variant="solid" tone={tone}>
                            {tone}
                        </Button>
                    ))}
                </StoryRow>
                <StoryRow label="Sizes">
                    {SIZES.map((size) => (
                        <Button key={size} size={size}>
                            Size {size}
                        </Button>
                    ))}
                </StoryRow>
                <StoryRow label="States & Icons">
                    <Button leftIcon={StoryIcons.plus}>Thêm mới</Button>
                    <Button variant="outline" rightIcon={StoryIcons.arrowRight}>
                        Tiếp tục
                    </Button>
                    <Button variant="glass" glow leftIcon={StoryIcons.sparkles}>
                        Glass Glow
                    </Button>
                    <Button loading loadingText="Đang lưu...">
                        Lưu
                    </Button>
                    <Button disabled>Disabled</Button>
                    <Button
                        iconOnly
                        shape="pill"
                        variant="glass"
                        aria-label="Tìm kiếm"
                    >
                        {StoryIcons.search}
                    </Button>
                </StoryRow>
            </StorySection>

            <StorySection
                title="ButtonPrimary & ButtonGhost"
                description="Wrapper mỏng quanh Button. Lưu ý quirk của ButtonGhost: mode='dark' map sang tone='brand', còn mode='light' map sang tone='neutral'."
            >
                <StoryRow label="ButtonPrimary (103 importers)">
                    <ButtonPrimary>Mặc định</ButtonPrimary>
                    <ButtonPrimary variant="subtle" leftIcon={StoryIcons.plus}>
                        Subtle
                    </ButtonPrimary>
                    <ButtonPrimary variant="gradient" shape="pill">
                        Gradient Pill
                    </ButtonPrimary>
                    <ButtonPrimary loading>Đang xử lý</ButtonPrimary>
                    <ButtonPrimary disabled>Disabled</ButtonPrimary>
                </StoryRow>
                <StoryRow label="ButtonGhost (61 importers) — so sánh mode">
                    <ButtonGhost mode="light">
                        mode=&quot;light&quot; (neutral)
                    </ButtonGhost>
                    <ButtonGhost mode="dark">
                        mode=&quot;dark&quot; (brand)
                    </ButtonGhost>
                    <ButtonGhost mode={mode} selected>
                        Selected
                    </ButtonGhost>
                    <ButtonGhost mode={mode} leftIcon={StoryIcons.check}>
                        Có icon
                    </ButtonGhost>
                    <ButtonGhost mode={mode} disabled>
                        Disabled
                    </ButtonGhost>
                </StoryRow>
            </StorySection>

            <StorySection
                title="ButtonGlow (Unified Wrapper)"
                description="Đã chuẩn hóa thành wrapper mỏng quanh Button (loại bỏ ButtonGlow.module.css riêng)."
                tag={<StoryTag tone="info">Unified over Button</StoryTag>}
            >
                <StoryRow label="Variants (glow=true)">
                    {(['glass', 'solid', 'outline'] as const).map((variant) => (
                        <ButtonGlow
                            key={variant}
                            mode={mode}
                            variant={variant}
                            leftIcon={StoryIcons.sparkles}
                        >
                            {variant}
                        </ButtonGlow>
                    ))}
                    <ButtonGlow mode={mode} variant="glass" glow={false}>
                        glow=false
                    </ButtonGlow>
                    <ButtonGlow mode={mode} variant="glass" loading>
                        Loading
                    </ButtonGlow>
                </StoryRow>
                <StoryRow label="Sizes">
                    {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                        <ButtonGlow key={size} mode={mode} size={size}>
                            {size.toUpperCase()}
                        </ButtonGlow>
                    ))}
                </StoryRow>
            </StorySection>

            <StorySection
                title="ButtonCheck & TextCheck"
                description="Checkbox dạng nút (size scale cũ: small / medium / large / extra-large). TextCheck bọc ButtonCheck."
                tag={<StoryTag tone="warning">Legacy size scale</StoryTag>}
            >
                <StoryRow label="ButtonCheck">
                    {(['glass', 'outline', 'flat'] as const).map((variant) => (
                        <ButtonCheck
                            key={variant}
                            mode={mode}
                            variant={variant}
                            checked={checked}
                            onChange={setChecked}
                            icon={StoryIcons.check}
                            aria-label={variant}
                        />
                    ))}
                    <ButtonCheck
                        mode={mode}
                        size="small"
                        checked={checked}
                        onChange={setChecked}
                        aria-label="Small"
                    />
                    <ButtonCheck
                        mode={mode}
                        size="large"
                        checked={checked}
                        onChange={setChecked}
                        aria-label="Large"
                    />
                    <ButtonCheck
                        mode={mode}
                        size="extra-large"
                        checked={checked}
                        onChange={setChecked}
                        aria-label="Extra Large"
                    />
                </StoryRow>
                <StoryRow label="TextCheck">
                    <TextCheck
                        mode={mode}
                        variant="glass"
                        checked={textChecked}
                        onCheckedChange={setTextChecked}
                    >
                        Ghi nhớ đăng nhập (glass)
                    </TextCheck>
                    <TextCheck
                        mode={mode}
                        variant="outline"
                        checked={textChecked}
                        onCheckedChange={setTextChecked}
                    >
                        Đồng ý điều khoản (outline)
                    </TextCheck>
                    <TextCheck
                        mode={mode}
                        variant="flat"
                        checked={textChecked}
                        onCheckedChange={setTextChecked}
                        disabled
                    >
                        Bị khóa (disabled)
                    </TextCheck>
                </StoryRow>
            </StorySection>

            <StorySection
                title="ButtonLogo"
                description="Đã chuyển sang render thẻ <span> thay vì <button> thừa, bổ sung prop 'variant', sửa màu icon flat ở dark mode và bỏ icon mặc định react.svg."
                tag={<StoryTag tone="info">Fixed a11y & dark mode</StoryTag>}
            >
                <StoryRow label="Variants & Sizes">
                    {(['glass', 'outline', 'flat'] as const).map((variant) => (
                        <ButtonLogo
                            key={variant}
                            mode={mode}
                            variant={variant}
                            size="medium"
                            icon={StoryIcons.book}
                        />
                    ))}
                    {(['small', 'medium', 'large', 'extra-large'] as const).map(
                        (size) => (
                            <ButtonLogo
                                key={size}
                                mode={mode}
                                variant="glass"
                                size={size}
                                icon={StoryIcons.chart}
                            />
                        )
                    )}
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Buttons',
    component: Button,
    args: {
        children: 'Hành động',
        variant: 'solid',
        tone: 'brand',
        size: 'md',
        shape: 'default',
        glow: false,
        loading: false,
        disabled: false,
        block: false,
    },
    argTypes: {
        variant: { control: 'select', options: VARIANTS },
        tone: { control: 'select', options: TONES },
        size: { control: 'select', options: SIZES },
        shape: { control: 'select', options: SHAPES },
    },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const OverviewAllButtons: Story = {
    render: () => <AllButtonsShowcase />,
}

export const ButtonPlayground: Story = {
    render: (args) => (
        <StoryCanvas title="Button Playground" maxWidth={640}>
            <StorySection title="Controls Preview">
                <StoryRow>
                    <Button {...args} />
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    ),
}

export const ShapeMatrix: Story = {
    render: () => (
        <StoryCanvas title="Button Shapes & Tones">
            <StorySection title="All Shapes">
                <StoryRow>
                    {SHAPES.map((shape) => (
                        <Button key={shape} shape={shape} variant="solid">
                            {shape}
                        </Button>
                    ))}
                </StoryRow>
            </StorySection>
            <StorySection title="All Variants x Tones">
                {VARIANTS.map((variant) => (
                    <StoryRow key={variant} label={`variant="${variant}"`}>
                        {TONES.map((tone) => (
                            <Button
                                key={tone}
                                variant={variant}
                                tone={tone}
                                size="sm"
                            >
                                {tone}
                            </Button>
                        ))}
                    </StoryRow>
                ))}
            </StorySection>
        </StoryCanvas>
    ),
}
