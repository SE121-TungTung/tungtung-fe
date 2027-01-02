import { useMemo, useState } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Skeleton from '@/components/effect/Skeleton'
import { testApi, type GradingQueueSortBy } from '@/lib/test'
import { useUIStore } from '@/stores/ui.store'
import { useSession } from '@/stores/session.store'
import { isAdminRole, usesSidebarNav } from '@/config/navigation.config'
import AiTeacherCalibrationPanel from './AiTeacherCalibrationPanel'
import s from './TeacherGradingQueuePage.module.css'

type QueueFilter = 'all' | 'submitted' | 'graded'
type PageTab = 'queue' | 'calibration'
type SortOrder = 'asc' | 'desc'

const SORT_PRESETS: {
    value: string
    label: string
    sortBy: GradingQueueSortBy
    sortOrder: SortOrder
}[] = [
    {
        value: 'submitted_at:asc',
        label: 'Nộp sớm nhất',
        sortBy: 'submitted_at',
        sortOrder: 'asc',
    },
    {
        value: 'submitted_at:desc',
        label: 'Nộp mới nhất',
        sortBy: 'submitted_at',
        sortOrder: 'desc',
    },
    {
        value: 'score:desc',
        label: 'Điểm cao → thấp',
        sortBy: 'score',
        sortOrder: 'desc',
    },
    {
        value: 'score:asc',
        label: 'Điểm thấp → cao',
        sortBy: 'score',
        sortOrder: 'asc',
    },
    {
        value: 'student_name:asc',
        label: 'Tên học viên A → Z',
        sortBy: 'student_name',
        sortOrder: 'asc',
    },
    {
        value: 'test_title:asc',
        label: 'Tên đề thi A → Z',
        sortBy: 'test_title',
        sortOrder: 'asc',
    },
    {
        value: 'status:asc',
        label: 'Ưu tiên chờ chấm',
        sortBy: 'status',
        sortOrder: 'asc',
    },
]

function getPageNumbers(
    current: number,
    total: number
): (number | 'ellipsis')[] {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1)
    }
    const pages: (number | 'ellipsis')[] = [1]
    const left = Math.max(2, current - 1)
    const right = Math.min(total - 1, current + 1)

    if (left > 2) pages.push('ellipsis')
    for (let i = left; i <= right; i += 1) {
        pages.push(i)
    }
    if (right < total - 1) pages.push('ellipsis')
    pages.push(total)
    return pages
}

export default function TeacherGradingQueuePage() {
    const location = useLocation()
    const navigate = useNavigate()
    const userRole = useSession((state) => state.user?.role)
    const isAdmin = isAdminRole(userRole)
    const isSidebarLayout = usesSidebarNav(userRole)
    const testsBasePath = isAdmin ? '/admin/tests' : '/teacher/tests'
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [activeTab, setActiveTab] = useState<PageTab>('queue')
    const [statusFilter, setStatusFilter] = useState<QueueFilter>('submitted')
    const [classFilter, setClassFilter] = useState('')
    const [testFilter, setTestFilter] = useState('')
    const [search, setSearch] = useState('')
    const [includeAutoGraded, setIncludeAutoGraded] = useState(false)
    const [sortBy, setSortBy] = useState<GradingQueueSortBy>('submitted_at')
    const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)

    const { data, isLoading, isError, error } = useQuery({
        queryKey: [
            'grading-queue',
            statusFilter,
            classFilter,
            testFilter,
            search,
            includeAutoGraded,
            sortBy,
            sortOrder,
            page,
            pageSize,
        ],
        queryFn: () =>
            testApi.getGradingQueue({
                status: statusFilter,
                class_id: classFilter || undefined,
                test_id: testFilter || undefined,
                search: search.trim() || undefined,
                include_auto_graded: includeAutoGraded || undefined,
                sort_by: sortBy,
                sort_order: sortOrder,
                page,
                limit: pageSize,
            }),
    })

    const summary = data?.summary ?? {
        total: 0,
        pending_count: 0,
        graded_count: 0,
    }
    const items = data?.items ?? []
    const total = data?.total ?? 0
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1
    const endItem = Math.min(total, page * pageSize)

    const classOptions = useMemo(
        () => data?.filter_options?.classes ?? [],
        [data?.filter_options?.classes]
    )
    const testOptions = useMemo(() => {
        const allTests = data?.filter_options?.tests ?? []
        if (!classFilter) return allTests
        return allTests.filter((t) => t.class_id === classFilter)
    }, [data?.filter_options?.tests, classFilter])

    const hasActiveFilters = Boolean(
        classFilter ||
        testFilter ||
        search.trim() ||
        includeAutoGraded ||
        sortBy !== 'submitted_at' ||
        sortOrder !== 'asc'
    )

    const handleResetFilters = () => {
        setClassFilter('')
        setTestFilter('')
        setSearch('')
        setIncludeAutoGraded(false)
        setSortBy('submitted_at')
        setSortOrder('asc')
        setPage(1)
    }

    const handleColumnSort = (col: GradingQueueSortBy) => {
        if (sortBy === col) {
            setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
        } else {
            setSortBy(col)
            setSortOrder(col === 'score' ? 'desc' : 'asc')
        }
        setPage(1)
    }

    const renderSortIndicator = (col: GradingQueueSortBy) => {
        const active = sortBy === col
        const glyph = !active ? '↕' : sortOrder === 'asc' ? '↑' : '↓'
        return (
            <span
                className={`${s.sortIcon} ${active ? s.sortIconActive : ''}`}
                aria-hidden="true"
            >
                {glyph}
            </span>
        )
    }

    const pageNumbers = useMemo(
        () => getPageNumbers(page, totalPages),
        [page, totalPages]
    )

    const sortPresetValue = `${sortBy}:${sortOrder}`

    if (isAdmin && location.pathname.startsWith('/teacher/grading')) {
        return <Navigate to="/admin/grading" replace />
    }

    return (
        <div className={isSidebarLayout ? s.adminPage : s.page}>
            {!isSidebarLayout && (
                <div className={s.ambientBackdrop} aria-hidden="true">
                    <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                    <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                </div>
            )}

            <div className={isSidebarLayout ? s.adminInner : s.inner}>
                {isSidebarLayout ? (
                    <AdminPageHeader
                        title="Hàng đợi chấm bài tập trung"
                        subtitle="Hiển thị bài kiểm tra giao cho lớp có Writing hoặc Speaking cần giáo viên chấm."
                        {...(isAdmin
                            ? {
                                  breadcrumbs: [
                                      {
                                          label: 'Quản lý chung',
                                          to: '/admin/users',
                                      },
                                      {
                                          label: 'Đề thi',
                                          to: '/admin/tests',
                                      },
                                      { label: 'Hàng đợi chấm bài' },
                                  ],
                                  replaceBreadcrumbs: true,
                              }
                            : {})}
                        actions={
                            <SegmentedControl
                                variant="glass"
                                size="sm"
                                mode={cardMode}
                                value={activeTab}
                                onChange={(val) => setActiveTab(val as PageTab)}
                                items={[
                                    {
                                        label: 'Hàng đợi chấm bài',
                                        value: 'queue',
                                    },
                                    {
                                        label: 'Đối chiếu AI vs. GV',
                                        value: 'calibration',
                                    },
                                ]}
                            />
                        }
                    />
                ) : (
                    <>
                        <header className={s.header}>
                            <div>
                                <h1 className={s.title}>
                                    Hàng đợi chấm bài tập trung
                                </h1>
                                <p className={s.subtitle}>
                                    Hiển thị bài kiểm tra / bài tập giao cho lớp
                                    có Writing hoặc Speaking cần giáo viên chấm.
                                    Đề tự luyện ngoài thư viện được AI và hệ
                                    thống tự động chốt điểm.
                                </p>
                            </div>
                            <ButtonGhost
                                onClick={() => navigate(testsBasePath)}
                            >
                                Quản lý đề thi
                            </ButtonGhost>
                        </header>

                        <div
                            className={s.filterTabs}
                            role="tablist"
                            aria-label="Chế độ xem chấm bài"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'queue'}
                                className={`${s.filterBtn} ${activeTab === 'queue' ? s.filterBtnActive : ''}`}
                                onClick={() => setActiveTab('queue')}
                            >
                                Hàng đợi chấm bài
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'calibration'}
                                className={`${s.filterBtn} ${activeTab === 'calibration' ? s.filterBtnActive : ''}`}
                                onClick={() => setActiveTab('calibration')}
                            >
                                Đối chiếu AI vs. Giáo viên
                            </button>
                        </div>
                    </>
                )}

                {activeTab === 'calibration' ? (
                    <AiTeacherCalibrationPanel mode={cardMode} />
                ) : (
                    <>
                        <section
                            className={s.statsGrid}
                            aria-label="Thống kê bài nộp"
                        >
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.statCard} ${statusFilter === 'all' ? s.statCardActive : ''}`}
                            >
                                <div
                                    className={s.statInner}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => {
                                        setStatusFilter('all')
                                        setPage(1)
                                    }}
                                    onKeyDown={(e) => {
                                        if (
                                            e.key === 'Enter' ||
                                            e.key === ' '
                                        ) {
                                            e.preventDefault()
                                            setStatusFilter('all')
                                            setPage(1)
                                        }
                                    }}
                                >
                                    <span className={s.statLabel}>
                                        Tổng bài đã nộp
                                    </span>
                                    <span className={s.statValue}>
                                        {summary.total}
                                    </span>
                                </div>
                            </Card>
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.statCard} ${statusFilter === 'submitted' ? s.statCardActive : ''}`}
                            >
                                <div
                                    className={s.statInner}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => {
                                        setStatusFilter('submitted')
                                        setPage(1)
                                    }}
                                    onKeyDown={(e) => {
                                        if (
                                            e.key === 'Enter' ||
                                            e.key === ' '
                                        ) {
                                            e.preventDefault()
                                            setStatusFilter('submitted')
                                            setPage(1)
                                        }
                                    }}
                                >
                                    <span className={s.statLabel}>
                                        Đang chờ chấm
                                    </span>
                                    <span
                                        className={`${s.statValue} ${s.statPending}`}
                                    >
                                        {summary.pending_count}
                                    </span>
                                </div>
                            </Card>
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.statCard} ${statusFilter === 'graded' ? s.statCardActive : ''}`}
                            >
                                <div
                                    className={s.statInner}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => {
                                        setStatusFilter('graded')
                                        setPage(1)
                                    }}
                                    onKeyDown={(e) => {
                                        if (
                                            e.key === 'Enter' ||
                                            e.key === ' '
                                        ) {
                                            e.preventDefault()
                                            setStatusFilter('graded')
                                            setPage(1)
                                        }
                                    }}
                                >
                                    <span className={s.statLabel}>
                                        Đã chấm xong
                                    </span>
                                    <span
                                        className={`${s.statValue} ${s.statGraded}`}
                                    >
                                        {summary.graded_count}
                                    </span>
                                </div>
                            </Card>
                        </section>

                        <Card
                            variant="glass"
                            mode={cardMode}
                            className={s.mainCard}
                        >
                            <div className={s.toolbar}>
                                <div className={s.toolbarTop}>
                                    <div
                                        className={s.filterTabs}
                                        role="tablist"
                                    >
                                        {(
                                            [
                                                [
                                                    'submitted',
                                                    `Chờ chấm (${summary.pending_count})`,
                                                ],
                                                [
                                                    'graded',
                                                    `Đã chấm (${summary.graded_count})`,
                                                ],
                                                [
                                                    'all',
                                                    `Tất cả (${summary.total})`,
                                                ],
                                            ] as [QueueFilter, string][]
                                        ).map(([val, label]) => (
                                            <button
                                                key={val}
                                                type="button"
                                                role="tab"
                                                aria-selected={
                                                    statusFilter === val
                                                }
                                                className={`${s.filterBtn} ${
                                                    statusFilter === val
                                                        ? s.filterBtnActive
                                                        : ''
                                                }`}
                                                onClick={() => {
                                                    setStatusFilter(val)
                                                    setPage(1)
                                                }}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>

                                    <input
                                        type="text"
                                        className={s.searchInput}
                                        placeholder="Tìm theo học viên, email hoặc tên đề..."
                                        value={search}
                                        onChange={(e) => {
                                            setSearch(e.target.value)
                                            setPage(1)
                                        }}
                                    />
                                </div>

                                <div className={s.toolbarControls}>
                                    <select
                                        className={s.selectInput}
                                        aria-label="Lọc theo lớp"
                                        value={classFilter}
                                        onChange={(e) => {
                                            setClassFilter(e.target.value)
                                            setTestFilter('')
                                            setPage(1)
                                        }}
                                    >
                                        <option value="">Tất cả lớp học</option>
                                        {classOptions.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        className={s.selectInput}
                                        aria-label="Lọc theo đề thi"
                                        value={testFilter}
                                        onChange={(e) => {
                                            setTestFilter(e.target.value)
                                            setPage(1)
                                        }}
                                    >
                                        <option value="">Tất cả đề thi</option>
                                        {testOptions.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.title}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        className={s.selectInput}
                                        aria-label="Sắp xếp"
                                        value={sortPresetValue}
                                        onChange={(e) => {
                                            const [sb, so] =
                                                e.target.value.split(':')
                                            setSortBy(sb as GradingQueueSortBy)
                                            setSortOrder(
                                                (so as SortOrder) || 'asc'
                                            )
                                            setPage(1)
                                        }}
                                    >
                                        {SORT_PRESETS.map((preset) => (
                                            <option
                                                key={preset.value}
                                                value={preset.value}
                                            >
                                                Sắp xếp: {preset.label}
                                            </option>
                                        ))}
                                        {!SORT_PRESETS.some(
                                            (p) => p.value === sortPresetValue
                                        ) && (
                                            <option value={sortPresetValue}>
                                                Tùy chỉnh ({sortBy} ·{' '}
                                                {sortOrder})
                                            </option>
                                        )}
                                    </select>

                                    <label className={s.toggleLabel}>
                                        <input
                                            type="checkbox"
                                            className={s.checkbox}
                                            checked={includeAutoGraded}
                                            onChange={(e) => {
                                                setIncludeAutoGraded(
                                                    e.target.checked
                                                )
                                                setPage(1)
                                            }}
                                        />
                                        <span>
                                            Hiện cả bài tự động chấm
                                            (Reading/Listening)
                                        </span>
                                    </label>

                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            className={s.resetBtn}
                                            onClick={handleResetFilters}
                                        >
                                            Đặt lại bộ lọc
                                        </button>
                                    )}
                                </div>
                            </div>

                            {isLoading ? (
                                <div style={{ marginTop: 16 }}>
                                    <Skeleton
                                        height={48}
                                        variant="rect"
                                        count={5}
                                    />
                                </div>
                            ) : isError ? (
                                <div className={s.emptyState}>
                                    {error instanceof Error
                                        ? error.message
                                        : 'Không thể tải hàng đợi chấm bài.'}
                                </div>
                            ) : items.length === 0 ? (
                                <div className={s.emptyState}>
                                    Không có bài nộp nào phù hợp với bộ lọc hiện
                                    tại.
                                </div>
                            ) : (
                                <>
                                    <div className={s.tableWrap}>
                                        <table className={s.table}>
                                            <thead>
                                                <tr>
                                                    <th>
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.sortHeaderBtn
                                                            }
                                                            onClick={() =>
                                                                handleColumnSort(
                                                                    'student_name'
                                                                )
                                                            }
                                                        >
                                                            Học viên{' '}
                                                            {renderSortIndicator(
                                                                'student_name'
                                                            )}
                                                        </button>
                                                    </th>
                                                    <th>
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.sortHeaderBtn
                                                            }
                                                            onClick={() =>
                                                                handleColumnSort(
                                                                    'test_title'
                                                                )
                                                            }
                                                        >
                                                            Đề thi / Lớp{' '}
                                                            {renderSortIndicator(
                                                                'test_title'
                                                            )}
                                                        </button>
                                                    </th>
                                                    <th>
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.sortHeaderBtn
                                                            }
                                                            onClick={() =>
                                                                handleColumnSort(
                                                                    'submitted_at'
                                                                )
                                                            }
                                                        >
                                                            Thời gian nộp{' '}
                                                            {renderSortIndicator(
                                                                'submitted_at'
                                                            )}
                                                        </button>
                                                    </th>
                                                    <th>
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.sortHeaderBtn
                                                            }
                                                            onClick={() =>
                                                                handleColumnSort(
                                                                    'status'
                                                                )
                                                            }
                                                        >
                                                            Trạng thái{' '}
                                                            {renderSortIndicator(
                                                                'status'
                                                            )}
                                                        </button>
                                                    </th>
                                                    <th>
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.sortHeaderBtn
                                                            }
                                                            onClick={() =>
                                                                handleColumnSort(
                                                                    'score'
                                                                )
                                                            }
                                                        >
                                                            Điểm{' '}
                                                            {renderSortIndicator(
                                                                'score'
                                                            )}
                                                        </button>
                                                    </th>
                                                    <th>Thao tác</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {items.map((item) => {
                                                    const isPending =
                                                        item.status ===
                                                        'submitted'
                                                    const submittedText =
                                                        item.submitted_at
                                                            ? new Date(
                                                                  item.submitted_at
                                                              ).toLocaleString(
                                                                  'vi-VN'
                                                              )
                                                            : '—'
                                                    return (
                                                        <tr
                                                            key={
                                                                item.attempt_id
                                                            }
                                                        >
                                                            <td>
                                                                <div
                                                                    className={
                                                                        s.studentName
                                                                    }
                                                                >
                                                                    {
                                                                        item.student_name
                                                                    }
                                                                </div>
                                                                <div
                                                                    className={
                                                                        s.studentEmail
                                                                    }
                                                                >
                                                                    {
                                                                        item.student_email
                                                                    }
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <div
                                                                    className={
                                                                        s.testTitle
                                                                    }
                                                                >
                                                                    {
                                                                        item.test_title
                                                                    }
                                                                </div>
                                                                {item.class_name && (
                                                                    <span
                                                                        className={
                                                                            s.classChip
                                                                        }
                                                                    >
                                                                        {
                                                                            item.class_name
                                                                        }
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td>
                                                                {submittedText}
                                                            </td>
                                                            <td>
                                                                {(() => {
                                                                    const mode =
                                                                        item.grading_mode ??
                                                                        (isPending
                                                                            ? 'pending'
                                                                            : 'manual')
                                                                    const badgeClass =
                                                                        mode ===
                                                                        'pending'
                                                                            ? s.badgePending
                                                                            : mode ===
                                                                                'auto'
                                                                              ? s.badgeAuto
                                                                              : s.badgeGraded
                                                                    const label =
                                                                        mode ===
                                                                        'pending'
                                                                            ? 'Chờ chấm'
                                                                            : mode ===
                                                                                'auto'
                                                                              ? 'Tự động chấm'
                                                                              : 'GV đã chấm'
                                                                    return (
                                                                        <span
                                                                            className={`${s.statusBadge} ${badgeClass}`}
                                                                        >
                                                                            {
                                                                                label
                                                                            }
                                                                        </span>
                                                                    )
                                                                })()}
                                                            </td>
                                                            <td
                                                                className={
                                                                    s.scoreCell
                                                                }
                                                            >
                                                                {item.score !==
                                                                    null &&
                                                                item.score !==
                                                                    undefined &&
                                                                !Number.isNaN(
                                                                    Number(
                                                                        item.score
                                                                    )
                                                                )
                                                                    ? Number(
                                                                          item.score
                                                                      ).toFixed(
                                                                          1
                                                                      )
                                                                    : '—'}
                                                            </td>
                                                            <td>
                                                                {isPending ? (
                                                                    <ButtonPrimary
                                                                        size="sm"
                                                                        onClick={() =>
                                                                            navigate(
                                                                                `/teacher/grading/${item.test_id}/attempts/${item.attempt_id}`
                                                                            )
                                                                        }
                                                                    >
                                                                        Chấm
                                                                        điểm
                                                                    </ButtonPrimary>
                                                                ) : (
                                                                    <ButtonGhost
                                                                        size="sm"
                                                                        onClick={() =>
                                                                            navigate(
                                                                                `/teacher/grading/${item.test_id}/attempts/${item.attempt_id}`
                                                                            )
                                                                        }
                                                                    >
                                                                        Xem chi
                                                                        tiết
                                                                    </ButtonGhost>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className={s.paginationFooter}>
                                        <div className={s.paginationMeta}>
                                            <span>
                                                Hiển thị{' '}
                                                <strong>{startItem}</strong>–
                                                <strong>{endItem}</strong> /{' '}
                                                <strong>{total}</strong> bài nộp
                                            </span>
                                            <label className={s.pageSizeWrap}>
                                                <span>Mỗi trang:</span>
                                                <select
                                                    className={s.pageSizeSelect}
                                                    value={pageSize}
                                                    onChange={(e) => {
                                                        setPageSize(
                                                            Number(
                                                                e.target.value
                                                            )
                                                        )
                                                        setPage(1)
                                                    }}
                                                >
                                                    <option value={10}>
                                                        10
                                                    </option>
                                                    <option value={20}>
                                                        20
                                                    </option>
                                                    <option value={50}>
                                                        50
                                                    </option>
                                                </select>
                                            </label>
                                        </div>

                                        <div className={s.paginationButtons}>
                                            <button
                                                type="button"
                                                className={s.pageBtn}
                                                disabled={page <= 1}
                                                onClick={() =>
                                                    setPage((p) =>
                                                        Math.max(1, p - 1)
                                                    )
                                                }
                                            >
                                                Trước
                                            </button>
                                            {pageNumbers.map((entry, idx) =>
                                                entry === 'ellipsis' ? (
                                                    <span
                                                        key={`el-${idx}`}
                                                        className={
                                                            s.pageEllipsis
                                                        }
                                                    >
                                                        ...
                                                    </span>
                                                ) : (
                                                    <button
                                                        key={entry}
                                                        type="button"
                                                        aria-current={
                                                            entry === page
                                                                ? 'page'
                                                                : undefined
                                                        }
                                                        className={`${s.pageBtn} ${
                                                            entry === page
                                                                ? s.pageBtnActive
                                                                : ''
                                                        }`}
                                                        onClick={() =>
                                                            setPage(entry)
                                                        }
                                                    >
                                                        {entry}
                                                    </button>
                                                )
                                            )}
                                            <button
                                                type="button"
                                                className={s.pageBtn}
                                                disabled={page >= totalPages}
                                                onClick={() =>
                                                    setPage((p) =>
                                                        Math.min(
                                                            totalPages,
                                                            p + 1
                                                        )
                                                    )
                                                }
                                            >
                                                Sau
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </Card>
                    </>
                )}
            </div>
        </div>
    )
}
