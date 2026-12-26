import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import ScheduleManagementPage from '@/pages/admin/schedule/ScheduleManagementPage'
import ScheduleRunsQueue from '@/components/feature/schedule/ScheduleRunsQueue'
import AutoScheduleWizard from '@/components/feature/schedule/AutoScheduleWizard'
import { createMockFetchDecorator } from './mockScheduleFetch'

function FullStudioFlow() {
    const [screen, setScreen] = useState<'calendar' | 'queue' | 'new'>(
        'calendar'
    )
    const [highlightRunId, setHighlightRunId] = useState<string | null>(null)

    const handleNavigate = (path: string) => {
        if (path.startsWith('/admin/schedule/auto/new')) {
            setScreen('new')
        } else if (path.startsWith('/admin/schedule/auto')) {
            setScreen('queue')
        } else {
            setScreen('calendar')
        }
    }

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

    if (screen === 'queue') {
        return (
            <ScheduleRunsQueue
                highlightRunId={highlightRunId}
                onCreateNew={() => setScreen('new')}
                onBackToSchedule={() => setScreen('calendar')}
            />
        )
    }

    return <ScheduleManagementPage onNavigate={handleNavigate} />
}

const meta = {
    title: 'Schedule Studio/Full 3-Pane Studio',
    component: FullStudioFlow,
    decorators: [createMockFetchDecorator()],
    parameters: {
        layout: 'fullscreen',
    },
} satisfies Meta<typeof FullStudioFlow>

export default meta
type Story = StoryObj<typeof meta>

export const Full3PaneGlassStudio: Story = {}
