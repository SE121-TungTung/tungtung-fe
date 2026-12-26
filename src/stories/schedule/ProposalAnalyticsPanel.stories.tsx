import type { Meta, StoryObj } from '@storybook/react-vite'
import ProposalAnalyticsPanel from '@/components/feature/schedule/ProposalAnalyticsPanel'
import { MOCK_RUN_CPSAT, MOCK_RUN_HYBRID } from './mockScheduleFetch'

const meta = {
    title: 'Schedule Studio/ProposalAnalyticsPanel',
    component: ProposalAnalyticsPanel,
    decorators: [
        (Story) => (
            <div style={{ padding: 24, maxWidth: 1120, margin: '0 auto' }}>
                <Story />
            </div>
        ),
    ],
} satisfies Meta<typeof ProposalAnalyticsPanel>

export default meta
type Story = StoryObj<typeof meta>

export const OptimalCPSAT: Story = {
    args: {
        runDetail: MOCK_RUN_CPSAT,
    },
}

export const HybridSelConvergence: Story = {
    args: {
        runDetail: MOCK_RUN_HYBRID,
    },
}
