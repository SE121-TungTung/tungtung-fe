import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal } from '@/components/core/Modal'
import TabMenu from '@/components/common/menu/TabMenu'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { EmptyState } from '@/components/common/state/EmptyState'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { useForm } from 'react-hook-form'
import { useDialog } from '@/hooks/useDialog'
import type { User } from '@/types/user.types'
import type {
    SalaryStatus,
    TeacherPayrollConfigUpdate,
} from '@/types/kpi.types'
import {
    useTeacherPayrollConfig,
    useUpdateTeacherPayrollConfig,
    useResetTeacherPayrollConfig,
    useTeacherSalaryHistory,
} from '@/hooks/domain/useKpi'

interface TeacherFinanceModalProps {
    isOpen: boolean
    onClose: () => void
    user: User | null
}

const TABS = [
    { label: 'Cấu hình lương', value: 'config' },
    { label: 'Lịch sử lương', value: 'history' },
]

const SALARY_STATUS_META: Record<
    SalaryStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    DRAFT: { label: 'Chờ duyệt', variant: 'warning' },
    APPROVED: { label: 'Chờ chi trả', variant: 'info' },
    PAID: { label: 'Đã thanh toán', variant: 'success' },
}

export const TeacherFinanceModal: React.FC<TeacherFinanceModalProps> = ({
    isOpen,
    onClose,
    user,
}) => {
    const navigate = useNavigate()
    const { alert, confirm } = useDialog()
    const [activeTab, setActiveTab] = useState('config')

    const { data: config, isLoading: isConfigLoading } =
        useTeacherPayrollConfig(
            isOpen && activeTab === 'config' ? user?.id : undefined
        )
    const { data: historyRes, isLoading: isHistoryLoading } =
        useTeacherSalaryHistory(
            isOpen && activeTab === 'history' ? user?.id : undefined,
            { limit: 10 }
        )

    const updateConfigMutation = useUpdateTeacherPayrollConfig()
    const resetConfigMutation = useResetTeacherPayrollConfig()

    const { register, handleSubmit, reset } =
        useForm<TeacherPayrollConfigUpdate>({
            defaultValues: {
                contract_type: 'PART_TIME',
                base_salary: 0,
                lesson_rate: 0,
                max_kpi_bonus: 0,
                fixed_allowance: 0,
            },
        })

    useEffect(() => {
        if (config) {
            reset({
                contract_type: config.contract_type || 'PART_TIME',
                base_salary: Number(config.base_salary) || 0,
                lesson_rate: Number(config.lesson_rate) || 0,
                max_kpi_bonus: Number(config.max_kpi_bonus) || 0,
                fixed_allowance: Number(config.fixed_allowance) || 0,
            })
        }
    }, [config, reset])

    useEffect(() => {
        if (isOpen) setActiveTab('config')
    }, [isOpen])

    const onSubmitConfig = (data: TeacherPayrollConfigUpdate) => {
        if (!user) return
        updateConfigMutation.mutate(
            { teacherId: user.id, payload: data },
            {
                onSuccess: () => {
                    void alert(
                        'Đã lưu cấu hình lương riêng và đồng bộ loại hợp đồng trên hồ sơ nhân sự.',
                        'Thành công'
                    )
                },
                onError: (err: unknown) => {
                    void alert(
                        err instanceof Error
                            ? err.message
                            : 'Lỗi khi lưu cấu hình',
                        'Lỗi'
                    )
                },
            }
        )
    }

    const handleResetToDefault = async () => {
        if (!user) return
        const ok = await confirm({
            title: 'Khôi phục về khung mặc định',
            message:
                'Gỡ cấu hình ghi đè riêng của nhân sự này để tự động kế thừa khung lương mặc định toàn trung tâm?',
            confirmText: 'Khôi phục mặc định',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!ok) return
        resetConfigMutation.mutate(user.id, {
            onSuccess: () => {
                void alert(
                    'Đã khôi phục về khung lương mặc định hệ thống.',
                    'Thành công'
                )
            },
            onError: (err: unknown) => {
                void alert(
                    err instanceof Error
                        ? err.message
                        : 'Không thể khôi phục mặc định',
                    'Lỗi'
                )
            },
        })
    }

    const formatVND = (val: number) =>
        new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND',
            maximumFractionDigits: 0,
        }).format(val || 0)

    const isCustom = Boolean(config?.is_custom)

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Tài chính - ${user?.firstName || ''} ${user?.lastName || ''}`.trim()}
            footer={
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: 12,
                    }}
                >
                    <ButtonGhost onClick={onClose}>Đóng</ButtonGhost>
                    {activeTab === 'config' && (
                        <ButtonPrimary
                            onClick={handleSubmit(onSubmitConfig)}
                            disabled={
                                updateConfigMutation.isPending ||
                                resetConfigMutation.isPending ||
                                isConfigLoading
                            }
                        >
                            {updateConfigMutation.isPending
                                ? 'Đang lưu...'
                                : isCustom
                                  ? 'Lưu cấu hình riêng'
                                  : 'Lưu ghi đè riêng'}
                        </ButtonPrimary>
                    )}
                </div>
            }
        >
            <div style={{ marginBottom: 20 }}>
                <TabMenu
                    items={TABS}
                    value={activeTab}
                    onChange={setActiveTab}
                    fullWidth
                    variant="flat"
                />
            </div>

            {activeTab === 'config' && (
                <div>
                    {isConfigLoading ? (
                        <div style={{ padding: 24, textAlign: 'center' }}>
                            Đang tải cấu hình...
                        </div>
                    ) : (
                        <form
                            onSubmit={handleSubmit(onSubmitConfig)}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 16,
                            }}
                        >
                            <div style={inheritanceBarStyle}>
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'flex-start',
                                        gap: 6,
                                    }}
                                >
                                    <StatusBadge
                                        variant={isCustom ? 'info' : 'neutral'}
                                        size="sm"
                                        label={
                                            isCustom
                                                ? 'Cấu hình riêng (Ghi đè)'
                                                : 'Theo khung mặc định hệ thống'
                                        }
                                    />
                                    <span style={inheritanceNoteStyle}>
                                        {isCustom
                                            ? 'Mức lương này đang ghi đè khung chung. Gỡ ghi đè nếu muốn tự động cập nhật theo Cấu hình hệ thống.'
                                            : 'Tự động lấy từ Cấu hình hệ thống theo loại hợp đồng trên hồ sơ. Chỉ lưu khi cần mức đãi ngộ riêng.'}
                                    </span>
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        flexShrink: 0,
                                    }}
                                >
                                    {isCustom && (
                                        <ButtonGhost
                                            type="button"
                                            size="sm"
                                            disabled={
                                                resetConfigMutation.isPending
                                            }
                                            onClick={handleResetToDefault}
                                        >
                                            Khôi phục mặc định
                                        </ButtonGhost>
                                    )}
                                    <ButtonGhost
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            onClose()
                                            navigate(
                                                '/admin/system#payroll-defaults'
                                            )
                                        }}
                                    >
                                        Sửa khung chung
                                    </ButtonGhost>
                                </div>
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
                                    {
                                        label: 'Giáo viên Bản ngữ',
                                        value: 'NATIVE',
                                    },
                                ]}
                            />
                            <p style={syncHintStyle}>
                                Khi lưu thay đổi, hệ thống tự động đồng bộ loại
                                giáo viên và loại hợp đồng tương ứng sang hồ sơ
                                người dùng (dùng cho xếp lịch CSOP &amp; KPI).
                            </p>

                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr',
                                    gap: 16,
                                }}
                            >
                                <InputField
                                    label="Lương cứng cơ bản (VNĐ)"
                                    type="number"
                                    min={0}
                                    {...register('base_salary', {
                                        valueAsNumber: true,
                                    })}
                                />
                                <InputField
                                    label="Thù lao 1 giờ / buổi dạy (VNĐ)"
                                    type="number"
                                    min={0}
                                    {...register('lesson_rate', {
                                        valueAsNumber: true,
                                    })}
                                />
                            </div>

                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr',
                                    gap: 16,
                                }}
                            >
                                <InputField
                                    label="Thưởng KPI tối đa (VNĐ)"
                                    type="number"
                                    min={0}
                                    {...register('max_kpi_bonus', {
                                        valueAsNumber: true,
                                    })}
                                />
                                <InputField
                                    label="Phụ cấp cố định (VNĐ)"
                                    type="number"
                                    min={0}
                                    {...register('fixed_allowance', {
                                        valueAsNumber: true,
                                    })}
                                />
                            </div>
                        </form>
                    )}
                </div>
            )}

            {activeTab === 'history' && (
                <div>
                    {isHistoryLoading ? (
                        <div style={{ padding: 24, textAlign: 'center' }}>
                            Đang tải lịch sử lương...
                        </div>
                    ) : historyRes?.data && historyRes.data.length > 0 ? (
                        <table
                            style={{
                                width: '100%',
                                borderCollapse: 'collapse',
                                textAlign: 'left',
                            }}
                        >
                            <thead>
                                <tr>
                                    <th style={thStyle}>Kỳ lương</th>
                                    <th style={thStyle}>Lương cơ bản</th>
                                    <th style={thStyle}>Thưởng KPI</th>
                                    <th style={thStyle}>Thực nhận</th>
                                    <th style={thStyle}>Trạng thái</th>
                                </tr>
                            </thead>
                            <tbody>
                                {historyRes.data.map((row) => {
                                    const meta =
                                        SALARY_STATUS_META[row.status] ??
                                        SALARY_STATUS_META.DRAFT
                                    return (
                                        <tr key={row.id}>
                                            <td style={tdStyle}>
                                                {row.period}
                                            </td>
                                            <td style={tdStyle}>
                                                {formatVND(
                                                    row.base_salary_calc
                                                )}
                                            </td>
                                            <td
                                                style={{
                                                    ...tdStyle,
                                                    color: 'var(--color-brand-primary)',
                                                }}
                                            >
                                                +{formatVND(row.kpi_bonus_calc)}
                                            </td>
                                            <td
                                                style={{
                                                    ...tdStyle,
                                                    fontWeight: 600,
                                                }}
                                            >
                                                {formatVND(row.net_salary)}
                                            </td>
                                            <td style={tdStyle}>
                                                <StatusBadge
                                                    variant={meta.variant}
                                                    size="sm"
                                                    label={meta.label}
                                                />
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    ) : (
                        <EmptyState
                            title="Không có dữ liệu"
                            description="Nhân sự này chưa có lịch sử nhận lương."
                        />
                    )}
                </div>
            )}
        </Modal>
    )
}

const inheritanceBarStyle: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: '12px 14px',
    borderRadius: 12,
    border: '1px solid var(--color-border-soft)',
    background: 'var(--glass-subcard-bg)',
}

const inheritanceNoteStyle: React.CSSProperties = {
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    lineHeight: 1.4,
}

const syncHintStyle: React.CSSProperties = {
    margin: '-8px 0 0',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    lineHeight: 1.4,
}

const thStyle: React.CSSProperties = {
    padding: '12px',
    borderBottom: '1px solid var(--color-border-soft)',
    color: 'var(--color-text-secondary)',
    fontWeight: 600,
    fontSize: 13,
}

const tdStyle: React.CSSProperties = {
    padding: '12px',
    borderBottom: '1px solid var(--color-border-soft)',
    fontSize: 14,
}
