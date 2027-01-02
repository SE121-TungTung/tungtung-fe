import { useState } from 'react'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import TabMenu from '@/components/common/menu/TabMenu'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import Pagination from '@/components/common/menu/Pagination'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import { EmptyState } from '@/components/common/state/EmptyState'
import { StatusBadge as SystemStatusBadge } from '@/components/common/typography/StatusBadge'
import { useUIStore } from '@/stores/ui.store'
import {
    usePayments,
    usePaymentReceipt,
    useInvoices,
    useRefunds,
} from '@/hooks/domain/useFinance'
import { CreateInvoiceModal } from './CreateInvoiceModal'
import { RefundModal } from './RefundModal'
import { ApproveRejectRefundModal } from './ApproveRejectRefundModal'
import { useQueryClient } from '@tanstack/react-query'
import { usePermissions } from '@/hooks/usePermissions'
import type { RefundResponse } from '@/types/finance.types'
import s from './Finance.module.css'

function StatusBadge({
    status,
    type,
}: {
    status: string
    type?: 'invoice' | 'payment' | 'refund'
}) {
    const sUpper = status?.toUpperCase()
    const isSuccessOrPaid =
        sUpper === 'SUCCESS' ||
        sUpper === 'PAID' ||
        sUpper === 'APPROVED' ||
        sUpper === 'PROCESSED'
    const isCancelled = sUpper === 'CANCELLED' || sUpper === 'REJECTED'
    const isPending = sUpper === 'PENDING'

    if (isSuccessOrPaid)
        return (
            <SystemStatusBadge
                variant="success"
                size="sm"
                label={
                    sUpper === 'PAID'
                        ? 'Đã thu'
                        : sUpper === 'APPROVED'
                          ? 'Đã duyệt'
                          : sUpper === 'PROCESSED'
                            ? 'Đã hoàn tiền'
                            : 'Thành công'
                }
            />
        )
    if (sUpper === 'FAILED')
        return <SystemStatusBadge variant="danger" size="sm" label="Thất bại" />
    if (isCancelled)
        return (
            <SystemStatusBadge
                variant="danger"
                size="sm"
                label={sUpper === 'REJECTED' ? 'Từ chối' : 'Đã hủy'}
            />
        )

    return (
        <SystemStatusBadge
            variant="warning"
            size="sm"
            label={
                isPending
                    ? type === 'refund'
                        ? 'Chờ duyệt'
                        : 'Chưa thu'
                    : 'Chờ xử lý'
            }
        />
    )
}

function ReceiptButton({ paymentId }: { paymentId: string }) {
    const { refetch, isFetching } = usePaymentReceipt(paymentId, {
        enabled: false,
    })

    const handleDownload = async () => {
        const result = await refetch()
        if (result.data?.receipt_url) {
            window.open(
                result.data.receipt_url,
                '_blank',
                'noopener,noreferrer'
            )
        }
    }

    return (
        <TableActionButton
            icon="receipt"
            tone="primary"
            label={isFetching ? 'Đang lấy...' : 'Biên lai'}
            disabled={isFetching}
            onClick={handleDownload}
        />
    )
}

export default function AdminInvoicePage() {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const [activeTab, setActiveTab] = useState<
        'invoices' | 'payments' | 'refunds'
    >('invoices')
    const [page, setPage] = useState(1)
    const [statusFilter, setStatusFilter] = useState<string>('')
    const [searchQuery, setSearchQuery] = useState('')
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [isRefundModalOpen, setIsRefundModalOpen] = useState(false)

    // Approval / Rejection states
    const [selectedRefund, setSelectedRefund] = useState<RefundResponse | null>(
        null
    )
    const [refundActionType, setRefundActionType] = useState<
        'APPROVE' | 'REJECT'
    >('APPROVE')
    const [isApproveRejectModalOpen, setIsApproveRejectModalOpen] =
        useState(false)

    const queryClient = useQueryClient()
    const { role } = usePermissions()

    // 1. Fetch Invoices
    const {
        data: invoicesRes,
        isLoading: isLoadingInvoices,
        isError: isErrorInvoices,
    } = useInvoices(
        { page, limit: 15, status: statusFilter || undefined },
        { enabled: activeTab === 'invoices' }
    )

    // 2. Fetch Payments
    const {
        data: paymentsRes,
        isLoading: isLoadingPayments,
        isError: isErrorPayments,
    } = usePayments(
        { page, limit: 15, status: statusFilter || undefined },
        { enabled: activeTab === 'payments' }
    )

    // 3. Fetch Refunds
    const {
        data: refundsRes,
        isLoading: isLoadingRefunds,
        isError: isErrorRefunds,
    } = useRefunds(
        { page, limit: 15, status: statusFilter || undefined },
        { enabled: activeTab === 'refunds' }
    )

    const invoices = invoicesRes?.data || []
    const payments = paymentsRes?.data || []
    const refunds = refundsRes?.data || []

    const isLoading =
        activeTab === 'invoices'
            ? isLoadingInvoices
            : activeTab === 'payments'
              ? isLoadingPayments
              : isLoadingRefunds
    const isError =
        activeTab === 'invoices'
            ? isErrorInvoices
            : activeTab === 'payments'
              ? isErrorPayments
              : isErrorRefunds
    const normalizedSearch = searchQuery.trim().toLowerCase()
    const filteredInvoices = normalizedSearch
        ? invoices.filter(
              (inv) =>
                  (inv.student_name ?? '')
                      .toLowerCase()
                      .includes(normalizedSearch) ||
                  (inv.course_name ?? '')
                      .toLowerCase()
                      .includes(normalizedSearch)
          )
        : invoices
    const filteredPayments = normalizedSearch
        ? payments.filter(
              (p) =>
                  (p.gateway_transaction_id ?? '')
                      .toLowerCase()
                      .includes(normalizedSearch) ||
                  (p.payment_method ?? '')
                      .toLowerCase()
                      .includes(normalizedSearch)
          )
        : payments
    const filteredRefunds = normalizedSearch
        ? refunds.filter(
              (rf) =>
                  (rf.student_name ?? '')
                      .toLowerCase()
                      .includes(normalizedSearch) ||
                  (rf.course_name ?? '')
                      .toLowerCase()
                      .includes(normalizedSearch)
          )
        : refunds

    const items =
        activeTab === 'invoices'
            ? filteredInvoices
            : activeTab === 'payments'
              ? filteredPayments
              : filteredRefunds
    const totalPages =
        activeTab === 'invoices'
            ? invoicesRes?.meta?.total_pages || 1
            : activeTab === 'payments'
              ? paymentsRes?.meta?.total_pages || 1
              : refundsRes?.meta?.total_pages || 1
    const totalItems =
        activeTab === 'invoices'
            ? (invoicesRes?.meta?.total ?? items.length)
            : activeTab === 'payments'
              ? (paymentsRes?.meta?.total ?? items.length)
              : (refundsRes?.meta?.total ?? items.length)

    const handleTabChange = (tab: 'invoices' | 'payments' | 'refunds') => {
        setActiveTab(tab)
        setPage(1)
        setStatusFilter('')
        setSearchQuery('')
    }

    const statusOptions =
        activeTab === 'invoices'
            ? [
                  { label: 'Tất cả trạng thái', value: '' },
                  { label: 'Chưa thu', value: 'PENDING' },
                  { label: 'Đã thu', value: 'PAID' },
                  { label: 'Đã hủy', value: 'CANCELLED' },
              ]
            : activeTab === 'payments'
              ? [
                    { label: 'Tất cả trạng thái', value: '' },
                    { label: 'Thành công', value: 'success' },
                    { label: 'Chờ xử lý', value: 'pending' },
                    { label: 'Thất bại', value: 'failed' },
                    { label: 'Đã hủy', value: 'cancelled' },
                ]
              : [
                    { label: 'Tất cả trạng thái', value: '' },
                    { label: 'Chờ duyệt', value: 'PENDING' },
                    { label: 'Đã duyệt', value: 'APPROVED' },
                    { label: 'Từ chối', value: 'REJECTED' },
                    { label: 'Đã hoàn tiền', value: 'PROCESSED' },
                ]

    return (
        <div className={s.pageContainer}>
            <AdminPageHeader
                title="Quản lý Thanh toán & Hóa đơn"
                subtitle="Theo dõi danh sách hóa đơn học phí và lịch sử giao dịch."
                actions={
                    <>
                        {(role === 'office_admin' ||
                            role === 'system_admin' ||
                            role === 'center_admin') && (
                            <ButtonPrimary
                                tone="danger"
                                onClick={() => setIsRefundModalOpen(true)}
                            >
                                Yêu cầu hoàn tiền
                            </ButtonPrimary>
                        )}
                        <ButtonPrimary
                            onClick={() => setIsCreateModalOpen(true)}
                        >
                            Tạo Hóa Đơn Mới
                        </ButtonPrimary>
                    </>
                }
            />

            <CreateInvoiceModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSuccess={() => {
                    queryClient.invalidateQueries({
                        queryKey: ['invoices'],
                    })
                    queryClient.invalidateQueries({
                        queryKey: ['payments'],
                    })
                }}
            />

            <RefundModal
                isOpen={isRefundModalOpen}
                onClose={() => setIsRefundModalOpen(false)}
                onSuccess={() => {
                    queryClient.invalidateQueries({
                        queryKey: ['refunds'],
                    })
                }}
            />

            <ApproveRejectRefundModal
                isOpen={isApproveRejectModalOpen}
                onClose={() => {
                    setIsApproveRejectModalOpen(false)
                    setSelectedRefund(null)
                }}
                refund={selectedRefund}
                actionType={refundActionType}
                onSuccess={() => {
                    queryClient.invalidateQueries({
                        queryKey: ['refunds'],
                    })
                }}
            />

            <TabMenu
                variant="glass"
                mode={cardMode}
                size="sm"
                value={activeTab}
                onChange={(val) =>
                    handleTabChange(val as 'invoices' | 'payments' | 'refunds')
                }
                items={[
                    { value: 'invoices', label: 'Danh sách hóa đơn' },
                    { value: 'payments', label: 'Lịch sử thanh toán' },
                    { value: 'refunds', label: 'Yêu cầu hoàn tiền' },
                ]}
            />

            <Card variant="glass" mode={cardMode} className={s.filterCard}>
                <div className={s.filterGrid}>
                    <InputField
                        id="invoice-search"
                        label="Tìm kiếm"
                        placeholder="Tìm theo tên học viên, khóa học hoặc mã giao dịch..."
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPage(1)
                        }}
                        variant="glass"
                        mode={cardMode}
                        fullWidth
                    />
                    <SelectField
                        id="invoice-status"
                        label="Trạng thái"
                        placeholder=""
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value)
                            setPage(1)
                        }}
                        variant="glass"
                        mode={cardMode}
                        options={statusOptions}
                    />
                </div>
            </Card>

            <Card
                variant="glass"
                mode={cardMode}
                className={s.tableCard}
                style={{ padding: 0 }}
            >
                {isLoading ? (
                    <AdminLoadingSkeleton variant="table" rows={5} bare />
                ) : isError ? (
                    <EmptyState
                        title="Lỗi tải dữ liệu"
                        description="Không thể kết nối đến máy chủ."
                    />
                ) : items.length === 0 ? (
                    <EmptyState
                        title="Trống vắng"
                        description="Không tìm thấy dữ liệu nào."
                    />
                ) : (
                    <div className={s.tableWrapper}>
                        <table className={s.table}>
                            <thead>
                                {activeTab === 'invoices' ? (
                                    <tr>
                                        <th>Khách hàng</th>
                                        <th>Khóa học</th>
                                        <th>Tổng tiền</th>
                                        <th>Ngày tạo</th>
                                        <th>Trạng thái</th>
                                    </tr>
                                ) : activeTab === 'payments' ? (
                                    <tr>
                                        <th>Mã GD Gateway</th>
                                        <th>Phương thức</th>
                                        <th>Số tiền</th>
                                        <th>Thời gian</th>
                                        <th>Trạng thái</th>
                                        <th>Hành động</th>
                                    </tr>
                                ) : (
                                    <tr>
                                        <th>Học viên</th>
                                        <th>Khóa học</th>
                                        <th>Tiền yêu cầu</th>
                                        <th>Tiền duyệt</th>
                                        <th>Ngày yêu cầu</th>
                                        <th>Trạng thái</th>
                                        <th>Hành động</th>
                                    </tr>
                                )}
                            </thead>
                            <tbody>
                                {activeTab === 'invoices'
                                    ? filteredInvoices.map((inv: any) => (
                                          <tr
                                              key={inv.id}
                                              className={s.tableRow}
                                          >
                                              <td style={{ fontWeight: 500 }}>
                                                  {inv.student_name || '—'}
                                              </td>
                                              <td>{inv.course_name || '—'}</td>
                                              <td className={s.tdAmount}>
                                                  {inv.final_amount?.toLocaleString()}{' '}
                                                  đ
                                              </td>
                                              <td className={s.tdNum}>
                                                  {new Date(
                                                      inv.created_at
                                                  ).toLocaleString('vi-VN')}
                                              </td>
                                              <td>
                                                  <StatusBadge
                                                      status={inv.status}
                                                      type="invoice"
                                                  />
                                              </td>
                                          </tr>
                                      ))
                                    : activeTab === 'payments'
                                      ? filteredPayments.map((p: any) => (
                                            <tr
                                                key={p.id}
                                                className={s.tableRow}
                                            >
                                                <td className={s.tdNum}>
                                                    {p.gateway_transaction_id ||
                                                        '—'}
                                                </td>
                                                <td>{p.payment_method}</td>
                                                <td className={s.tdAmount}>
                                                    {p.amount?.toLocaleString()}{' '}
                                                    đ
                                                </td>
                                                <td className={s.tdNum}>
                                                    {new Date(
                                                        p.created_at
                                                    ).toLocaleString('vi-VN')}
                                                </td>
                                                <td>
                                                    <StatusBadge
                                                        status={p.status}
                                                        type="payment"
                                                    />
                                                </td>
                                                <td className={s.actionCell}>
                                                    {p.status === 'success' && (
                                                        <ReceiptButton
                                                            paymentId={p.id}
                                                        />
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                      : filteredRefunds.map((rf: any) => (
                                            <tr
                                                key={rf.id}
                                                className={s.tableRow}
                                            >
                                                <td style={{ fontWeight: 500 }}>
                                                    {rf.student_name || '—'}
                                                </td>
                                                <td>{rf.course_name || '—'}</td>
                                                <td className={s.tdAmount}>
                                                    {rf.requested_amount?.toLocaleString()}{' '}
                                                    đ
                                                </td>
                                                <td className={s.tdAmount}>
                                                    {rf.approved_amount !==
                                                        null &&
                                                    rf.approved_amount !==
                                                        undefined
                                                        ? `${rf.approved_amount.toLocaleString()} đ`
                                                        : '—'}
                                                </td>
                                                <td className={s.tdNum}>
                                                    {new Date(
                                                        rf.created_at
                                                    ).toLocaleString('vi-VN')}
                                                </td>
                                                <td>
                                                    <StatusBadge
                                                        status={rf.status}
                                                        type="refund"
                                                    />
                                                </td>
                                                <td className={s.actionCell}>
                                                    {rf.status?.toUpperCase() ===
                                                        'PENDING' &&
                                                    (role === 'center_admin' ||
                                                        role ===
                                                            'system_admin') ? (
                                                        <TableActions>
                                                            <TableActionButton
                                                                icon="approve"
                                                                tone="success"
                                                                title="Phê duyệt hoàn tiền"
                                                                aria-label="Phê duyệt hoàn tiền"
                                                                onClick={() => {
                                                                    setSelectedRefund(
                                                                        rf
                                                                    )
                                                                    setRefundActionType(
                                                                        'APPROVE'
                                                                    )
                                                                    setIsApproveRejectModalOpen(
                                                                        true
                                                                    )
                                                                }}
                                                            />
                                                            <TableActionButton
                                                                icon="reject"
                                                                tone="danger-solid"
                                                                title="Từ chối hoàn tiền"
                                                                aria-label="Từ chối hoàn tiền"
                                                                onClick={() => {
                                                                    setSelectedRefund(
                                                                        rf
                                                                    )
                                                                    setRefundActionType(
                                                                        'REJECT'
                                                                    )
                                                                    setIsApproveRejectModalOpen(
                                                                        true
                                                                    )
                                                                }}
                                                            />
                                                        </TableActions>
                                                    ) : rf.status?.toUpperCase() ===
                                                          'REJECTED' &&
                                                      rf.rejection_reason ? (
                                                        <span
                                                            style={{
                                                                fontSize:
                                                                    '11px',
                                                                color: 'var(--color-text-muted)',
                                                            }}
                                                            title={
                                                                rf.rejection_reason
                                                            }
                                                        >
                                                            Lý do:{' '}
                                                            {rf.rejection_reason
                                                                .length > 20
                                                                ? `${rf.rejection_reason.slice(0, 20)}...`
                                                                : rf.rejection_reason}
                                                        </span>
                                                    ) : rf.status?.toUpperCase() ===
                                                          'APPROVED' &&
                                                      rf.admin_note ? (
                                                        <span
                                                            style={{
                                                                fontSize:
                                                                    '11px',
                                                                color: 'var(--color-text-muted)',
                                                            }}
                                                            title={
                                                                rf.admin_note
                                                            }
                                                        >
                                                            Ghi chú:{' '}
                                                            {rf.admin_note
                                                                .length > 20
                                                                ? `${rf.admin_note.slice(0, 20)}...`
                                                                : rf.admin_note}
                                                        </span>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {!isLoading && items.length > 0 && (
                    <div className={s.tableFooter}>
                        <span className={s.paginationSummary}>
                            Hiển thị {items.length} / {totalItems} bản ghi
                        </span>
                        <Pagination
                            currentPage={page - 1}
                            totalPages={totalPages}
                            onPageChange={(idx) => setPage(idx + 1)}
                        />
                    </div>
                )}
            </Card>
        </div>
    )
}
