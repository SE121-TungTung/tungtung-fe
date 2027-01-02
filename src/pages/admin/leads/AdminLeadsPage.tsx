import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { leadsApi, type Lead, type PaginationResponse } from '@/lib/leads'
import { publicApi, type PublicClass } from '@/lib/public'
import {
    approveEnrollment,
    createEnrollment,
    getEnrollments,
    rejectEnrollment,
    type ClassEnrollment,
} from '@/lib/enrollments'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import { Modal } from '@/components/core/Modal'
import Card from '@/components/common/card/Card'
import { SelectField } from '@/components/common/input/SelectField'
import InputField from '@/components/common/input/InputField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import Pagination from '@/components/common/menu/Pagination'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { EmptyState } from '@/components/common/state/EmptyState'
import { useUIStore } from '@/stores/ui.store'
import s from './AdminLeadsPage.module.css'
import { useDialog } from '@/hooks/useDialog'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'

const AlertCircleIcon = () => (
    <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
)

const LEAD_STATUS_LABELS: Record<string, string> = {
    new: 'Mới',
    contacted: 'Đã liên hệ',
    converted: 'Đã chuyển đổi',
    lost: 'Bỏ lỡ',
}

const formatStartDate = (dateStr?: string | null): string => {
    if (!dateStr) return 'Đang cập nhật'
    const parsed = new Date(dateStr)
    if (Number.isNaN(parsed.getTime())) return dateStr
    return parsed.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}

export function AdminLeadsPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const [activeTab, setActiveTab] = useState<'leads' | 'approvals'>('leads')
    const [leadsData, setLeadsData] = useState<PaginationResponse<Lead> | null>(
        null
    )
    const [pendingEnrollments, setPendingEnrollments] = useState<
        ClassEnrollment[]
    >([])
    const [loadingApprovals, setLoadingApprovals] = useState(false)
    const [processingEnrollmentId, setProcessingEnrollmentId] = useState<
        string | null
    >(null)
    const [loading, setLoading] = useState(true)
    const [page, setPage] = useState(1)
    const [statusFilter, setStatusFilter] = useState('')
    const [searchTerm, setSearchTerm] = useState('')
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [enrollTarget, setEnrollTarget] = useState<Lead | null>(null)
    const [openClasses, setOpenClasses] = useState<PublicClass[]>([])
    const [loadingClasses, setLoadingClasses] = useState(false)
    const [selectedClassId, setSelectedClassId] = useState('')
    const [enrollNotes, setEnrollNotes] = useState('')
    const [enrolling, setEnrolling] = useState(false)
    const [assigningLeadId, setAssigningLeadId] = useState<string | null>(null)
    const { alert, confirm } = useDialog()

    const fetchLeads = useCallback(async () => {
        setLoading(true)
        try {
            const data = await leadsApi.getLeads({
                page,
                limit: 10,
                status: statusFilter || undefined,
                search: searchTerm || undefined,
            })
            setLeadsData(data)
            setErrorMsg(null)
        } catch (error: unknown) {
            if (error instanceof Error && error.message === 'FORBIDDEN') {
                setErrorMsg(
                    'Bạn không có quyền truy cập vào danh sách Leads. Vui lòng liên hệ quản trị viên hệ thống để được cấp quyền.'
                )
            } else {
                alert('Lỗi tải danh sách leads')
            }
        } finally {
            setLoading(false)
        }
    }, [page, statusFilter, searchTerm, alert])

    const fetchPendingEnrollments = useCallback(async () => {
        setLoadingApprovals(true)
        try {
            const res = await getEnrollments({
                status: 'pending_approval',
                limit: 50,
            })
            setPendingEnrollments(res.data || [])
        } catch {
            setPendingEnrollments([])
        } finally {
            setLoadingApprovals(false)
        }
    }, [])

    useEffect(() => {
        fetchLeads()
        fetchPendingEnrollments()
    }, [fetchLeads, fetchPendingEnrollments])

    const handleStatusChange = async (id: string, newStatus: string) => {
        try {
            await leadsApi.updateLeadStatus(id, newStatus)
            alert('Đã cập nhật trạng thái lead thành công')
            fetchLeads()
        } catch {
            alert('Lỗi cập nhật trạng thái')
        }
    }

    const openQuickEnroll = async (lead: Lead) => {
        setEnrollTarget(lead)
        setSelectedClassId('')
        setEnrollNotes(`Ghi danh nhanh từ Lead: ${lead.full_name}`)
        setLoadingClasses(true)
        try {
            const list = await publicApi.getClasses()
            setOpenClasses(list.filter((c) => c.available_spots > 0))
        } catch {
            setOpenClasses([])
        } finally {
            setLoadingClasses(false)
        }
    }

    const handleQuickEnrollSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!enrollTarget?.user_id || !selectedClassId) {
            await alert('Vui lòng chọn lớp học đang mở.')
            return
        }
        setEnrolling(true)
        try {
            await createEnrollment({
                class_id: selectedClassId,
                student_id: enrollTarget.user_id,
                notes: enrollNotes.trim() || undefined,
            })
            if (enrollTarget.status === 'new') {
                await leadsApi
                    .updateLeadStatus(enrollTarget.id, 'contacted')
                    .catch(() => {})
            }
            setEnrollTarget(null)
            await alert(
                'Đã ghi danh nhanh học viên và tự động sinh hóa đơn chờ thanh toán.',
                'Thành công'
            )
            fetchLeads()
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể ghi danh nhanh lúc này.'
            await alert(msg, 'Lỗi ghi danh')
        } finally {
            setEnrolling(false)
        }
    }

    const handleAssignPlacement = async (lead: Lead) => {
        if (!lead.user_id) return
        const ok = await confirm({
            title: 'Gán bài Kiểm tra xếp lớp',
            message: `Mở quyền làm bài Placement Test đầu vào cho ${lead.full_name}? Học viên sẽ nhận thông báo trong hệ thống.`,
            confirmText: 'Gán Placement',
            cancelText: 'Hủy',
            type: 'confirm',
        })
        if (!ok) return

        setAssigningLeadId(lead.id)
        try {
            await adaptiveQuizApi.assignPlacementTest(lead.user_id, true)
            await alert(
                `Đã gán bài Kiểm tra xếp lớp cho ${lead.full_name}.`,
                'Thành công'
            )
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể gán bài kiểm tra xếp lớp.'
            await alert(msg, 'Lỗi')
        } finally {
            setAssigningLeadId(null)
        }
    }

    const handleApproveEnrollment = async (enrollment: ClassEnrollment) => {
        const ok = await confirm({
            title: 'Duyệt yêu cầu ghi danh',
            message: `Duyệt ghi danh của ${enrollment.student_name || 'học viên'} vào lớp "${enrollment.class_name || ''}" và tự động phát hành hóa đơn học phí?`,
            confirmText: 'Duyệt & Tạo hóa đơn',
            cancelText: 'Hủy',
            type: 'confirm',
        })
        if (!ok) return

        setProcessingEnrollmentId(enrollment.id)
        try {
            await approveEnrollment(enrollment.id)
            await alert(
                'Đã duyệt yêu cầu ghi danh và phát hành hóa đơn cho học viên.',
                'Thành công'
            )
            fetchPendingEnrollments()
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể duyệt yêu cầu ghi danh.'
            await alert(msg, 'Lỗi')
        } finally {
            setProcessingEnrollmentId(null)
        }
    }

    const handleRejectEnrollment = async (enrollment: ClassEnrollment) => {
        const ok = await confirm({
            title: 'Từ chối yêu cầu ghi danh',
            message: `Từ chối yêu cầu ghi danh của ${enrollment.student_name || 'học viên'} vào lớp "${enrollment.class_name || ''}"?`,
            confirmText: 'Từ chối',
            cancelText: 'Hủy',
            type: 'confirm',
        })
        if (!ok) return

        setProcessingEnrollmentId(enrollment.id)
        try {
            await rejectEnrollment(enrollment.id)
            await alert('Đã từ chối yêu cầu ghi danh.', 'Đã cập nhật')
            fetchPendingEnrollments()
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể từ chối yêu cầu ghi danh.'
            await alert(msg, 'Lỗi')
        } finally {
            setProcessingEnrollmentId(null)
        }
    }

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleString('vi-VN')
    }

    return (
        <div className={s.container}>
            <AdminPageHeader
                title="Quản lý Leads & Duyệt Ghi Danh"
                subtitle="Tiếp nhận khách hàng tiềm năng, chuyển đổi ghi danh nhanh và phê duyệt yêu cầu đăng ký lớp."
                actions={
                    <SegmentedControl
                        variant="glass"
                        size="sm"
                        mode={cardMode}
                        value={activeTab}
                        onChange={(val) =>
                            setActiveTab(val as 'leads' | 'approvals')
                        }
                        items={[
                            { label: 'Khách hàng tiềm năng', value: 'leads' },
                            {
                                label:
                                    pendingEnrollments.length > 0
                                        ? `Chờ duyệt ghi danh (${pendingEnrollments.length})`
                                        : 'Chờ duyệt ghi danh',
                                value: 'approvals',
                            },
                        ]}
                    />
                }
            />

            {errorMsg ? (
                <div className={s.errorBox}>
                    <h3 className={s.errorTitle}>
                        <AlertCircleIcon />
                        <span>Truy cập bị từ chối</span>
                    </h3>
                    <p>{errorMsg}</p>
                </div>
            ) : activeTab === 'approvals' ? (
                <Card variant="glass" mode={cardMode} className={s.tableCard}>
                    <div className={s.tableScroll}>
                        {loadingApprovals ? (
                            <AdminLoadingSkeleton
                                variant="table"
                                rows={4}
                                bare
                            />
                        ) : pendingEnrollments.length === 0 ? (
                            <EmptyState
                                title="Không có yêu cầu chờ duyệt"
                                description="Hiện không có yêu cầu ghi danh nào đang chờ xử lý."
                            />
                        ) : (
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th>Học viên</th>
                                        <th>Lớp đăng ký</th>
                                        <th>Ngày gửi</th>
                                        <th>Ghi chú</th>
                                        <th>Hành động</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pendingEnrollments.map((item) => {
                                        const busy =
                                            processingEnrollmentId === item.id
                                        return (
                                            <tr key={item.id}>
                                                <td>
                                                    <strong>
                                                        {item.student_name ||
                                                            'Học viên'}
                                                    </strong>
                                                    {item.student_email && (
                                                        <div
                                                            className={
                                                                s.phoneCell
                                                            }
                                                        >
                                                            {item.student_email}
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    {item.class_name || '—'}
                                                </td>
                                                <td className={s.dateCell}>
                                                    {item.enrollment_date
                                                        ? formatDate(
                                                              item.enrollment_date
                                                          )
                                                        : '—'}
                                                </td>
                                                <td
                                                    className={s.noteCol}
                                                    title={item.notes || ''}
                                                >
                                                    {item.notes || '—'}
                                                </td>
                                                <td>
                                                    <TableActions>
                                                        <TableActionButton
                                                            icon="approve"
                                                            tone="success"
                                                            aria-label={`Duyệt ghi danh cho ${item.student_name || 'học viên'}`}
                                                            title="Duyệt & Tạo hóa đơn"
                                                            disabled={busy}
                                                            onClick={() =>
                                                                void handleApproveEnrollment(
                                                                    item
                                                                )
                                                            }
                                                        />
                                                        <TableActionButton
                                                            icon="reject"
                                                            tone="danger-solid"
                                                            aria-label={`Từ chối ghi danh cho ${item.student_name || 'học viên'}`}
                                                            title="Từ chối"
                                                            disabled={busy}
                                                            onClick={() =>
                                                                void handleRejectEnrollment(
                                                                    item
                                                                )
                                                            }
                                                        />
                                                    </TableActions>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </Card>
            ) : (
                <>
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.filterCard}
                    >
                        <div className={s.filterGrid}>
                            <InputField
                                id="leads-search"
                                label="Tìm kiếm"
                                placeholder="Tìm theo tên, email hoặc số điện thoại..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value)
                                    setPage(1)
                                }}
                                mode={cardMode}
                                fullWidth
                            />
                            <SelectField
                                id="leads-status-filter"
                                label="Trạng thái"
                                placeholder=""
                                mode={cardMode}
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value)
                                    setPage(1)
                                }}
                                options={[
                                    { label: 'Tất cả trạng thái', value: '' },
                                    { label: 'Mới (New)', value: 'new' },
                                    {
                                        label: 'Đã liên hệ (Contacted)',
                                        value: 'contacted',
                                    },
                                    {
                                        label: 'Đã chuyển đổi (Converted)',
                                        value: 'converted',
                                    },
                                    { label: 'Bỏ lỡ (Lost)', value: 'lost' },
                                ]}
                            />
                        </div>
                    </Card>

                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.tableCard}
                    >
                        <div className={s.tableScroll}>
                            {loading && !leadsData ? (
                                <AdminLoadingSkeleton
                                    variant="table"
                                    rows={6}
                                    bare
                                />
                            ) : !leadsData || leadsData.data.length === 0 ? (
                                <EmptyState
                                    title="Không tìm thấy khách hàng tiềm năng"
                                    description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
                                />
                            ) : (
                                <table className={s.table}>
                                    <thead>
                                        <tr>
                                            <th>Khách hàng</th>
                                            <th>Liên hệ</th>
                                            <th>Ngày đăng ký</th>
                                            <th>Ghi chú</th>
                                            <th>Trạng thái</th>
                                            <th>Hành động</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {leadsData.data.map((lead) => {
                                            const badgeVariant: StatusBadgeVariant =
                                                lead.status === 'new'
                                                    ? 'info'
                                                    : lead.status ===
                                                        'contacted'
                                                      ? 'warning'
                                                      : lead.status ===
                                                          'converted'
                                                        ? 'success'
                                                        : 'neutral'
                                            return (
                                                <tr key={lead.id}>
                                                    <td>
                                                        <strong>
                                                            {lead.full_name}
                                                        </strong>
                                                        {lead.target_band && (
                                                            <div
                                                                style={{
                                                                    fontSize:
                                                                        '0.8rem',
                                                                    color: 'var(--color-text-secondary)',
                                                                }}
                                                            >
                                                                Mục tiêu:{' '}
                                                                {
                                                                    lead.target_band
                                                                }
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <div>{lead.email}</div>
                                                        <div
                                                            className={
                                                                s.phoneCell
                                                            }
                                                        >
                                                            {lead.phone ||
                                                                'N/A'}
                                                        </div>
                                                    </td>
                                                    <td className={s.dateCell}>
                                                        {formatDate(
                                                            lead.created_at
                                                        )}
                                                    </td>
                                                    <td
                                                        className={s.noteCol}
                                                        title={lead.notes || ''}
                                                    >
                                                        {lead.notes ||
                                                            lead.source ||
                                                            '—'}
                                                    </td>
                                                    <td>
                                                        <StatusBadge
                                                            variant={
                                                                badgeVariant
                                                            }
                                                            size="sm"
                                                            label={
                                                                LEAD_STATUS_LABELS[
                                                                    lead.status
                                                                ] || lead.status
                                                            }
                                                        />
                                                    </td>
                                                    <td>
                                                        <div
                                                            className={
                                                                s.actionCell
                                                            }
                                                        >
                                                            <select
                                                                aria-label={`Cập nhật trạng thái cho ${lead.full_name}`}
                                                                value={
                                                                    lead.status
                                                                }
                                                                onChange={(e) =>
                                                                    handleStatusChange(
                                                                        lead.id,
                                                                        e.target
                                                                            .value
                                                                    )
                                                                }
                                                                className={
                                                                    s.actionSelect
                                                                }
                                                            >
                                                                <option value="new">
                                                                    Mới
                                                                </option>
                                                                <option value="contacted">
                                                                    Đã liên hệ
                                                                </option>
                                                                <option value="converted">
                                                                    Đã chuyển
                                                                    đổi
                                                                </option>
                                                                <option value="lost">
                                                                    Bỏ lỡ
                                                                </option>
                                                            </select>
                                                            {lead.user_id && (
                                                                <TableActions>
                                                                    <TableActionButton
                                                                        icon="assign"
                                                                        aria-label={`Ghi danh nhanh cho ${lead.full_name}`}
                                                                        title="Ghi danh nhanh & tạo hóa đơn"
                                                                        onClick={() =>
                                                                            void openQuickEnroll(
                                                                                lead
                                                                            )
                                                                        }
                                                                    />
                                                                    <TableActionButton
                                                                        icon="grading"
                                                                        aria-label={`Gán Placement Test cho ${lead.full_name}`}
                                                                        title="Gán bài Kiểm tra xếp lớp"
                                                                        disabled={
                                                                            assigningLeadId ===
                                                                            lead.id
                                                                        }
                                                                        onClick={() =>
                                                                            void handleAssignPlacement(
                                                                                lead
                                                                            )
                                                                        }
                                                                    />
                                                                    <TableActionButton
                                                                        icon="chat"
                                                                        aria-label={`Nhắn tin với ${lead.full_name}`}
                                                                        title="Nhắn tin"
                                                                        onClick={() =>
                                                                            navigate(
                                                                                `/messages?centerLearnerId=${lead.user_id}`
                                                                            )
                                                                        }
                                                                    />
                                                                </TableActions>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {leadsData && leadsData.meta.total > 0 && (
                            <div className={s.tableFooter}>
                                <span className={s.paginationInfo}>
                                    Hiển thị{' '}
                                    {(leadsData.meta.page - 1) *
                                        leadsData.meta.limit +
                                        1}{' '}
                                    –{' '}
                                    {Math.min(
                                        leadsData.meta.page *
                                            leadsData.meta.limit,
                                        leadsData.meta.total
                                    )}{' '}
                                    / {leadsData.meta.total} khách hàng tiềm
                                    năng
                                </span>
                                {leadsData.meta.total_pages > 1 && (
                                    <Pagination
                                        currentPage={page - 1}
                                        totalPages={leadsData.meta.total_pages}
                                        onPageChange={(idx) => setPage(idx + 1)}
                                    />
                                )}
                            </div>
                        )}
                    </Card>
                </>
            )}

            <Modal
                isOpen={enrollTarget !== null}
                onClose={() => setEnrollTarget(null)}
                title={
                    enrollTarget
                        ? `Ghi danh nhanh: ${enrollTarget.full_name}`
                        : 'Ghi danh nhanh'
                }
            >
                <form
                    onSubmit={handleQuickEnrollSubmit}
                    className={s.quickEnrollForm}
                >
                    <SelectField
                        id="leadQuickEnrollClass"
                        label="Chọn lớp đang mở"
                        value={selectedClassId}
                        onChange={(e) => setSelectedClassId(e.target.value)}
                        disabled={loadingClasses || enrolling}
                        placeholder={
                            loadingClasses
                                ? 'Đang tải danh sách lớp...'
                                : openClasses.length === 0
                                  ? 'Không có lớp đang mở còn chỗ'
                                  : 'Chọn lớp học đang mở...'
                        }
                        options={openClasses.map((cls) => ({
                            label: `${cls.name} — KG ${formatStartDate(cls.start_date)} (${cls.available_spots}/${cls.max_students} trống, ${new Intl.NumberFormat('vi-VN').format(cls.fee_amount)} đ)`,
                            value: cls.id,
                        }))}
                    />
                    <InputField
                        id="leadQuickEnrollNotes"
                        label="Ghi chú (tùy chọn)"
                        value={enrollNotes}
                        onChange={(e) => setEnrollNotes(e.target.value)}
                        placeholder="Ghi chú ghi danh hoặc ưu đãi..."
                    />
                    <div className={s.quickEnrollActions}>
                        <ButtonGhost
                            type="button"
                            onClick={() => setEnrollTarget(null)}
                            disabled={enrolling}
                        >
                            Hủy
                        </ButtonGhost>
                        <ButtonPrimary
                            type="submit"
                            loading={enrolling}
                            disabled={!selectedClassId || enrolling}
                        >
                            Ghi danh &amp; Tạo hóa đơn
                        </ButtonPrimary>
                    </div>
                </form>
            </Modal>
        </div>
    )
}
