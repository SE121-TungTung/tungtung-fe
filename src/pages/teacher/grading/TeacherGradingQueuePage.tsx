import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Card from '@/components/common/card/Card'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Skeleton from '@/components/effect/Skeleton'
import { testApi } from '@/lib/test'
import s from './TeacherGradingQueuePage.module.css'

type QueueFilter = 'all' | 'submitted' | 'graded'

const PAGE_SIZE = 20

export default function TeacherGradingQueuePage() {
    const navigate = useNavigate()
    const [statusFilter, setStatusFilter] = useState<QueueFilter>('submitted')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ['grading-queue', statusFilter, search, page],
        queryFn: () =>
            testApi.getGradingQueue({
                status: statusFilter,
                search: search.trim() || undefined,
                page,
                limit: PAGE_SIZE,
            }),
    })

    const summary = data?.summary ?? {
        total: 0,
        pending_count: 0,
        graded_count: 0,
    }
    const items = data?.items ?? []
    const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))

    return (
        <div className={s.page}>
            <header className={s.header}>
                <div>
                    <h1 className={s.title}>Hàng đợi chấm bài tập trung</h1>
                    <p className={s.subtitle}>
                        Tổng hợp tất cả bài thi đã nộp thuộc lớp phụ trách và đề
                        thi của bạn, ưu tiên bài nộp sớm nhất lên đầu.
                    </p>
                </div>
                <ButtonGhost onClick={() => navigate('/teacher/tests')}>
                    Quản lý đề thi
                </ButtonGhost>
            </header>

            <section className={s.statsGrid}>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Tổng bài đã nộp</span>
                    <span className={s.statValue}>{summary.total}</span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Đang chờ chấm</span>
                    <span className={`${s.statValue} ${s.statPending}`}>
                        {summary.pending_count}
                    </span>
                </div>
                <div className={s.statCard}>
                    <span className={s.statLabel}>Đã chấm xong</span>
                    <span className={`${s.statValue} ${s.statGraded}`}>
                        {summary.graded_count}
                    </span>
                </div>
            </section>

            <Card>
                <div className={s.toolbar}>
                    <div className={s.filterTabs} role="tablist">
                        {(
                            [
                                [
                                    'submitted',
                                    `Chờ chấm (${summary.pending_count})`,
                                ],
                                ['graded', `Đã chấm (${summary.graded_count})`],
                                ['all', `Tất cả (${summary.total})`],
                            ] as [QueueFilter, string][]
                        ).map(([val, label]) => (
                            <button
                                key={val}
                                type="button"
                                role="tab"
                                aria-selected={statusFilter === val}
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
                        placeholder="Tìm theo tên học viên hoặc tên đề..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value)
                            setPage(1)
                        }}
                    />
                </div>

                {isLoading ? (
                    <div style={{ marginTop: 16 }}>
                        <Skeleton height={48} variant="rect" count={4} />
                    </div>
                ) : isError ? (
                    <div className={s.emptyState}>
                        {error instanceof Error
                            ? error.message
                            : 'Không thể tải hàng đợi chấm bài.'}
                    </div>
                ) : items.length === 0 ? (
                    <div className={s.emptyState}>
                        Không có bài nộp nào phù hợp với bộ lọc hiện tại.
                    </div>
                ) : (
                    <>
                        <div className={s.tableWrap} style={{ marginTop: 16 }}>
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th>Học viên</th>
                                        <th>Đề thi</th>
                                        <th>Thời gian nộp</th>
                                        <th>Trạng thái</th>
                                        <th>Điểm</th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item) => {
                                        const isPending =
                                            item.status === 'submitted'
                                        const submittedText = item.submitted_at
                                            ? new Date(
                                                  item.submitted_at
                                              ).toLocaleString('vi-VN')
                                            : '—'
                                        return (
                                            <tr key={item.attempt_id}>
                                                <td>
                                                    <div
                                                        className={
                                                            s.studentName
                                                        }
                                                    >
                                                        {item.student_name}
                                                    </div>
                                                    <div
                                                        className={
                                                            s.studentEmail
                                                        }
                                                    >
                                                        {item.student_email}
                                                    </div>
                                                </td>
                                                <td>{item.test_title}</td>
                                                <td>{submittedText}</td>
                                                <td>
                                                    <span
                                                        className={`${s.statusBadge} ${
                                                            isPending
                                                                ? s.badgePending
                                                                : s.badgeGraded
                                                        }`}
                                                    >
                                                        {isPending
                                                            ? 'Chờ chấm'
                                                            : 'Đã chấm'}
                                                    </span>
                                                </td>
                                                <td>
                                                    {item.score !== null
                                                        ? item.score.toFixed(1)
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
                                                            Chấm điểm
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
                                                            Xem chi tiết
                                                        </ButtonGhost>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {totalPages > 1 && (
                            <div className={s.paginationRow}>
                                <ButtonGhost
                                    size="sm"
                                    disabled={page <= 1}
                                    onClick={() =>
                                        setPage((p) => Math.max(1, p - 1))
                                    }
                                >
                                    Trước
                                </ButtonGhost>
                                <span>
                                    Trang {page}/{totalPages}
                                </span>
                                <ButtonGhost
                                    size="sm"
                                    disabled={page >= totalPages}
                                    onClick={() =>
                                        setPage((p) =>
                                            Math.min(totalPages, p + 1)
                                        )
                                    }
                                >
                                    Sau
                                </ButtonGhost>
                            </div>
                        )}
                    </>
                )}
            </Card>
        </div>
    )
}
