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
import { useUIStore } from '@/stores/ui.store'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { TableActionButton } from '@/components/common/button/TableActionButton'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import {
    CheckCircleIcon,
    XCircleIcon,
    HeadphonesIcon,
    InfoIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import Pagination from '@/components/common/menu/Pagination'
import { CatQuestionEditorModal } from './components/CatQuestionEditorModal'
import { CatQuestionImportModal } from './components/CatQuestionImportModal'
import styles from './CalibrationDashboardPage.module.css'

const PAGE_SIZE = 15

interface ThWithHelpProps {
    label: string
    tooltip: string
    alignRight?: boolean
}

const ThWithHelp: React.FC<ThWithHelpProps> = ({
    label,
    tooltip,
    alignRight = false,
}) => (
    <span className={styles.thWithHelp}>
        <span>{label}</span>
        <span className={styles.thHelpWrap}>
            <button
                type="button"
                className={styles.thHelpTrigger}
                title={tooltip}
                aria-label={tooltip}
            >
                ?
            </button>
            <span
                role="tooltip"
                className={`${styles.thTooltip} ${
                    alignRight ? styles.thTooltipAlignRight : ''
                }`}
            >
                {tooltip}
            </span>
        </span>
    </span>
)

export const CalibrationDashboardPage: React.FC = () => {
    const { alert, confirm } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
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

    // Modals & Help guide
    const [editorOpen, setEditorOpen] = useState<boolean>(false)
    const [editingQuestion, setEditingQuestion] = useState<QuestionIRT | null>(
        null
    )
    const [importOpen, setImportOpen] = useState<boolean>(false)
    const [showIrtGuide, setShowIrtGuide] = useState<boolean>(false)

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
                <AdminPageHeader
                    title="Ngân Hàng Câu Hỏi CAT & IRT Calibration"
                    subtitle="Quản lý, tìm kiếm, nhập từ file (AI / JSON / CSV), gắn audio Cloudinary và hiệu chỉnh tham số 3PL-IRT."
                    actions={
                        <>
                            <ButtonGlow
                                type="button"
                                variant="glass"
                                size="sm"
                                glow={false}
                                mode={cardMode}
                                onClick={() => setShowIrtGuide((prev) => !prev)}
                                aria-expanded={showIrtGuide}
                                aria-controls="cat-irt-guide-panel"
                            >
                                Hướng dẫn CAT &amp; IRT 3PL
                            </ButtonGlow>
                            <ButtonGlow
                                type="button"
                                variant="glass"
                                size="sm"
                                glow={false}
                                mode={cardMode}
                                onClick={() => setImportOpen(true)}
                            >
                                Nhập từ file (AI / JSON / CSV)
                            </ButtonGlow>
                            <ButtonGlow
                                type="button"
                                variant="glass"
                                size="sm"
                                glow={false}
                                mode={cardMode}
                                onClick={handleTriggerBatchCalibration}
                                disabled={isCalibrating}
                            >
                                {isCalibrating
                                    ? 'Đang hiệu chuẩn...'
                                    : 'Hiệu chuẩn EM Batch'}
                            </ButtonGlow>
                            <ButtonPrimary
                                type="button"
                                size="sm"
                                onClick={handleOpenCreate}
                            >
                                Thêm câu hỏi CAT
                            </ButtonPrimary>
                        </>
                    }
                />

                {/* Collapsible CAT & 3PL-IRT Guide Panel */}
                <section
                    className={styles.guideCard}
                    aria-label="Hướng dẫn nhanh CAT và IRT 3PL"
                >
                    <button
                        type="button"
                        className={styles.guideToggleBar}
                        onClick={() => setShowIrtGuide((prev) => !prev)}
                        aria-expanded={showIrtGuide}
                        aria-controls="cat-irt-guide-panel"
                    >
                        <span className={styles.guideToggleLeft}>
                            <InfoIcon
                                size={16}
                                className={styles.guideToggleIcon}
                            />
                            <span className={styles.guideToggleText}>
                                <strong>
                                    Chưa quen với mô hình CAT &amp; IRT 3PL?
                                </strong>{' '}
                                Xem chú thích nhanh tham số a, b, c và quy trình
                                hiệu chuẩn
                            </span>
                        </span>
                        <span className={styles.guideToggleAction}>
                            {showIrtGuide ? 'Thu gọn' : 'Mở rộng'}
                        </span>
                    </button>

                    {showIrtGuide && (
                        <div
                            id="cat-irt-guide-panel"
                            className={styles.guideBody}
                        >
                            <div className={styles.guideIntro}>
                                <p className={styles.guideIntroText}>
                                    Trong khảo thí thích ứng trên máy tính
                                    (CAT), hệ thống chọn câu hỏi tiếp theo sao
                                    cho lượng thông tin Fisher I(θ) là lớn nhất
                                    tại mức năng lực ước lượng θ hiện tại của
                                    học viên. Xác suất làm đúng một câu hỏi theo
                                    mô hình 3PL-IRT được tính theo công thức:
                                </p>
                                <code className={styles.guideFormulaPill}>
                                    P(θ) = c + (1 − c) / (1 + e^(−1.702 · a · (θ
                                    − b)))
                                </code>
                            </div>

                            <div className={styles.guideGrid}>
                                <div className={styles.guideSubcard}>
                                    <div className={styles.guideSubcardHeader}>
                                        <span
                                            className={styles.guideParamSymbol}
                                        >
                                            a
                                        </span>
                                        <span
                                            className={styles.guideParamRange}
                                        >
                                            0.1 – 4.0 | Chuẩn 0.8 – 2.5
                                        </span>
                                    </div>
                                    <h3 className={styles.guideSubcardTitle}>
                                        Độ phân biệt (Discrimination)
                                    </h3>
                                    <p className={styles.guideSubcardText}>
                                        Đo khả năng phân tách học viên mạnh và
                                        yếu quanh mức độ khó b. Giá trị a &lt;
                                        0.8 phân loại kém; a &gt; 1.5 phân loại
                                        rất tốt.
                                    </p>
                                </div>

                                <div className={styles.guideSubcard}>
                                    <div className={styles.guideSubcardHeader}>
                                        <span
                                            className={styles.guideParamSymbol}
                                        >
                                            b
                                        </span>
                                        <span
                                            className={styles.guideParamRange}
                                        >
                                            −4.0 đến +4.0
                                        </span>
                                    </div>
                                    <h3 className={styles.guideSubcardTitle}>
                                        Độ khó (Difficulty)
                                    </h3>
                                    <p className={styles.guideSubcardText}>
                                        Cùng thang đo năng lực θ. Quy đổi IELTS
                                        Band tham khảo: b &lt; −1.5 ≈ Band 4.0 –
                                        4.5; b ≈ 0.0 ≈ Band 6.0 – 6.5; b &gt;
                                        +1.5 ≈ Band 8.0+.
                                    </p>
                                </div>

                                <div className={styles.guideSubcard}>
                                    <div className={styles.guideSubcardHeader}>
                                        <span
                                            className={styles.guideParamSymbol}
                                        >
                                            c
                                        </span>
                                        <span
                                            className={styles.guideParamRange}
                                        >
                                            0.0 – 0.5
                                        </span>
                                    </div>
                                    <h3 className={styles.guideSubcardTitle}>
                                        Xác suất đoán mò (Guessing)
                                    </h3>
                                    <p className={styles.guideSubcardText}>
                                        Cơ hội trả lời đúng ngẫu nhiên. Trắc
                                        nghiệm 4 lựa chọn ≈ 0.25; True/False/Not
                                        Given ≈ 0.33; Điền từ / Trả lời ngắn =
                                        0.00.
                                    </p>
                                </div>
                            </div>

                            <div className={styles.guideWorkflowRow}>
                                <div className={styles.guideNoteItem}>
                                    <strong>Quy trình hiệu chuẩn:</strong> Câu
                                    mới tạo ở trạng thái <em>Ước lượng thô</em>{' '}
                                    (tham số khởi tạo ban đầu). Chuyển sang{' '}
                                    <em>Đã hiệu chuẩn</em> sau khi chạy{' '}
                                    <strong>Hiệu Chuẩn EM Batch</strong> (tối
                                    thiểu 30 lượt làm bài/câu) hoặc cập nhật thủ
                                    công.
                                </div>
                                <div className={styles.guideNoteItem}>
                                    <strong>CAT Pool (Eligible):</strong> Chỉ
                                    các câu hỏi đồng thời ở trạng thái{' '}
                                    <em>Eligible</em> và <em>Đã hiệu chuẩn</em>{' '}
                                    mới được thuật toán CAT chọn khi học viên
                                    làm bài thi thích ứng. Danh sách này chỉ
                                    hiển thị 4 kỹ năng chấm tự động (Reading,
                                    Listening, Grammar, Vocabulary).
                                </div>
                            </div>
                        </div>
                    )}
                </section>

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
                        className={styles.chartCard}
                        aria-label="Phân bố độ khó b"
                    >
                        <div className={styles.chartHeader}>
                            <h2 className={styles.chartTitle}>
                                Phân Bố Độ Khó Ngân Hàng Câu Hỏi CAT (b ∈ [-2.5,
                                +2.5])
                            </h2>
                            <p className={styles.chartSubtitle}>
                                Ngân hàng câu hỏi lý tưởng nên phân bố đều từ
                                rất dễ (b &lt; -1.5) đến rất khó (b &gt; +1.5)
                                để đo chính xác mọi mức IELTS Band.
                            </p>
                        </div>
                        <div className={styles.chartContainer}>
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
                <Card
                    variant="glass"
                    mode={cardMode}
                    className={styles.filterCard}
                    aria-label="Bộ lọc câu hỏi"
                >
                    <div className={styles.filterGrid}>
                        <div className={styles.filterSearchSpan}>
                            <InputField
                                id="irt-search-input"
                                label="Tìm kiếm"
                                placeholder="Tìm theo tiêu đề hoặc nội dung câu hỏi..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                mode={cardMode}
                                fullWidth
                            />
                        </div>

                        <SelectField
                            id="irt-skill-filter"
                            label="Kỹ năng"
                            placeholder=""
                            mode={cardMode}
                            value={skillFilter}
                            onChange={(e) => {
                                setSkillFilter(e.target.value)
                                setPage(1)
                            }}
                            options={[
                                { label: 'Tất cả kỹ năng', value: '' },
                                { label: 'Reading', value: 'reading' },
                                { label: 'Listening', value: 'listening' },
                                { label: 'Grammar', value: 'grammar' },
                                { label: 'Vocabulary', value: 'vocabulary' },
                            ]}
                        />

                        <SelectField
                            id="irt-type-filter"
                            label="Dạng câu hỏi"
                            placeholder=""
                            mode={cardMode}
                            value={typeFilter}
                            onChange={(e) => {
                                setTypeFilter(e.target.value)
                                setPage(1)
                            }}
                            options={[
                                { label: 'Tất cả dạng', value: '' },
                                ...Object.entries(CAT_QUESTION_TYPE_LABELS).map(
                                    ([value, label]) => ({ label, value })
                                ),
                            ]}
                        />

                        <SelectField
                            id="irt-b-filter"
                            label="Khoảng độ khó b"
                            placeholder=""
                            mode={cardMode}
                            value={bPreset}
                            onChange={(e) => {
                                setBPreset(e.target.value)
                                setPage(1)
                            }}
                            options={DIFFICULTY_PRESETS.map((p) => ({
                                label: p.label,
                                value: p.value,
                            }))}
                        />

                        <SelectField
                            id="irt-audio-filter"
                            label="Audio"
                            placeholder=""
                            mode={cardMode}
                            value={audioFilter}
                            onChange={(e) => {
                                setAudioFilter(e.target.value)
                                setPage(1)
                            }}
                            options={[
                                { label: 'Tất cả', value: '' },
                                { label: 'Có audio', value: 'true' },
                                { label: 'Chưa có audio', value: 'false' },
                            ]}
                        />

                        <SelectField
                            id="irt-status-filter"
                            label="Hiệu chuẩn"
                            placeholder=""
                            mode={cardMode}
                            value={calibratedFilter}
                            onChange={(e) => {
                                setCalibratedFilter(e.target.value)
                                setPage(1)
                            }}
                            options={[
                                { label: 'Tất cả', value: '' },
                                { label: 'Đã hiệu chuẩn', value: 'true' },
                                { label: 'Chưa hiệu chuẩn', value: 'false' },
                            ]}
                        />

                        <SelectField
                            id="irt-eligible-filter"
                            label="CAT Pool"
                            placeholder=""
                            mode={cardMode}
                            value={eligibleFilter}
                            onChange={(e) => {
                                setEligibleFilter(e.target.value)
                                setPage(1)
                            }}
                            options={[
                                { label: 'Tất cả', value: '' },
                                { label: 'Eligible', value: 'true' },
                                { label: 'Disabled', value: 'false' },
                            ]}
                        />

                        <SelectField
                            id="irt-sort-select"
                            label="Sắp xếp"
                            placeholder=""
                            mode={cardMode}
                            value={sortKey}
                            onChange={(e) => {
                                setSortKey(e.target.value)
                                setPage(1)
                            }}
                            options={[
                                { label: 'Mới nhất', value: 'newest' },
                                { label: 'Độ khó b tăng dần', value: 'b_asc' },
                                { label: 'Độ khó b giảm dần', value: 'b_desc' },
                                {
                                    label: 'Độ phân biệt a giảm',
                                    value: 'a_desc',
                                },
                                {
                                    label: 'Lượt dùng giảm',
                                    value: 'usage_desc',
                                },
                                { label: 'Tiêu đề A–Z', value: 'title_asc' },
                            ]}
                        />

                        {hasActiveFilters && (
                            <div className={styles.filterResetWrap}>
                                <ButtonGhost
                                    type="button"
                                    mode={cardMode}
                                    onClick={handleResetFilters}
                                >
                                    Đặt lại lọc
                                </ButtonGhost>
                            </div>
                        )}
                    </div>
                </Card>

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
                                            <th>
                                                <ThWithHelp
                                                    label="a"
                                                    tooltip="Độ phân biệt (0.1–4.0, chuẩn 0.8–2.5). Càng cao câu hỏi càng phân loại rõ học viên mạnh/yếu."
                                                />
                                            </th>
                                            <th>
                                                <ThWithHelp
                                                    label="b"
                                                    tooltip="Độ khó (−4.0 đến +4.0). Âm là dễ (≈ Band 4.0–5.5), 0 là TB (≈ 6.0–6.5), dương là khó (≈ 7.5–9.0)."
                                                />
                                            </th>
                                            <th>
                                                <ThWithHelp
                                                    label="c"
                                                    tooltip="Xác suất đoán mò (0.0–0.5). MCQ 4 chọn ≈ 0.25, TFNG/YNNG ≈ 0.33, Điền từ = 0.00."
                                                />
                                            </th>
                                            <th>
                                                <ThWithHelp
                                                    label="Trạng Thái"
                                                    tooltip="Đã hiệu chuẩn: tham số đã cập nhật từ dữ liệu làm bài thực tế hoặc duyệt thủ công. Ước lượng thô: tham số khởi tạo."
                                                    alignRight
                                                />
                                            </th>
                                            <th>
                                                <ThWithHelp
                                                    label="CAT Pool"
                                                    tooltip="Chỉ các câu ở trạng thái Eligible và Đã hiệu chuẩn mới được đưa vào bài thi thích ứng CAT."
                                                    alignRight
                                                />
                                            </th>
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
                                                        className={
                                                            styles.skillCellStack
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                styles.skillBadge
                                                            }
                                                        >
                                                            {q.skill_area}
                                                        </span>
                                                        <span
                                                            className={
                                                                styles.typeSubLabel
                                                            }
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
                                                            className={
                                                                styles.audioPresent
                                                            }
                                                        >
                                                            <HeadphonesIcon
                                                                size={14}
                                                            />
                                                            MP3
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={
                                                                styles.audioAbsent
                                                            }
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
                                                    <TableActionButton
                                                        icon="edit"
                                                        label="Hiệu chỉnh"
                                                        onClick={() =>
                                                            handleOpenEdit(q)
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {totalItems > 0 && (
                                <div className={styles.tableFooter}>
                                    <span className={styles.paginationSummary}>
                                        Hiển thị{' '}
                                        {rangeStart.toLocaleString('vi-VN')}–
                                        {rangeEnd.toLocaleString('vi-VN')} trong{' '}
                                        {totalItems.toLocaleString('vi-VN')} câu
                                        hỏi
                                    </span>
                                    <Pagination
                                        currentPage={page - 1}
                                        totalPages={totalPages}
                                        onPageChange={(pageIndex) =>
                                            setPage(pageIndex + 1)
                                        }
                                    />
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
