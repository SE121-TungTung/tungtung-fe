import type { Meta, StoryObj } from '@storybook/react-vite'
import StyledTooltip, {
    type TooltipPlacement,
} from '@/components/common/tooltip/StyledTooltip'
import InfoHint from '@/components/common/tooltip/InfoHint'
import { Tooltip } from '@/components/core/Tooltip'
import { Button } from '@/components/common/button/Button'
import { StoryCanvas, StoryRow, StorySection, StoryTag } from './storyHelpers'

const ALL_PLACEMENTS: TooltipPlacement[] = [
    'top',
    'bottom',
    'left',
    'right',
    'bottom-start',
    'bottom-end',
]

function AllTooltipsComparisonDemo() {
    return (
        <StoryCanvas
            title="System Tooltips (Unified)"
            subtitle="Đã gộp core/Tooltip và gỡ PortalTooltip cũ. Tất cả tooltip đều đi qua StyledTooltip với đủ 6 hướng placement và hỗ trợ đầy đủ keyboard/ARIA."
        >
            <StorySection
                title="1. common/tooltip/StyledTooltip — 6 Placements"
                description="Hỗ trợ hover + keyboard focus, role='tooltip', aria-describedby, Escape, auto-flip gần mép viewport."
                tag={<StoryTag tone="info">Unified Standard</StoryTag>}
            >
                <StoryRow>
                    {ALL_PLACEMENTS.map((placement) => (
                        <StyledTooltip
                            key={placement}
                            content={`StyledTooltip (${placement})`}
                            placement={placement}
                        >
                            <Button variant="outline" size="sm">
                                {placement}
                            </Button>
                        </StyledTooltip>
                    ))}
                </StoryRow>
            </StorySection>

            <StorySection
                title="2. common/tooltip/InfoHint"
                description="Wrapper icon chữ 'i' bọc quanh StyledTooltip (dùng cả cho TooltipIcon trong admin schedule)."
                tag={<StoryTag tone="info">Wrapper</StoryTag>}
            >
                <StoryRow gap={24}>
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 14,
                            fontWeight: 500,
                        }}
                    >
                        Hệ số phạt trùng lịch (top)
                        <InfoHint
                            placement="top"
                            text="Trọng số phạt càng cao, bộ xếp lịch càng ưu tiên tránh trùng phòng và giáo viên."
                        />
                    </span>
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 14,
                            fontWeight: 500,
                        }}
                    >
                        Ngưỡng hội tụ (bottom)
                        <InfoHint
                            placement="bottom"
                            text="Dừng sớm khi điểm tối ưu không cải thiện sau N thế hệ."
                        />
                    </span>
                </StoryRow>
            </StorySection>

            <StorySection
                title="3. core/Tooltip (Backward-compatible Alias)"
                description="Hiện là wrapper mỏng gọi StyledTooltip để giữ tương thích ngược."
                tag={<StoryTag tone="info">Alias to StyledTooltip</StoryTag>}
            >
                <StoryRow>
                    <Tooltip
                        content="Tooltip đi qua StyledTooltip thống nhất."
                        placement="top"
                    >
                        <Button variant="glass" size="sm">
                            core/Tooltip alias
                        </Button>
                    </Tooltip>
                </StoryRow>
            </StorySection>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Tooltips',
    component: StyledTooltip,
    args: {
        content: 'Nội dung hướng dẫn ngắn gọn',
        children: <Button variant="outline">Rê chuột</Button>,
    },
} satisfies Meta<typeof StyledTooltip>

export default meta
type Story = StoryObj<typeof meta>

export const AllTooltipsComparison: Story = {
    render: () => <AllTooltipsComparisonDemo />,
}
