import { useNavigate, useSearchParams } from 'react-router-dom'
import AutoScheduleWizard from '@/components/feature/schedule/AutoScheduleWizard'

export default function ScheduleRunCreatePage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const fromRunId = searchParams.get('fromRun')

    return (
        <AutoScheduleWizard
            fromRunId={fromRunId}
            onCancel={() => navigate('/admin/schedule/auto')}
            onSubmitted={(runId) =>
                navigate(`/admin/schedule/auto?highlight=${runId}`)
            }
        />
    )
}
