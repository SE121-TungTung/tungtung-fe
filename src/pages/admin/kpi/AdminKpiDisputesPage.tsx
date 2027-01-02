import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import s from './AdminKpiOverviewPage.module.css'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import Pagination from '@/components/common/menu/Pagination'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import { EmptyState } from '@/components/common/state/EmptyState'
import { Modal } from '@/components/core/Modal'
import { useKpiDisputes, useResolveKpiDispute } from '@/hooks/domain/useKpi'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { hasPermission } from '@/config/permissions.config'
import type { KpiDispute } from '@/types/kpi.types'

const STATUS_FILTER_ITEMS = [
    { label: 'Tất cả', value: 'ALL' },
    { label: 'Chờ xử lý', value: 'PENDING' },
    { label: 'Đã duyệt', value: 'RESOLVED' },
    { label: 'Từ chối', value: 'REJECTED' },
]

const RESOLVE_DECISION_ITEMS = [
    { label: 'Duyệt khiếu nại (Chấp nhận)', value: 'RESOLVED' },
    { label: 'Bác bỏ khiếu nại (Từ chối)', value: 'REJECTED' },
]

export default function AdminKpiDisputesPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const userRole = useSession((st) => st.user?.role)
    const canManage = hasPermission(userRole, 'kpi:manage')
    const [statusFilter, setStatusFilter] = useState<string>('ALL')
    const [page, setPage] = useState<number>(1)
    const limit = 10

    const { data: paginatedData, isLoading } = useKpiDisputes({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page,
        limit,
    })

    const resolveMutation = useResolveKpiDispute()

    const [selectedDispute, setSelectedDispute] = useState<KpiDispute | null>(
        null
    )
    const [resolveStatus, setResolveStatus] = useState<'RESOLVED' | 'REJECTED'>(
        'RESOLVED'
    )
    const [resolutionNote, setResolutionNote] = useState<string>('')

    const handleOpenResolve = (dispute: KpiDispute) => {
        setSelectedDispute(dispute)
        setResolveStatus('RESOLVED')
        setResolutionNote('')
    }

    const handleResolve = () => {
        if (!selectedDispute || resolutionNote.trim().length < 5) return
        resolveMutation.mutate(
            {
                id: selectedDispute.id,
                payload: {
                    status: resolveStatus,
                    resolution_note: resolutionNote,
                },
            },
            {
                onSuccess: () => {
                    setSelectedDispute(null)
                },
            }
        )
    }

    const disputes = paginatedData?.data || []
    const meta = paginatedData?.meta

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Danh sách khiếu nại KPI"
                    subtitle="Xem và giải quyết các khiếu nại về chỉ số KPI và bảng lương của giảng viên/trợ giảng."
                />

                {/* Compact Unboxed Filter Bar (no orphan full-width card) */}
                <div
                    className={s.viewBar}
                    aria-label="Lọc khiếu nại theo trạng thái"
                >
                    <SegmentedControl
                        variant="glass"
                        size="sm"
                        mode={cardMode}
                        items={STATUS_FILTER_ITEMS}
                        value={statusFilter}
                        onChange={(val) => {
                            setStatusFilter(val)
                            setPage(1)
                        }}
                    />
                    <div className={s.viewBarRight}>
                        <span>{meta?.total ?? disputes.length} khiếu nại</span>
                    </div>
                </div>

                {/* Content Card */}
                {isLoading ? (
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.tableCard}
                    >
                        <AdminLoadingSkeleton variant="table" rows={6} bare />
                    </Card>
                ) : disputes.length === 0 ? (
                    <EmptyState
                        title="Không có khiếu nại nào"
                        description="Hiện tại không có khiếu nại nào phù hợp với bộ lọc đã chọn."
                    />
                ) : (
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.tableCard}
                    >
                        <div className={s.tableWrapper}>
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th className={s.tdIndex}>#</th>
                                        <th>Giảng viên</th>
                                        <th>Loại / Kỳ</th>
                                        <th>Lý do khiếu nại</th>
                                        <th>Ngày tạo</th>
                                        <th>Trạng thái</th>
                                        <th className={s.thRight}>Hành động</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {disputes.map((dispute, index) => {
                                        const globalIdx =
                                            (page - 1) * limit + index + 1
                                        return (
                                            <tr
                                                key={dispute.id}
                                                className={s.tableRow}
                                            >
                                                <td className={s.tdIndex}>
                                                    {globalIdx}
                                                </td>
                                                <td className={s.tdName}>
                                                    {dispute.teacher_name ||
                                                        '—'}
                                                </td>
                                                <td>
                                                    <div
                                                        className={s.typeStack}
                                                    >
                                                        <StatusBadge
                                                            variant={
                                                                dispute.dispute_type ===
                                                                'SALARY'
                                                                    ? 'warning'
                                                                    : 'info'
                                                            }
                                                            size="sm"
                                                            dot={false}
                                                            label={
                                                                dispute.dispute_type ===
                                                                'SALARY'
                                                                    ? 'Lương'
                                                                    : 'KPI'
                                                            }
                                                        />
                                                        <span
                                                            className={
                                                                s.periodSubText
                                                            }
                                                        >
                                                            {dispute.period_name ||
                                                                '—'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className={s.tdReason}>
                                                    {dispute.reason}
                                                </td>
                                                <td className={s.tdMuted}>
                                                    {dispute.created_at
                                                        ? new Date(
                                                              dispute.created_at
                                                          ).toLocaleDateString(
                                                              'vi-VN',
                                                              {
                                                                  hour: '2-digit',
                                                                  minute: '2-digit',
                                                                  day: '2-digit',
                                                                  month: '2-digit',
                                                                  year: 'numeric',
                                                              }
                                                          )
                                                        : '—'}
                                                </td>
                                                <td>
                                                    <StatusBadge
                                                        variant={
                                                            dispute.status ===
                                                            'PENDING'
                                                                ? 'info'
                                                                : dispute.status ===
                                                                    'RESOLVED'
                                                                  ? 'success'
                                                                  : 'danger'
                                                        }
                                                        size="sm"
                                                        label={
                                                            dispute.status ===
                                                            'PENDING'
                                                                ? 'Chờ xử lý'
                                                                : dispute.status ===
                                                                    'RESOLVED'
                                                                  ? 'Đã duyệt'
                                                                  : 'Từ chối'
                                                        }
                                                    />
                                                </td>
                                                <td className={s.tdActions}>
                                                    <TableActions>
                                                        {dispute.kpi_record_id && (
                                                            <TableActionButton
                                                                icon="view"
                                                                title="Xem chi tiết KPI"
                                                                aria-label={`Xem KPI ${dispute.teacher_name || ''}`}
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/admin/kpi/records/${dispute.kpi_record_id}`
                                                                    )
                                                                }
                                                            />
                                                        )}
                                                        {dispute.salary_id && (
                                                            <TableActionButton
                                                                icon="receipt"
                                                                title="Xem phiếu lương"
                                                                aria-label={`Xem phiếu lương ${dispute.teacher_name || ''}`}
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/admin/payroll/${dispute.salary_id}`
                                                                    )
                                                                }
                                                            />
                                                        )}
                                                        {dispute.status ===
                                                            'PENDING' &&
                                                        canManage ? (
                                                            <TableActionButton
                                                                icon="approve"
                                                                tone="primary"
                                                                title="Giải quyết khiếu nại"
                                                                aria-label={`Giải quyết khiếu nại ${dispute.teacher_name || ''}`}
                                                                onClick={() =>
                                                                    handleOpenResolve(
                                                                        dispute
                                                                    )
                                                                }
                                                            />
                                                        ) : dispute.status !==
                                                          'PENDING' ? (
                                                            <TableActionButton
                                                                icon="view"
                                                                title="Xem kết quả giải quyết"
                                                                aria-label={`Xem kết quả khiếu nại ${dispute.teacher_name || ''}`}
                                                                onClick={() =>
                                                                    handleOpenResolve(
                                                                        dispute
                                                                    )
                                                                }
                                                            />
                                                        ) : null}
                                                    </TableActions>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {meta && meta.total > 0 && (
                            <div className={s.tableFooter}>
                                <span className={s.paginationSummary}>
                                    Hiển thị {disputes.length} / {meta.total}{' '}
                                    bản ghi
                                </span>
                                <Pagination
                                    currentPage={page - 1}
                                    totalPages={meta.total_pages}
                                    onPageChange={(pageIndex) =>
                                        setPage(pageIndex + 1)
                                    }
                                />
                            </div>
                        )}
                    </Card>
                )}
            </main>

            {/* Resolve Modal */}
            <Modal
                isOpen={!!selectedDispute}
                onClose={() => setSelectedDispute(null)}
                title={
                    selectedDispute?.status === 'PENDING'
                        ? 'Giải quyết khiếu nại KPI'
                        : 'Chi tiết kết quả khiếu nại'
                }
                footer={
                    <div className={s.modalFooterEnd}>
                        <ButtonGhost
                            type="button"
                            onClick={() => setSelectedDispute(null)}
                        >
                            Đóng
                        </ButtonGhost>
                        {selectedDispute?.status === 'PENDING' && (
                            <ButtonPrimary
                                type="button"
                                onClick={handleResolve}
                                disabled={
                                    resolveMutation.isPending ||
                                    resolutionNote.trim().length < 5
                                }
                                tone={
                                    resolveStatus === 'RESOLVED'
                                        ? 'success'
                                        : 'danger'
                                }
                            >
                                {resolveMutation.isPending
                                    ? 'Đang xử lý...'
                                    : 'Xác nhận'}
                            </ButtonPrimary>
                        )}
                    </div>
                }
            >
                {selectedDispute && (
                    <div className={s.modalStack}>
                        <div>
                            <span className={s.modalFieldHeading}>
                                Người khiếu nại
                            </span>
                            <div className={s.modalDisputeMeta}>
                                {selectedDispute.teacher_name} (
                                {selectedDispute.period_name})
                            </div>
                        </div>

                        <div>
                            <span className={s.modalFieldHeading}>
                                Nội dung khiếu nại
                            </span>
                            <div className={s.reasonQuoteBox}>
                                {selectedDispute.reason}
                            </div>
                        </div>

                        {selectedDispute.status === 'PENDING' ? (
                            <>
                                <div className={s.modalStack}>
                                    <span className={s.modalFieldHeading}>
                                        Quyết định
                                    </span>
                                    <SegmentedControl
                                        variant="glass"
                                        size="sm"
                                        mode={cardMode}
                                        items={RESOLVE_DECISION_ITEMS}
                                        value={resolveStatus}
                                        onChange={(val) =>
                                            setResolveStatus(
                                                val as 'RESOLVED' | 'REJECTED'
                                            )
                                        }
                                    />
                                </div>

                                <label className={s.modalFieldLabel}>
                                    <span className={s.modalFieldHeading}>
                                        Phản hồi / Ghi chú giải quyết
                                    </span>
                                    <textarea
                                        className={s.modalTextarea}
                                        value={resolutionNote}
                                        onChange={(e) =>
                                            setResolutionNote(e.target.value)
                                        }
                                        rows={4}
                                        placeholder="Nhập nội dung phản hồi gửi đến giáo viên..."
                                    />
                                </label>
                            </>
                        ) : (
                            <div
                                className={
                                    selectedDispute.status === 'RESOLVED'
                                        ? s.resolutionBoxResolved
                                        : s.resolutionBoxRejected
                                }
                            >
                                <span
                                    className={
                                        selectedDispute.status === 'RESOLVED'
                                            ? s.resolutionLabelResolved
                                            : s.resolutionLabelRejected
                                    }
                                >
                                    Kết quả giải quyết:{' '}
                                    {selectedDispute.status === 'RESOLVED'
                                        ? 'Đã duyệt'
                                        : 'Từ chối'}
                                </span>
                                <div className={s.resolutionNoteText}>
                                    {selectedDispute.resolution_note ||
                                        'Không có ghi chú.'}
                                </div>
                                {selectedDispute.resolved_at && (
                                    <div className={s.resolutionTime}>
                                        Thời gian:{' '}
                                        {new Date(
                                            selectedDispute.resolved_at
                                        ).toLocaleString('vi-VN')}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    )
}
