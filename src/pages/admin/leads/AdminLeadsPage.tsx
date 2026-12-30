import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { leadsApi, type Lead, type PaginationResponse } from '@/lib/leads'
import { publicApi, type PublicClass } from '@/lib/public'
import { createEnrollment } from '@/lib/enrollments'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import { Modal } from '@/components/core/Modal'
import { SelectField } from '@/components/common/input/SelectField'
import InputField from '@/components/common/input/InputField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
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

const ChatBubbleIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
)

const LEAD_STATUS_LABELS: Record<string, string> = {
    new: 'Mới',
    contacted: 'Đã liên hệ',
    converted: 'Đã chuyển đổi',
    lost: 'Bỏ lỡ',
}

export function AdminLeadsPage() {
    const navigate = useNavigate()
    const [leadsData, setLeadsData] = useState<PaginationResponse<Lead> | null>(
        null
    )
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

    useEffect(() => {
        fetchLeads()
    }, [fetchLeads])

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

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleString('vi-VN')
    }

    return (
        <div className={s.container}>
            <div className={s.header}>
                <h1>Quản lý Leads</h1>
            </div>

            {errorMsg ? (
                <div className={s.errorBox}>
                    <h3 className={s.errorTitle}>
                        <AlertCircleIcon />
                        <span>Truy cập bị từ chối</span>
                    </h3>
                    <p>{errorMsg}</p>
                </div>
            ) : (
                <>
                    <div className={s.filters}>
                        <input
                            type="text"
                            aria-label="Tìm kiếm lead theo tên, email hoặc số điện thoại"
                            placeholder="Tìm theo tên, email, sđt..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value)
                                setPage(1)
                            }}
                            className={s.searchInput}
                        />
                        <select
                            aria-label="Lọc lead theo trạng thái"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value)
                                setPage(1)
                            }}
                            className={s.statusFilter}
                        >
                            <option value="">Tất cả trạng thái</option>
                            <option value="new">Mới (New)</option>
                            <option value="contacted">
                                Đã liên hệ (Contacted)
                            </option>
                            <option value="converted">
                                Đã chuyển đổi (Converted)
                            </option>
                            <option value="lost">Bỏ lỡ (Lost)</option>
                        </select>
                    </div>

                    <div className={s.tableContainer}>
                        {loading && !leadsData ? (
                            <AdminLoadingSkeleton
                                variant="table"
                                rows={6}
                                bare
                            />
                        ) : (
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th>Khách hàng</th>
                                        <th>Liên hệ</th>
                                        <th>Ngày đăng ký</th>
                                        <th>Nguồn</th>
                                        <th>Trạng thái</th>
                                        <th>Hành động</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {leadsData?.data.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                style={{
                                                    textAlign: 'center',
                                                    padding: '2rem',
                                                }}
                                            >
                                                Không tìm thấy dữ liệu
                                            </td>
                                        </tr>
                                    ) : (
                                        leadsData?.data.map((lead) => (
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
                                                            {lead.target_band}
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    <div>{lead.email}</div>
                                                    <div
                                                        className={s.phoneCell}
                                                    >
                                                        {lead.phone || 'N/A'}
                                                    </div>
                                                </td>
                                                <td className={s.dateCell}>
                                                    {formatDate(
                                                        lead.created_at
                                                    )}
                                                </td>
                                                <td>{lead.source}</td>
                                                <td>
                                                    <span
                                                        className={`${s.statusBadge} ${s[`status_${lead.status}`]}`}
                                                    >
                                                        {LEAD_STATUS_LABELS[
                                                            lead.status
                                                        ] || lead.status}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div
                                                        className={s.actionCell}
                                                    >
                                                        <select
                                                            aria-label={`Cập nhật trạng thái cho ${lead.full_name}`}
                                                            value={lead.status}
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
                                                                Đã chuyển đổi
                                                            </option>
                                                            <option value="lost">
                                                                Bỏ lỡ
                                                            </option>
                                                        </select>
                                                        {lead.user_id && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    className={
                                                                        s.chatBtn
                                                                    }
                                                                    onClick={() =>
                                                                        void openQuickEnroll(
                                                                            lead
                                                                        )
                                                                    }
                                                                >
                                                                    <span>
                                                                        Ghi danh
                                                                        nhanh
                                                                    </span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className={
                                                                        s.chatBtn
                                                                    }
                                                                    disabled={
                                                                        assigningLeadId ===
                                                                        lead.id
                                                                    }
                                                                    onClick={() =>
                                                                        void handleAssignPlacement(
                                                                            lead
                                                                        )
                                                                    }
                                                                >
                                                                    <span>
                                                                        {assigningLeadId ===
                                                                        lead.id
                                                                            ? 'Đang gán...'
                                                                            : 'Gán Placement'}
                                                                    </span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className={
                                                                        s.chatBtn
                                                                    }
                                                                    onClick={() =>
                                                                        navigate(
                                                                            `/messages?centerLearnerId=${lead.user_id}`
                                                                        )
                                                                    }
                                                                >
                                                                    <ChatBubbleIcon />
                                                                    <span>
                                                                        Nhắn tin
                                                                    </span>
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {leadsData && leadsData.meta.total_pages > 1 && (
                        <div className={s.pagination}>
                            <span>
                                Hiển thị{' '}
                                {(leadsData.meta.page - 1) *
                                    leadsData.meta.limit +
                                    1}{' '}
                                -{' '}
                                {Math.min(
                                    leadsData.meta.page * leadsData.meta.limit,
                                    leadsData.meta.total
                                )}{' '}
                                trong số {leadsData.meta.total}
                            </span>
                            <div className={s.pageControls}>
                                <button
                                    disabled={leadsData.meta.page <= 1}
                                    onClick={() => setPage((p) => p - 1)}
                                    className={s.pageBtn}
                                >
                                    Trước
                                </button>
                                <button
                                    disabled={
                                        leadsData.meta.page >=
                                        leadsData.meta.total_pages
                                    }
                                    onClick={() => setPage((p) => p + 1)}
                                    className={s.pageBtn}
                                >
                                    Sau
                                </button>
                            </div>
                        </div>
                    )}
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
                        options={[
                            {
                                label: loadingClasses
                                    ? 'Đang tải danh sách lớp...'
                                    : openClasses.length === 0
                                      ? 'Không có lớp đang mở còn chỗ'
                                      : 'Chọn lớp học...',
                                value: '',
                            },
                            ...openClasses.map((cls) => ({
                                label: `${cls.name} — ${cls.course_name} (Còn ${cls.available_spots}/${cls.max_students}, ${new Intl.NumberFormat('vi-VN').format(cls.fee_amount)} đ)`,
                                value: cls.id,
                            })),
                        ]}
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
