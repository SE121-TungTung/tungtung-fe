import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import ScheduleRunsQueue from '@/components/feature/schedule/ScheduleRunsQueue'
import AutoScheduleWizard from '@/components/feature/schedule/AutoScheduleWizard'
import { createMockFetchDecorator } from './mockScheduleFetch'

function DeploymentFlowDemo() {
    const [screen, setScreen] = useState<'queue' | 'new'>('queue')
    const [highlightRunId, setHighlightRunId] = useState<string | null>(null)

    if (screen === 'new') {
        return (
            <AutoScheduleWizard
                onCancel={() => setScreen('queue')}
                onSubmitted={(runId) => {
                    setHighlightRunId(runId)
                    setScreen('queue')
                }}
            />
        )
    }

    return (
        <ScheduleRunsQueue
            highlightRunId={highlightRunId}
            onCreateNew={() => setScreen('new')}
            onBackToSchedule={() => undefined}
        />
    )
}

const meta = {
    title: 'Schedule Studio/Run Queue Page',
    component: ScheduleRunsQueue,
    parameters: {
        layout: 'fullscreen',
    },
    args: {
        onCreateNew: () => undefined,
        onBackToSchedule: () => undefined,
    },
} satisfies Meta<typeof ScheduleRunsQueue>

export default meta
type Story = StoryObj<typeof meta>

export const QueueWithRuns: Story = {
    decorators: [createMockFetchDecorator()],
}

export const QueueEmpty: Story = {
    decorators: [createMockFetchDecorator({ emptyRuns: true })],
}

export const QueueToWizardFlow: Story = {
    decorators: [createMockFetchDecorator()],
    render: () => <DeploymentFlowDemo />,
}
