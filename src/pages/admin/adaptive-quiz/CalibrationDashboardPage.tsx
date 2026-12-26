import React, { useCallback, useEffect, useState } from 'react'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import type { CalibrationStats, QuestionIRT } from '@/types/adaptive-quiz'
import { useDialog } from '@/hooks/useDialog'
import {
    CheckCircleIcon,
    XCircleIcon,
    LoaderIcon,
    SparklesIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import styles from './CalibrationDashboardPage.module.css'

const PAGE_SIZE = 15

const CloseIcon: React.FC = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
)

const parseNumericInput = (raw: string, fallback: number): number => {
    const parsed = parseFloat(raw)
    return Number.isFinite(parsed) ? parsed : fallback
}

export const CalibrationDashboardPage: React.FC = () => {
    const { alert, confirm } = useDialog()
    const [stats, setStats] = useState<CalibrationStats | null>(null)
    const [questions, setQuestions] = useState<QuestionIRT[]>([])
    const [totalItems, setTotalItems] = useState<number>(0)
    const [totalPages, setTotalPages] = useState<number>(1)
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isCalibrating, setIsCalibrating] = useState<boolean>(false)

    // Filters
    const [skillFilter, setSkillFilter] = useState<string>('')
    const [calibratedFilter, setCalibratedFilter] = useState<string>('')
    const [searchQuery, setSearchQuery] = useState<string>('')
    const [page, setPage] = useState<number>(1)

    // Edit modal
    const [selectedQuestion, setSelectedQuestion] =
        useState<QuestionIRT | null>(null)
    const [editA, setEditA] = useState<number>(1.0)
    const [editB, setEditB] = useState<number>(0.0)
    const [editC, setEditC] = useState<number>(0.2)
    const [editEligible, setEditEligible] = useState<boolean>(true)
    const [isSaving, setIsSaving] = useState<boolean>(false)

    const hasActiveFilters = Boolean(
        skillFilter || calibratedFilter || searchQuery.trim()
    )

    const loadData = useCallback(async () => {
        setIsLoading(true)
        try {
            const [statsRes, questionsRes] = await Promise.all([
                adaptiveQuizApi.getCalibrationStats().catch(() => null),
                adaptiveQuizApi.listQuestions({
                    skillArea: skillFilter || undefined,
                    calibrated: calibratedFilter
                        ? calibratedFilter === 'true'
                        : undefined,
                    search: searchQuery || undefined,
                    page,
                    pageSize: PAGE_SIZE,
                }),
            ])

            if (statsRes) setStats(statsRes)
            if (questionsRes && questionsRes.data) {
                setQuestions(questionsRes.data)
                setTotalItems(
                    questionsRes.meta?.total ?? questionsRes.data.length
                )
                setTotalPages(Math.max(1, questionsRes.meta?.total_pages ?? 1))
            }
        } catch (err) {
            console.error('Failed to load calibration data', err)
        } finally {
            setIsLoading(false)
        }
    }, [skillFilter, calibratedFilter, searchQuery, page])

    useEffect(() => {
        loadData()
    }, [loadData])

    useEffect(() => {
        if (!selectedQuestion) return
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSaving) {
                setSelectedQuestion(null)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [selectedQuestion, isSaving])

    const handleResetFilters = () => {
        setSkillFilter('')
        setCalibratedFilter('')
        setSearchQuery('')
        setPage(1)
    }

    const handleTriggerBatchCalibration = async () => {
        const confirmed = await confirm({
            title: 'Chạy hiệu chuẩn IRT',
            message:
                'Hệ thống sẽ chạy thuật toán EM / Joint Maximum Likelihood để hiệu chỉnh lại toàn bộ câu hỏi có tối thiểu 30 lượt làm bài. Bạn có muốn tiếp tục?',
            confirmText: 'Tiếp tục',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (!confirmed) return

        setIsCalibrating(true)
        try {
            await adaptiveQuizApi.triggerBatchCalibration(30)
            await alert('Khởi chạy tiến trình hiệu chuẩn IRT thành công!')
            loadData()
        } catch (err) {
            console.error('Calibration failed', err)
            await alert('Lỗi khi kích hoạt hiệu chuẩn')
        } finally {
            setIsCalibrating(false)
        }
    }

    const handleOpenEdit = (q: QuestionIRT) => {
        setSelectedQuestion(q)
        setEditA(q.irt_discrimination)
        setEditB(q.irt_difficulty)
        setEditC(q.irt_guessing)
        setEditEligible(q.is_cat_eligible)
    }

    const handleCloseModal = () => {
        if (!isSaving) {
            setSelectedQuestion(null)
        }
    }

    const handleSaveEdit = async () => {
        if (!selectedQuestion) return
        setIsSaving(true)
        try {
            await adaptiveQuizApi.updateQuestionIRT(selectedQuestion.id, {
                irt_discrimination: Number(editA),
                irt_difficulty: Number(editB),
                irt_guessing: Number(editC),
                is_cat_eligible: editEligible,
            })
            setSelectedQuestion(null)
            loadData()
        } catch (err) {
            console.error('Failed to update question IRT', err)
            await alert('Không thể lưu tham số IRT')
        } finally {
            setIsSaving(false)
        }
    }

    const rangeStart = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
    const rangeEnd = Math.min(page * PAGE_SIZE, totalItems)

    return (
        <div className={styles.page}>
            <div className={styles.ambientBackdrop} aria-hidden="true">
                <div className={styles.orbPrimary} />
                <div className={styles.orbAccent} />
                <div className={styles.orbSecondary} />
            </div>

            <div className={styles.container}>
                {/* Header */}
                <header className={styles.headerCard}>
                    <div className={styles.headerText}>
                        <h1 className={styles.title}>
                            Quản Lý Đo Lường Tâm Lý Học &amp; IRT Calibration
                        </h1>
                        <p className={styles.subtitle}>
                            Hiệu chỉnh và giám sát các thông số 3-Parameter
                            Logistic (3PL) của ngân hàng câu hỏi thích ứng CAT.
                        </p>
                    </div>
                    <button
                        type="button"
                        className={styles.calibrateBtn}
                        onClick={handleTriggerBatchCalibration}
                        disabled={isCalibrating}
                    >
                        {isCalibrating ? (
                            <>
                                <LoaderIcon size={16} />
                                Đang chạy hiệu chuẩn...
                            </>
                        ) : (
                            <>
                                <SparklesIcon size={16} />
                                Hiệu Chuẩn Hàng Loạt (EM Batch)
                            </>
                        )}
                    </button>
                </header>

                {/* Metrics Overview */}
                {isLoading && !stats ? (
                    <AdminLoadingSkeleton variant="cards" rows={4} />
                ) : (
                    stats && (
                        <section
                            className={styles.statsGrid}
                            aria-label="Chỉ số hiệu chuẩn IRT"
                        >
                            <div className={styles.statCard}>
                                <div className={styles.statLabel}>
                                    Tổng Câu Hỏi Đủ Chuẩn CAT
                                </div>
                                <div className={styles.statValue}>
                                    {stats.cat_eligible_count}
                                </div>
                                <div className={styles.statSub}>
                                    Tổng ngân hàng: {stats.total_questions} câu
                                </div>
                            </div>
                            <div className={styles.statCard}>
                                <div className={styles.statLabel}>
                                    Đã Hiệu Chuẩn Dữ Liệu Thực Tế
                                </div>
                                <div
                                    className={`${styles.statValue} ${styles.statValueSuccess}`}
                                >
                                    {stats.calibrated_count}{' '}
                                    <span className={styles.statRate}>
                                        (
                                        {(
                                            (stats.calibration_rate || 0) * 100
                                        ).toFixed(0)}
                                        %)
                                    </span>
                                </div>
                                <div className={styles.statSub}>
                                    Reading: {stats.reading.calibrated}/
                                    {stats.reading.total} · Listening:{' '}
                                    {stats.listening.calibrated}/
                                    {stats.listening.total}
                                </div>
                            </div>
                            <div className={styles.statCard}>
                                <div className={styles.statLabel}>
                                    Độ Phân Biệt Trung Bình (a)
                                </div>
                                <div
                                    className={`${styles.statValue} ${styles.statValueAccent}`}
                                >
                                    {stats.avg_discrimination.toFixed(2)}
                                </div>
                                <div className={styles.statSub}>
                                    Ngưỡng chuẩn tham chiếu: 0.8 – 2.5
                                </div>
                            </div>
                            <div className={styles.statCard}>
                                <div className={styles.statLabel}>
                                    Độ Khó Trung Bình (b)
                                </div>
                                <div
                                    className={`${styles.statValue} ${styles.statValueMuted}`}
                                >
                                    {stats.avg_difficulty.toFixed(2)}
                                </div>
                                <div className={styles.statSub}>
                                    Thang năng lực theta: -4.0 đến +4.0
                                </div>
                            </div>
                        </section>
                    )
                )}

                {/* Filters */}
                <section
                    className={styles.filterCard}
                    aria-label="Bộ lọc câu hỏi"
                >
                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-skill-filter"
                            className={styles.filterLabel}
                        >
                            Kỹ năng
                        </label>
                        <select
                            id="irt-skill-filter"
                            className={styles.select}
                            value={skillFilter}
                            onChange={(e) => {
                                setSkillFilter(e.target.value)
                                setPage(1)
                            }}
                        >
                            <option value="">Tất cả kỹ năng</option>
                            <option value="reading">Reading</option>
                            <option value="listening">Listening</option>
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-status-filter"
                            className={styles.filterLabel}
                        >
                            Trạng thái
                        </label>
                        <select
                            id="irt-status-filter"
                            className={styles.select}
                            value={calibratedFilter}
                            onChange={(e) => {
                                setCalibratedFilter(e.target.value)
                                setPage(1)
                            }}
                        >
                            <option value="">Tất cả trạng thái</option>
                            <option value="true">
                                Đã hiệu chuẩn (Calibrated)
                            </option>
                            <option value="false">Chưa hiệu chuẩn</option>
                        </select>
                    </div>

                    <div className={styles.filterSearchGroup}>
                        <label
                            htmlFor="irt-search-input"
                            className={styles.filterLabel}
                        >
                            Tìm kiếm câu hỏi
                        </label>
                        <input
                            id="irt-search-input"
                            type="text"
                            placeholder="Tìm kiếm theo tiêu đề hoặc nội dung câu hỏi..."
                            className={styles.input}
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value)
                                setPage(1)
                            }}
                        />
                    </div>
                </section>

                {/* Question Table */}
                <section className={styles.tableCard}>
                    {isLoading ? (
                        <AdminLoadingSkeleton
                            variant="table"
                            rows={6}
                            bare
                            label="Đang tải dữ liệu tham số IRT..."
                        />
                    ) : questions.length === 0 ? (
                        <div className={styles.emptyState}>
                            <p className={styles.emptyTitle}>
                                Không tìm thấy câu hỏi phù hợp
                            </p>
                            <p className={styles.emptyText}>
                                {hasActiveFilters
                                    ? 'Hãy thử thay đổi điều kiện lọc hoặc từ khóa tìm kiếm.'
                                    : 'Chưa có câu hỏi nào trong ngân hàng CAT.'}
                            </p>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className={styles.editBtn}
                                    onClick={handleResetFilters}
                                >
                                    Đặt lại bộ lọc
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className={styles.tableScroll}>
                                <table className={styles.table}>
                                    <thead>
                                        <tr>
                                            <th>Tiêu Đề Câu Hỏi</th>
                                            <th>Kỹ Năng</th>
                                            <th>Độ Phân Biệt (a)</th>
                                            <th>Độ Khó (b)</th>
                                            <th>Đoán Mò (c)</th>
                                            <th>Trạng Thái</th>
                                            <th>CAT Pool</th>
                                            <th>Lượt Dùng</th>
                                            <th>Hành Động</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {questions.map((q) => (
                                            <tr key={q.id}>
                                                <td
                                                    className={styles.titleCell}
                                                >
                                                    {q.title}
                                                </td>
                                                <td>
                                                    <span
                                                        className={
                                                            styles.skillBadge
                                                        }
                                                    >
                                                        {q.skill_area}
                                                    </span>
                                                </td>
                                                <td className={styles.numCell}>
                                                    <span
                                                        className={
                                                            styles.numStrong
                                                        }
                                                    >
                                                        {q.irt_discrimination.toFixed(
                                                            2
                                                        )}
                                                    </span>
                                                </td>
                                                <td className={styles.numCell}>
                                                    {q.irt_difficulty.toFixed(
                                                        2
                                                    )}
                                                </td>
                                                <td className={styles.numCell}>
                                                    {q.irt_guessing.toFixed(2)}
                                                </td>
                                                <td>
                                                    {q.irt_calibrated ? (
                                                        <span
                                                            className={
                                                                styles.calibratedBadge
                                                            }
                                                        >
                                                            <CheckCircleIcon
                                                                size={12}
                                                            />
                                                            Đã hiệu chuẩn
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={
                                                                styles.uncalibratedBadge
                                                            }
                                                        >
                                                            <XCircleIcon
                                                                size={12}
                                                            />
                                                            Ước lượng thô
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    {q.is_cat_eligible ? (
                                                        <span
                                                            className={
                                                                styles.catBadge
                                                            }
                                                        >
                                                            Eligible
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={
                                                                styles.disabledBadge
                                                            }
                                                        >
                                                            Disabled
                                                        </span>
                                                    )}
                                                </td>
                                                <td className={styles.numCell}>
                                                    {q.usage_count}
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className={
                                                            styles.editBtn
                                                        }
                                                        onClick={() =>
                                                            handleOpenEdit(q)
                                                        }
                                                    >
                                                        Hiệu chỉnh
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {totalItems > 0 && (
                                <div className={styles.tableFooter}>
                                    <span className={styles.paginationSummary}>
                                        Hiển thị {rangeStart}–{rangeEnd} trong{' '}
                                        {totalItems} câu hỏi
                                    </span>
                                    <div className={styles.paginationControls}>
                                        <button
                                            type="button"
                                            className={styles.editBtn}
                                            onClick={() =>
                                                setPage((p) =>
                                                    Math.max(1, p - 1)
                                                )
                                            }
                                            disabled={page <= 1}
                                        >
                                            Trước
                                        </button>
                                        <span className={styles.pageIndicator}>
                                            Trang {page} / {totalPages}
                                        </span>
                                        <button
                                            type="button"
                                            className={styles.editBtn}
                                            onClick={() =>
                                                setPage((p) =>
                                                    Math.min(totalPages, p + 1)
                                                )
                                            }
                                            disabled={page >= totalPages}
                                        >
                                            Sau
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </div>

            {/* Edit Modal */}
            {selectedQuestion && (
                <div
                    className={styles.modalBackdrop}
                    onClick={handleCloseModal}
                >
                    <div
                        className={styles.modal}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="irt-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={styles.modalHeader}>
                            <h2
                                id="irt-modal-title"
                                className={styles.modalTitle}
                            >
                                Hiệu Chỉnh Tham Số IRT (3PL)
                            </h2>
                            <button
                                type="button"
                                className={styles.modalCloseBtn}
                                onClick={handleCloseModal}
                                disabled={isSaving}
                                aria-label="Đóng hộp thoại"
                            >
                                <CloseIcon />
                            </button>
                        </div>
                        <p className={styles.modalDesc}>
                            Câu hỏi: <strong>{selectedQuestion.title}</strong>
                        </p>

                        <div className={styles.formGroup}>
                            <label
                                htmlFor="irt-param-a"
                                className={styles.formLabel}
                            >
                                Độ phân biệt (a): Slope của đường cong [0.1 –
                                4.0]
                            </label>
                            <input
                                id="irt-param-a"
                                type="number"
                                step="0.05"
                                min="0.1"
                                max="4.0"
                                className={styles.input}
                                value={editA}
                                onChange={(e) =>
                                    setEditA(
                                        parseNumericInput(e.target.value, 0)
                                    )
                                }
                            />
                        </div>

                        <div className={styles.formGroup}>
                            <label
                                htmlFor="irt-param-b"
                                className={styles.formLabel}
                            >
                                Độ khó (b): Vị trí trung tâm trên thang theta
                                [-4.0 – 4.0]
                            </label>
                            <input
                                id="irt-param-b"
                                type="number"
                                step="0.05"
                                min="-4.0"
                                max="4.0"
                                className={styles.input}
                                value={editB}
                                onChange={(e) =>
                                    setEditB(
                                        parseNumericInput(e.target.value, 0)
                                    )
                                }
                            />
                        </div>

                        <div className={styles.formGroup}>
                            <label
                                htmlFor="irt-param-c"
                                className={styles.formLabel}
                            >
                                Đoán mò (c): Giới hạn dưới xác suất đoán mò [0.0
                                – 0.5]
                            </label>
                            <input
                                id="irt-param-c"
                                type="number"
                                step="0.01"
                                min="0.0"
                                max="0.5"
                                className={styles.input}
                                value={editC}
                                onChange={(e) =>
                                    setEditC(
                                        parseNumericInput(e.target.value, 0)
                                    )
                                }
                            />
                        </div>

                        <div className={styles.formGroup}>
                            <label className={styles.checkboxLabel}>
                                <input
                                    type="checkbox"
                                    className={styles.checkboxInput}
                                    checked={editEligible}
                                    onChange={(e) =>
                                        setEditEligible(e.target.checked)
                                    }
                                />
                                <span className={styles.checkboxText}>
                                    Đủ điều kiện đưa vào thuật toán chọn lọc CAT
                                    (is_cat_eligible)
                                </span>
                            </label>
                        </div>

                        <div className={styles.modalActions}>
                            <button
                                type="button"
                                className={`${styles.editBtn} ${styles.modalCancelBtn}`}
                                onClick={handleCloseModal}
                                disabled={isSaving}
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                className={styles.calibrateBtn}
                                onClick={handleSaveEdit}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Đang lưu...' : 'Lưu Thay Đổi'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default CalibrationDashboardPage
