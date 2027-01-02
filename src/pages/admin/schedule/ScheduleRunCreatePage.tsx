import { useNavigate, useSearchParams } from 'react-router-dom'
import AutoScheduleWizard from '@/components/feature/schedule/AutoScheduleWizard'

export default function ScheduleRunCreatePage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const fromRunId = searchParams.get('fromRun')
    const shiftNext = searchParams.get('shiftNext') === '1'

    return (
        <AutoScheduleWizard
            fromRunId={fromRunId}
            shiftNext={shiftNext}
            onCancel={() => navigate('/admin/schedule/auto')}
            onSubmitted={(runId) =>
                navigate(`/admin/schedule/auto?highlight=${runId}`)
            }
        />
    )
}
