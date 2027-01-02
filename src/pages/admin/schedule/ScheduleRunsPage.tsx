import { useNavigate, useSearchParams } from 'react-router-dom'
import ScheduleRunsQueue from '@/components/feature/schedule/ScheduleRunsQueue'

export default function ScheduleRunsPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const highlightRunId = searchParams.get('highlight')

    return (
        <ScheduleRunsQueue
            highlightRunId={highlightRunId}
            onCreateNew={() => navigate('/admin/schedule/auto/new')}
            onRetryRun={(runId) =>
                navigate(
                    `/admin/schedule/auto/new?fromRun=${encodeURIComponent(runId)}`
                )
            }
            onReuseRun={(runId) =>
                navigate(
                    `/admin/schedule/auto/new?fromRun=${encodeURIComponent(runId)}&shiftNext=1`
                )
            }
            onBackToSchedule={() => navigate('/admin/schedule')}
        />
    )
}
