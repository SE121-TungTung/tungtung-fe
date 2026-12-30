import React, { useCallback, useEffect, useState } from 'react'
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import {
    CAT_QUESTION_TYPE_LABELS,
    DIFFICULTY_PRESETS,
    getDifficultyPresetBounds,
    parseSortOption,
} from '@/utils/catBank'
import type { CalibrationStats, QuestionIRT } from '@/types/adaptive-quiz'
import { useDialog } from '@/hooks/useDialog'
import {
    CheckCircleIcon,
    XCircleIcon,
    LoaderIcon,
    SparklesIcon,
    HeadphonesIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import { CatQuestionEditorModal } from './components/CatQuestionEditorModal'
import { CatQuestionImportModal } from './components/CatQuestionImportModal'
import styles from './CalibrationDashboardPage.module.css'

const PAGE_SIZE = 15

export const CalibrationDashboardPage: React.FC = () => {
    const { alert, confirm } = useDialog()
    const [stats, setStats] = useState<CalibrationStats | null>(null)
    const [questions, setQuestions] = useState<QuestionIRT[]>([])
    const [totalItems, setTotalItems] = useState<number>(0)
    const [totalPages, setTotalPages] = useState<number>(1)
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isCalibrating, setIsCalibrating] = useState<boolean>(false)

    // Filters & sorting
    const [skillFilter, setSkillFilter] = useState<string>('')
    const [typeFilter, setTypeFilter] = useState<string>('')
    const [bPreset, setBPreset] = useState<string>('')
    const [calibratedFilter, setCalibratedFilter] = useState<string>('')
    const [eligibleFilter, setEligibleFilter] = useState<string>('')
    const [audioFilter, setAudioFilter] = useState<string>('')
    const [sortKey, setSortKey] = useState<string>('newest')
    const [searchInput, setSearchInput] = useState<string>('')
    const [searchQuery, setSearchQuery] = useState<string>('')
    const [page, setPage] = useState<number>(1)

    // Modals
    const [editorOpen, setEditorOpen] = useState<boolean>(false)
    const [editingQuestion, setEditingQuestion] = useState<QuestionIRT | null>(
        null
    )
    const [importOpen, setImportOpen] = useState<boolean>(false)

    // Debounce search input 300ms
    useEffect(() => {
        const timer = window.setTimeout(() => {
            setSearchQuery(searchInput)
            setPage(1)
        }, 300)
        return () => window.clearTimeout(timer)
    }, [searchInput])

    const hasActiveFilters = Boolean(
        skillFilter ||
        typeFilter ||
        bPreset ||
        calibratedFilter ||
        eligibleFilter ||
        audioFilter ||
        searchQuery.trim()
    )

    const loadData = useCallback(async () => {
        setIsLoading(true)
        try {
            const { bMin, bMax } = getDifficultyPresetBounds(bPreset)
            const { sortBy, sortDir } = parseSortOption(sortKey)

            const [statsRes, questionsRes] = await Promise.all([
                adaptiveQuizApi.getCalibrationStats().catch(() => null),
                adaptiveQuizApi.listQuestions({
                    skillArea: skillFilter || undefined,
                    questionType: typeFilter || undefined,
                    calibrated: calibratedFilter
                        ? calibratedFilter === 'true'
                        : undefined,
                    isCatEligible: eligibleFilter
                        ? eligibleFilter === 'true'
                        : undefined,
                    hasAudio: audioFilter ? audioFilter === 'true' : undefined,
                    bMin,
                    bMax,
                    search: searchQuery || undefined,
                    sortBy,
                    sortDir,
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
    }, [
        skillFilter,
        typeFilter,
        bPreset,
        calibratedFilter,
        eligibleFilter,
        audioFilter,
        sortKey,
        searchQuery,
        page,
    ])

    useEffect(() => {
        loadData()
    }, [loadData])

    const handleResetFilters = () => {
        setSkillFilter('')
        setTypeFilter('')
        setBPreset('')
        setCalibratedFilter('')
        setEligibleFilter('')
        setAudioFilter('')
        setSortKey('newest')
        setSearchInput('')
        setSearchQuery('')
        setPage(1)
    }

    const handleTriggerBatchCalibration = async () => {
        const confirmed = await confirm({
            title: 'Chạy hiệu chuẩn IRT',
            message:
                'Hệ thống sẽ chạy thuật toán hiệu chỉnh lại toàn bộ câu hỏi có tối thiểu 30 lượt làm bài. Bạn có muốn tiếp tục?',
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

    const handleOpenCreate = () => {
        setEditingQuestion(null)
        setEditorOpen(true)
    }

    const handleOpenEdit = (q: QuestionIRT) => {
        setEditingQuestion(q)
        setEditorOpen(true)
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
                            Ngân Hàng Câu Hỏi CAT &amp; IRT Calibration
                        </h1>
                        <p className={styles.subtitle}>
                            Quản lý, tìm kiếm, nhập từ file (AI / JSON / CSV),
                            gắn audio Cloudinary và hiệu chỉnh tham số 3PL-IRT.
                        </p>
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            gap: '0.6rem',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                        }}
                    >
                        <button
                            type="button"
                            className={styles.editBtn}
                            onClick={() => setImportOpen(true)}
                            style={{
                                padding: '0.6rem 1rem',
                                fontWeight: 600,
                            }}
                        >
                            Nhập từ file (AI / JSON / CSV)
                        </button>
                        <button
                            type="button"
                            className={styles.calibrateBtn}
                            onClick={handleOpenCreate}
                        >
                            + Thêm câu hỏi CAT
                        </button>
                        <button
                            type="button"
                            className={styles.editBtn}
                            onClick={handleTriggerBatchCalibration}
                            disabled={isCalibrating}
                            style={{
                                padding: '0.6rem 0.9rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            {isCalibrating ? (
                                <>
                                    <LoaderIcon size={15} />
                                    Đang hiệu chuẩn...
                                </>
                            ) : (
                                <>
                                    <SparklesIcon size={15} />
                                    Hiệu Chuẩn EM Batch
                                </>
                            )}
                        </button>
                    </div>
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
                                    {stats.grammar
                                        ? ` · Grammar: ${stats.grammar.calibrated}/${stats.grammar.total}`
                                        : ''}
                                    {stats.vocabulary
                                        ? ` · Vocab: ${stats.vocabulary.calibrated}/${stats.vocabulary.total}`
                                        : ''}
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

                {/* Difficulty Distribution Histogram */}
                {stats?.difficulty_bins && stats.difficulty_bins.length > 0 && (
                    <section
                        className={styles.filterCard}
                        style={{ display: 'block' }}
                        aria-label="Phân bố độ khó b"
                    >
                        <div
                            style={{
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                marginBottom: '0.75rem',
                                color: 'var(--color-text-primary, #0f172a)',
                            }}
                        >
                            Phân Bố Độ Khó Ngân Hàng Câu Hỏi CAT (b ∈ [-2.5,
                            +2.5])
                        </div>
                        <div style={{ width: '100%', height: 200 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={stats.difficulty_bins}>
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="range_label"
                                        tick={{ fontSize: 12 }}
                                    />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip
                                        formatter={(value) => [
                                            `${value} câu`,
                                            'Số lượng',
                                        ]}
                                    />
                                    <Bar
                                        dataKey="count"
                                        fill="var(--color-brand-primary, #175676)"
                                        radius={[6, 6, 0, 0]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                )}

                {/* Rich Search / Filter / Sort Bar */}
                <section
                    className={styles.filterCard}
                    aria-label="Bộ lọc câu hỏi"
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '0.75rem',
                        alignItems: 'end',
                    }}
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
                            <option value="grammar">Grammar</option>
                            <option value="vocabulary">Vocabulary</option>
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-type-filter"
                            className={styles.filterLabel}
                        >
                            Dạng câu hỏi
                        </label>
                        <select
                            id="irt-type-filter"
                            className={styles.select}
                            value={typeFilter}
                            onChange={(e) => {
                                setTypeFilter(e.target.value)
                                setPage(1)
                            }}
                        >
                            <option value="">Tất cả dạng</option>
                            {Object.entries(CAT_QUESTION_TYPE_LABELS).map(
                                ([val, lbl]) => (
                                    <option key={val} value={val}>
                                        {lbl}
                                    </option>
                                )
                            )}
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-b-filter"
                            className={styles.filterLabel}
                        >
                            Khoảng độ khó b
                        </label>
                        <select
                            id="irt-b-filter"
                            className={styles.select}
                            value={bPreset}
                            onChange={(e) => {
                                setBPreset(e.target.value)
                                setPage(1)
                            }}
                        >
                            {DIFFICULTY_PRESETS.map((p) => (
                                <option key={p.value || 'all'} value={p.value}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-audio-filter"
                            className={styles.filterLabel}
                        >
                            Audio
                        </label>
                        <select
                            id="irt-audio-filter"
                            className={styles.select}
                            value={audioFilter}
                            onChange={(e) => {
                                setAudioFilter(e.target.value)
                                setPage(1)
                            }}
                        >
                            <option value="">Tất cả</option>
                            <option value="true">Có audio</option>
                            <option value="false">Chưa có audio</option>
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-status-filter"
                            className={styles.filterLabel}
                        >
                            Hiệu chuẩn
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
                            <option value="">Tất cả</option>
                            <option value="true">Đã hiệu chuẩn</option>
                            <option value="false">Chưa hiệu chuẩn</option>
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-eligible-filter"
                            className={styles.filterLabel}
                        >
                            CAT Pool
                        </label>
                        <select
                            id="irt-eligible-filter"
                            className={styles.select}
                            value={eligibleFilter}
                            onChange={(e) => {
                                setEligibleFilter(e.target.value)
                                setPage(1)
                            }}
                        >
                            <option value="">Tất cả</option>
                            <option value="true">Eligible</option>
                            <option value="false">Disabled</option>
                        </select>
                    </div>

                    <div className={styles.filterGroup}>
                        <label
                            htmlFor="irt-sort-select"
                            className={styles.filterLabel}
                        >
                            Sắp xếp
                        </label>
                        <select
                            id="irt-sort-select"
                            className={styles.select}
                            value={sortKey}
                            onChange={(e) => {
                                setSortKey(e.target.value)
                                setPage(1)
                            }}
                        >
                            <option value="newest">Mới nhất</option>
                            <option value="b_asc">Độ khó b tăng dần</option>
                            <option value="b_desc">Độ khó b giảm dần</option>
                            <option value="a_desc">Độ phân biệt a giảm</option>
                            <option value="usage_desc">Lượt dùng giảm</option>
                            <option value="title_asc">Tiêu đề A–Z</option>
                        </select>
                    </div>

                    <div
                        className={styles.filterSearchGroup}
                        style={{ gridColumn: 'span 2' }}
                    >
                        <label
                            htmlFor="irt-search-input"
                            className={styles.filterLabel}
                        >
                            Tìm kiếm câu hỏi
                        </label>
                        <input
                            id="irt-search-input"
                            type="text"
                            placeholder="Tìm theo tiêu đề hoặc nội dung câu hỏi..."
                            className={styles.input}
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                        />
                    </div>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            className={styles.editBtn}
                            onClick={handleResetFilters}
                            style={{ height: 40 }}
                        >
                            Đặt lại lọc
                        </button>
                    )}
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
                                            <th>Kỹ Năng / Dạng</th>
                                            <th>Audio</th>
                                            <th>a</th>
                                            <th>b</th>
                                            <th>c</th>
                                            <th>Trạng Thái</th>
                                            <th>CAT Pool</th>
                                            <th>Lượt</th>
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
                                                    <div
                                                        style={{
                                                            display: 'flex',
                                                            flexDirection:
                                                                'column',
                                                            gap: 2,
                                                        }}
                                                    >
                                                        <span
                                                            className={
                                                                styles.skillBadge
                                                            }
                                                        >
                                                            {q.skill_area}
                                                        </span>
                                                        <span
                                                            style={{
                                                                fontSize:
                                                                    '0.72rem',
                                                                color: '#64748b',
                                                            }}
                                                        >
                                                            {CAT_QUESTION_TYPE_LABELS[
                                                                q.question_type
                                                            ] ||
                                                                q.question_type}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td>
                                                    {q.audio_url ? (
                                                        <span
                                                            title={q.audio_url}
                                                            style={{
                                                                display:
                                                                    'inline-flex',
                                                                alignItems:
                                                                    'center',
                                                                gap: 4,
                                                                fontSize:
                                                                    '0.75rem',
                                                                color: '#15803d',
                                                                fontWeight: 600,
                                                            }}
                                                        >
                                                            <HeadphonesIcon
                                                                size={14}
                                                            />
                                                            MP3
                                                        </span>
                                                    ) : (
                                                        <span
                                                            style={{
                                                                fontSize:
                                                                    '0.75rem',
                                                                color: '#94a3b8',
                                                            }}
                                                        >
                                                            —
                                                        </span>
                                                    )}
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

            {editorOpen && (
                <CatQuestionEditorModal
                    key={editingQuestion?.id ?? 'create'}
                    question={editingQuestion}
                    isOpen={editorOpen}
                    onClose={() => setEditorOpen(false)}
                    onSaved={loadData}
                />
            )}

            <CatQuestionImportModal
                isOpen={importOpen}
                onClose={() => setImportOpen(false)}
                onImported={loadData}
            />
        </div>
    )
}

export default CalibrationDashboardPage
