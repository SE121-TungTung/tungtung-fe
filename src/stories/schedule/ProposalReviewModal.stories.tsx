import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
    ProposalReviewModal,
    type ProposalReviewTab,
} from '@/components/feature/schedule/ProposalReviewModal'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { createMockFetchDecorator } from './mockScheduleFetch'

interface ReviewPreviewProps {
    runId: string
    initialTab: ProposalReviewTab
    label: string
}

function ReviewPreview({ runId, initialTab, label }: ReviewPreviewProps) {
    const [open, setOpen] = useState(true)
    const [selectedRunId, setSelectedRunId] = useState<string>(runId)
    const [savedRunIds, setSavedRunIds] = useState<string[]>([
        'run-cpsat-001',
        'run-hybrid-002',
    ])

    return (
        <div style={{ padding: 24 }}>
            <ButtonPrimary onClick={() => setOpen(true)}>
                Mở Proposal Review ({label})
            </ButtonPrimary>
            <ProposalReviewModal
                isOpen={open}
                onClose={() => setOpen(false)}
                runId={selectedRunId}
                initialTab={initialTab}
                savedRunIds={savedRunIds}
                onSelectRunId={(id) => setSelectedRunId(id)}
                onRemoveSavedRun={(id) =>
                    setSavedRunIds((prev) => prev.filter((item) => item !== id))
                }
                onClearSavedRuns={() => setSavedRunIds([])}
                onAppliedSuccess={() => undefined}
                onBackToAlgorithmSelect={() => undefined}
            />
        </div>
    )
}

const meta = {
    title: 'Schedule Studio/ProposalReviewModal',
    component: ReviewPreview,
} satisfies Meta<typeof ReviewPreview>

export default meta
type Story = StoryObj<typeof meta>

export const FullReviewWithAnalyticsAndCompare: Story = {
    args: {
        runId: 'run-cpsat-001',
        initialTab: 'analytics',
        label: '4 tab đầy đủ + Sửa nhanh',
    },
    decorators: [createMockFetchDecorator()],
}

export const StaleInputConflictOnApply: Story = {
    args: {
        runId: 'run-cpsat-001',
        initialTab: 'list',
        label: 'Nhấn Áp dụng để xem lỗi 409 STALE_INPUT',
    },
    decorators: [createMockFetchDecorator({ staleOnApply: true })],
}
