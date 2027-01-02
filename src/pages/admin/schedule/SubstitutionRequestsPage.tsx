import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    approveSubstitution,
    getSubstitutionRequests,
    rejectSubstitution,
    type SubstitutionRequest,
    type SubstitutionStatus,
} from '@/lib/substitutions'
import { listUsers } from '@/lib/users'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import Pagination from '@/components/common/menu/Pagination'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import s from './SubstitutionRequestsPage.module.css'

type SubFilter = 'actionable' | 'all' | 'pending' | 'accepted' | 'resolved'

const PAGE_SIZE = 10

const STATUS_META: Record<
    SubstitutionStatus,
    { label: string; badgeClass: string }
> = {
    PENDING: { label: 'Chờ chỉ định', badgeClass: s.badgePending },
    ACCEPTED: { label: 'GV đã nhận', badgeClass: s.badgeAccepted },
    ADMIN_ASSIGNED: { label: 'Chờ GV xác nhận', badgeClass: s.badgeAwaiting },
    APPROVED: { label: 'Đã phê duyệt', badgeClass: s.badgeAccepted },
    REJECTED: { label: 'Đã từ chối', badgeClass: s.badgeRejected },
    DECLINED: { label: 'GV từ chối nhận', badgeClass: s.badgeRejected },
    CANCELLED: { label: 'Đã hủy', badgeClass: s.badgeMuted },
}

const isActionableStatus = (status: SubstitutionStatus): boolean =>
    status === 'PENDING' ||
    status === 'ACCEPTED' ||
    status === 'ADMIN_ASSIGNED'

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback
}

function formatDateVi(iso?: string | null): string {
    if (!iso) return '—'
    const parts = iso.slice(0, 10).split('-')
    if (parts.length !== 3) return iso
    return `${parts[2]}/${parts[1]}/${parts[0]}`
}

export default function SubstitutionRequestsPage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [filter, setFilter] = useState<SubFilter>('actionable')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(0)
    const [selectedSubs, setSelectedSubs] = useState<Record<string, string>>({})
    const [adminNotes, setAdminNotes] = useState<Record<string, string>>({})

    const { data: requests = [], isLoading } = useQuery({
        queryKey: ['substitutions', 'list'],
        queryFn: getSubstitutionRequests,
    })

    const { data: teachersData } = useQuery({
        queryKey: ['users', 'teachers', 'list'],
        queryFn: () => listUsers({ role: 'teacher', limit: 100 }),
        staleTime: 5 * 60 * 1000,
    })

    const teacherOptions = useMemo(
        () =>
            (teachersData?.users ?? []).map((t) => ({
                label: t.fullName,
                value: t.id,
            })),
        [teachersData]
    )

    const approveMutation = useMutation({
        mutationFn: ({
            requestId,
            targetSubId,
            note,
        }: {
            requestId: string
            targetSubId?: string | null
            note?: string
        }) => approveSubstitution(requestId, targetSubId, note),
        onSuccess: () => {
            alert('Đã xử lý phê duyệt dạy thay thành công.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
            queryClient.invalidateQueries({ queryKey: ['calendar-schedule'] })
        },
        onError: (err: unknown) => {
            alert(errorMessage(err, 'Có lỗi xảy ra khi phê duyệt.'), 'Lỗi')
        },
    })

    const rejectMutation = useMutation({
        mutationFn: ({
            requestId,
            note,
        }: {
            requestId: string
            note?: string
        }) => rejectSubstitution(requestId, note),
        onSuccess: () => {
            alert('Đã từ chối yêu cầu dạy thay.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['substitutions'] })
            queryClient.invalidateQueries({ queryKey: ['schedule'] })
        },
        onError: (err: unknown) => {
            alert(errorMessage(err, 'Có lỗi xảy ra khi từ chối.'), 'Lỗi')
        },
    })

    const stats = useMemo(() => {
        let pending = 0
        let accepted = 0
        let awaiting = 0
        let resolved = 0
        for (const req of requests) {
            if (req.status === 'PENDING') pending += 1
            else if (req.status === 'ACCEPTED') accepted += 1
            else if (req.status === 'ADMIN_ASSIGNED') awaiting += 1
            else resolved += 1
        }
        return {
            pending,
            accepted,
            awaiting,
            resolved,
            actionable: pending + accepted + awaiting,
        }
    }, [requests])

    const filteredRequests = useMemo(() => {
        const needle = search.trim().toLocaleLowerCase('vi')
        return requests.filter((req) => {
            if (filter === 'actionable' && !isActionableStatus(req.status)) {
                return false
            }
            if (filter === 'pending' && req.status !== 'PENDING') return false
            if (filter === 'accepted' && req.status !== 'ACCEPTED') return false
            if (filter === 'resolved' && isActionableStatus(req.status)) {
                return false
            }
            if (!needle) return true
            const hay = [
                req.class_session?.class_name,
                req.requesting_teacher_name,
                req.target_substitute_name,
                req.reason,
                req.class_session?.session_date,
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('vi')
            return hay.includes(needle)
        })
    }, [requests, filter, search])

    const totalPages = Math.max(
        1,
        Math.ceil(filteredRequests.length / PAGE_SIZE)
    )
    const safePage = Math.min(page, totalPages - 1)
    const pageItems = filteredRequests.slice(
        safePage * PAGE_SIZE,
        (safePage + 1) * PAGE_SIZE
    )
    const startItem =
        filteredRequests.length === 0 ? 0 : safePage * PAGE_SIZE + 1
    const endItem = Math.min(
        filteredRequests.length,
        (safePage + 1) * PAGE_SIZE
    )

    const renderRequestCard = (req: SubstitutionRequest) => {
        const meta = STATUS_META[req.status] ?? {
            label: req.status,
            badgeClass: s.badgeMuted,
        }
        const isFlowB = req.status === 'PENDING'
        const isAwaitingTeacher = req.status === 'ADMIN_ASSIGNED'
        const canResolve = isActionableStatus(req.status)
        const session = req.class_session

        return (
            <article key={req.id} className={s.reqCard}>
                <div className={s.reqHeader}>
                    <div className={s.reqTitleGroup}>
                        <h3 className={s.reqClassName}>
                            {session?.class_name || 'Lớp học'}
                        </h3>
                        <span className={s.reqMeta}>
                            {formatDateVi(session?.session_date)} ·{' '}
                            {session?.start_time?.slice(0, 5) ?? '—'} –{' '}
                            {session?.end_time?.slice(0, 5) ?? '—'}
                            {session?.topic ? ` · ${session.topic}` : ''}
                        </span>
                    </div>
                    <span className={`${s.statusBadge} ${meta.badgeClass}`}>
                        {meta.label}
                    </span>
                </div>

                <div className={s.infoGrid}>
                    <div className={s.infoItem}>
                        <span className={s.infoLabel}>Giáo viên gửi</span>
                        <span className={s.infoValue}>
                            {req.requesting_teacher_name || 'Chưa rõ'}
                        </span>
                    </div>
                    <div className={s.infoItem}>
                        <span className={s.infoLabel}>Giáo viên dạy thay</span>
                        <span className={s.infoValue}>
                            {req.target_substitute_name || 'Chưa chỉ định'}
                        </span>
                    </div>
                    <div className={s.infoItem}>
                        <span className={s.infoLabel}>Lý do</span>
                        <span className={s.infoValue}>
                            {req.reason || 'Không ghi rõ'}
                        </span>
                    </div>
                </div>

                {req.admin_note && !canResolve && (
                    <span className={s.reqMeta}>
                        Ghi chú quản trị: {req.admin_note}
                    </span>
                )}

                {canResolve && (
                    <div className={s.controlsRow}>
                        {isFlowB && (
                            <select
                                className={s.controlSelect}
                                aria-label="Chọn giáo viên dạy thế"
                                value={selectedSubs[req.id] || ''}
                                onChange={(e) =>
                                    setSelectedSubs((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value,
                                    }))
                                }
                            >
                                <option value="">Chọn giáo viên dạy thế</option>
                                {teacherOptions.map((t) => (
                                    <option key={t.value} value={t.value}>
                                        {t.label}
                                    </option>
                                ))}
                            </select>
                        )}
                        <input
                            type="text"
                            className={s.controlInput}
                            placeholder="Ghi chú quản trị (tùy chọn)..."
                            value={adminNotes[req.id] || ''}
                            onChange={(e) =>
                                setAdminNotes((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                }))
                            }
                        />
                        <div className={s.actionsGroup}>
                            <button
                                type="button"
                                className={s.btnDangerOutline}
                                disabled={rejectMutation.isPending}
                                onClick={() =>
                                    rejectMutation.mutate({
                                        requestId: req.id,
                                        note: adminNotes[req.id],
                                    })
                                }
                            >
                                Từ chối
                            </button>
                            {!isAwaitingTeacher && (
                                <ButtonPrimary
                                    size="sm"
                                    disabled={approveMutation.isPending}
                                    onClick={() => {
                                        const targetSubId = isFlowB
                                            ? selectedSubs[req.id]
                                            : req.target_substitute_id
                                        if (isFlowB && !targetSubId) {
                                            alert(
                                                'Vui lòng chọn giáo viên dạy thế trước khi chỉ định.'
                                            )
                                            return
                                        }
                                        approveMutation.mutate({
                                            requestId: req.id,
                                            targetSubId,
                                            note: adminNotes[req.id],
                                        })
                                    }}
                                >
                                    {isFlowB
                                        ? 'Chỉ định dạy thay'
                                        : 'Phê duyệt'}
                                </ButtonPrimary>
                            )}
                        </div>
                    </div>
                )}
            </article>
        )
    }

    return (
        <div className={s.pageShell}>
            <header className={s.pageHeader}>
                <div className={s.headerLeft}>
                    <button
                        type="button"
                        className={s.backLink}
                        onClick={() => navigate('/admin/schedule')}
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                        Thời khóa biểu
                    </button>
                    <h1 className={s.pageTitle}>Yêu cầu dạy thay</h1>
                    <p className={s.pageSubtitle}>
                        Theo dõi, chỉ định giáo viên dạy thế và phê duyệt các
                        đề xuất dạy thay của trung tâm.
                    </p>
                </div>

                <ButtonGhost
                    onClick={() =>
                        queryClient.invalidateQueries({
                            queryKey: ['substitutions'],
                        })
                    }
                >
                    Làm mới
                </ButtonGhost>
            </header>

            <div className={s.statsGrid}>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Chờ chỉ định</span>
                    <span
                        className={`${s.statValue} ${stats.pending > 0 ? s.statValueDanger : ''}`}
                    >
                        {stats.pending}
                    </span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>GV đã nhận</span>
                    <span className={`${s.statValue} ${s.statValueBrand}`}>
                        {stats.accepted}
                    </span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Chờ GV xác nhận</span>
                    <span className={s.statValue}>{stats.awaiting}</span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Đã xử lý</span>
                    <span className={s.statValue}>{stats.resolved}</span>
                </div>
            </div>

            <section className={s.glassPane} aria-label="Danh sách yêu cầu dạy thay">
                <div className={s.toolbar}>
                    <SegmentedControl
                        mode={cardMode}
                        variant="glass"
                        size="sm"
                        value={filter}
                        onChange={(val) => {
                            setFilter(val as SubFilter)
                            setPage(0)
                        }}
                        items={[
                            {
                                label: `Cần xử lý (${stats.actionable})`,
                                value: 'actionable',
                            },
                            {
                                label: `Chờ chỉ định (${stats.pending})`,
                                value: 'pending',
                            },
                            {
                                label: `GV đã nhận (${stats.accepted})`,
                                value: 'accepted',
                            },
                            {
                                label: `Đã xử lý (${stats.resolved})`,
                                value: 'resolved',
                            },
                            {
                                label: `Tất cả (${requests.length})`,
                                value: 'all',
                            },
                        ]}
                    />

                    <input
                        type="search"
                        className={s.searchInput}
                        placeholder="Tìm theo lớp, giáo viên hoặc lý do..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value)
                            setPage(0)
                        }}
                    />
                </div>

                {isLoading ? (
                    <div className={s.emptyState}>
                        <p className={s.emptyDesc}>
                            Đang tải danh sách yêu cầu dạy thay...
                        </p>
                    </div>
                ) : pageItems.length === 0 ? (
                    <div className={s.emptyState}>
                        <p className={s.emptyTitle}>
                            {filter === 'actionable' && stats.actionable === 0
                                ? 'Không có yêu cầu dạy thay nào đang chờ duyệt'
                                : 'Không tìm thấy yêu cầu phù hợp'}
                        </p>
                        <p className={s.emptyDesc}>
                            {filter === 'actionable' && stats.actionable === 0
                                ? 'Mọi đề xuất dạy thay hiện tại đã được xử lý xong.'
                                : 'Hãy thử đổi bộ lọc hoặc từ khóa tìm kiếm.'}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className={s.cardsList}>
                            {pageItems.map(renderRequestCard)}
                        </div>

                        <div className={s.paginationBar}>
                            <span className={s.paginationInfo}>
                                Hiển thị {startItem}–{endItem} /{' '}
                                {filteredRequests.length} yêu cầu
                            </span>
                            <Pagination
                                currentPage={safePage}
                                totalPages={totalPages}
                                onPageChange={setPage}
                            />
                        </div>
                    </>
                )}
            </section>
        </div>
    )
}
