import React, { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import {
    useTeacherPayrollConfig,
    useUpdateTeacherPayrollConfig,
} from '@/hooks/domain/useKpi'
import { useDialog } from '@/hooks/useDialog'
import type { TeacherPayrollConfigUpdate } from '@/types/kpi.types'

export const TeacherPayrollConfigPanel: React.FC<{ teacherId: string }> = ({
    teacherId,
}) => {
    const { data, isLoading } = useTeacherPayrollConfig(teacherId)
    const updateMutation = useUpdateTeacherPayrollConfig()
    const { alert } = useDialog()

    const {
        register,
        handleSubmit,
        reset,
        formState: { isSubmitting },
    } = useForm<TeacherPayrollConfigUpdate>({
        defaultValues: {
            contract_type: 'PART_TIME',
            base_salary: 0,
            lesson_rate: 0,
            max_kpi_bonus: 0,
            fixed_allowance: 0,
        },
    })

    useEffect(() => {
        if (data) {
            reset({
                contract_type: data.contract_type || 'PART_TIME',
                base_salary: Number(data.base_salary) || 0,
                lesson_rate: Number(data.lesson_rate) || 0,
                max_kpi_bonus: Number(data.max_kpi_bonus) || 0,
                fixed_allowance: Number(data.fixed_allowance) || 0,
            })
        }
    }, [data, reset])

    const onSubmit = (formData: TeacherPayrollConfigUpdate) => {
        updateMutation.mutate(
            { teacherId, payload: formData },
            {
                onSuccess: () => {
                    void alert(
                        'Đã lưu cấu hình lương và đồng bộ loại hợp đồng!',
                        'Thành công'
                    )
                },
                onError: (err: unknown) => {
                    void alert(
                        err instanceof Error ? err.message : 'Có lỗi xảy ra',
                        'Lỗi'
                    )
                },
            }
        )
    }

    if (isLoading) return <div>Đang tải cấu hình...</div>

    return (
        <form
            onSubmit={handleSubmit(onSubmit)}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
        >
            <div>
                <StatusBadge
                    variant={data?.is_custom ? 'info' : 'neutral'}
                    size="sm"
                    label={
                        data?.is_custom
                            ? 'Cấu hình riêng (Ghi đè)'
                            : 'Theo khung mặc định hệ thống'
                    }
                />
            </div>
            <SelectField
                label="Loại hợp đồng"
                registration={register('contract_type')}
                options={[
                    {
                        label: 'Toàn thời gian (Cơ hữu)',
                        value: 'FULL_TIME',
                    },
                    {
                        label: 'Bán thời gian (Thỉnh giảng / TA)',
                        value: 'PART_TIME',
                    },
                    { label: 'Giáo viên Bản ngữ', value: 'NATIVE' },
                ]}
            />
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '16px',
                }}
            >
                <InputField
                    label="Lương cơ bản / Cố định (VNĐ)"
                    type="number"
                    min={0}
                    {...register('base_salary', { valueAsNumber: true })}
                />
                <InputField
                    label="Đơn giá giờ / buổi dạy (VNĐ)"
                    type="number"
                    min={0}
                    {...register('lesson_rate', { valueAsNumber: true })}
                />
                <InputField
                    label="Thưởng KPI tối đa (VNĐ)"
                    type="number"
                    min={0}
                    {...register('max_kpi_bonus', { valueAsNumber: true })}
                />
                <InputField
                    label="Phụ cấp cố định (VNĐ)"
                    type="number"
                    min={0}
                    {...register('fixed_allowance', { valueAsNumber: true })}
                />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <ButtonPrimary
                    type="submit"
                    disabled={isSubmitting || updateMutation.isPending}
                >
                    Lưu cấu hình lương
                </ButtonPrimary>
            </div>
        </form>
    )
}
