import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, formatDistanceToNow } from 'date-fns'
import { vi } from 'date-fns/locale'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import Skeleton from '@/components/effect/Skeleton'
import UserAvatar from '@/components/common/avatar/UserAvatar'
import { useDialog } from '@/hooks/useDialog'
import { testApi } from '@/lib/test'
import {
    SKILL_AREA_LABELS,
    TEST_TYPE_OPTIONS,
} from '@/pages/student/exam/builder/builderPresets'
import {
    IconAlertCircle,
    IconPlus,
    IconRotateCcw,
} from '@/pages/student/exam/builder/BuilderIcons'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { isAdminRole, usesSidebarNav } from '@/config/navigation.config'
import {
    SkillArea,
    TestStatus,
    type TestListItem,
    type TestListSortBy,
} from '@/types/test.types'
import {
    buildTestListParams,
    formatPercent,
    getPageNumbers,
    getTestStatusMeta,
    type TestKindFilter,
    type TestStatusFilter,
} from './testManagementHelpers'
import s from './TeacherTestManagementPage.module.css'

const SORT_PRESETS: {
    value: string
    label: string
    sortBy: TestListSortBy
    sortOrder: 'asc' | 'desc'
}[] = [
    {
        value: 'created_at:desc',
        label: 'Mới tạo nhất',
        sortBy: 'created_at',
        sortOrder: 'desc',
    },
    {
        value: 'updated_at:desc',
        label: 'Cập nhật gần nhất',
        sortBy: 'updated_at',
        sortOrder: 'desc',
    },
    {
        value: 'total_attempts:desc',
        label: 'Lượt làm nhiều nhất',
        sortBy: 'total_attempts',
        sortOrder: 'desc',
    },
    {
        value: 'pending:desc',
        label: 'Chờ chấm nhiều nhất',
        sortBy: 'pending',
        sortOrder: 'desc',
    },
    {
        value: 'avg_score:desc',
        label: 'Điểm TB cao nhất',
        sortBy: 'avg_score',
        sortOrder: 'desc',
    },
    {
        value: 'last_attempt_at:desc',
        label: 'Hoạt động gần nhất',
        sortBy: 'last_attempt_at',
        sortOrder: 'desc',
    },
    {
        value: 'title:asc',
        label: 'Tên đề A → Z',
        sortBy: 'title',
        sortOrder: 'asc',
    },
]

const SKILL_OPTIONS = Object.values(SkillArea).map((skill) => ({
    value: skill,
    label: SKILL_AREA_LABELS[skill] ?? skill,
}))

const KIND_OPTIONS: { value: TestKindFilter; label: string }[] = [
    { value: 'class', label: 'Bài của lớp' },
    { value: 'practice', label: 'Luyện tập tự do' },
]

function IconGrading() {
    return (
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
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
    )
}

function IconSearch() {
    return (
        <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
    )
}

function IconTrend() {
    return (
        <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
            <polyline points="17 6 23 6 23 12" />
        </svg>
    )
}

function getTestTypeLabel(raw?: string | null): string | null {
    if (!raw) return null
    const found = TEST_TYPE_OPTIONS.find((o) => o.value === raw)
    return found ? found.label : raw
}

function formatDateTime(iso?: string | null): string {
    if (!iso) return '—'
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '—'
    return format(date, 'dd/MM/yyyy HH:mm')
}

function formatRelative(iso?: string | null): string {
    if (!iso) return '—'
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '—'
    return formatDistanceToNow(date, { addSuffix: true, locale: vi })
}

export default function TeacherTestManagementPage() {
    const location = useLocation()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { confirm, alert } = useDialog()
    const session = useSession()
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const role = session?.user?.role || 'teacher'
    const isAdmin = isAdminRole(role)
    const isSidebarLayout = usesSidebarNav(role)
    const testsBasePath = isAdmin ? '/admin/tests' : '/teacher/tests'
    const gradingBasePath = isAdmin ? '/admin/grading' : '/teacher/grading'
    const canCreateOrEdit =
        role === 'teacher' ||
        role === 'ta' ||
        role === 'center_admin' ||
        role === 'system_admin'
    const canPublish =
        role === 'teacher' || role === 'center_admin' || role === 'system_admin'
    const canDelete =
        role === 'teacher' || role === 'center_admin' || role === 'system_admin'

    const [scope, setScope] = useState<'mine' | 'all'>(isAdmin ? 'all' : 'mine')
    const effectiveScope: 'mine' | 'all' = isAdmin ? 'all' : scope

    const [statusFilter, setStatusFilter] = useState<TestStatusFilter>('all')
    const [searchInput, setSearchInput] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [skillFilter, setSkillFilter] = useState('')
    const [testTypeFilter, setTestTypeFilter] = useState('')
    const [kindFilter, setKindFilter] = useState<TestKindFilter>('')
    const [sortBy, setSortBy] = useState<TestListSortBy>('created_at')
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchInput)
            setPage(1)
        }, 350)
        return () => window.clearTimeout(timer)
    }, [searchInput])

    const listParams = useMemo(
        () =>
            buildTestListParams({
                scope: effectiveScope,
                status: statusFilter,
                search: debouncedSearch,
                skill: skillFilter,
                testType: testTypeFilter,
                kind: kindFilter,
                sortBy,
                sortOrder,
                page,
                pageSize,
            }),
        [
            effectiveScope,
            statusFilter,
            debouncedSearch,
            skillFilter,
            testTypeFilter,
            kindFilter,
            sortBy,
            sortOrder,
            page,
            pageSize,
        ]
    )

    const { data: overview, isLoading: overviewLoading } = useQuery({
        queryKey: ['teacher-tests-overview', effectiveScope],
        queryFn: () => testApi.getManageOverview(effectiveScope),
    })

    const {
        data: listData,
        isLoading: listLoading,
        isError: listError,
        error: listErrorObj,
    } = useQuery({
        queryKey: [
            'teacher-tests',
            effectiveScope,
            statusFilter,
            debouncedSearch,
            skillFilter,
            testTypeFilter,
            kindFilter,
            sortBy,
            sortOrder,
            page,
            pageSize,
        ],
        queryFn: () => testApi.listTests(listParams),
    })

    const invalidateAll = () => {
        void queryClient.invalidateQueries({ queryKey: ['teacher-tests'] })
        void queryClient.invalidateQueries({
            queryKey: ['teacher-tests-overview'],
        })
    }

    const publishMutation = useMutation({
        mutationFn: (testId: string) => testApi.publishTest(testId),
        onSuccess: async () => {
            invalidateAll()
            await alert('Đã xuất bản bài thi thành công.')
        },
        onError: async (err: unknown) => {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể xuất bản bài thi. Vui lòng kiểm tra câu hỏi, điểm và thời gian làm bài.'
            await alert(msg)
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (testId: string) => testApi.deleteTest(testId),
        onSuccess: () => {
            invalidateAll()
        },
        onError: async (err: unknown) => {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể xóa bài thi lúc này.'
            await alert(msg)
        },
    })

    const tests = listData?.tests ?? []
    const total = listData?.total ?? 0
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1
    const endItem = Math.min(total, page * pageSize)
    const pageNumbers = useMemo(
        () => getPageNumbers(page, totalPages),
        [page, totalPages]
    )

    const hasActiveFilters = Boolean(
        statusFilter !== 'all' ||
        searchInput.trim() ||
        skillFilter ||
        testTypeFilter ||
        kindFilter ||
        sortBy !== 'created_at' ||
        sortOrder !== 'desc'
    )

    const handleResetFilters = () => {
        setStatusFilter('all')
        setSearchInput('')
        setDebouncedSearch('')
        setSkillFilter('')
        setTestTypeFilter('')
        setKindFilter('')
        setSortBy('created_at')
        setSortOrder('desc')
        setPage(1)
    }

    const handleColumnSort = (col: TestListSortBy) => {
        if (sortBy === col) {
            setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
        } else {
            setSortBy(col)
            setSortOrder(col === 'title' ? 'asc' : 'desc')
        }
        setPage(1)
    }

    const getAriaSort = (
        col: TestListSortBy
    ): 'ascending' | 'descending' | 'none' => {
        if (sortBy !== col) return 'none'
        return sortOrder === 'asc' ? 'ascending' : 'descending'
    }

    const renderSortIcon = (col: TestListSortBy) => {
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

    const handlePublish = async (test: TestListItem) => {
        const ok = await confirm(
            `Xuất bản đề thi "${test.title}"? Học viên sẽ có thể nhìn thấy và làm bài.`
        )
        if (!ok) return
        publishMutation.mutate(test.id)
    }

    const handleDelete = async (test: TestListItem) => {
        const ok = await confirm(
            `Bạn có chắc muốn xóa đề thi "${test.title}"? Thao tác này sẽ ẩn đề khỏi danh sách.`
        )
        if (!ok) return
        deleteMutation.mutate(test.id)
    }

    const needsAttention = overview?.needs_attention
    const hasAttention = Boolean(
        needsAttention &&
        (needsAttention.drafts_older_than_7_days > 0 ||
            needsAttention.published_without_attempts > 0 ||
            needsAttention.closing_within_3_days > 0)
    )
    const topTests = overview?.top_tests ?? []

    const statusTabs: {
        key: TestStatusFilter
        label: string
        count: number
    }[] = [
        {
            key: 'all',
            label: 'Tất cả',
            count: overview?.tests.total ?? 0,
        },
        {
            key: TestStatus.DRAFT,
            label: 'Nháp',
            count: overview?.tests.draft ?? 0,
        },
        {
            key: TestStatus.PUBLISHED,
            label: 'Đã xuất bản',
            count: overview?.tests.published ?? 0,
        },
        {
            key: TestStatus.ACTIVE,
            label: 'Đang mở',
            count: overview?.tests.active ?? 0,
        },
        {
            key: TestStatus.CLOSED,
            label: 'Đã đóng',
            count: overview?.tests.closed ?? 0,
        },
        {
            key: TestStatus.ARCHIVED,
            label: 'Lưu trữ',
            count: overview?.tests.archived ?? 0,
        },
    ]

    if (isAdmin && location.pathname.startsWith('/teacher/tests')) {
        return (
            <Navigate
                to={location.pathname.replace('/teacher/tests', '/admin/tests')}
                replace
            />
        )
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
                {/* Header */}
                {isSidebarLayout ? (
                    <AdminPageHeader
                        title="Quản lý đề thi"
                        subtitle="Theo dõi bản nháp, trạng thái xuất bản, số lượt làm và hiệu quả bài thi theo lớp."
                        actions={
                            <>
                                {(role === 'teacher' ||
                                    role === 'ta' ||
                                    role === 'center_admin' ||
                                    role === 'system_admin') && (
                                    <ButtonGhost
                                        size="sm"
                                        mode={cardMode}
                                        onClick={() =>
                                            navigate(gradingBasePath)
                                        }
                                    >
                                        Hàng đợi chấm bài
                                    </ButtonGhost>
                                )}
                                {canCreateOrEdit && (
                                    <ButtonPrimary
                                        size="sm"
                                        onClick={() =>
                                            navigate(`${testsBasePath}/create`)
                                        }
                                    >
                                        Tạo đề mới
                                    </ButtonPrimary>
                                )}
                            </>
                        }
                    />
                ) : (
                    <header className={s.header}>
                        <div className={s.titleGroup}>
                            <h1 className={s.title}>Quản lý đề thi</h1>
                            <p className={s.subtitle}>
                                Theo dõi bản nháp, trạng thái xuất bản, số lượt
                                làm và hiệu quả bài thi theo lớp
                            </p>
                        </div>

                        <div className={s.headerActions}>
                            <div
                                className={s.scopeSwitch}
                                role="tablist"
                                aria-label="Phạm vi đề thi"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={scope === 'mine'}
                                    className={`${s.scopeBtn} ${scope === 'mine' ? s.scopeBtnActive : ''}`}
                                    onClick={() => {
                                        setScope('mine')
                                        setPage(1)
                                    }}
                                >
                                    Đề của tôi
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={scope === 'all'}
                                    className={`${s.scopeBtn} ${scope === 'all' ? s.scopeBtnActive : ''}`}
                                    onClick={() => {
                                        setScope('all')
                                        setPage(1)
                                    }}
                                >
                                    Tất cả
                                </button>
                            </div>

                            <ButtonGhost
                                size="sm"
                                leftIcon={<IconGrading />}
                                onClick={() => navigate(gradingBasePath)}
                            >
                                Hàng đợi chấm bài
                            </ButtonGhost>

                            {canCreateOrEdit && (
                                <ButtonPrimary
                                    size="sm"
                                    leftIcon={<IconPlus size={14} />}
                                    onClick={() =>
                                        navigate(`${testsBasePath}/create`)
                                    }
                                >
                                    Tạo đề mới
                                </ButtonPrimary>
                            )}
                        </div>
                    </header>
                )}

                {/* KPI Cards */}
                <section className={s.kpiGrid} aria-label="Tổng hợp đề thi">
                    {overviewLoading ? (
                        [1, 2, 3, 4, 5, 6].map((i) => (
                            <Card
                                key={i}
                                variant="glass"
                                mode={cardMode}
                                className={s.kpiCard}
                            >
                                <div className={s.kpiInner}>
                                    <Skeleton variant="text" width={90} />
                                    <Skeleton height={32} width={72} />
                                    <Skeleton variant="text" width={120} />
                                </div>
                            </Card>
                        ))
                    ) : (
                        <>
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.kpiCard} ${s.kpiCardInteractive}`}
                                onClick={() => {
                                    setStatusFilter('all')
                                    setPage(1)
                                }}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>Tổng đề</span>
                                    <span className={s.kpiValue}>
                                        {overview?.tests.total ?? 0}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        {overview?.tests.draft ?? 0} nháp ·{' '}
                                        {(overview?.tests.published ?? 0) +
                                            (overview?.tests.active ?? 0)}{' '}
                                        đang mở
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.kpiCard}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>
                                        Tổng lượt làm
                                    </span>
                                    <span className={s.kpiValue}>
                                        {overview?.attempts.total ?? 0}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        +{overview?.attempts.last_7_days ?? 0}{' '}
                                        trong 7 ngày
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={`${s.kpiCard} ${s.kpiCardInteractive}`}
                                onClick={() => navigate(gradingBasePath)}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>Chờ chấm</span>
                                    <span
                                        className={`${s.kpiValue} ${
                                            (overview?.attempts
                                                .pending_grading ?? 0) > 0
                                                ? s.kpiValueDanger
                                                : ''
                                        }`}
                                    >
                                        {overview?.attempts.pending_grading ??
                                            0}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        {overview?.attempts.in_progress ?? 0}{' '}
                                        bài đang làm
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.kpiCard}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>
                                        Học viên tham gia
                                    </span>
                                    <span className={s.kpiValue}>
                                        {overview?.attempts.unique_students ??
                                            0}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        {overview?.attempts.graded ?? 0} lượt đã
                                        chấm
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.kpiCard}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>Điểm TB</span>
                                    <span
                                        className={`${s.kpiValue} ${s.kpiValuePrimary}`}
                                    >
                                        {formatPercent(
                                            overview?.attempts.avg_percentage
                                        )}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        Trên các bài đã chấm
                                    </span>
                                </div>
                            </Card>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.kpiCard}
                            >
                                <div className={s.kpiInner}>
                                    <span className={s.kpiLabel}>
                                        Tỷ lệ đạt
                                    </span>
                                    <span
                                        className={`${s.kpiValue} ${s.kpiValuePrimary}`}
                                    >
                                        {formatPercent(
                                            overview?.attempts.pass_rate
                                        )}
                                    </span>
                                    <span className={s.kpiMeta}>
                                        {overview?.tests.class_tests ?? 0} lớp ·{' '}
                                        {overview?.tests.practice_tests ?? 0} tự
                                        do
                                    </span>
                                </div>
                            </Card>
                        </>
                    )}
                </section>

                {/* Needs Attention + Top Tests */}
                {(hasAttention || topTests.length > 0) && (
                    <section className={s.insightsGrid}>
                        {hasAttention && needsAttention && (
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.insightCard}
                            >
                                <div className={s.insightHeader}>
                                    <span className={s.attentionIcon}>
                                        <IconAlertCircle size={16} />
                                    </span>
                                    <span>Cần chú ý</span>
                                </div>
                                <div className={s.attentionList}>
                                    {needsAttention.drafts_older_than_7_days >
                                        0 && (
                                        <button
                                            type="button"
                                            className={s.attentionChip}
                                            onClick={() => {
                                                setStatusFilter(
                                                    TestStatus.DRAFT
                                                )
                                                setPage(1)
                                            }}
                                        >
                                            <span
                                                className={s.attentionChipCount}
                                            >
                                                {
                                                    needsAttention.drafts_older_than_7_days
                                                }
                                            </span>
                                            <span>bản nháp &gt; 7 ngày</span>
                                        </button>
                                    )}
                                    {needsAttention.published_without_attempts >
                                        0 && (
                                        <button
                                            type="button"
                                            className={s.attentionChip}
                                            onClick={() => {
                                                setStatusFilter(
                                                    TestStatus.PUBLISHED
                                                )
                                                setSortBy('total_attempts')
                                                setSortOrder('asc')
                                                setPage(1)
                                            }}
                                        >
                                            <span
                                                className={s.attentionChipCount}
                                            >
                                                {
                                                    needsAttention.published_without_attempts
                                                }
                                            </span>
                                            <span>
                                                đề đã xuất bản chưa có lượt làm
                                            </span>
                                        </button>
                                    )}
                                    {needsAttention.closing_within_3_days >
                                        0 && (
                                        <button
                                            type="button"
                                            className={s.attentionChip}
                                            onClick={() => {
                                                setStatusFilter('all')
                                                setPage(1)
                                            }}
                                        >
                                            <span
                                                className={s.attentionChipCount}
                                            >
                                                {
                                                    needsAttention.closing_within_3_days
                                                }
                                            </span>
                                            <span>
                                                đề sắp đóng trong 3 ngày
                                            </span>
                                        </button>
                                    )}
                                </div>
                            </Card>
                        )}

                        {topTests.length > 0 && (
                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.insightCard}
                                style={
                                    !hasAttention
                                        ? { gridColumn: '1 / -1' }
                                        : undefined
                                }
                            >
                                <div className={s.insightHeader}>
                                    <span className={s.topIcon}>
                                        <IconTrend />
                                    </span>
                                    <span>Top đề được làm nhiều</span>
                                </div>
                                <ul className={s.topList}>
                                    {topTests.map((item, idx) => (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                className={s.topItemBtn}
                                                onClick={() =>
                                                    navigate(
                                                        `${testsBasePath}/${item.id}/view`
                                                    )
                                                }
                                            >
                                                <span className={s.topRank}>
                                                    {idx + 1}
                                                </span>
                                                <span className={s.topTitle}>
                                                    {item.title}
                                                </span>
                                                <span className={s.topCount}>
                                                    {item.total_attempts} lượt
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        )}
                    </section>
                )}

                {/* Main Table Card */}
                <Card variant="glass" mode={cardMode} className={s.mainCard}>
                    <div className={s.toolbar}>
                        <div
                            className={s.statusTabs}
                            role="tablist"
                            aria-label="Lọc theo trạng thái"
                        >
                            {statusTabs.map((tab) => {
                                const active = statusFilter === tab.key
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        className={`${s.statusTab} ${active ? s.statusTabActive : ''}`}
                                        onClick={() => {
                                            setStatusFilter(tab.key)
                                            setPage(1)
                                        }}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={s.tabCount}>
                                            {tab.count}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>

                        <div className={s.filterRow}>
                            <div className={s.filterItem}>
                                <InputField
                                    uiSize="sm"
                                    mode={cardMode}
                                    label="Tìm kiếm"
                                    placeholder="Tìm theo tiêu đề đề thi..."
                                    leftIcon={
                                        isSidebarLayout ? undefined : (
                                            <IconSearch />
                                        )
                                    }
                                    value={searchInput}
                                    onChange={(e) =>
                                        setSearchInput(e.target.value)
                                    }
                                    aria-label="Tìm theo tiêu đề đề thi"
                                    fullWidth
                                />
                            </div>

                            <div className={s.filterItem}>
                                <SelectField
                                    uiSize="sm"
                                    mode={cardMode}
                                    label="Kỹ năng"
                                    placeholder="Tất cả kỹ năng"
                                    placeholderDisabled={false}
                                    aria-label="Lọc kỹ năng"
                                    value={skillFilter}
                                    onChange={(e) => {
                                        setSkillFilter(e.target.value)
                                        setPage(1)
                                    }}
                                    options={SKILL_OPTIONS}
                                />
                            </div>

                            <div className={s.filterItem}>
                                <SelectField
                                    uiSize="sm"
                                    mode={cardMode}
                                    label="Loại đề"
                                    placeholder="Tất cả loại đề"
                                    placeholderDisabled={false}
                                    aria-label="Lọc loại đề"
                                    value={testTypeFilter}
                                    onChange={(e) => {
                                        setTestTypeFilter(e.target.value)
                                        setPage(1)
                                    }}
                                    options={TEST_TYPE_OPTIONS}
                                />
                            </div>

                            <div className={s.filterItem}>
                                <SelectField
                                    uiSize="sm"
                                    mode={cardMode}
                                    label="Phạm vi"
                                    placeholder="Mọi phạm vi"
                                    placeholderDisabled={false}
                                    aria-label="Lọc phạm vi"
                                    value={kindFilter}
                                    onChange={(e) => {
                                        setKindFilter(
                                            e.target.value as TestKindFilter
                                        )
                                        setPage(1)
                                    }}
                                    options={KIND_OPTIONS}
                                />
                            </div>

                            <div className={s.filterItem}>
                                <SelectField
                                    uiSize="sm"
                                    mode={cardMode}
                                    label="Sắp xếp"
                                    placeholder=""
                                    aria-label="Sắp xếp đề thi"
                                    value={`${sortBy}:${sortOrder}`}
                                    onChange={(e) => {
                                        const preset = SORT_PRESETS.find(
                                            (p) => p.value === e.target.value
                                        )
                                        if (preset) {
                                            setSortBy(preset.sortBy)
                                            setSortOrder(preset.sortOrder)
                                            setPage(1)
                                        }
                                    }}
                                    options={SORT_PRESETS.map((p) => ({
                                        value: p.value,
                                        label: p.label,
                                    }))}
                                />
                            </div>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className={s.resetBtn}
                                    onClick={handleResetFilters}
                                >
                                    <span
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 5,
                                        }}
                                    >
                                        <IconRotateCcw size={13} />
                                        Đặt lại bộ lọc
                                    </span>
                                </button>
                            )}
                        </div>
                    </div>

                    {listLoading ? (
                        <div style={{ paddingTop: 14 }}>
                            {[1, 2, 3, 4, 5].map((i) => (
                                <div key={i} style={{ marginBottom: 10 }}>
                                    <Skeleton height={44} />
                                </div>
                            ))}
                        </div>
                    ) : listError ? (
                        <div className={s.errorState}>
                            {listErrorObj instanceof Error
                                ? listErrorObj.message
                                : 'Không thể tải danh sách đề thi.'}
                        </div>
                    ) : tests.length === 0 ? (
                        <div className={s.emptyState}>
                            <span>
                                {hasActiveFilters
                                    ? 'Không tìm thấy đề thi phù hợp với bộ lọc hiện tại.'
                                    : 'Chưa có đề thi nào trong phạm vi này.'}
                            </span>
                            {hasActiveFilters ? (
                                <ButtonGhost
                                    size="sm"
                                    onClick={handleResetFilters}
                                >
                                    Đặt lại bộ lọc
                                </ButtonGhost>
                            ) : (
                                canCreateOrEdit && (
                                    <ButtonPrimary
                                        size="sm"
                                        leftIcon={<IconPlus size={14} />}
                                        onClick={() =>
                                            navigate(`${testsBasePath}/create`)
                                        }
                                    >
                                        Tạo đề thi đầu tiên
                                    </ButtonPrimary>
                                )
                            )}
                        </div>
                    ) : (
                        <div className={s.tableWrap}>
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th aria-sort={getAriaSort('title')}>
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort('title')
                                                }
                                            >
                                                Đề thi {renderSortIcon('title')}
                                            </button>
                                        </th>
                                        <th aria-sort={getAriaSort('status')}>
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort('status')
                                                }
                                            >
                                                Trạng thái{' '}
                                                {renderSortIcon('status')}
                                            </button>
                                        </th>
                                        <th>Lớp / Phạm vi</th>
                                        <th>Người tạo</th>
                                        <th
                                            aria-sort={getAriaSort(
                                                'total_attempts'
                                            )}
                                        >
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort(
                                                        'total_attempts'
                                                    )
                                                }
                                            >
                                                Lượt làm{' '}
                                                {renderSortIcon(
                                                    'total_attempts'
                                                )}
                                            </button>
                                        </th>
                                        <th aria-sort={getAriaSort('pending')}>
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort('pending')
                                                }
                                            >
                                                Chờ chấm{' '}
                                                {renderSortIcon('pending')}
                                            </button>
                                        </th>
                                        <th
                                            aria-sort={getAriaSort('avg_score')}
                                        >
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort(
                                                        'avg_score'
                                                    )
                                                }
                                            >
                                                Điểm TB / Đạt{' '}
                                                {renderSortIcon('avg_score')}
                                            </button>
                                        </th>
                                        <th
                                            aria-sort={getAriaSort(
                                                'last_attempt_at'
                                            )}
                                        >
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort(
                                                        'last_attempt_at'
                                                    )
                                                }
                                            >
                                                Hoạt động gần nhất{' '}
                                                {renderSortIcon(
                                                    'last_attempt_at'
                                                )}
                                            </button>
                                        </th>
                                        <th
                                            aria-sort={getAriaSort(
                                                'created_at'
                                            )}
                                        >
                                            <button
                                                type="button"
                                                className={s.sortHeaderBtn}
                                                onClick={() =>
                                                    handleColumnSort(
                                                        'created_at'
                                                    )
                                                }
                                            >
                                                Tạo lúc{' '}
                                                {renderSortIcon('created_at')}
                                            </button>
                                        </th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tests.map((test) => {
                                        const stMeta = getTestStatusMeta(
                                            test.status
                                        )
                                        const skillList =
                                            test.skills &&
                                            test.skills.length > 0
                                                ? test.skills
                                                : [test.skill]
                                        const typeLabel = getTestTypeLabel(
                                            test.testType
                                        )
                                        const totalAtt =
                                            test.totalAttemptsCount ?? 0
                                        const pendingAtt =
                                            test.pendingAttemptsCount ?? 0
                                        const isDraft =
                                            test.status === TestStatus.DRAFT
                                        const manageable =
                                            test.canManage !== false

                                        return (
                                            <tr key={test.id}>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.testTitleLink
                                                        }
                                                        onClick={() =>
                                                            navigate(
                                                                `${testsBasePath}/${test.id}/view`
                                                            )
                                                        }
                                                    >
                                                        {test.title}
                                                    </button>
                                                    <div className={s.metaRow}>
                                                        {!manageable && (
                                                            <span
                                                                className={
                                                                    s.readOnlyChip
                                                                }
                                                                title="Đề của giáo viên khác — bạn chỉ có thể xem"
                                                            >
                                                                Chỉ xem
                                                            </span>
                                                        )}
                                                        {skillList.map((sk) => (
                                                            <span
                                                                key={sk}
                                                                className={
                                                                    s.skillChip
                                                                }
                                                            >
                                                                {sk}
                                                            </span>
                                                        ))}
                                                        <span>
                                                            {
                                                                test.totalQuestions
                                                            }{' '}
                                                            câu
                                                        </span>
                                                        <span>·</span>
                                                        <span>
                                                            {
                                                                test.durationMinutes
                                                            }{' '}
                                                            phút
                                                        </span>
                                                        {typeLabel && (
                                                            <>
                                                                <span>·</span>
                                                                <span>
                                                                    {typeLabel}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>

                                                <td>
                                                    <div
                                                        className={s.statusCell}
                                                    >
                                                        <span
                                                            className={`${s.statusBadge} ${s[`status_${stMeta.tone}`]}`}
                                                        >
                                                            {stMeta.label}
                                                        </span>
                                                        {test.endTime && (
                                                            <span
                                                                className={
                                                                    s.subMeta
                                                                }
                                                            >
                                                                Đóng:{' '}
                                                                {format(
                                                                    new Date(
                                                                        test.endTime
                                                                    ),
                                                                    'dd/MM HH:mm'
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td>
                                                    {test.className ? (
                                                        <span
                                                            className={
                                                                s.scopeChip
                                                            }
                                                        >
                                                            {test.className}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={`${s.scopeChip} ${s.scopeChipPractice}`}
                                                        >
                                                            Luyện tập tự do
                                                        </span>
                                                    )}
                                                </td>

                                                <td>
                                                    <div
                                                        className={
                                                            s.creatorCell
                                                        }
                                                    >
                                                        {test.createdByName ? (
                                                            <UserAvatar
                                                                id={
                                                                    test.createdById
                                                                }
                                                                name={
                                                                    test.createdByName
                                                                }
                                                                size={24}
                                                                title={false}
                                                            />
                                                        ) : null}
                                                        <span
                                                            className={
                                                                s.creatorName
                                                            }
                                                            title={
                                                                test.createdByName ||
                                                                undefined
                                                            }
                                                        >
                                                            {test.createdByName ||
                                                                '—'}
                                                        </span>
                                                        {test.createdById &&
                                                            session?.user?.id &&
                                                            test.createdById ===
                                                                session.user
                                                                    .id && (
                                                                <span
                                                                    className={
                                                                        s.youChip
                                                                    }
                                                                >
                                                                    Bạn
                                                                </span>
                                                            )}
                                                    </div>
                                                </td>

                                                <td>
                                                    <div
                                                        className={
                                                            s.primaryNumber
                                                        }
                                                    >
                                                        {totalAtt}
                                                    </div>
                                                    <div className={s.subMeta}>
                                                        {test.uniqueStudentsCount ??
                                                            0}{' '}
                                                        học viên
                                                    </div>
                                                </td>

                                                <td>
                                                    {pendingAtt > 0 &&
                                                    manageable ? (
                                                        <button
                                                            type="button"
                                                            className={
                                                                s.pendingBadgeBtn
                                                            }
                                                            onClick={() =>
                                                                navigate(
                                                                    isAdmin
                                                                        ? '/admin/grading'
                                                                        : `/teacher/grading/${test.id}`
                                                                )
                                                            }
                                                            title="Mở danh sách bài chờ chấm"
                                                        >
                                                            {pendingAtt}
                                                        </button>
                                                    ) : (
                                                        <span
                                                            className={
                                                                s.subMeta
                                                            }
                                                        >
                                                            {pendingAtt}
                                                        </span>
                                                    )}
                                                </td>

                                                <td>
                                                    {test.avgPercentage !==
                                                        null &&
                                                    test.avgPercentage !==
                                                        undefined ? (
                                                        <div
                                                            className={
                                                                s.scoreBox
                                                            }
                                                        >
                                                            <div
                                                                className={
                                                                    s.scoreRow
                                                                }
                                                            >
                                                                <strong>
                                                                    {formatPercent(
                                                                        test.avgPercentage
                                                                    )}
                                                                </strong>
                                                                <span
                                                                    className={
                                                                        s.subMeta
                                                                    }
                                                                >
                                                                    Đạt{' '}
                                                                    {formatPercent(
                                                                        test.passRate
                                                                    )}
                                                                </span>
                                                            </div>
                                                            <div
                                                                className={
                                                                    s.scoreTrack
                                                                }
                                                            >
                                                                <div
                                                                    className={
                                                                        s.scoreFill
                                                                    }
                                                                    style={{
                                                                        width: `${Math.min(100, Math.max(0, test.avgPercentage))}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span
                                                            className={
                                                                s.subMeta
                                                            }
                                                        >
                                                            —
                                                        </span>
                                                    )}
                                                </td>

                                                <td>
                                                    <span className={s.subMeta}>
                                                        {formatRelative(
                                                            test.lastAttemptAt
                                                        )}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span className={s.subMeta}>
                                                        {formatDateTime(
                                                            test.createdAt
                                                        )}
                                                    </span>
                                                </td>

                                                <td>
                                                    <TableActions>
                                                        <TableActionButton
                                                            icon="view"
                                                            title="Xem chi tiết đề thi"
                                                            aria-label={`Xem ${test.title}`}
                                                            onClick={() =>
                                                                navigate(
                                                                    `${testsBasePath}/${test.id}/view`
                                                                )
                                                            }
                                                        />

                                                        {canCreateOrEdit &&
                                                            manageable && (
                                                                <TableActionButton
                                                                    icon="edit"
                                                                    title="Chỉnh sửa đề thi"
                                                                    aria-label={`Sửa ${test.title}`}
                                                                    onClick={() =>
                                                                        navigate(
                                                                            `${testsBasePath}/${test.id}/edit`
                                                                        )
                                                                    }
                                                                />
                                                            )}

                                                        {isDraft &&
                                                            canPublish &&
                                                            manageable && (
                                                                <TableActionButton
                                                                    icon="publish"
                                                                    tone="success"
                                                                    title="Xuất bản đề thi"
                                                                    aria-label={`Xuất bản ${test.title}`}
                                                                    disabled={
                                                                        publishMutation.isPending
                                                                    }
                                                                    onClick={() =>
                                                                        void handlePublish(
                                                                            test
                                                                        )
                                                                    }
                                                                />
                                                            )}

                                                        {totalAtt > 0 &&
                                                            manageable && (
                                                                <TableActionButton
                                                                    icon="grading"
                                                                    title="Chấm bài / Xem lượt nộp"
                                                                    aria-label={`Chấm bài ${test.title}`}
                                                                    onClick={() =>
                                                                        navigate(
                                                                            isAdmin
                                                                                ? '/admin/grading'
                                                                                : `/teacher/grading/${test.id}`
                                                                        )
                                                                    }
                                                                />
                                                            )}

                                                        {canDelete &&
                                                            manageable && (
                                                                <TableActionButton
                                                                    icon="delete"
                                                                    tone="danger"
                                                                    title="Xóa đề thi"
                                                                    aria-label={`Xóa ${test.title}`}
                                                                    disabled={
                                                                        deleteMutation.isPending
                                                                    }
                                                                    onClick={() =>
                                                                        void handleDelete(
                                                                            test
                                                                        )
                                                                    }
                                                                />
                                                            )}
                                                    </TableActions>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Pagination */}
                    {!listLoading && !listError && total > 0 && (
                        <div className={s.paginationFooter}>
                            <div className={s.paginationMeta}>
                                <span>
                                    Hiển thị <strong>{startItem}</strong>–
                                    <strong>{endItem}</strong> /{' '}
                                    <strong>{total}</strong> đề thi
                                </span>
                                <label className={s.pageSizeWrap}>
                                    <span>Mỗi trang:</span>
                                    <select
                                        className={s.pageSizeSelect}
                                        value={pageSize}
                                        onChange={(e) => {
                                            setPageSize(Number(e.target.value))
                                            setPage(1)
                                        }}
                                        aria-label="Số dòng mỗi trang"
                                    >
                                        <option value={10}>10</option>
                                        <option value={20}>20</option>
                                        <option value={50}>50</option>
                                    </select>
                                </label>
                            </div>

                            <div className={s.paginationButtons}>
                                <button
                                    type="button"
                                    className={s.pageBtn}
                                    disabled={page <= 1}
                                    onClick={() =>
                                        setPage((p) => Math.max(1, p - 1))
                                    }
                                >
                                    Trước
                                </button>
                                {pageNumbers.map((num, idx) =>
                                    num === 'ellipsis' ? (
                                        <span
                                            key={`el-${idx}`}
                                            className={s.pageEllipsis}
                                        >
                                            …
                                        </span>
                                    ) : (
                                        <button
                                            key={num}
                                            type="button"
                                            className={`${s.pageBtn} ${num === page ? s.pageBtnActive : ''}`}
                                            onClick={() => setPage(num)}
                                        >
                                            {num}
                                        </button>
                                    )
                                )}
                                <button
                                    type="button"
                                    className={s.pageBtn}
                                    disabled={page >= totalPages}
                                    onClick={() =>
                                        setPage((p) =>
                                            Math.min(totalPages, p + 1)
                                        )
                                    }
                                >
                                    Sau
                                </button>
                            </div>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    )
}
