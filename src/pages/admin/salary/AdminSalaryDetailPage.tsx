import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import s from './AdminSalaryDetailPage.module.css'
import { SalaryBreakdownPanel } from '@/components/common/card/SalaryBreakdownPanel'
import {
    useSalaryDetail,
    useApproveSalary,
    useAddSalaryAdjustment,
    usePaySalary,
} from '@/hooks/domain/useKpi'
import { EmptyState } from '@/components/common/state/EmptyState'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import InputField from '@/components/common/input/InputField'
import PageSkeleton from '@/components/core/PageSkeleton'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import { formatPeriodLabel } from '@/utils/erpPeriod'
import type { SalaryAdjustmentCreate } from '@/types/kpi.types'

const formatVND = (val: number) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(val || 0)

export default function AdminSalaryDetailPage() {
    const navigate = useNavigate()
    const { salaryId } = useParams()
    const { alert: showAlert, confirm: showConfirm } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data: salary, isLoading } = useSalaryDetail(salaryId)
    const approveMutation = useApproveSalary()
    const payMutation = usePaySalary()
    const adjustmentMutation = useAddSalaryAdjustment()

    const {
        register,
        handleSubmit,
        reset,
        formState: { isSubmitting },
    } = useForm<SalaryAdjustmentCreate>({
        defaultValues: { adjustment_type: 'ALLOWANCE', amount: 0, reason: '' },
    })

    const handleApprove = async () => {
        if (!salaryId || !salary) return
        const ok = await showConfirm({
            title: 'Duyệt phiếu lương',
            message: `Xác nhận duyệt phiếu lương ${formatPeriodLabel(salary.period)} của ${salary.teacher_name || 'giáo viên'} (${formatVND(salary.net_salary)})? Sau khi duyệt sẽ khóa chỉnh sửa.`,
            confirmText: 'Duyệt phiếu',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!ok) return
        approveMutation.mutate(salaryId, {
            onSuccess: () =>
                void showAlert(
                    'Đã duyệt phiếu lương thành công.',
                    'Thành công'
                ),
            onError: (err: unknown) =>
                void showAlert(
                    err instanceof Error
                        ? err.message
                        : 'Có lỗi xảy ra khi duyệt lương.',
                    'Lỗi'
                ),
        })
    }

    const handlePay = async () => {
        if (!salaryId || !salary) return
        const ok = await showConfirm({
            title: 'Xác nhận chi trả lương',
            message: `Chuyển ${formatVND(salary.net_salary)} vào ví nội bộ của ${salary.teacher_name || 'giáo viên'} cho ${formatPeriodLabel(salary.period)}?`,
            confirmText: 'Chi trả qua ví',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!ok) return
        payMutation.mutate(salaryId, {
            onSuccess: () =>
                void showAlert(
                    'Đã thanh toán lương vào ví giáo viên thành công.',
                    'Thành công'
                ),
            onError: (err: unknown) =>
                void showAlert(
                    err instanceof Error
                        ? err.message
                        : 'Có lỗi xảy ra khi thanh toán lương.',
                    'Lỗi'
                ),
        })
    }

    const onAddAdjustment = (data: SalaryAdjustmentCreate) => {
        if (!salaryId) return
        adjustmentMutation.mutate(
            { salaryId, payload: data },
            {
                onSuccess: () => {
                    void showAlert(
                        'Đã thêm điều chỉnh lương thành công.',
                        'Thành công'
                    )
                    reset()
                },
                onError: (err: unknown) =>
                    void showAlert(
                        err instanceof Error
                            ? err.message
                            : 'Lỗi khi thêm điều chỉnh.',
                        'Lỗi'
                    ),
            }
        )
    }

    if (isLoading) return <PageSkeleton />
    if (!salary)
        return (
            <div className={s.page}>
                <main className={s.container}>
                    <EmptyState
                        title="Không tìm thấy"
                        description="Phiếu lương không tồn tại."
                    />
                </main>
            </div>
        )

    const isDraft = salary.status === 'DRAFT'

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Chi tiết Phiếu lương"
                    subtitle={
                        salary.teacher_name
                            ? `${salary.teacher_name} · ${formatPeriodLabel(salary.period)}`
                            : formatPeriodLabel(salary.period)
                    }
                    breadcrumbs={[
                        { label: 'KPI & Lương', to: '/admin/kpi' },
                        { label: 'Quản lý Lương', to: '/admin/payroll' },
                        {
                            label: salary.teacher_name
                                ? `Phiếu lương — ${salary.teacher_name}`
                                : 'Phiếu lương',
                        },
                    ]}
                    replaceBreadcrumbs
                    actions={
                        <ButtonGhost
                            type="button"
                            size="sm"
                            mode={cardMode}
                            onClick={() =>
                                navigate(
                                    `/admin/payroll?period=${salary.period}`
                                )
                            }
                        >
                            Bảng lương
                        </ButtonGhost>
                    }
                />

                <div className={s.workspace}>
                    <SalaryBreakdownPanel
                        data={salary}
                        readOnly={false}
                        onApprove={() => void handleApprove()}
                        isApproving={approveMutation.isPending}
                        onPay={() => void handlePay()}
                        isPaying={payMutation.isPending}
                    />

                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.sideCard}
                    >
                        <div className={s.sideInner}>
                            <div className={s.sideHeader}>
                                <h2 className={s.sideTitle}>
                                    Thêm khoản điều chỉnh
                                </h2>
                                <p className={s.sideSub}>
                                    Cộng thêm phụ cấp phát sinh, thù lao dạy
                                    thay hoặc khấu trừ trước khi duyệt phiếu.
                                </p>
                            </div>

                            {isDraft ? (
                                <form
                                    onSubmit={handleSubmit(onAddAdjustment)}
                                    className={s.form}
                                >
                                    <SelectField
                                        label="Loại điều chỉnh"
                                        variant="glass"
                                        mode={cardMode}
                                        registration={register(
                                            'adjustment_type'
                                        )}
                                        options={[
                                            {
                                                label: 'Cộng thêm (Phụ cấp)',
                                                value: 'ALLOWANCE',
                                            },
                                            {
                                                label: 'Trừ đi (Khấu trừ)',
                                                value: 'DEDUCTION',
                                            },
                                        ]}
                                    />
                                    <InputField
                                        label="Số tiền (VNĐ)"
                                        type="number"
                                        variant="glass"
                                        mode={cardMode}
                                        fullWidth
                                        {...register('amount', {
                                            valueAsNumber: true,
                                            min: 1,
                                        })}
                                    />
                                    <InputField
                                        label="Mô tả lý do"
                                        placeholder="VD: Phụ cấp dạy thay lớp IELTS 6.5..."
                                        variant="glass"
                                        mode={cardMode}
                                        fullWidth
                                        {...register('reason', {
                                            required: true,
                                        })}
                                    />

                                    <div className={s.formFooter}>
                                        <ButtonPrimary
                                            type="submit"
                                            size="sm"
                                            disabled={
                                                isSubmitting ||
                                                adjustmentMutation.isPending
                                            }
                                        >
                                            {adjustmentMutation.isPending
                                                ? 'Đang lưu...'
                                                : 'Lưu điều chỉnh'}
                                        </ButtonPrimary>
                                    </div>
                                </form>
                            ) : (
                                <div className={s.lockedBanner}>
                                    Phiếu lương đang ở trạng thái{' '}
                                    <strong>
                                        {salary.status === 'PAID'
                                            ? 'Đã thanh toán'
                                            : 'Chờ chi trả'}
                                    </strong>{' '}
                                    nên đã khóa thêm điều chỉnh phát sinh.
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            </main>
        </div>
    )
}
