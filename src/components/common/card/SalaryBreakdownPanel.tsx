import React, { useState } from 'react'
import Card from '@/components/common/card/Card'
import type { Salary } from '@/types/kpi.types'
import { ButtonPrimary } from '../button/ButtonPrimary'
import ButtonGhost from '../button/ButtonGhost'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import {
    downloadSalaryPayslipPdf,
    confirmSalary,
    disputeSalary,
} from '@/lib/kpi'
import { Modal } from '@/components/core/Modal'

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
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)
    const [isConfirming, setIsConfirming] = useState(false)
    const [isDisputeOpen, setIsDisputeOpen] = useState(false)
    const [disputeReason, setDisputeReason] = useState('')
    const [isSubmittingDispute, setIsSubmittingDispute] = useState(false)
    const [actionError, setActionError] = useState<string | null>(null)
    if (!data) return null

    const handleDownloadPdf = async () => {
        setIsDownloadingPdf(true)
        try {
            await downloadSalaryPayslipPdf(data.id, data.period)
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
        } catch (err) {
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
        } catch (err) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể gửi khiếu nại lương.'
            )
        } finally {
            setIsSubmittingDispute(false)
        }
    }

    const formatVND = (val: number) => {
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND',
        }).format(val)
    }

    const {
        base_salary_calc,
        kpi_bonus_calc,
        fixed_allowance,
        total_adjustments,
        net_salary,
        status,
    } = data

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                }}
            >
                <h3 style={{ margin: 0 }}>
                    Chi tiết Phiếu lương ({data.period})
                </h3>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                    }}
                >
                    <ButtonGhost
                        size="sm"
                        disabled={isDownloadingPdf}
                        onClick={handleDownloadPdf}
                    >
                        {isDownloadingPdf
                            ? 'Đang xuất PDF...'
                            : 'Tải Phiếu lương PDF'}
                    </ButtonGhost>
                    <StatusBadge
                        variant={
                            status === 'APPROVED' || status === 'PAID'
                                ? 'success'
                                : 'warning'
                        }
                        label={
                            status === 'APPROVED'
                                ? 'Đã duyệt'
                                : status === 'PAID'
                                  ? 'Đã thanh toán'
                                  : 'Bản nháp'
                        }
                    />
                </div>
            </div>

            <Card variant="glass" style={{ padding: '24px' }}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr',
                        gap: '12px',
                    }}
                >
                    {/* Fixed Component */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px dashed var(--color-border-soft)',
                            paddingBottom: '12px',
                        }}
                    >
                        <div>
                            <strong>Lương cơ bản / Đơn giá tiết dạy</strong>
                            <div
                                style={{
                                    fontSize: '13px',
                                    color: 'var(--color-text-secondary)',
                                }}
                            >
                                Dựa trên hợp đồng {data.contract_type}
                            </div>
                        </div>
                        <div style={{ fontSize: '16px' }}>
                            {formatVND(base_salary_calc)}
                        </div>
                    </div>

                    {/* KPI Bonus */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px dashed var(--color-border-soft)',
                            paddingBottom: '12px',
                        }}
                    >
                        <div>
                            <strong>Thưởng hiệu suất KPI</strong>
                        </div>
                        <div
                            style={{
                                fontSize: '16px',
                                color: 'var(--color-brand-primary)',
                            }}
                        >
                            + {formatVND(kpi_bonus_calc)}
                        </div>
                    </div>

                    {/* Allowances */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px dashed var(--color-border-soft)',
                            paddingBottom: '12px',
                        }}
                    >
                        <div>
                            <strong>Phụ cấp cố định</strong>
                        </div>
                        <div style={{ fontSize: '16px' }}>
                            + {formatVND(fixed_allowance)}
                        </div>
                    </div>

                    {/* Adjustments */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px dashed var(--color-border-soft)',
                            paddingBottom: '12px',
                        }}
                    >
                        <div>
                            <strong>Các khoản điều chỉnh phát sinh</strong>
                            <div
                                style={{
                                    fontSize: '13px',
                                    color: 'var(--color-text-secondary)',
                                }}
                            >
                                Phụ cấp thêm / Dạy thế / Khấu trừ
                            </div>
                        </div>
                        <div
                            style={{
                                fontSize: '16px',
                                color:
                                    total_adjustments >= 0
                                        ? 'var(--color-brand-primary)'
                                        : 'var(--color-status-error)',
                            }}
                        >
                            {total_adjustments > 0 ? '+' : ''}{' '}
                            {formatVND(total_adjustments)}
                        </div>
                    </div>

                    {data.adjustments && data.adjustments.length > 0 && (
                        <div
                            style={{
                                background: 'var(--color-surface-raised)',
                                borderRadius: '8px',
                                padding: '12px 14px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px',
                            }}
                        >
                            <div
                                style={{
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    color: 'var(--color-text-secondary)',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.03em',
                                }}
                            >
                                Chi tiết điều chỉnh ({data.adjustments.length})
                            </div>
                            {data.adjustments.map((adj) => {
                                const isAllowance =
                                    adj.adjustment_type === 'ALLOWANCE'
                                return (
                                    <div
                                        key={adj.id}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            fontSize: '13.5px',
                                            gap: '12px',
                                        }}
                                    >
                                        <span
                                            style={{
                                                color: 'var(--color-text-primary)',
                                            }}
                                        >
                                            {adj.reason}
                                        </span>
                                        <span
                                            style={{
                                                fontWeight: 600,
                                                color: isAllowance
                                                    ? 'var(--color-brand-primary)'
                                                    : 'var(--color-status-danger, #d62839)',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {isAllowance ? '+' : '-'}
                                            {formatVND(adj.amount)}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {/* TOTAL */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: '12px',
                            padding: '16px',
                            backgroundColor: 'var(--color-surface-raised)',
                            borderRadius: '8px',
                        }}
                    >
                        <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                            Thực nhận (Net)
                        </div>
                        <div
                            style={{
                                fontSize: '24px',
                                fontWeight: 'bold',
                                color: 'var(--color-brand-primary)',
                            }}
                        >
                            {formatVND(net_salary)}
                        </div>
                    </div>
                </div>
            </Card>

            {!readOnly && status === 'DRAFT' && onApprove && (
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginTop: '16px',
                    }}
                >
                    <ButtonPrimary onClick={onApprove} disabled={isApproving}>
                        Duyệt phiếu lương này
                    </ButtonPrimary>
                </div>
            )}

            {!readOnly && status === 'APPROVED' && onPay && (
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginTop: '16px',
                    }}
                >
                    <ButtonPrimary onClick={onPay} disabled={isPaying}>
                        Thanh toán lương này
                    </ButtonPrimary>
                </div>
            )}

            {actionError && (
                <div
                    role="alert"
                    style={{
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        color: '#991b1b',
                        fontSize: '13px',
                    }}
                >
                    {actionError}
                </div>
            )}

            {data.teacher_confirmed_at && (
                <div
                    style={{
                        display: 'inline-flex',
                        alignSelf: 'flex-start',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '999px',
                        background: '#dcfce7',
                        color: '#166534',
                        fontSize: '13px',
                        fontWeight: 600,
                    }}
                >
                    Đã xác nhận phiếu lương (
                    {new Date(data.teacher_confirmed_at).toLocaleString(
                        'vi-VN'
                    )}
                    )
                </div>
            )}

            {canTeacherAction &&
                (status === 'APPROVED' || status === 'PAID') &&
                !data.teacher_confirmed_at && (
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '10px',
                            marginTop: '8px',
                            flexWrap: 'wrap',
                        }}
                    >
                        <ButtonGhost
                            type="button"
                            onClick={() => setIsDisputeOpen(true)}
                            disabled={Boolean(data.open_disputes_count)}
                        >
                            {data.open_disputes_count
                                ? 'Đang chờ xử lý khiếu nại'
                                : 'Khiếu nại phiếu lương'}
                        </ButtonGhost>
                        <ButtonPrimary
                            type="button"
                            onClick={handleConfirmSalary}
                            disabled={isConfirming}
                        >
                            {isConfirming
                                ? 'Đang xác nhận...'
                                : 'Xác nhận phiếu lương'}
                        </ButtonPrimary>
                    </div>
                )}

            <Modal
                isOpen={isDisputeOpen}
                onClose={() => setIsDisputeOpen(false)}
                hideHeader
                size="sm"
            >
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        textAlign: 'left',
                    }}
                >
                    <h3
                        style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}
                    >
                        Khiếu nại phiếu lương ({data.period})
                    </h3>
                    <label style={{ fontSize: '13px', fontWeight: 600 }}>
                        Lý do khiếu nại (tối thiểu 10 ký tự)
                        <textarea
                            rows={4}
                            value={disputeReason}
                            onChange={(e) => setDisputeReason(e.target.value)}
                            placeholder="Mô tả rõ khoản chênh lệch (số giờ dạy thay, thưởng KPI, khấu trừ...)"
                            style={{
                                width: '100%',
                                marginTop: '6px',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                            }}
                        />
                    </label>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '8px',
                        }}
                    >
                        <ButtonGhost
                            type="button"
                            onClick={() => setIsDisputeOpen(false)}
                        >
                            Hủy
                        </ButtonGhost>
                        <ButtonPrimary
                            type="button"
                            disabled={
                                disputeReason.trim().length < 10 ||
                                isSubmittingDispute
                            }
                            onClick={handleSubmitDispute}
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
