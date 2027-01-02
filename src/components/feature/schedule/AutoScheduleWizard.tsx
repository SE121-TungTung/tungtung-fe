import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { createScheduleRun, getScheduleRunDetail } from '@/lib/ga-schedule'
import { getClass, listClasses, type Class } from '@/lib/classes'
import { ClassFormModal } from '@/pages/admin/classes/ClassFormModal'
import { useScheduleConfig } from '@/hooks/useScheduleConfig'
import { slotDurationMinutes } from '@/lib/scheduleConfig'
import {
    useAnalyzeConstraints,
    usePreflightSchedule,
    useTeacherUnavailability,
} from '@/hooks/domain/useGASchedule'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import InfoHint from '@/components/common/tooltip/InfoHint'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import DateRangePicker from './DateRangePicker'
import TeacherUnavailabilityModal from './TeacherUnavailabilityModal'
import { ALGO_SHORT_LABEL } from './scheduleColors'
import type {
    AIAnalyzeResponse,
    GAClassPreference,
    GAClassUnavailability,
    PreflightIssue,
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
    scaleNote: string
    desc: string
    hint: string
}> = [
    {
        value: 'CP_SAT',
        title: 'CP-SAT Chính xác',
        scaleNote: 'Thực nghiệm: tối ưu cho ≤ 10 lớp (~1.3s, OPTIMAL)',
        desc: 'Chứng minh nghiệm tối ưu tuyệt đối nhanh nhất ở dữ liệu quy mô nhỏ.',
        hint: 'Kết quả thực nghiệm (6 lớp, seed 42): đạt OPTIMAL trong 1.27s (gap = 0%). Khi mở rộng đến 50 lớp trong 15s có thể không tìm ra nghiệm (UNKNOWN).',
    },
    {
        value: 'HYBRID_SEQ',
        title: 'Hybrid Sequential (GA → CP-SAT)',
        scaleNote: 'Thực nghiệm: tốt nhất cho 11–40 lớp (giảm 20–27% phạt)',
        desc: 'GA tìm nhanh lịch khả thi rồi truyền làm nghiệm khởi đầu cho CP-SAT tinh chỉnh sâu.',
        hint: 'Kết quả thực nghiệm (15 & 30 lớp, seed 42): điểm phạt Z_core thấp nhất — 3.551 (Medium, -26.6% vs GA, -12.0% vs CP-SAT) và 5.400 (Large, -20.4% vs GA, -14.4% vs CP-SAT).',
    },
    {
        value: 'HYBRID_SEL',
        title: 'Hybrid Selective (GA + CP-SAT)',
        scaleNote: 'Thực nghiệm: ổn định nhất cho > 40 lớp (0 vi phạm)',
        desc: 'Kết hợp đa dạng lời giải toàn cục với tinh chỉnh chọn lọc trên từng cụm lớp.',
        hint: 'Kết quả thực nghiệm (50 lớp, seed 42): đạt 0 vi phạm cứng và Z_core tốt nhất (6.630) trong khi CP-SAT thuần trả UNKNOWN do giới hạn thời gian.',
    },
    {
        value: 'GA',
        title: 'Giải thuật Di truyền (GA)',
        scaleNote: 'Thực nghiệm: chạy nháp / đối chứng nhanh (luôn khả thi)',
        desc: 'Sinh lịch rất nhanh, phù hợp thử nghiệm nhiều phương án hoặc đối chứng.',
        hint: 'Có cơ chế tự sửa xung đột, giữ 0 vi phạm cứng cả ở 50 lớp nhưng chất lượng mềm kém hơn kiến trúc lai 20–27% ở quy mô vừa và lớn.',
    },
]

function getEmpiricalRecommendation(classCount: number): {
    algorithm: AlgorithmType
    scaleLabel: string
    reason: string
} {
    if (classCount <= 10) {
        return {
            algorithm: 'CP_SAT',
            scaleLabel: 'quy mô nhỏ (≤ 10 lớp)',
            reason: 'Kết quả thực nghiệm (6 lớp): CP-SAT đạt nghiệm tối ưu tuyệt đối (OPTIMAL) chỉ trong ~1.3 giây, nhanh gấp 11× GA thuần.',
        }
    }
    if (classCount <= 40) {
        return {
            algorithm: 'HYBRID_SEQ',
            scaleLabel: 'quy mô vừa & lớn (11–40 lớp)',
            reason: 'Kết quả thực nghiệm (15–30 lớp): HYBRID_SEQ cho điểm phạt mềm thấp nhất — giảm 20–27% so với GA và 12–14% so với CP-SAT.',
        }
    }
    return {
        algorithm: 'HYBRID_SEL',
        scaleLabel: 'quy mô rất lớn (> 40 lớp)',
        reason: 'Kết quả thực nghiệm (50 lớp): CP-SAT thuần dễ quá giờ (UNKNOWN), trong khi HYBRID_SEL đảm bảo 0 vi phạm cứng và đạt điểm phạt tốt nhất.',
    }
}

const WEIGHT_MIN = 0
const WEIGHT_MAX = 20

const clampWeight = (value: number): number => {
    if (!Number.isFinite(value)) return 0
    return Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, Math.round(value * 2) / 2))
}

const DEFAULT_WEIGHTS = {
    consec: 10,
    compact: 8,
    pref: 5,
    cap: 3,
    stab: 0,
    load: 0,
}

type WeightKey = keyof typeof DEFAULT_WEIGHTS

const WEIGHT_PRESETS: Array<{
    label: string
    values: Record<WeightKey, number>
}> = [
    { label: 'Cân bằng chuẩn', values: { ...DEFAULT_WEIGHTS } },
    {
        label: 'Ưu tiên giáo viên',
        values: { consec: 15, compact: 6, pref: 8, cap: 2, stab: 0, load: 12 },
    },
    {
        label: 'Tối ưu phòng học',
        values: { consec: 6, compact: 10, pref: 3, cap: 16, stab: 0, load: 2 },
    },
    {
        label: 'Giữ ổn định lịch cũ',
        values: { consec: 6, compact: 4, pref: 4, cap: 2, stab: 18, load: 2 },
    },
]

const PRIORITY_FIELDS: Array<{
    key: WeightKey
    label: string
    color: string
    hint: string
}> = [
    {
        key: 'consec',
        label: 'Hạn chế dạy liên tiếp',
        color: '#175676',
        hint: 'Tránh xếp một giáo viên dạy quá nhiều ca liền kề không có giờ nghỉ.',
    },
    {
        key: 'compact',
        label: 'Gom lịch gọn trong tuần',
        color: '#4ba3c3',
        hint: 'Giảm khoảng trống giữa các ca học của cùng giáo viên và cùng lớp trong ngày.',
    },
    {
        key: 'pref',
        label: 'Ưu tiên khung giờ mong muốn',
        color: '#2484b5',
        hint: 'Tôn trọng buổi học ưa thích (Sáng / Chiều / Tối) của từng lớp và giáo viên.',
    },
    {
        key: 'cap',
        label: 'Khớp sĩ số với phòng học',
        color: '#ba324f',
        hint: 'Tránh xếp lớp ít học viên vào phòng quá lớn để tiết kiệm tài nguyên.',
    },
    {
        key: 'stab',
        label: 'Giữ ổn định so với lịch cũ',
        color: '#d62839',
        hint: 'Hạn chế thay đổi giờ/phòng của các buổi đã tồn tại khi xếp lại lịch.',
    },
    {
        key: 'load',
        label: 'Cân bằng giờ dạy giữa GV',
        color: '#0e3448',
        hint: 'Phân bổ đều tổng số buổi dạy giữa các giáo viên đủ chuyên môn.',
    },
]

const PERIOD_LABEL: Record<string, string> = {
    morning: 'Buổi sáng',
    afternoon: 'Buổi chiều',
    evening: 'Buổi tối',
}

const DAY_LABEL: Record<string, string> = {
    monday: 'Thứ 2',
    tuesday: 'Thứ 3',
    wednesday: 'Thứ 4',
    thursday: 'Thứ 5',
    friday: 'Thứ 6',
    saturday: 'Thứ 7',
    sunday: 'Chủ nhật',
}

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
    fromRunId?: string | null
    shiftNext?: boolean
    onCancel: () => void
    onSubmitted: (runId: string) => void
}

export default function AutoScheduleWizard({
    fromRunId = null,
    shiftNext = false,
    onCancel,
    onSubmitted,
}: AutoScheduleWizardProps) {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const reduceMotion = useReducedMotion()
    const prefilledRunIdRef = useRef<string | null>(null)
    const userPickedAlgoRef = useRef<boolean>(false)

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
    const [aiApplied, setAiApplied] = useState(false)
    const [toastMessage, setToastMessage] = useState<string | null>(null)
    const [isUnavailModalOpen, setIsUnavailModalOpen] = useState(false)
    const [classPreferences, setClassPreferences] = useState<
        GAClassPreference[]
    >([])
    const [classUnavailabilities, setClassUnavailabilities] = useState<
        GAClassUnavailability[]
    >([])
    const [constraintSearch, setConstraintSearch] = useState('')
    const [constraintKind, setConstraintKind] = useState<
        'all' | 'pref' | 'avoid'
    >('all')
    const [weights, setWeights] = useState<Record<WeightKey, number>>({
        ...DEFAULT_WEIGHTS,
    })

    // Step 3 (empirical recommendation overrides on step entry when not prefilled)
    const [algorithmType, setAlgorithmType] =
        useState<AlgorithmType>('HYBRID_SEQ')
    const [timeLimitSeconds, setTimeLimitSeconds] = useState(60)
    const [preflightResult, setPreflightResult] =
        useState<SchedulePreflightResponse | null>(null)
    const [editingClass, setEditingClass] = useState<Class | null>(null)
    const [loadingClassId, setLoadingClassId] = useState<string | null>(null)

    const analyzeMutation = useAnalyzeConstraints()
    const preflightMutation = usePreflightSchedule()
    const {
        config: scheduleConfig,
        slots: activeSlots,
        gridStepMinutes,
    } = useScheduleConfig()

    const slotDurations = useMemo(() => {
        const set = new Set<number>()
        for (const sl of activeSlots) {
            const d = slotDurationMinutes(sl)
            if (d > 0) set.add(d)
        }
        return Array.from(set).sort((a, b) => a - b)
    }, [activeSlots])

    const { data: sourceRun, isLoading: isLoadingSourceRun } = useQuery({
        queryKey: ['schedule-run', fromRunId],
        queryFn: () => getScheduleRunDetail(fromRunId!),
        enabled: Boolean(fromRunId),
    })

    useEffect(() => {
        if (!fromRunId || !sourceRun) return
        if (prefilledRunIdRef.current === fromRunId) return
        prefilledRunIdRef.current = fromRunId

        const cfg = (sourceRun.config ?? {}) as Record<string, unknown>

        if (sourceRun.start_date && sourceRun.end_date) {
            if (shiftNext) {
                const spanDays = Math.max(
                    0,
                    differenceInCalendarDays(
                        parseISO(sourceRun.end_date),
                        parseISO(sourceRun.start_date)
                    )
                )
                const nextStart = addDaysIso(sourceRun.end_date, 1)
                const nextEnd = addDaysIso(nextStart, spanDays)
                setStartDate(nextStart)
                setEndDate(nextEnd)
            } else {
                setStartDate(sourceRun.start_date)
                setEndDate(sourceRun.end_date)
            }
        } else {
            if (sourceRun.start_date) setStartDate(sourceRun.start_date)
            if (sourceRun.end_date) setEndDate(sourceRun.end_date)
        }

        const rawMode = cfg.scheduling_mode
        setSchedulingMode(rawMode === 'flexible' ? 'flexible' : 'fixed_slot')

        if (
            Array.isArray(sourceRun.class_ids) &&
            sourceRun.class_ids.length > 0
        ) {
            setClassScope('selected')
            setSelectedClassIds(sourceRun.class_ids.map(String))
        } else {
            setClassScope('all')
            setSelectedClassIds([])
        }

        const pickFinite = (val: unknown, fallback: number): number =>
            typeof val === 'number' && Number.isFinite(val) ? val : fallback

        setWeights({
            consec: clampWeight(pickFinite(cfg.w_consec, 10)),
            compact: clampWeight(pickFinite(cfg.w_compact, 8)),
            pref: clampWeight(pickFinite(cfg.w_pref, 5)),
            cap: clampWeight(pickFinite(cfg.w_cap, 3)),
            stab: clampWeight(pickFinite(cfg.w_stab, 0)),
            load: clampWeight(pickFinite(cfg.w_load, 0)),
        })

        if (Array.isArray(cfg.class_preferences)) {
            setClassPreferences(cfg.class_preferences as GAClassPreference[])
        }
        if (Array.isArray(cfg.class_unavailabilities)) {
            setClassUnavailabilities(
                cfg.class_unavailabilities as GAClassUnavailability[]
            )
        }

        const rawAlgo =
            (typeof sourceRun.algorithm_type === 'string' &&
                sourceRun.algorithm_type) ||
            (typeof cfg.algorithm_type === 'string' && cfg.algorithm_type) ||
            'HYBRID_SEL'
        const normalizedAlgo: AlgorithmType =
            rawAlgo === 'HYBRID_SEL' ||
            rawAlgo === 'HYBRID_SEQ' ||
            rawAlgo === 'CP_SAT' ||
            rawAlgo === 'GA'
                ? rawAlgo
                : rawAlgo === 'HYBRID'
                  ? 'HYBRID_SEQ'
                  : 'HYBRID_SEL'
        setAlgorithmType(normalizedAlgo)
        userPickedAlgoRef.current = true

        const rawLimit = cfg.time_limit_seconds
        if (
            typeof rawLimit === 'number' &&
            Number.isFinite(rawLimit) &&
            rawLimit > 0
        ) {
            setTimeLimitSeconds(
                Math.min(600, Math.max(10, Math.round(rawLimit)))
            )
        }
    }, [fromRunId, sourceRun])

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

    const classNameById = useMemo(
        () => new Map(schedulableClasses.map((c) => [c.id, c.name])),
        [schedulableClasses]
    )

    const appliedConstraintRows = useMemo(() => {
        const rows: Array<{
            key: string
            kind: 'pref' | 'avoid'
            classId: string
            className: string
            day?: string
            startTime?: string | null
            endTime?: string | null
            detail: string
        }> = []
        for (const pref of classPreferences) {
            const clsName =
                classNameById.get(pref.class_id) ??
                `Lớp #${pref.class_id.slice(-6)}`
            const periodTxt =
                PERIOD_LABEL[pref.preferred_time_period] ??
                pref.preferred_time_period
            rows.push({
                key: `pref-${pref.class_id}`,
                kind: 'pref',
                classId: pref.class_id,
                className: clsName,
                detail: periodTxt,
            })
        }
        for (const u of classUnavailabilities) {
            const clsName =
                classNameById.get(u.class_id) ?? `Lớp #${u.class_id.slice(-6)}`
            const dayTxt = DAY_LABEL[u.day.toLowerCase()] ?? u.day
            const slotsTxt =
                u.start_time && u.end_time
                    ? `${u.start_time.slice(0, 5)}–${u.end_time.slice(0, 5)}`
                    : u.slots && u.slots.length > 0
                      ? `Ca ${u.slots.join(', ')}`
                      : 'Cả ngày'
            rows.push({
                key: `unavail-${u.class_id}-${u.day}-${u.start_time ?? ''}-${u.end_time ?? ''}`,
                kind: 'avoid',
                classId: u.class_id,
                className: clsName,
                day: u.day,
                startTime: u.start_time ?? null,
                endTime: u.end_time ?? null,
                detail: `${dayTxt} · ${slotsTxt}`,
            })
        }
        const needle = constraintSearch.trim().toLocaleLowerCase('vi')
        return rows.filter((row) => {
            if (constraintKind !== 'all' && row.kind !== constraintKind) {
                return false
            }
            if (!needle) return true
            return `${row.className} ${row.detail}`
                .toLocaleLowerCase('vi')
                .includes(needle)
        })
    }, [
        classPreferences,
        classUnavailabilities,
        classNameById,
        constraintKind,
        constraintSearch,
    ])

    useEffect(() => {
        if (!toastMessage) return
        const timer = window.setTimeout(() => setToastMessage(null), 4500)
        return () => window.clearTimeout(timer)
    }, [toastMessage])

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

    const scopedClassCount =
        classScope === 'all'
            ? schedulableClasses.length
            : selectedClassIds.length

    const empiricalRec = useMemo(
        () => getEmpiricalRecommendation(scopedClassCount),
        [scopedClassCount]
    )

    const totalWeight = useMemo(
        () =>
            PRIORITY_FIELDS.reduce(
                (sum, f) =>
                    sum +
                    (Number.isFinite(weights[f.key]) ? weights[f.key] : 0),
                0
            ),
        [weights]
    )

    const normalizedIssues = useMemo<PreflightIssue[]>(() => {
        if (!preflightResult) return []
        if (preflightResult.issues && preflightResult.issues.length > 0) {
            return preflightResult.issues
        }
        const findClassByMessage = (msg: string) =>
            schedulableClasses.find((c) => msg.includes(c.name))

        const fallback: PreflightIssue[] = []
        for (const err of preflightResult.hc9_errors) {
            const matched = findClassByMessage(err)
            fallback.push({
                severity: 'error',
                code: err.includes('đã có')
                    ? 'EXISTING_SESSIONS_OVERLAP'
                    : 'GENERAL_ERROR',
                message: err,
                class_id: matched?.id ?? null,
                class_name: matched?.name ?? null,
                action_type: err.includes('đã có')
                    ? 'view_schedule'
                    : matched
                      ? 'edit_class'
                      : null,
            })
        }
        for (const w of preflightResult.warnings) {
            const matched = findClassByMessage(w)
            fallback.push({
                severity: 'warning',
                code: 'GENERAL_WARNING',
                message: w,
                class_id: matched?.id ?? null,
                class_name: matched?.name ?? null,
                action_type: matched ? 'edit_class' : null,
            })
        }
        return fallback
    }, [preflightResult, schedulableClasses])

    const preflightErrors = useMemo(
        () => normalizedIssues.filter((i) => i.severity === 'error'),
        [normalizedIssues]
    )
    const preflightWarnings = useMemo(
        () => normalizedIssues.filter((i) => i.severity === 'warning'),
        [normalizedIssues]
    )

    const handleOpenEditClass = async (classId: string) => {
        setLoadingClassId(classId)
        try {
            const cls = await getClass(classId)
            setEditingClass(cls)
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải thông tin lớp học để chỉnh sửa.',
                'Lỗi tải dữ liệu'
            )
        } finally {
            setLoadingClassId(null)
        }
    }

    const triggerPreflight = (modeOverride?: 'fixed_slot' | 'flexible') => {
        if (!dateRangeValid || !classScopeValid) return
        preflightMutation.mutate(
            {
                start_date: startDate,
                end_date: endDate,
                class_ids:
                    classScope === 'selected' ? selectedClassIds : undefined,
                scheduling_mode: modeOverride ?? schedulingMode,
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
            if (!fromRunId && !userPickedAlgoRef.current) {
                setAlgorithmType(empiricalRec.algorithm)
            }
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
            {
                natural_language_text: aiPrompt.trim(),
                current_class_preferences:
                    classPreferences.length > 0 ? classPreferences : undefined,
                current_class_unavailabilities:
                    classUnavailabilities.length > 0
                        ? classUnavailabilities
                        : undefined,
            },
            {
                onSuccess: (res) => {
                    setAiResult(res)
                    setAiApplied(false)
                },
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
        const appliedParts: string[] = []

        const remPrefs = aiResult.remove_class_preferences ?? []
        const remUnavails = aiResult.remove_class_unavailabilities ?? []

        // 1. Apply removals FIRST so simultaneous add/replace stays consistent
        if (remPrefs.length > 0) {
            const remSet = new Set(remPrefs)
            setClassPreferences((prev) =>
                prev.filter((p) => !remSet.has(p.class_id))
            )
            appliedParts.push(`gỡ ${remPrefs.length} ưu tiên buổi học`)
        }

        const unavailRuleKey = (u: {
            class_id: string
            day: string
            start_time?: string | null
            end_time?: string | null
        }) => {
            const normDay = u.day.toLowerCase()
            if (u.start_time && u.end_time) {
                return `${u.class_id}::${normDay}::time::${u.start_time.slice(0, 5)}-${u.end_time.slice(0, 5)}`
            }
            return `${u.class_id}::${normDay}::slots`
        }

        if (remUnavails.length > 0) {
            setClassUnavailabilities((prev) => {
                const map = new Map<string, GAClassUnavailability>()
                for (const u of prev) {
                    const normDay = u.day.toLowerCase()
                    const key = unavailRuleKey(u)
                    map.set(key, {
                        ...u,
                        day: normDay,
                        slots: u.slots
                            ? Array.from(new Set(u.slots)).sort((a, b) => a - b)
                            : null,
                    })
                }
                for (const r of remUnavails) {
                    const normDay = r.day.toLowerCase()
                    if (r.start_time && r.end_time) {
                        map.delete(unavailRuleKey(r))
                        continue
                    }
                    const key = unavailRuleKey(r)
                    const existing = map.get(key)
                    if (!r.slots || r.slots.length === 0) {
                        // Remove all rules for this class+day (both slot and time-range)
                        for (const k of Array.from(map.keys())) {
                            if (k.startsWith(`${r.class_id}::${normDay}::`)) {
                                map.delete(k)
                            }
                        }
                    } else if (
                        existing &&
                        existing.slots &&
                        existing.slots.length > 0
                    ) {
                        const removeSlots = new Set(r.slots)
                        const remaining = existing.slots.filter(
                            (sl) => !removeSlots.has(sl)
                        )
                        if (remaining.length === 0) {
                            map.delete(key)
                        } else {
                            existing.slots = remaining
                        }
                    } else if (existing) {
                        map.delete(key)
                    }
                }
                return Array.from(map.values())
            })
            appliedParts.push(`gỡ ${remUnavails.length} khung giờ tránh`)
        }

        // 2. Apply additions / updates
        if (aiResult.class_preferences?.length) {
            const remSet = new Set(remPrefs)
            setClassPreferences((prev) => {
                const map = new Map<string, GAClassPreference>()
                for (const p of prev) {
                    if (!remSet.has(p.class_id)) map.set(p.class_id, p)
                }
                for (const p of aiResult.class_preferences ?? []) {
                    map.set(p.class_id, p)
                }
                return Array.from(map.values())
            })
            appliedParts.push(
                `${aiResult.class_preferences.length} ưu tiên buổi học`
            )
        }

        if (aiResult.class_unavailabilities?.length) {
            setClassUnavailabilities((prev) => {
                const map = new Map<string, GAClassUnavailability>()
                for (const u of prev) {
                    const key = unavailRuleKey(u)
                    map.set(key, {
                        ...u,
                        day: u.day.toLowerCase(),
                        slots: u.slots
                            ? Array.from(new Set(u.slots)).sort((a, b) => a - b)
                            : null,
                    })
                }
                for (const u of aiResult.class_unavailabilities ?? []) {
                    const normDay = u.day.toLowerCase()
                    const key = unavailRuleKey(u)
                    const existing = map.get(key)
                    if (
                        !(u.start_time && u.end_time) &&
                        existing &&
                        existing.slots &&
                        existing.slots.length > 0 &&
                        u.slots &&
                        u.slots.length > 0
                    ) {
                        existing.slots = Array.from(
                            new Set([...existing.slots, ...u.slots])
                        ).sort((a, b) => a - b)
                    } else {
                        map.set(key, {
                            ...u,
                            day: normDay,
                            slots: u.slots
                                ? Array.from(new Set(u.slots)).sort(
                                      (a, b) => a - b
                                  )
                                : null,
                        })
                    }
                }
                return Array.from(map.values())
            })
            appliedParts.push(
                `${aiResult.class_unavailabilities.length} khung giờ tránh`
            )
        }

        if (aiResult.scheduling_mode) {
            setSchedulingMode(aiResult.scheduling_mode)
            appliedParts.push(
                aiResult.scheduling_mode === 'flexible'
                    ? 'khung giờ Linh hoạt'
                    : 'khung giờ Ca cố định'
            )
        }

        const hasWeightOverride =
            aiResult.w_stab != null ||
            aiResult.w_load != null ||
            (aiResult.penalties_override &&
                Object.keys(aiResult.penalties_override).length > 0)

        if (hasWeightOverride) {
            setWeights((prev) => ({
                ...prev,
                stab: clampWeight(aiResult.w_stab ?? prev.stab),
                load: clampWeight(aiResult.w_load ?? prev.load),
                consec: clampWeight(
                    aiResult.penalties_override?.w_consec ?? prev.consec
                ),
                compact: clampWeight(
                    aiResult.penalties_override?.w_compact ?? prev.compact
                ),
                pref: clampWeight(
                    aiResult.penalties_override?.w_pref ?? prev.pref
                ),
                cap: clampWeight(
                    aiResult.penalties_override?.w_cap ?? prev.cap
                ),
            }))
            appliedParts.push('trọng số ưu tiên')
        }

        setAiApplied(true)
        setToastMessage(
            appliedParts.length > 0
                ? `Đã áp dụng gợi ý AI: ${appliedParts.join(', ')}.`
                : 'Gợi ý AI không có thêm ràng buộc mới để áp dụng.'
        )
    }

    const handleRemovePreference = (classId: string) => {
        setClassPreferences((prev) =>
            prev.filter((p) => p.class_id !== classId)
        )
        setAiApplied(false)
    }

    const handleRemoveUnavailability = (
        classId: string,
        day: string,
        startTime?: string | null,
        endTime?: string | null
    ) => {
        const normDay = day.toLowerCase()
        setClassUnavailabilities((prev) =>
            prev.filter((u) => {
                if (u.class_id !== classId || u.day.toLowerCase() !== normDay) {
                    return true
                }
                if (startTime && endTime) {
                    return !(
                        u.start_time === startTime && u.end_time === endTime
                    )
                }
                return Boolean(u.start_time && u.end_time)
            })
        )
        setAiApplied(false)
    }

    const handleClearAllConstraints = () => {
        setClassPreferences([])
        setClassUnavailabilities([])
        setAiApplied(false)
        setToastMessage('Đã xóa toàn bộ ràng buộc bổ sung.')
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
            <AdminPageHeader
                title="Tạo lần chạy xếp lịch mới"
                subtitle="Thiết lập phạm vi lớp học, ràng buộc ưu tiên và thuật toán tối ưu thời khóa biểu."
                breadcrumbs={[{ label: 'Tạo lần chạy mới' }]}
            />

            <div className={s.wizardGrid}>
                {/* Left Glass Pane: 3-Step Wizard */}
                <section className={s.glassPane} aria-label="Cấu hình 3 bước">
                    {fromRunId && (
                        <div className={s.retryBanner} role="status">
                            {isLoadingSourceRun ? (
                                <span className={s.retryBannerText}>
                                    Đang tải tham số từ lần chạy trước...
                                </span>
                            ) : sourceRun ? (
                                <>
                                    <span className={s.retryBannerTitle}>
                                        {shiftNext
                                            ? `Tái sử dụng cấu hình từ lần #${sourceRun.run_id.slice(-6)} — đã tự động dịch sang kỳ tiếp theo.`
                                            : `Chạy lại từ lần #${sourceRun.run_id.slice(-6)} — đã điền sẵn tham số trước đó để bạn kiểm tra hoặc điều chỉnh.`}
                                    </span>
                                    {sourceRun.error_message && !shiftNext && (
                                        <span className={s.retryBannerReason}>
                                            Lý do lần trước không thành công:{' '}
                                            {sourceRun.error_message}
                                        </span>
                                    )}
                                </>
                            ) : null}
                        </div>
                    )}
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
                                                Nhấn chọn trực tiếp ngày bắt đầu
                                                và kết thúc trên cùng một lịch.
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
                                    <DateRangePicker
                                        startDate={startDate}
                                        endDate={endDate}
                                        onChange={({
                                            startDate: nextStart,
                                            endDate: nextEnd,
                                        }) => {
                                            setStartDate(nextStart)
                                            setEndDate(nextEnd)
                                        }}
                                    />
                                </div>

                                <div className={s.insetCard}>
                                    <div className={s.inlineHeading}>
                                        <div className={s.titleWithHint}>
                                            <h2 className={s.sectionTitle}>
                                                Chế độ khung giờ học
                                            </h2>
                                            <InfoHint
                                                ariaLabel="Giải thích chế độ khung giờ"
                                                text={`Ca cố định dùng ${activeSlots.length} ca mẫu (${slotDurations.join('/')} phút, mở cửa ${scheduleConfig.open_time}–${scheduleConfig.close_time}). Linh hoạt xếp theo bước lưới ${gridStepMinutes} phút để khớp đúng thời lượng từng lớp/khóa.`}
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
                                            ? `Đang dùng ${activeSlots.length} ca mẫu (${slotDurations.join('/')} phút), khung giờ ${scheduleConfig.open_time}–${scheduleConfig.close_time}.`
                                            : `Đang dùng lưới linh hoạt theo bước ${gridStepMinutes} phút, khớp thời lượng riêng từng lớp/khóa học.`}
                                    </p>
                                    {(() => {
                                        if (schedulingMode !== 'fixed_slot')
                                            return null
                                        const scoped =
                                            classScope === 'all'
                                                ? schedulableClasses
                                                : schedulableClasses.filter(
                                                      (c) =>
                                                          selectedClassIds.includes(
                                                              c.id
                                                          )
                                                  )
                                        const mismatched = scoped.filter(
                                            (c) => {
                                                const eff =
                                                    c.effectiveSessionDurationMinutes ??
                                                    c.sessionDurationMinutes ??
                                                    c.courseSessionDurationMinutes ??
                                                    90
                                                return !slotDurations.includes(
                                                    eff
                                                )
                                            }
                                        )
                                        if (mismatched.length === 0) return null
                                        const uniqueDurs = Array.from(
                                            new Set(
                                                mismatched.map(
                                                    (c) =>
                                                        c.effectiveSessionDurationMinutes ??
                                                        c.sessionDurationMinutes ??
                                                        c.courseSessionDurationMinutes ??
                                                        90
                                                )
                                            )
                                        ).sort((a, b) => a - b)
                                        return (
                                            <div
                                                style={{
                                                    marginTop: 10,
                                                    padding: '10px 12px',
                                                    borderRadius: 12,
                                                    border: '1px solid rgba(186, 50, 79, 0.28)',
                                                    background:
                                                        'rgba(186, 50, 79, 0.08)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent:
                                                        'space-between',
                                                    gap: 10,
                                                    flexWrap: 'wrap',
                                                    fontSize: 12.5,
                                                    color: 'var(--color-text-primary)',
                                                }}
                                            >
                                                <span>
                                                    Có {mismatched.length} lớp
                                                    có thời lượng (
                                                    {uniqueDurs.join(', ')}{' '}
                                                    phút) chưa khớp ca mẫu hiện
                                                    tại (
                                                    {slotDurations.join(', ')}{' '}
                                                    phút).
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setSchedulingMode(
                                                            'flexible'
                                                        )
                                                    }
                                                    style={{
                                                        padding: '5px 12px',
                                                        borderRadius: 999,
                                                        border: '1px solid var(--color-brand-primary)',
                                                        background:
                                                            'var(--glass-subcard-bg)',
                                                        color: 'var(--color-brand-primary)',
                                                        fontWeight: 600,
                                                        fontSize: 12,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    Chuyển sang Linh hoạt
                                                </button>
                                            </div>
                                        )
                                    })()}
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
                                                onChange={(val) => {
                                                    const next = val as
                                                        'all' | 'selected'
                                                    setClassScope(next)
                                                    if (
                                                        next === 'selected' &&
                                                        selectedClassIds.length ===
                                                            0 &&
                                                        !fromRunId
                                                    ) {
                                                        setSelectedClassIds(
                                                            schedulableClasses.map(
                                                                (c) => c.id
                                                            )
                                                        )
                                                    }
                                                }}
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
                                            <div className={s.classToolbar}>
                                                <span
                                                    className={s.classCountText}
                                                >
                                                    Đã chọn{' '}
                                                    <strong>
                                                        {
                                                            selectedClassIds.length
                                                        }
                                                    </strong>{' '}
                                                    /{' '}
                                                    {schedulableClasses.length}{' '}
                                                    lớp
                                                </span>
                                                <div
                                                    className={
                                                        s.classBulkActions
                                                    }
                                                >
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.inlineActionBtn
                                                        }
                                                        disabled={
                                                            visibleClasses.length ===
                                                            0
                                                        }
                                                        onClick={() => {
                                                            const visibleIds =
                                                                visibleClasses.map(
                                                                    (c) => c.id
                                                                )
                                                            setSelectedClassIds(
                                                                (prev) =>
                                                                    Array.from(
                                                                        new Set(
                                                                            [
                                                                                ...prev,
                                                                                ...visibleIds,
                                                                            ]
                                                                        )
                                                                    )
                                                            )
                                                        }}
                                                    >
                                                        {classSearch.trim()
                                                            ? 'Chọn tất cả đang lọc'
                                                            : 'Chọn tất cả'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={
                                                            s.inlineActionBtn
                                                        }
                                                        disabled={
                                                            selectedClassIds.length ===
                                                            0
                                                        }
                                                        onClick={() =>
                                                            setSelectedClassIds(
                                                                []
                                                            )
                                                        }
                                                    >
                                                        Bỏ chọn tất cả
                                                    </button>
                                                </div>
                                            </div>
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
                                        <button
                                            type="button"
                                            className={s.metaChipBtn}
                                            onClick={() =>
                                                setIsUnavailModalOpen(true)
                                            }
                                        >
                                            <svg
                                                width="13"
                                                height="13"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden="true"
                                            >
                                                <rect
                                                    x="3"
                                                    y="4"
                                                    width="18"
                                                    height="18"
                                                    rx="2"
                                                />
                                                <line
                                                    x1="16"
                                                    y1="2"
                                                    x2="16"
                                                    y2="6"
                                                />
                                                <line
                                                    x1="8"
                                                    y1="2"
                                                    x2="8"
                                                    y2="6"
                                                />
                                                <line
                                                    x1="3"
                                                    y1="10"
                                                    x2="21"
                                                    y2="10"
                                                />
                                            </svg>
                                            <span>
                                                {teacherUnavailData?.meta
                                                    ?.total ??
                                                    teacherUnavailData?.data
                                                        ?.length ??
                                                    0}{' '}
                                                lịch bận GV đã ghi nhận
                                            </span>
                                            <span className={s.metaChipLink}>
                                                Xem
                                            </span>
                                        </button>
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
                                                {(aiResult
                                                    .remove_class_preferences
                                                    ?.length ?? 0) > 0 && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        Gỡ{' '}
                                                        {
                                                            aiResult
                                                                .remove_class_preferences!
                                                                .length
                                                        }{' '}
                                                        ưu tiên buổi học
                                                    </span>
                                                )}
                                                {(aiResult
                                                    .remove_class_unavailabilities
                                                    ?.length ?? 0) > 0 && (
                                                    <span
                                                        className={s.metaChip}
                                                    >
                                                        Gỡ{' '}
                                                        {
                                                            aiResult
                                                                .remove_class_unavailabilities!
                                                                .length
                                                        }{' '}
                                                        khung giờ tránh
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
                                            <div className={s.aiApplyRow}>
                                                {aiApplied && (
                                                    <span
                                                        className={
                                                            s.appliedBadge
                                                        }
                                                    >
                                                        Đã đồng bộ vào cấu hình
                                                    </span>
                                                )}
                                                <ButtonPrimary
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleApplyAI}
                                                >
                                                    {aiApplied
                                                        ? 'Đã áp dụng gợi ý ✓'
                                                        : 'Áp dụng gợi ý'}
                                                </ButtonPrimary>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {(classPreferences.length > 0 ||
                                    classUnavailabilities.length > 0) && (
                                    <div className={s.insetCard}>
                                        <div className={s.inlineHeading}>
                                            <div className={s.titleWithHint}>
                                                <h3 className={s.sectionTitle}>
                                                    Ràng buộc bổ sung đang áp
                                                    dụng
                                                </h3>
                                                <span className={s.metaChip}>
                                                    {classPreferences.length +
                                                        classUnavailabilities.length}{' '}
                                                    mục
                                                </span>
                                            </div>
                                            <ButtonGhost
                                                onClick={
                                                    handleClearAllConstraints
                                                }
                                            >
                                                Xóa tất cả
                                            </ButtonGhost>
                                        </div>

                                        <div className={s.constraintFilterBar}>
                                            <input
                                                type="search"
                                                className={
                                                    s.constraintSearchInput
                                                }
                                                placeholder="Tìm theo tên lớp hoặc khung giờ..."
                                                value={constraintSearch}
                                                onChange={(e) =>
                                                    setConstraintSearch(
                                                        e.target.value
                                                    )
                                                }
                                            />
                                            <SegmentedControl
                                                mode={cardMode}
                                                variant="glass"
                                                size="xs"
                                                value={constraintKind}
                                                onChange={(val) =>
                                                    setConstraintKind(
                                                        val as
                                                            | 'all'
                                                            | 'pref'
                                                            | 'avoid'
                                                    )
                                                }
                                                items={[
                                                    {
                                                        label: 'Tất cả',
                                                        value: 'all',
                                                    },
                                                    {
                                                        label: `Ưu tiên (${classPreferences.length})`,
                                                        value: 'pref',
                                                    },
                                                    {
                                                        label: `Cần tránh (${classUnavailabilities.length})`,
                                                        value: 'avoid',
                                                    },
                                                ]}
                                            />
                                        </div>

                                        <div className={s.constraintScrollList}>
                                            {appliedConstraintRows.length ===
                                            0 ? (
                                                <p
                                                    className={
                                                        s.constraintEmpty
                                                    }
                                                >
                                                    Không có ràng buộc khớp bộ
                                                    lọc.
                                                </p>
                                            ) : (
                                                appliedConstraintRows.map(
                                                    (row) => (
                                                        <div
                                                            key={row.key}
                                                            className={
                                                                s.constraintRow
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    row.kind ===
                                                                    'pref'
                                                                        ? s.constraintTagPref
                                                                        : s.constraintTagAvoid
                                                                }
                                                            >
                                                                {row.kind ===
                                                                'pref'
                                                                    ? 'Ưu tiên'
                                                                    : 'Tránh'}
                                                            </span>
                                                            <strong
                                                                className={
                                                                    s.constraintClassName
                                                                }
                                                            >
                                                                {row.className}
                                                            </strong>
                                                            <span
                                                                className={
                                                                    s.constraintDetail
                                                                }
                                                            >
                                                                {row.detail}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                className={
                                                                    s.chipRemoveBtn
                                                                }
                                                                aria-label={
                                                                    row.kind ===
                                                                    'pref'
                                                                        ? `Xóa ưu tiên ${row.className}`
                                                                        : `Xóa khung giờ tránh ${row.className}`
                                                                }
                                                                onClick={() =>
                                                                    row.kind ===
                                                                    'pref'
                                                                        ? handleRemovePreference(
                                                                              row.classId
                                                                          )
                                                                        : handleRemoveUnavailability(
                                                                              row.classId,
                                                                              row.day ??
                                                                                  '',
                                                                              row.startTime,
                                                                              row.endTime
                                                                          )
                                                                }
                                                            >
                                                                &times;
                                                            </button>
                                                        </div>
                                                    )
                                                )
                                            )}
                                        </div>
                                    </div>
                                )}

                                <details className={s.glassCollapsible}>
                                    <summary>
                                        <span>
                                            Tùy chỉnh mức độ ưu tiên chất lượng
                                            lịch (Nâng cao)
                                        </span>
                                        <InfoHint
                                            ariaLabel="Giải thích trọng số chất lượng"
                                            text="Mỗi trọng số giới hạn từ 0 đến 20. Tỷ lệ phần trăm cho biết mức ưu tiên tương đối giữa các tiêu chí trong tổng điểm phạt mềm."
                                        />
                                    </summary>
                                    <div className={s.glassCollapsibleBody}>
                                        <div className={s.weightPresetBar}>
                                            <div className={s.presetRow}>
                                                {WEIGHT_PRESETS.map(
                                                    (preset) => (
                                                        <button
                                                            key={preset.label}
                                                            type="button"
                                                            className={
                                                                s.chipBtn
                                                            }
                                                            onClick={() =>
                                                                setWeights({
                                                                    ...preset.values,
                                                                })
                                                            }
                                                        >
                                                            {preset.label}
                                                        </button>
                                                    )
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                className={s.inlineActionBtn}
                                                onClick={() =>
                                                    setWeights({
                                                        ...DEFAULT_WEIGHTS,
                                                    })
                                                }
                                            >
                                                Đặt lại mặc định
                                            </button>
                                        </div>

                                        <div className={s.weightBarWrap}>
                                            <div className={s.weightBarHeader}>
                                                <span>
                                                    Tương quan tỷ trọng giữa các
                                                    tiêu chí
                                                </span>
                                                <strong>
                                                    Tổng:{' '}
                                                    {totalWeight.toFixed(1)}{' '}
                                                    điểm
                                                </strong>
                                            </div>
                                            <div
                                                className={s.weightStackedBar}
                                                role="img"
                                                aria-label="Biểu đồ tương quan trọng số ưu tiên"
                                            >
                                                {totalWeight > 0 &&
                                                    PRIORITY_FIELDS.map(
                                                        (field) => {
                                                            const pct =
                                                                (weights[
                                                                    field.key
                                                                ] /
                                                                    totalWeight) *
                                                                100
                                                            if (pct <= 0)
                                                                return null
                                                            return (
                                                                <span
                                                                    key={
                                                                        field.key
                                                                    }
                                                                    className={
                                                                        s.weightSegment
                                                                    }
                                                                    title={`${field.label}: ${pct.toFixed(0)}%`}
                                                                    style={{
                                                                        width: `${pct}%`,
                                                                        backgroundColor:
                                                                            field.color,
                                                                    }}
                                                                />
                                                            )
                                                        }
                                                    )}
                                            </div>
                                            <div className={s.weightLegend}>
                                                {PRIORITY_FIELDS.map(
                                                    (field) => {
                                                        const pct =
                                                            totalWeight > 0
                                                                ? Math.round(
                                                                      (weights[
                                                                          field
                                                                              .key
                                                                      ] /
                                                                          totalWeight) *
                                                                          100
                                                                  )
                                                                : 0
                                                        return (
                                                            <span
                                                                key={field.key}
                                                                className={
                                                                    s.weightLegendItem
                                                                }
                                                            >
                                                                <span
                                                                    className={
                                                                        s.weightDot
                                                                    }
                                                                    style={{
                                                                        backgroundColor:
                                                                            field.color,
                                                                    }}
                                                                />
                                                                {field.label} (
                                                                {pct}
                                                                %)
                                                            </span>
                                                        )
                                                    }
                                                )}
                                            </div>
                                        </div>

                                        <div className={s.weightGrid}>
                                            {PRIORITY_FIELDS.map((field) => {
                                                const val = weights[field.key]
                                                const pct =
                                                    totalWeight > 0
                                                        ? Math.round(
                                                              (val /
                                                                  totalWeight) *
                                                                  100
                                                          )
                                                        : 0
                                                return (
                                                    <div
                                                        key={field.key}
                                                        className={s.weightItem}
                                                    >
                                                        <div
                                                            className={
                                                                s.weightItemTop
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.labelWithHint
                                                                }
                                                                style={{
                                                                    fontSize:
                                                                        '12.5px',
                                                                    fontWeight: 500,
                                                                }}
                                                            >
                                                                <span
                                                                    className={
                                                                        s.weightDot
                                                                    }
                                                                    style={{
                                                                        backgroundColor:
                                                                            field.color,
                                                                    }}
                                                                />
                                                                <span>
                                                                    {
                                                                        field.label
                                                                    }
                                                                </span>
                                                                <InfoHint
                                                                    text={
                                                                        field.hint
                                                                    }
                                                                    ariaLabel={`Giải thích ${field.label}`}
                                                                />
                                                            </span>
                                                            <span
                                                                className={
                                                                    s.weightPctBadge
                                                                }
                                                            >
                                                                {pct}%
                                                            </span>
                                                        </div>
                                                        <div
                                                            className={
                                                                s.weightControlRow
                                                            }
                                                        >
                                                            <input
                                                                type="range"
                                                                min={WEIGHT_MIN}
                                                                max={WEIGHT_MAX}
                                                                step={0.5}
                                                                value={val}
                                                                aria-label={
                                                                    field.label
                                                                }
                                                                onChange={(e) =>
                                                                    setWeights(
                                                                        (
                                                                            prev
                                                                        ) => ({
                                                                            ...prev,
                                                                            [field.key]:
                                                                                clampWeight(
                                                                                    Number(
                                                                                        e
                                                                                            .target
                                                                                            .value
                                                                                    )
                                                                                ),
                                                                        })
                                                                    )
                                                                }
                                                                className={
                                                                    s.slider
                                                                }
                                                            />
                                                            <input
                                                                type="number"
                                                                min={WEIGHT_MIN}
                                                                max={WEIGHT_MAX}
                                                                step={0.5}
                                                                value={val}
                                                                aria-label={`${field.label} (giá trị số)`}
                                                                onChange={(e) =>
                                                                    setWeights(
                                                                        (
                                                                            prev
                                                                        ) => ({
                                                                            ...prev,
                                                                            [field.key]:
                                                                                clampWeight(
                                                                                    Number(
                                                                                        e
                                                                                            .target
                                                                                            .value
                                                                                    )
                                                                                ),
                                                                        })
                                                                    )
                                                                }
                                                                onBlur={(e) =>
                                                                    setWeights(
                                                                        (
                                                                            prev
                                                                        ) => ({
                                                                            ...prev,
                                                                            [field.key]:
                                                                                clampWeight(
                                                                                    Number(
                                                                                        e
                                                                                            .target
                                                                                            .value
                                                                                    )
                                                                                ),
                                                                        })
                                                                    )
                                                                }
                                                                className={
                                                                    s.weightNumInput
                                                                }
                                                            />
                                                        </div>
                                                    </div>
                                                )
                                            })}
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
                                            text="Gợi ý thuật toán tự động dựa trên kết quả thực nghiệm benchmark ở 4 quy mô dữ liệu (Small / Medium / Large / Extra-Large)."
                                        />
                                    </div>
                                    <div
                                        className={s.recommendBanner}
                                        role="note"
                                    >
                                        <div className={s.recommendCopy}>
                                            <strong>
                                                Đề xuất cho {scopedClassCount}{' '}
                                                lớp ({empiricalRec.scaleLabel}):{' '}
                                                {
                                                    ALGO_SHORT_LABEL[
                                                        empiricalRec.algorithm
                                                    ]
                                                }
                                            </strong>
                                            <small>{empiricalRec.reason}</small>
                                        </div>
                                        {algorithmType !==
                                            empiricalRec.algorithm && (
                                            <button
                                                type="button"
                                                className={s.inlineActionBtn}
                                                onClick={() => {
                                                    setAlgorithmType(
                                                        empiricalRec.algorithm
                                                    )
                                                    userPickedAlgoRef.current = false
                                                }}
                                            >
                                                Áp dụng đề xuất
                                            </button>
                                        )}
                                    </div>
                                    <div className={s.algoGrid}>
                                        {ALGO_OPTIONS.map((opt) => {
                                            const selected =
                                                algorithmType === opt.value
                                            const isRecommended =
                                                empiricalRec.algorithm ===
                                                opt.value
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => {
                                                        setAlgorithmType(
                                                            opt.value
                                                        )
                                                        userPickedAlgoRef.current = true
                                                    }}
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
                                                        {isRecommended && (
                                                            <span
                                                                className={
                                                                    s.tagRecommended
                                                                }
                                                            >
                                                                Đề xuất cho{' '}
                                                                {
                                                                    scopedClassCount
                                                                }{' '}
                                                                lớp
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className={s.algoDesc}>
                                                        {opt.desc}
                                                    </p>
                                                    <p
                                                        className={
                                                            s.algoScaleNote
                                                        }
                                                    >
                                                        {opt.scaleNote}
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
                                                    text="Tự động rà soát xem các lớp có đủ ngày học, phòng học và giáo viên khả dụng để không bị lỗi giữa chừng."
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
                                            onClick={() => triggerPreflight()}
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

                                            {preflightErrors.length > 0 && (
                                                <div className={s.issueList}>
                                                    {preflightErrors.map(
                                                        (issue, i) => (
                                                            <div
                                                                key={`err-${issue.code}-${i}`}
                                                                className={`${s.issueRow} ${s.issueRowError}`}
                                                            >
                                                                <span
                                                                    className={`${s.issueText} ${s.issueTextError}`}
                                                                >
                                                                    {
                                                                        issue.message
                                                                    }
                                                                </span>
                                                                <div
                                                                    className={
                                                                        s.issueActions
                                                                    }
                                                                >
                                                                    {issue.action_type ===
                                                                        'edit_class' &&
                                                                        issue.class_id && (
                                                                            <>
                                                                                <button
                                                                                    type="button"
                                                                                    className={
                                                                                        s.issueLinkBtn
                                                                                    }
                                                                                    disabled={
                                                                                        loadingClassId ===
                                                                                        issue.class_id
                                                                                    }
                                                                                    onClick={() =>
                                                                                        handleOpenEditClass(
                                                                                            issue.class_id!
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    {loadingClassId ===
                                                                                    issue.class_id
                                                                                        ? 'Đang mở...'
                                                                                        : 'Sửa lớp'}
                                                                                </button>
                                                                                <a
                                                                                    href="/admin/classes"
                                                                                    target="_blank"
                                                                                    rel="noopener noreferrer"
                                                                                    className={
                                                                                        s.issueLinkBtn
                                                                                    }
                                                                                >
                                                                                    Danh
                                                                                    sách
                                                                                    lớp
                                                                                </a>
                                                                            </>
                                                                        )}
                                                                    {issue.action_type ===
                                                                        'view_schedule' && (
                                                                        <>
                                                                            <button
                                                                                type="button"
                                                                                className={
                                                                                    s.issueLinkBtn
                                                                                }
                                                                                onClick={() =>
                                                                                    setStep(
                                                                                        1
                                                                                    )
                                                                                }
                                                                            >
                                                                                Đổi
                                                                                khoảng
                                                                                ngày
                                                                            </button>
                                                                            <a
                                                                                href="/admin/schedule"
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className={
                                                                                    s.issueLinkBtn
                                                                                }
                                                                            >
                                                                                Xem
                                                                                Thời
                                                                                khóa
                                                                                biểu
                                                                            </a>
                                                                        </>
                                                                    )}
                                                                    {issue.action_type ===
                                                                        'switch_flexible' && (
                                                                        <>
                                                                            <button
                                                                                type="button"
                                                                                className={
                                                                                    s.issueLinkBtn
                                                                                }
                                                                                onClick={() => {
                                                                                    setSchedulingMode(
                                                                                        'flexible'
                                                                                    )
                                                                                    triggerPreflight(
                                                                                        'flexible'
                                                                                    )
                                                                                }}
                                                                            >
                                                                                Chuyển
                                                                                sang
                                                                                Linh
                                                                                hoạt
                                                                            </button>
                                                                            {issue.class_id && (
                                                                                <button
                                                                                    type="button"
                                                                                    className={
                                                                                        s.issueLinkBtn
                                                                                    }
                                                                                    disabled={
                                                                                        loadingClassId ===
                                                                                        issue.class_id
                                                                                    }
                                                                                    onClick={() =>
                                                                                        handleOpenEditClass(
                                                                                            issue.class_id!
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Sửa
                                                                                    lớp
                                                                                </button>
                                                                            )}
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            )}

                                            {preflightWarnings.length > 0 && (
                                                <div className={s.issueList}>
                                                    {preflightWarnings.map(
                                                        (issue, i) => (
                                                            <div
                                                                key={`warn-${issue.code}-${i}`}
                                                                className={`${s.issueRow} ${s.issueRowWarn}`}
                                                            >
                                                                <span
                                                                    className={
                                                                        s.issueText
                                                                    }
                                                                >
                                                                    {
                                                                        issue.message
                                                                    }
                                                                </span>
                                                                <div
                                                                    className={
                                                                        s.issueActions
                                                                    }
                                                                >
                                                                    {issue.action_type ===
                                                                        'edit_class' &&
                                                                        issue.class_id && (
                                                                            <button
                                                                                type="button"
                                                                                className={
                                                                                    s.issueLinkBtn
                                                                                }
                                                                                disabled={
                                                                                    loadingClassId ===
                                                                                    issue.class_id
                                                                                }
                                                                                onClick={() =>
                                                                                    handleOpenEditClass(
                                                                                        issue.class_id!
                                                                                    )
                                                                                }
                                                                            >
                                                                                {loadingClassId ===
                                                                                issue.class_id
                                                                                    ? 'Đang mở...'
                                                                                    : 'Sửa lớp'}
                                                                            </button>
                                                                        )}
                                                                    {issue.action_type ===
                                                                        'schedule_config' && (
                                                                        <a
                                                                            href="/admin/schedule/config"
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className={
                                                                                s.issueLinkBtn
                                                                            }
                                                                        >
                                                                            Cấu
                                                                            hình
                                                                            khung
                                                                            giờ
                                                                        </a>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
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
                                    ? `Ca cố định (${slotDurations.join('/')} phút)`
                                    : `Linh hoạt (${gridStepMinutes} phút)`}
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
                            <span className={s.summaryKey}>
                                Ràng buộc bổ sung
                            </span>
                            <span className={s.summaryVal}>
                                {classPreferences.length === 0 &&
                                classUnavailabilities.length === 0
                                    ? 'Mặc định'
                                    : [
                                          classPreferences.length > 0
                                              ? `${classPreferences.length} ưu tiên`
                                              : null,
                                          classUnavailabilities.length > 0
                                              ? `${classUnavailabilities.length} giờ tránh`
                                              : null,
                                      ]
                                          .filter(Boolean)
                                          .join(' · ')}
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

            {toastMessage && (
                <div className={s.toast} role="status" aria-live="polite">
                    <span className={s.toastIcon} aria-hidden="true">
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <circle cx="12" cy="12" r="10" />
                            <path d="m9 12 2 2 4-4" />
                        </svg>
                    </span>
                    <span className={s.toastText}>{toastMessage}</span>
                    <button
                        type="button"
                        className={s.toastClose}
                        onClick={() => setToastMessage(null)}
                        aria-label="Đóng thông báo"
                    >
                        &times;
                    </button>
                </div>
            )}

            <TeacherUnavailabilityModal
                isOpen={isUnavailModalOpen}
                onClose={() => setIsUnavailModalOpen(false)}
            />

            <ClassFormModal
                isOpen={Boolean(editingClass)}
                editing={editingClass}
                onClose={() => setEditingClass(null)}
                onSaved={() => {
                    setEditingClass(null)
                    queryClient.invalidateQueries({
                        queryKey: ['schedule-run-class-options'],
                    })
                    setToastMessage(
                        'Đã cập nhật thông tin lớp học — đang kiểm tra lại điều kiện...'
                    )
                    triggerPreflight()
                }}
            />
        </div>
    )
}
