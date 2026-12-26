import { useNavigate } from 'react-router-dom'
import AutoScheduleWizard from '@/components/feature/schedule/AutoScheduleWizard'

export default function ScheduleRunCreatePage() {
    const navigate = useNavigate()

    return (
        <AutoScheduleWizard
            onCancel={() => navigate('/admin/schedule/auto')}
            onSubmitted={(runId) =>
                navigate(`/admin/schedule/auto?highlight=${runId}`)
            }
        />
    )
}
