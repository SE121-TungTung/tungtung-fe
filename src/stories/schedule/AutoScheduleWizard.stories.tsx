import type { Meta, StoryObj } from '@storybook/react-vite'
import AutoScheduleWizard from '@/components/feature/schedule/AutoScheduleWizard'
import { createMockFetchDecorator } from './mockScheduleFetch'

const meta = {
    title: 'Schedule Studio/Run Wizard Page',
    component: AutoScheduleWizard,
    parameters: {
        layout: 'fullscreen',
    },
    args: {
        onCancel: () => undefined,
        onSubmitted: () => undefined,
    },
} satisfies Meta<typeof AutoScheduleWizard>

export default meta
type Story = StoryObj<typeof meta>

export const WizardValidFlow: Story = {
    decorators: [createMockFetchDecorator()],
}

export const WizardBlockedCondition: Story = {
    decorators: [createMockFetchDecorator({ preflightBlocked: true })],
}
