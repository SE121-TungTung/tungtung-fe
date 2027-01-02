import React, { useState } from 'react'
import Card from '@/components/common/card/Card'
import type { Salary, SalaryStatus } from '@/types/kpi.types'
import { ButtonPrimary } from '../button/ButtonPrimary'
import ButtonGhost from '../button/ButtonGhost'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import {
    downloadSalaryPayslipPdf,
    confirmSalary,
    disputeSalary,
} from '@/lib/kpi'
import { Modal } from '@/components/core/Modal'
import { useUIStore } from '@/stores/ui.store'
import { formatContractType, formatPeriodLabel } from '@/utils/erpPeriod'
import s from './SalaryBreakdownPanel.module.css'

const SALARY_STATUS_META: Record<
    SalaryStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    DRAFT: { label: 'Chờ duyệt', variant: 'warning' },
    APPROVED: { label: 'Chờ chi trả', variant: 'info' },
    PAID: { label: 'Đã thanh toán', variant: 'success' },
}

const formatVND = (val: number) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(val || 0)

interface SalaryBreakdownPanelProps {
    data?: Salary
    readOnly?: boolean
    canTeacherAction?: boolean
    onUpdated?: () => void
    onApprove?: () => void
    isApproving?: boolean
    onPay?: () => void
    isPaying?: boolean
}

export const SalaryBreakdownPanel: React.FC<SalaryBreakdownPanelProps> = ({
    data,
    readOnly = true,
    canTeacherAction = false,
    onUpdated,
    onApprove,
    isApproving = false,
    onPay,
    isPaying = false,
}) => {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)
    const [isConfirming, setIsConfirming] = useState(false)
    const [isDisputeOpen, setIsDisputeOpen] = useState(false)
    const [disputeReason, setDisputeReason] = useState('')
    const [isSubmittingDispute, setIsSubmittingDispute] = useState(false)
    const [actionError, setActionError] = useState<string | null>(null)
    if (!data) return null

    const handleDownloadPdf = async () => {
        setIsDownloadingPdf(true)
        setActionError(null)
        try {
            await downloadSalaryPayslipPdf(data.id, data.period)
        } catch (err: unknown) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải phiếu lương PDF.'
            )
        } finally {
            setIsDownloadingPdf(false)
        }
    }

    const handleConfirmSalary = async () => {
        setIsConfirming(true)
        setActionError(null)
        try {
            await confirmSalary(data.id)
            onUpdated?.()
        } catch (err: unknown) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể xác nhận phiếu lương.'
            )
        } finally {
            setIsConfirming(false)
        }
    }

    const handleSubmitDispute = async () => {
        if (disputeReason.trim().length < 10) return
        setIsSubmittingDispute(true)
        setActionError(null)
        try {
            await disputeSalary(data.id, disputeReason.trim())
            setIsDisputeOpen(false)
            setDisputeReason('')
            onUpdated?.()
        } catch (err: unknown) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể gửi khiếu nại lương.'
            )
        } finally {
            setIsSubmittingDispute(false)
        }
    }

    const {
        base_salary_calc,
        kpi_bonus_calc,
        fixed_allowance,
        total_adjustments,
        net_salary,
        status,
    } = data

    const statusMeta = SALARY_STATUS_META[status] ?? SALARY_STATUS_META.DRAFT

    return (
        <div className={s.wrapper}>
            <Card variant="glass" mode={cardMode} className={s.card}>
                <div className={s.inner}>
                    <div className={s.header}>
                        <div className={s.headerText}>
                            <h3 className={s.title}>
                                Chi tiết Phiếu lương (
                                {formatPeriodLabel(data.period)})
                            </h3>
                            <p className={s.subtitle}>
                                Hợp đồng:{' '}
                                {formatContractType(data.contract_type)} ·{' '}
                                {data.lesson_count || 0} giờ/tiết
                            </p>
                        </div>
                        <div className={s.headerActions}>
                            <ButtonGhost
                                size="sm"
                                mode={cardMode}
                                disabled={isDownloadingPdf}
                                onClick={() => void handleDownloadPdf()}
                            >
                                {isDownloadingPdf
                                    ? 'Đang xuất PDF...'
                                    : 'Tải PDF'}
                            </ButtonGhost>
                            <StatusBadge
                                variant={statusMeta.variant}
                                size="sm"
                                label={statusMeta.label}
                            />
                        </div>
                    </div>

                    <div className={s.rows}>
                        {/* Fixed Component */}
                        <div className={s.row}>
                            <div className={s.rowLabel}>
                                <span className={s.rowTitle}>
                                    Lương cơ bản / Đơn giá tiết dạy
                                </span>
                                <span className={s.rowHint}>
                                    Dựa trên hợp đồng{' '}
                                    {formatContractType(data.contract_type)}
                                </span>
                            </div>
                            <span className={s.rowValue}>
                                {formatVND(base_salary_calc)}
                            </span>
                        </div>

                        {/* KPI Bonus */}
                        <div className={s.row}>
                            <div className={s.rowLabel}>
                                <span className={s.rowTitle}>
                                    Thưởng hiệu suất KPI
                                </span>
                            </div>
                            <span className={`${s.rowValue} ${s.rowBonus}`}>
                                + {formatVND(kpi_bonus_calc)}
                            </span>
                        </div>

                        {/* Allowances */}
                        <div className={s.row}>
                            <div className={s.rowLabel}>
                                <span className={s.rowTitle}>
                                    Phụ cấp cố định
                                </span>
                            </div>
                            <span className={s.rowValue}>
                                + {formatVND(fixed_allowance)}
                            </span>
                        </div>

                        {/* Adjustments */}
                        <div className={s.row}>
                            <div className={s.rowLabel}>
                                <span className={s.rowTitle}>
                                    Các khoản điều chỉnh phát sinh
                                </span>
                                <span className={s.rowHint}>
                                    Phụ cấp thêm / Dạy thay / Khấu trừ
                                </span>
                            </div>
                            <span
                                className={`${s.rowValue} ${total_adjustments > 0 ? s.rowPositive : total_adjustments < 0 ? s.rowNegative : ''}`}
                            >
                                {total_adjustments > 0
                                    ? `+ ${formatVND(total_adjustments)}`
                                    : total_adjustments < 0
                                      ? `− ${formatVND(Math.abs(total_adjustments))}`
                                      : formatVND(0)}
                            </span>
                        </div>

                        {data.adjustments && data.adjustments.length > 0 && (
                            <div className={s.adjustmentsBox}>
                                <div className={s.adjustmentsTitle}>
                                    Chi tiết điều chỉnh (
                                    {data.adjustments.length})
                                </div>
                                {data.adjustments.map((adj) => {
                                    const isAllowance =
                                        adj.adjustment_type === 'ALLOWANCE'
                                    return (
                                        <div
                                            key={adj.id}
                                            className={s.adjustmentRow}
                                        >
                                            <span
                                                className={s.adjustmentReason}
                                            >
                                                {adj.reason}
                                            </span>
                                            <span
                                                className={
                                                    isAllowance
                                                        ? s.adjustmentAmountPos
                                                        : s.adjustmentAmountNeg
                                                }
                                            >
                                                {isAllowance ? '+' : '−'}
                                                {formatVND(adj.amount)}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>

                    {/* TOTAL */}
                    <div className={s.totalStrip}>
                        <span className={s.totalLabel}>Thực nhận (Net)</span>
                        <span className={s.totalValue}>
                            {formatVND(net_salary)}
                        </span>
                    </div>

                    {actionError && (
                        <div role="alert" className={s.errorBanner}>
                            {actionError}
                        </div>
                    )}

                    {data.teacher_confirmed_at && (
                        <div className={s.confirmedRow}>
                            <StatusBadge
                                variant="success"
                                size="sm"
                                label={`Giáo viên đã xác nhận (${new Date(data.teacher_confirmed_at).toLocaleString('vi-VN')})`}
                            />
                        </div>
                    )}

                    {!readOnly && status === 'DRAFT' && onApprove && (
                        <div className={s.actionRow}>
                            <ButtonPrimary
                                size="sm"
                                onClick={onApprove}
                                disabled={isApproving}
                            >
                                {isApproving
                                    ? 'Đang duyệt...'
                                    : 'Duyệt phiếu lương'}
                            </ButtonPrimary>
                        </div>
                    )}

                    {!readOnly && status === 'APPROVED' && onPay && (
                        <div className={s.actionRow}>
                            <ButtonPrimary
                                size="sm"
                                onClick={onPay}
                                disabled={isPaying}
                            >
                                {isPaying
                                    ? 'Đang thanh toán...'
                                    : 'Chi trả qua ví'}
                            </ButtonPrimary>
                        </div>
                    )}

                    {canTeacherAction &&
                        (status === 'APPROVED' || status === 'PAID') &&
                        !data.teacher_confirmed_at && (
                            <div className={s.actionRow}>
                                <ButtonGhost
                                    type="button"
                                    size="sm"
                                    mode={cardMode}
                                    onClick={() => setIsDisputeOpen(true)}
                                    disabled={Boolean(data.open_disputes_count)}
                                >
                                    {data.open_disputes_count
                                        ? 'Đang chờ xử lý khiếu nại'
                                        : 'Khiếu nại phiếu lương'}
                                </ButtonGhost>
                                <ButtonPrimary
                                    type="button"
                                    size="sm"
                                    onClick={() => void handleConfirmSalary()}
                                    disabled={isConfirming}
                                >
                                    {isConfirming
                                        ? 'Đang xác nhận...'
                                        : 'Xác nhận phiếu lương'}
                                </ButtonPrimary>
                            </div>
                        )}
                </div>
            </Card>

            <Modal
                isOpen={isDisputeOpen}
                onClose={() => setIsDisputeOpen(false)}
                hideHeader
                size="sm"
            >
                <div className={s.modalBody}>
                    <h3 className={s.modalTitle}>
                        Khiếu nại phiếu lương ({formatPeriodLabel(data.period)})
                    </h3>
                    <label className={s.modalLabel}>
                        Lý do khiếu nại (tối thiểu 10 ký tự)
                        <textarea
                            rows={4}
                            value={disputeReason}
                            onChange={(e) => setDisputeReason(e.target.value)}
                            placeholder="Mô tả rõ khoản chênh lệch (số giờ dạy thay, thưởng KPI, khấu trừ...)"
                            className={s.modalTextarea}
                        />
                    </label>
                    <div className={s.modalFooter}>
                        <ButtonGhost
                            type="button"
                            size="sm"
                            mode={cardMode}
                            onClick={() => setIsDisputeOpen(false)}
                        >
                            Hủy
                        </ButtonGhost>
                        <ButtonPrimary
                            type="button"
                            size="sm"
                            disabled={
                                disputeReason.trim().length < 10 ||
                                isSubmittingDispute
                            }
                            onClick={() => void handleSubmitDispute()}
                        >
                            {isSubmittingDispute
                                ? 'Đang gửi...'
                                : 'Gửi khiếu nại'}
                        </ButtonPrimary>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
