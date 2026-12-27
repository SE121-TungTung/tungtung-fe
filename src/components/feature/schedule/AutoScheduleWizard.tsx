import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { createScheduleRun, getScheduleRunDetail } from '@/lib/ga-schedule'
import { listClasses } from '@/lib/classes'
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
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import TeacherUnavailabilityModal from './TeacherUnavailabilityModal'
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
        hint: 'Tránh xếp một giáo viên dạy quá nhiều ca liền kề không có giờ nghỉ.',
    },
    {
        key: 'compact',
        label: 'Gom lịch gọn trong tuần',
        hint: 'Giảm khoảng trống giữa các ca học của cùng giáo viên và cùng lớp trong ngày.',
    },
    {
        key: 'pref',
        label: 'Ưu tiên khung giờ mong muốn',
        hint: 'Tôn trọng buổi học ưa thích (Sáng / Chiều / Tối) của từng lớp và giáo viên.',
    },
    {
        key: 'cap',
        label: 'Khớp sĩ số với phòng học',
        hint: 'Tránh xếp lớp ít học viên vào phòng quá lớn để tiết kiệm tài nguyên.',
    },
    {
        key: 'stab',
        label: 'Giữ ổn định so với lịch cũ',
        hint: 'Hạn chế thay đổi giờ/phòng của các buổi đã tồn tại khi xếp lại lịch.',
    },
    {
        key: 'load',
        label: 'Cân bằng giờ dạy giữa GV',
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
    onCancel: () => void
    onSubmitted: (runId: string) => void
}

export default function AutoScheduleWizard({
    fromRunId = null,
    onCancel,
    onSubmitted,
}: AutoScheduleWizardProps) {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'
    const reduceMotion = useReducedMotion()
    const prefilledRunIdRef = useRef<string | null>(null)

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

        if (sourceRun.start_date) setStartDate(sourceRun.start_date)
        if (sourceRun.end_date) setEndDate(sourceRun.end_date)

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
            consec: pickFinite(cfg.w_consec, 10),
            compact: pickFinite(cfg.w_compact, 8),
            pref: pickFinite(cfg.w_pref, 5),
            cap: pickFinite(cfg.w_cap, 3),
            stab: pickFinite(cfg.w_stab, 0),
            load: pickFinite(cfg.w_load, 0),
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
                stab: aiResult.w_stab ?? prev.stab,
                load: aiResult.w_load ?? prev.load,
                consec: aiResult.penalties_override?.w_consec ?? prev.consec,
                compact: aiResult.penalties_override?.w_compact ?? prev.compact,
                pref: aiResult.penalties_override?.w_pref ?? prev.pref,
                cap: aiResult.penalties_override?.w_cap ?? prev.cap,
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
                </div>
            </header>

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
                                        Chạy lại từ lần #
                                        {sourceRun.run_id.slice(-6)} — đã điền
                                        sẵn tham số trước đó để bạn kiểm tra
                                        hoặc điều chỉnh.
                                    </span>
                                    {sourceRun.error_message && (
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
        </div>
    )
}
