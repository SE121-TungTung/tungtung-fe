import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { createScheduleRun } from '@/lib/ga-schedule'
import { listClasses } from '@/lib/classes'
import {
    useAnalyzeConstraints,
    usePreflightSchedule,
    useTeacherUnavailability,
} from '@/hooks/domain/useGASchedule'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import InfoHint from '@/components/common/tooltip/InfoHint'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { ALGO_SHORT_LABEL } from './scheduleColors'
import type {
    AIAnalyzeResponse,
    GAClassPreference,
    GAClassUnavailability,
    SchedulePreflightResponse,
} from '@/types/ga-schedule.types'
import s from './AutoScheduleWizard.module.css'

type AlgorithmType = 'HYBRID_SEL' | 'HYBRID_SEQ' | 'CP_SAT' | 'GA'
type ConfigStep = 1 | 2 | 3

const STEPS: Array<{ id: ConfigStep; label: string }> = [
    { id: 1, label: 'Phạm vi & Khung giờ' },
    { id: 2, label: 'Ràng buộc & Ưu tiên' },
    { id: 3, label: 'Phương án & Kiểm tra' },
]

const ALGO_OPTIONS: Array<{
    value: AlgorithmType
    title: string
    tag?: string
    desc: string
    hint: string
}> = [
    {
        value: 'HYBRID_SEL',
        title: 'Hybrid Selective (GA + CP-SAT)',
        tag: 'Khuyên dùng',
        desc: 'Kết hợp tìm kiếm nhanh toàn cục với tối ưu sâu chọn lọc để cân bằng tốc độ và chất lượng lịch.',
        hint: 'Phương án nghiên cứu trọng tâm: giải thuật di truyền tạo đa dạng lời giải, sau đó CP-SAT tinh chỉnh chọn lọc trên các nhóm lớp tốt nhất.',
    },
    {
        value: 'HYBRID_SEQ',
        title: 'Hybrid Sequential (GA → CP-SAT)',
        desc: 'Tìm nhanh lịch hợp lệ trước rồi dùng làm điểm khởi đầu để tối ưu chính xác tiếp theo.',
        hint: 'Phù hợp khi dữ liệu có nhiều lớp và ràng buộc chéo, giúp bộ giải chính xác có lời giải ban đầu tốt hơn.',
    },
    {
        value: 'CP_SAT',
        title: 'CP-SAT Chính xác',
        desc: 'Ưu tiên chứng minh nghiệm tối ưu tuyệt đối cho dữ liệu quy mô vừa và nhỏ.',
        hint: 'Giải trực tiếp bằng Google OR-Tools CP-SAT. Cho biết độ sát nghiệm tối ưu nhưng có thể chậm hơn khi số lớp lớn.',
    },
    {
        value: 'GA',
        title: 'Giải thuật Di truyền (GA)',
        desc: 'Sinh lịch rất nhanh, phù hợp khi muốn thử nghiệm nhanh nhiều phương án nháp.',
        hint: 'Tốc độ cao, có cơ chế tự sửa xung đột, thích hợp để chạy đối chứng hoặc khảo sát nhanh.',
    },
]

const PRIORITY_FIELDS: Array<{
    key: 'consec' | 'compact' | 'pref' | 'cap' | 'stab' | 'load'
    label: string
    hint: string
}> = [
    {
        key: 'consec',
        label: 'Hạn chế dạy liên tiếp',
        hint: 'Tránh xếp một giáo viên dạy quá nhiều ca liền kề không có giờ nghỉ (mã kỹ thuật: w_consec).',
    },
    {
        key: 'compact',
        label: 'Gom lịch gọn trong tuần',
        hint: 'Giảm khoảng trống giữa các ca học của cùng giáo viên và cùng lớp trong ngày (mã kỹ thuật: w_compact).',
    },
    {
        key: 'pref',
        label: 'Ưu tiên khung giờ mong muốn',
        hint: 'Tôn trọng buổi học ưa thích (Sáng / Chiều / Tối) của từng lớp và giáo viên (mã kỹ thuật: w_pref).',
    },
    {
        key: 'cap',
        label: 'Khớp sĩ số với phòng học',
        hint: 'Tránh xếp lớp ít học viên vào phòng quá lớn để tiết kiệm tài nguyên (mã kỹ thuật: w_cap).',
    },
    {
        key: 'stab',
        label: 'Giữ ổn định so với lịch cũ',
        hint: 'Hạn chế thay đổi giờ/phòng của các buổi đã tồn tại khi xếp lại lịch (mã kỹ thuật: w_stab).',
    },
    {
        key: 'load',
        label: 'Cân bằng giờ dạy giữa GV',
        hint: 'Phân bổ đều tổng số buổi dạy giữa các giáo viên đủ chuyên môn (mã kỹ thuật: w_load).',
    },
]

function toDateInputValue(value: Date): string {
    const localDate = new Date(
        value.getTime() - value.getTimezoneOffset() * 60_000
    )
    return localDate.toISOString().slice(0, 10)
}

function addDaysIso(baseIso: string, days: number): string {
    const d = new Date(`${baseIso}T00:00:00`)
    d.setDate(d.getDate() + days)
    return toDateInputValue(d)
}

export interface AutoScheduleWizardProps {
    onCancel: () => void
    onSubmitted: (runId: string) => void
}

export default function AutoScheduleWizard({
    onCancel,
    onSubmitted,
}: AutoScheduleWizardProps) {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const reduceMotion = useReducedMotion()

    const [step, setStep] = useState<ConfigStep>(1)
    const [startDate, setStartDate] = useState(() =>
        toDateInputValue(new Date())
    )
    const [endDate, setEndDate] = useState(() => {
        const d = new Date()
        d.setDate(d.getDate() + 13)
        return toDateInputValue(d)
    })
    const [schedulingMode, setSchedulingMode] = useState<
        'fixed_slot' | 'flexible'
    >('fixed_slot')
    const [classScope, setClassScope] = useState<'all' | 'selected'>('all')
    const [selectedClassIds, setSelectedClassIds] = useState<string[]>([])
    const [classSearch, setClassSearch] = useState('')

    // Step 2
    const [aiPrompt, setAiPrompt] = useState('')
    const [aiResult, setAiResult] = useState<AIAnalyzeResponse | null>(null)
    const [classPreferences, setClassPreferences] = useState<
        GAClassPreference[]
    >([])
    const [classUnavailabilities, setClassUnavailabilities] = useState<
        GAClassUnavailability[]
    >([])
    const [weights, setWeights] = useState({
        consec: 10,
        compact: 8,
        pref: 5,
        cap: 3,
        stab: 0,
        load: 0,
    })

    // Step 3 (Hybrid Selective default)
    const [algorithmType, setAlgorithmType] =
        useState<AlgorithmType>('HYBRID_SEL')
    const [timeLimitSeconds, setTimeLimitSeconds] = useState(60)
    const [preflightResult, setPreflightResult] =
        useState<SchedulePreflightResponse | null>(null)

    const analyzeMutation = useAnalyzeConstraints()
    const preflightMutation = usePreflightSchedule()

    const { data: classesData, isLoading: isLoadingClasses } = useQuery({
        queryKey: ['schedule-run-class-options'],
        queryFn: () => listClasses({ limit: 200 }),
    })

    const { data: teacherUnavailData } = useTeacherUnavailability(
        undefined,
        1,
        50
    )

    const schedulableClasses = useMemo(
        () =>
            (classesData?.items ?? []).filter((c) =>
                ['active', 'scheduled', 'open', 'ongoing'].includes(c.status)
            ),
        [classesData?.items]
    )

    const visibleClasses = useMemo(() => {
        const needle = classSearch.trim().toLocaleLowerCase('vi')
        if (!needle) return schedulableClasses
        return schedulableClasses.filter((item) =>
            `${item.name} ${item.course.name} ${item.teacher.name}`
                .toLocaleLowerCase('vi')
                .includes(needle)
        )
    }, [schedulableClasses, classSearch])

    const dateRangeValid = Boolean(startDate && endDate && startDate <= endDate)
    const classScopeValid =
        (classScope === 'all' && schedulableClasses.length > 0) ||
        (classScope === 'selected' && selectedClassIds.length > 0)
    const canProceedStep1 = dateRangeValid && classScopeValid

    const triggerPreflight = () => {
        if (!dateRangeValid || !classScopeValid) return
        preflightMutation.mutate(
            {
                start_date: startDate,
                end_date: endDate,
                class_ids:
                    classScope === 'selected' ? selectedClassIds : undefined,
                scheduling_mode: schedulingMode,
                class_unavailabilities:
                    classUnavailabilities.length > 0
                        ? classUnavailabilities
                        : undefined,
            },
            {
                onSuccess: (data) => setPreflightResult(data),
                onError: () => setPreflightResult(null),
            }
        )
    }

    useEffect(() => {
        if (step === 3 && dateRangeValid && classScopeValid) {
            triggerPreflight()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step])

    const runMutation = useMutation({
        mutationFn: () =>
            createScheduleRun({
                start_date: startDate,
                end_date: endDate,
                algorithm_type: algorithmType,
                scheduling_mode: schedulingMode,
                class_ids:
                    classScope === 'selected' ? selectedClassIds : undefined,
                time_limit_seconds: timeLimitSeconds,
                w_consec: weights.consec,
                w_compact: weights.compact,
                w_pref: weights.pref,
                w_cap: weights.cap,
                w_stab: weights.stab,
                w_load: weights.load,
                class_preferences:
                    classPreferences.length > 0 ? classPreferences : undefined,
                class_unavailabilities:
                    classUnavailabilities.length > 0
                        ? classUnavailabilities
                        : undefined,
            }),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['schedule-runs'] })
            onSubmitted(res.run_id)
        },
        onError: (err: unknown) => {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể khởi chạy xếp lịch tự động.',
                'Lỗi khởi chạy'
            )
        },
    })

    const handleAnalyzeAI = () => {
        if (!aiPrompt.trim()) return
        analyzeMutation.mutate(
            { natural_language_text: aiPrompt.trim() },
            {
                onSuccess: (res) => setAiResult(res),
                onError: (err: unknown) => {
                    alert(
                        err instanceof Error
                            ? err.message
                            : 'Không thể phân tích yêu cầu lúc này.',
                        'Lỗi trợ lý AI'
                    )
                },
            }
        )
    }

    const handleApplyAI = () => {
        if (!aiResult) return
        if (aiResult.class_preferences?.length) {
            setClassPreferences(aiResult.class_preferences)
        }
        if (aiResult.class_unavailabilities?.length) {
            setClassUnavailabilities(aiResult.class_unavailabilities)
        }
        if (aiResult.scheduling_mode) {
            setSchedulingMode(aiResult.scheduling_mode)
        }
        setWeights((prev) => ({
            ...prev,
            stab: aiResult.w_stab ?? prev.stab,
            load: aiResult.w_load ?? prev.load,
            consec: aiResult.penalties_override?.w_consec ?? prev.consec,
            compact: aiResult.penalties_override?.w_compact ?? prev.compact,
            pref: aiResult.penalties_override?.w_pref ?? prev.pref,
            cap: aiResult.penalties_override?.w_cap ?? prev.cap,
        }))
    }

    const preflightBlocked = preflightResult !== null && !preflightResult.valid
    const motionProps = reduceMotion
        ? {}
        : {
              initial: { opacity: 0, y: 8 },
              animate: { opacity: 1, y: 0 },
              exit: { opacity: 0, y: -8 },
              transition: { duration: 0.16 },
          }

    const canSubmit =
        canProceedStep1 && !preflightBlocked && !preflightMutation.isPending

    return (
        <div className={s.pageShell}>
            <header className={s.pageHeader}>
                <div className={s.headerLeft}>
                    <button
                        type="button"
                        className={s.backLink}
                        onClick={onCancel}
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
                        Hàng đợi xếp lịch
                    </button>
                    <h1 className={s.pageTitle}>Tạo lần chạy xếp lịch mới</h1>
                    <p className={s.pageSubtitle}>
                        Hoàn tất 3 bước rồi gửi chạy nền — bạn sẽ được đưa về
                        hàng đợi để theo dõi tiến trình.
                    </p>
                </div>
            </header>

            <div className={s.wizardGrid}>
                {/* Left Glass Pane: 3-Step Wizard */}
                <section className={s.glassPane} aria-label="Cấu hình 3 bước">
                    <nav className={s.stepper} aria-label="Các bước cấu hình">
                        {STEPS.map((st) => {
                            const isActive = step === st.id
                            const isDone = step > st.id
                            const disabled = st.id > 1 && !canProceedStep1
                            return (
                                <button
                                    key={st.id}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => setStep(st.id)}
                                    className={`${s.stepBtn} ${isActive ? s.stepBtnActive : ''} ${isDone ? s.stepBtnDone : ''}`}
                                    aria-current={isActive ? 'step' : undefined}
                                >
                                    <span
                                        className={`${s.stepNum} ${isActive ? s.stepNumActive : ''} ${isDone ? s.stepNumDone : ''}`}
                                    >
                                        {st.id}
                                    </span>
                                    <span className={s.stepLabel}>
                                        {st.label}
                                    </span>
                                </button>
                            )
                        })}
                    </nav>

                    <AnimatePresence mode="wait">
                        {step === 1 && (
                            <motion.div
                                key="step-1"
                                {...motionProps}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 14,
                                }}
                            >
                                <div className={s.insetCard}>
                                    <div className={s.inlineHeading}>
                                        <div>
                                            <h2 className={s.sectionTitle}>
                                                Khoảng thời gian lập lịch
                                            </h2>
                                            <p className={s.sectionDesc}>
                                                Chọn ngày bắt đầu và kết thúc
                                                của đợt xếp lịch.
                                            </p>
                                        </div>
                                        <div className={s.presetRow}>
                                            {[
                                                { label: '1 tuần', days: 6 },
                                                { label: '2 tuần', days: 13 },
                                                { label: '4 tuần', days: 27 },
                                            ].map((p) => (
                                                <button
                                                    key={p.label}
                                                    type="button"
                                                    className={s.chipBtn}
                                                    onClick={() =>
                                                        setEndDate(
                                                            addDaysIso(
                                                                startDate,
                                                                p.days
                                                            )
                                                        )
                                                    }
                                                >
                                                    {p.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className={s.grid2}>
                                        <label className={s.fieldLabel}>
                                            Từ ngày
                                            <input
                                                type="date"
                                                value={startDate}
                                                onChange={(e) =>
                                                    setStartDate(e.target.value)
                                                }
                                                className={s.input}
                                            />
                                        </label>
                                        <label className={s.fieldLabel}>
                                            Đến ngày
                                            <input
                                                type="date"
                                                value={endDate}
                                                min={startDate}
                                                onChange={(e) =>
                                                    setEndDate(e.target.value)
                                                }
                                                className={s.input}
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div className={s.insetCard}>
                                    <div className={s.inlineHeading}>
                                        <div className={s.titleWithHint}>
                                            <h2 className={s.sectionTitle}>
                                                Chế độ khung giờ học
                                            </h2>
                                            <InfoHint
                                                ariaLabel="Giải thích chế độ khung giờ"
                                                text="Ca cố định dùng 6 ca chuẩn 90 phút/ca. Linh hoạt cho phép xếp theo mốc 15 phút để khớp chính xác thời lượng riêng từng khóa."
                                            />
                                        </div>
                                        <div className={s.compactControl}>
                                            <SegmentedControl
                                                mode={cardMode}
                                                variant="glass"
                                                size="sm"
                                                value={schedulingMode}
                                                onChange={(val) =>
                                                    setSchedulingMode(
                                                        val as
                                                            | 'fixed_slot'
                                                            | 'flexible'
                                                    )
                                                }
                                                items={[
                                                    {
                                                        label: 'Ca cố định',
                                                        value: 'fixed_slot',
                                                    },
                                                    {
                                                        label: 'Linh hoạt',
                                                        value: 'flexible',
                                                    },
                                                ]}
                                            />
                                        </div>
                                    </div>
                                    <p className={s.sectionDesc}>
                                        {schedulingMode === 'fixed_slot'
                                            ? 'Đang dùng 6 ca chuẩn 90 phút (Sáng: Ca 1–2, Chiều: Ca 3–4, Tối: Ca 5–6).'
                                            : 'Đang dùng lưới linh hoạt theo bước 15 phút đúng thời lượng từng khóa học.'}
                                    </p>
                                </div>

                                <div className={s.insetCard}>
                                    <div className={s.inlineHeading}>
                                        <div>
                                            <h2 className={s.sectionTitle}>
                                                Phạm vi lớp học
                                            </h2>
                                            <p className={s.sectionDesc}>
                                                Hiện có{' '}
                                                {schedulableClasses.length} lớp
                                                đang sẵn sàng xếp lịch.
                                            </p>
                                        </div>
                                        <div className={s.compactControl}>
                                            <SegmentedControl
                                                mode={cardMode}
                                                variant="glass"
                                                size="sm"
                                                value={classScope}
                                                onChange={(val) =>
                                                    setClassScope(
                                                        val as
                                                            'all' | 'selected'
                                                    )
                                                }
                                                items={[
                                                    {
                                                        label: 'Tất cả lớp',
                                                        value: 'all',
                                                    },
                                                    {
                                                        label: 'Chọn lớp',
                                                        value: 'selected',
                                                    },
                                                ]}
                                            />
                                        </div>
                                    </div>

                                    {classScope === 'selected' && (
                                        <>
                                            <input
                                                type="search"
                                                placeholder="Tìm theo tên lớp, khóa học hoặc giáo viên..."
                                                value={classSearch}
                                                onChange={(e) =>
                                                    setClassSearch(
                                                        e.target.value
                                                    )
                                                }
                                                className={s.input}
                                            />
                                            <div className={s.classList}>
                                                {isLoadingClasses ? (
                                                    <p
                                                        className={
                                                            s.sectionDesc
                                                        }
                                                    >
                                                        Đang tải danh sách
                                                        lớp...
                                                    </p>
                                                ) : (
                                                    visibleClasses.map(
                                                        (cls) => {
                                                            const checked =
                                                                selectedClassIds.includes(
                                                                    cls.id
                                                                )
                                                            return (
                                                                <label
                                                                    key={cls.id}
                                                                    className={
                                                                        s.classRow
                                                                    }
                                                                >
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={
                                                                            checked
                                                                        }
                                                                        onChange={(
                                                                            e
                                                                        ) => {
                                                                            if (
                                                                                e
                                                                                    .target
                                                                                    .checked
                                                                            ) {
                                                                                setSelectedClassIds(
                                                                                    (
                                                                                        prev
                                                                                    ) => [
                                                                                        ...prev,
                                                                                        cls.id,
                                                                                    ]
                                                                                )
                                                                            } else {
                                                                                setSelectedClassIds(
                                                                                    (
                                                                                        prev
                                                                                    ) =>
                                                                                        prev.filter(
                                                                                            (
                                                                                                id
                                                                                            ) =>
                                                                                                id !==
                                                                                                cls.id
                                                                                        )
                                                                                )
                                                                            }
                                                                        }}
                                                                    />
                                                                    <div
                                                                        className={
                                                                            s.classRowInfo
                                                                        }
                                                                    >
                                                                        <strong>
                                                                            {
                                                                                cls.name
                                                                            }
                                                                        </strong>
                                                                        <small>
                                                                            {
                                                                                cls
                                                                                    .teacher
                                                                                    .name
                                                                            }{' '}
                                                                            ·{' '}
                                                                            {
                                                                                cls
                                                                                    .room
                                                                                    .name
                                                                            }
                                                                        </small>
                                                                    </div>
                                                                </label>
                                                            )
                                                        }
                                                    )
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {step === 2 && (
                            <motion.div
                                key="step-2"
                                {...motionProps}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 14,
                                }}
                            >
                                <div className={s.insetCard}>
                                    <div className={s.inlineHeading}>
                                        <div className={s.titleWithHint}>
                                            <h2 className={s.sectionTitle}>
                                                Nhập yêu cầu bằng tiếng Việt
                                                (AI)
                                            </h2>
                                            <InfoHint
                                                ariaLabel="Giải thích trợ lý AI"
                                                text="Gõ mong muốn tự nhiên như lịch ưu tiên buổi sáng, tránh chiều Thứ 4... AI sẽ tự chuyển thành cấu hình xếp lịch cho bạn kiểm tra lại."
                                            />
                                        </div>
                                        <span className={s.metaChip}>
                                            {teacherUnavailData?.meta?.total ??
                                                teacherUnavailData?.data
                                                    ?.length ??
                                                0}{' '}
                                            lịch bận GV đã ghi nhận
                                        </span>
                                    </div>
                                    <textarea
                                        className={s.textarea}
                                        placeholder="Ví dụ: Ưu tiên lớp IELTS 6.5 học buổi sáng, tránh xếp phòng Lab-201 chiều Thứ 4 vì bảo trì, và cân bằng đều giờ dạy giữa các giáo viên..."
                                        value={aiPrompt}
                                        onChange={(e) =>
                                            setAiPrompt(e.target.value)
                                        }
                                    />
                                    <div
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'flex-end',
                                        }}
                                    >
                                        <ButtonGhost
                                            onClick={handleAnalyzeAI}
                                            disabled={
                                                analyzeMutation.isPending ||
                                                !aiPrompt.trim()
                                            }
                                        >
                                            {analyzeMutation.isPending
                                                ? 'Đang phân tích...'
                                                : 'Phân tích yêu cầu'}
                                        </ButtonGhost>
                                    </div>

                                    {aiResult && (
                                        <div className={s.aiResultCard}>
                                            <p className={s.sectionDesc}>
                                                {aiResult.ai_explanation}
                                            </p>
                                            <div className={s.metaChips}>
                                                {aiResult.scheduling_mode && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        Khung giờ:{' '}
                                                        {aiResult.scheduling_mode ===
                                                        'flexible'
                                                            ? 'Linh hoạt'
                                                            : 'Ca cố định'}
                                                    </span>
                                                )}
                                                {aiResult.w_stab != null && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        Giữ lịch cũ: +
                                                        {aiResult.w_stab}
                                                    </span>
                                                )}
                                                {aiResult.w_load != null && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        Cân bằng giờ dạy: +
                                                        {aiResult.w_load}
                                                    </span>
                                                )}
                                                {(aiResult.class_preferences
                                                    ?.length ?? 0) > 0 && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        {
                                                            aiResult
                                                                .class_preferences!
                                                                .length
                                                        }{' '}
                                                        ưu tiên buổi học
                                                    </span>
                                                )}
                                                {(aiResult
                                                    .class_unavailabilities
                                                    ?.length ?? 0) > 0 && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        {
                                                            aiResult
                                                                .class_unavailabilities!
                                                                .length
                                                        }{' '}
                                                        khung giờ cần tránh
                                                    </span>
                                                )}
                                            </div>
                                            {aiResult.warnings &&
                                                aiResult.warnings.length >
                                                    0 && (
                                                    <ul className={s.warnList}>
                                                        {aiResult.warnings.map(
                                                            (w, i) => (
                                                                <li key={i}>
                                                                    {w}
                                                                </li>
                                                            )
                                                        )}
                                                    </ul>
                                                )}
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'flex-end',
                                                }}
                                            >
                                                <ButtonPrimary
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleApplyAI}
                                                >
                                                    Áp dụng gợi ý
                                                </ButtonPrimary>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <details className={s.glassCollapsible}>
                                    <summary>
                                        <span>
                                            Tùy chỉnh mức độ ưu tiên chất lượng
                                            lịch (Nâng cao)
                                        </span>
                                        <InfoHint
                                            ariaLabel="Giải thích trọng số chất lượng"
                                            text="Số càng lớn thì hệ thống càng ưu tiên tiêu chí đó khi chọn lịch. Đặt 0 nếu không quan tâm tiêu chí này."
                                        />
                                    </summary>
                                    <div className={s.glassCollapsibleBody}>
                                        <p className={s.sectionDesc}>
                                            Mặc định đã được cân chỉnh phù hợp
                                            cho trung tâm. Di chuột vào biểu
                                            tượng chữ i cạnh từng mục để xem ý
                                            nghĩa.
                                        </p>
                                        <div className={s.grid3}>
                                            {PRIORITY_FIELDS.map((field) => (
                                                <label
                                                    key={field.key}
                                                    className={s.fieldLabel}
                                                >
                                                    <span
                                                        className={
                                                            s.labelWithHint
                                                        }
                                                    >
                                                        <span>
                                                            {field.label}
                                                        </span>
                                                        <InfoHint
                                                            text={field.hint}
                                                            ariaLabel={`Giải thích ${field.label}`}
                                                        />
                                                    </span>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={50}
                                                        step={0.5}
                                                        value={
                                                            weights[field.key]
                                                        }
                                                        onChange={(e) =>
                                                            setWeights(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    [field.key]:
                                                                        Number(
                                                                            e
                                                                                .target
                                                                                .value
                                                                        ),
                                                                })
                                                            )
                                                        }
                                                        className={s.input}
                                                    />
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                </details>
                            </motion.div>
                        )}

                        {step === 3 && (
                            <motion.div
                                key="step-3"
                                {...motionProps}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 14,
                                }}
                            >
                                <div className={s.insetCard}>
                                    <div className={s.titleWithHint}>
                                        <h2 className={s.sectionTitle}>
                                            Chọn phương án xếp lịch
                                        </h2>
                                        <InfoHint
                                            ariaLabel="Giải thích các phương án xếp lịch"
                                            text="Mặc định khuyên dùng Hybrid Selective để kết hợp tốc độ tìm kiếm và độ tối ưu cao."
                                        />
                                    </div>
                                    <div className={s.algoGrid}>
                                        {ALGO_OPTIONS.map((opt) => {
                                            const selected =
                                                algorithmType === opt.value
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() =>
                                                        setAlgorithmType(
                                                            opt.value
                                                        )
                                                    }
                                                    className={`${s.algoCard} ${selected ? s.algoCardSelected : ''}`}
                                                >
                                                    <div className={s.algoTop}>
                                                        <span
                                                            className={
                                                                s.titleWithHint
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.algoName
                                                                }
                                                            >
                                                                {opt.title}
                                                            </span>
                                                            <InfoHint
                                                                text={opt.hint}
                                                                ariaLabel={`Chi tiết ${opt.title}`}
                                                            />
                                                        </span>
                                                        {opt.tag && (
                                                            <span
                                                                className={
                                                                    s.tag
                                                                }
                                                            >
                                                                {opt.tag}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className={s.algoDesc}>
                                                        {opt.desc}
                                                    </p>
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div className={s.insetCard}>
                                    <div className={s.inlineHeading}>
                                        <div className={s.titleWithHint}>
                                            <h2 className={s.sectionTitle}>
                                                Thời gian tối đa:{' '}
                                                {timeLimitSeconds} giây
                                            </h2>
                                            <InfoHint text="Thời gian càng dài, hệ thống càng có cơ hội tìm ra lịch ít khoảng trống và hợp ý hơn. Thường 30–60 giây đã đủ tốt." />
                                        </div>
                                        <div className={s.presetRow}>
                                            {[30, 60, 120, 300].map((sec) => (
                                                <button
                                                    key={sec}
                                                    type="button"
                                                    className={`${s.chipBtn} ${timeLimitSeconds === sec ? s.chipBtnActive : ''}`}
                                                    onClick={() =>
                                                        setTimeLimitSeconds(sec)
                                                    }
                                                >
                                                    {sec}s
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <input
                                        type="range"
                                        min={10}
                                        max={300}
                                        step={10}
                                        value={timeLimitSeconds}
                                        onChange={(e) =>
                                            setTimeLimitSeconds(
                                                Number(e.target.value)
                                            )
                                        }
                                        className={s.slider}
                                    />
                                </div>

                                <div
                                    className={`${s.insetCard} ${
                                        preflightResult
                                            ? preflightResult.valid
                                                ? s.preflightOk
                                                : s.preflightErr
                                            : ''
                                    }`}
                                >
                                    <div className={s.inlineHeading}>
                                        <div>
                                            <div className={s.titleWithHint}>
                                                <h2 className={s.sectionTitle}>
                                                    Kiểm tra điều kiện trước khi
                                                    xếp lịch
                                                </h2>
                                                <InfoHint
                                                    ariaLabel="Giải thích kiểm tra dữ liệu"
                                                    text="Tự động rà soát xem các lớp có đủ ngày học, phòng học và giáo viên khả dụng để không bị lỗi giữa chừng (kiểm tra ràng buộc HC9)."
                                                />
                                            </div>
                                            <p className={s.sectionDesc}>
                                                {preflightMutation.isPending
                                                    ? 'Đang rà soát dữ liệu lớp, phòng và giáo viên...'
                                                    : preflightResult
                                                      ? preflightResult.valid
                                                          ? 'Dữ liệu đầy đủ và hợp lệ — sẵn sàng gửi chạy nền.'
                                                          : 'Có dữ liệu chưa hợp lệ cần chỉnh trước khi xếp lịch.'
                                                      : 'Nhấn Kiểm tra lại để rà soát dữ liệu đầu vào.'}
                                            </p>
                                        </div>
                                        <ButtonGhost
                                            onClick={triggerPreflight}
                                            disabled={
                                                preflightMutation.isPending
                                            }
                                        >
                                            Kiểm tra lại
                                        </ButtonGhost>
                                    </div>

                                    {preflightResult && (
                                        <>
                                            <div className={s.metaChips}>
                                                <span className={s.metaChip}>
                                                    {
                                                        preflightResult.class_count
                                                    }{' '}
                                                    lớp học
                                                </span>
                                                <span className={s.metaChip}>
                                                    {preflightResult.room_count}{' '}
                                                    phòng học
                                                </span>
                                                <span className={s.metaChip}>
                                                    {
                                                        preflightResult.teacher_count
                                                    }{' '}
                                                    giáo viên
                                                </span>
                                                <span className={s.metaChip}>
                                                    {
                                                        preflightResult.total_sessions
                                                    }{' '}
                                                    buổi cần xếp
                                                </span>
                                            </div>

                                            {preflightResult.hc9_errors.length >
                                                0 && (
                                                <ul className={s.errorList}>
                                                    {preflightResult.hc9_errors.map(
                                                        (err, i) => (
                                                            <li key={i}>
                                                                {err}
                                                            </li>
                                                        )
                                                    )}
                                                </ul>
                                            )}

                                            {preflightResult.warnings.length >
                                                0 && (
                                                <ul className={s.warnList}>
                                                    {preflightResult.warnings.map(
                                                        (w, i) => (
                                                            <li key={i}>{w}</li>
                                                        )
                                                    )}
                                                </ul>
                                            )}

                                            <details className={s.techDetails}>
                                                <summary>
                                                    Xem thông số mô hình kỹ
                                                    thuật
                                                </summary>
                                                <div
                                                    className={s.metaChips}
                                                    style={{ marginTop: 8 }}
                                                >
                                                    {Object.entries(
                                                        preflightResult.model_size ??
                                                            {}
                                                    ).map(([k, v]) => (
                                                        <span
                                                            key={k}
                                                            className={
                                                                s.metaChip
                                                            }
                                                        >
                                                            {k}: {String(v)}
                                                        </span>
                                                    ))}
                                                </div>
                                            </details>
                                        </>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div className={s.wizardFooter}>
                        <ButtonGhost onClick={onCancel}>Hủy</ButtonGhost>
                        <div className={s.footerActions}>
                            {step > 1 && (
                                <ButtonGhost
                                    onClick={() =>
                                        setStep((prev) =>
                                            prev > 1
                                                ? ((prev - 1) as ConfigStep)
                                                : 1
                                        )
                                    }
                                >
                                    Quay lại
                                </ButtonGhost>
                            )}
                            {step < 3 ? (
                                <ButtonPrimary
                                    disabled={step === 1 && !canProceedStep1}
                                    onClick={() =>
                                        setStep((prev) =>
                                            prev < 3
                                                ? ((prev + 1) as ConfigStep)
                                                : 3
                                        )
                                    }
                                >
                                    Tiếp tục
                                </ButtonPrimary>
                            ) : (
                                <ButtonPrimary
                                    disabled={!canSubmit}
                                    loading={runMutation.isPending}
                                    onClick={() => runMutation.mutate()}
                                >
                                    Gửi chạy xếp lịch
                                </ButtonPrimary>
                            )}
                        </div>
                    </div>
                </section>

                {/* Right Sticky Summary Glass Pane */}
                <aside
                    className={`${s.glassPane} ${s.summaryPane}`}
                    aria-label="Tóm tắt cấu hình"
                >
                    <h2 className={s.summaryTitle}>Tóm tắt cấu hình</h2>
                    <div className={s.summaryList}>
                        <div className={s.summaryItem}>
                            <span className={s.summaryKey}>Kỳ lập lịch</span>
                            <span className={s.summaryVal}>
                                {startDate} → {endDate}
                            </span>
                        </div>
                        <div className={s.summaryItem}>
                            <span className={s.summaryKey}>Khung giờ</span>
                            <span className={s.summaryVal}>
                                {schedulingMode === 'fixed_slot'
                                    ? 'Ca cố định (90 phút)'
                                    : 'Linh hoạt (15 phút)'}
                            </span>
                        </div>
                        <div className={s.summaryItem}>
                            <span className={s.summaryKey}>Phạm vi lớp</span>
                            <span className={s.summaryVal}>
                                {classScope === 'all'
                                    ? `Tất cả (${schedulableClasses.length} lớp)`
                                    : `${selectedClassIds.length} lớp đã chọn`}
                            </span>
                        </div>
                        <div className={s.summaryItem}>
                            <span className={s.summaryKey}>Phương án</span>
                            <span className={s.summaryVal}>
                                {ALGO_SHORT_LABEL[algorithmType]}
                            </span>
                        </div>
                        <div className={s.summaryItem}>
                            <span className={s.summaryKey}>
                                Thời gian tối đa
                            </span>
                            <span className={s.summaryVal}>
                                {timeLimitSeconds} giây
                            </span>
                        </div>
                        <div className={s.summaryItem}>
                            <span className={s.summaryKey}>
                                Kiểm tra dữ liệu
                            </span>
                            <span
                                className={`${s.summaryVal} ${
                                    preflightResult
                                        ? preflightResult.valid
                                            ? s.summaryOk
                                            : s.summaryDanger
                                        : ''
                                }`}
                            >
                                {preflightMutation.isPending
                                    ? 'Đang kiểm tra...'
                                    : preflightResult
                                      ? preflightResult.valid
                                          ? 'Hợp lệ'
                                          : 'Chưa hợp lệ'
                                      : 'Kiểm tra ở bước 3'}
                            </span>
                        </div>
                    </div>

                    {step < 3 ? (
                        <ButtonPrimary
                            disabled={!canProceedStep1}
                            onClick={() => setStep(3)}
                        >
                            Đi tới bước Kiểm tra
                        </ButtonPrimary>
                    ) : (
                        <ButtonPrimary
                            disabled={!canSubmit}
                            loading={runMutation.isPending}
                            onClick={() => runMutation.mutate()}
                        >
                            Gửi chạy xếp lịch
                        </ButtonPrimary>
                    )}
                </aside>
            </div>
        </div>
    )
}
