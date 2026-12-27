import s from './TeacherSalary.module.css'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { SalaryBreakdownPanel } from '@/components/common/card/SalaryBreakdownPanel'
import { useSalaryDetail } from '@/hooks/domain/useKpi'
import { EmptyState } from '@/components/common/state/EmptyState'
import ButtonGhost from '@/components/common/button/ButtonGhost'

export default function TeacherSalaryDetailPage() {
    const { salaryId } = useParams()
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    // Fetches the specific salary slip
    const { data: salary, isLoading } = useSalaryDetail(salaryId || '')

    if (isLoading)
        return <div style={{ padding: '24px' }}>Đang tải phiếu lương...</div>

    return (
        <div className={s.detailContainer}>
            <main className={s.mainContent}>
                <div style={{ marginBottom: '12px' }}>
                    <ButtonGhost
                        size="sm"
                        onClick={() => navigate('/teacher/salary')}
                    >
                        ← Quay lại lịch sử lương
                    </ButtonGhost>
                </div>
                {salary ? (
                    <SalaryBreakdownPanel
                        data={salary}
                        readOnly={true}
                        canTeacherAction={true}
                        onUpdated={() => {
                            queryClient.invalidateQueries({
                                queryKey: ['salary-detail', salaryId],
                            })
                            queryClient.invalidateQueries({
                                queryKey: ['my-salary-history'],
                            })
                        }}
                    />
                ) : (
                    <EmptyState
                        title="Không tìm thấy"
                        description="Phiếu lương này không tồn tại hoặc bạn không có quyền truy cập."
                    />
                )}
            </main>
        </div>
    )
}
