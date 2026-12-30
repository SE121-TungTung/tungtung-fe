import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Skeleton from '@/components/effect/Skeleton'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import {
    completeDailyStep,
    completeRoadmapUnit,
    getMyRoadmap,
    updateRoadmapGoal,
    type StudentRoadmapData,
} from '@/lib/roadmap'
import {
    formatEventTimeVi,
    formatSixSignalsCards,
    groupUnitsByStage,
} from '@/utils/roadmapHelpers'
import s from './RoadmapPage.module.css'

const SKILL_LABELS: Record<string, string> = {
    reading: 'Reading',
    listening: 'Listening',
    writing: 'Writing',
    speaking: 'Speaking',
    grammar: 'Grammar',
    vocabulary: 'Vocabulary',
    mixed: 'Tổng hợp 4 kỹ năng',
}

const TargetSvg = () => (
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
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
    </svg>
)

const CheckSvg = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <polyline points="20 6 9 17 4 12" />
    </svg>
)

const LockSvg = () => (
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
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
)

export default function RoadmapPage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const [showGoalEditor, setShowGoalEditor] = useState(false)
    const [targetBandInput, setTargetBandInput] = useState('6.5')
    const [examDateInput, setExamDateInput] = useState('')
    const [dailyMinutesInput, setDailyMinutesInput] = useState('45')
    const [expandedStage, setExpandedStage] = useState<number>(1)
    const [actionError, setActionError] = useState('')

    const {
        data: roadmap,
        isLoading,
        isError,
    } = useQuery<StudentRoadmapData>({
        queryKey: ['student-roadmap-db'],
        queryFn: getMyRoadmap,
    })

    const stepMutation = useMutation({
        mutationFn: completeDailyStep,
        onSuccess: (updated) => {
            queryClient.setQueryData(['student-roadmap-db'], updated)
            setActionError('')
        },
        onError: (err) =>
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể cập nhật bước học.'
            ),
    })

    const unitMutation = useMutation({
        mutationFn: completeRoadmapUnit,
        onSuccess: (updated) => {
            queryClient.setQueryData(['student-roadmap-db'], updated)
            setExpandedStage(updated.current_stage)
            setActionError('')
        },
        onError: (err) =>
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể cập nhật bài học.'
            ),
    })

    const goalMutation = useMutation({
        mutationFn: updateRoadmapGoal,
        onSuccess: (updated) => {
            queryClient.setQueryData(['student-roadmap-db'], updated)
            setShowGoalEditor(false)
            setActionError('')
        },
        onError: (err) =>
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu mục tiêu học tập.'
            ),
    })

    const stages = useMemo(
        () => groupUnitsByStage(roadmap?.units ?? []),
        [roadmap?.units]
    )

    const signalCards = useMemo(
        () => formatSixSignalsCards(roadmap?.signals_snapshot),
        [roadmap?.signals_snapshot]
    )

    const dailySteps = roadmap?.today_session_steps ?? []
    const completedStepsCount = dailySteps.filter((st) => st.completed).length
    const dailyPct =
        dailySteps.length > 0
            ? Math.round((completedStepsCount / dailySteps.length) * 100)
            : 0

    const roadmapPageContext = useMemo(() => {
        if (!roadmap) {
            return {
                page_name: 'Lộ trình học AI',
                entity_type: 'roadmap',
            }
        }
        const pendingTitles = dailySteps
            .filter((st) => !st.completed)
            .slice(0, 3)
            .map((st) => st.title)
        const weakText =
            SKILL_LABELS[roadmap.weakest_skill ?? 'reading'] ??
            roadmap.weakest_skill ??
            'Reading'
        return {
            page_name: 'Lộ trình học AI',
            entity_type: 'roadmap',
            summary: `Giai đoạn ${roadmap.current_stage}, mục tiêu Band ${roadmap.target_band}, kỹ năng yếu nhất: ${weakText}. Hoàn thành ${completedStepsCount}/${dailySteps.length} bước hôm nay (${dailyPct}%).`,
            metrics: {
                'Giai đoạn': String(roadmap.current_stage),
                'Band mục tiêu': String(roadmap.target_band),
                'Phút học/ngày': String(roadmap.daily_study_minutes),
                'Bước hôm nay': `${completedStepsCount}/${dailySteps.length}`,
                'Kỹ năng ưu tiên': weakText,
                ...(roadmap.expected_exam_date
                    ? { 'Ngày thi dự kiến': roadmap.expected_exam_date }
                    : {}),
            },
            ...(pendingTitles.length > 0 ? { highlights: pendingTitles } : {}),
        }
    }, [roadmap, dailySteps, completedStepsCount, dailyPct])
    useRegisterPageContext(roadmapPageContext)

    const openGoalEditor = () => {
        setTargetBandInput(String(roadmap?.target_band ?? 6.5))
        setExamDateInput(roadmap?.expected_exam_date ?? '')
        setDailyMinutesInput(String(roadmap?.daily_study_minutes ?? 45))
        setShowGoalEditor((prev) => !prev)
    }

    const handleSaveGoal = () => {
        const parsedBand = Number(targetBandInput)
        const parsedMinutes = Number(dailyMinutesInput)
        goalMutation.mutate({
            target_band: Number.isNaN(parsedBand) ? undefined : parsedBand,
            expected_exam_date: examDateInput || undefined,
            daily_study_minutes: Number.isNaN(parsedMinutes)
                ? undefined
                : parsedMinutes,
        })
    }

    if (isLoading) {
        return (
            <div className={s.page}>
                <Skeleton height="120px" />
                <Skeleton height="360px" />
            </div>
        )
    }

    if (isError || !roadmap) {
        return (
            <div className={s.page}>
                <div className={s.errorBox} role="alert">
                    Không thể tải lộ trình học tập từ hệ thống. Vui lòng thử tải
                    lại trang.
                </div>
            </div>
        )
    }

    const weakLabel =
        SKILL_LABELS[roadmap.weakest_skill ?? 'reading'] ??
        roadmap.weakest_skill ??
        'Reading'

    return (
        <div className={s.page}>
            <StudentPageHeader
                badge="Lộ trình lưu trữ DB theo trình độ"
                badgeIcon={<TargetSvg />}
                title="Lộ trình"
                gradientTitle="IELTS từng bước"
                description="Tự động đồng bộ ngay khi bạn làm bài thi, đánh giá CAT, ôn Flashcard, sửa lỗi sai hoặc luyện phát âm."
                actions={
                    <div className={s.headerActions}>
                        <span className={s.autoBadge}>
                            <span className={s.dotLive} aria-hidden="true" />
                            Tự động cập nhật theo tiến độ học
                        </span>
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={openGoalEditor}
                        >
                            <TargetSvg />
                            <span>Chỉnh sửa mục tiêu</span>
                        </button>
                    </div>
                }
            />

            {actionError && (
                <div className={s.errorBox} role="alert">
                    {actionError}
                </div>
            )}

            {showGoalEditor && (
                <section
                    className={s.goalEditor}
                    aria-label="Chỉnh sửa mục tiêu"
                >
                    <div className={s.fieldGroup}>
                        <label htmlFor="goal-band" className={s.fieldLabel}>
                            Band mục tiêu (4.0 – 9.0)
                        </label>
                        <input
                            id="goal-band"
                            type="number"
                            min={4}
                            max={9}
                            step={0.5}
                            className={s.fieldInput}
                            value={targetBandInput}
                            onChange={(e) => setTargetBandInput(e.target.value)}
                        />
                    </div>
                    <div className={s.fieldGroup}>
                        <label htmlFor="goal-date" className={s.fieldLabel}>
                            Ngày thi dự kiến
                        </label>
                        <input
                            id="goal-date"
                            type="date"
                            className={s.fieldInput}
                            value={examDateInput}
                            onChange={(e) => setExamDateInput(e.target.value)}
                        />
                    </div>
                    <div className={s.fieldGroup}>
                        <label htmlFor="goal-minutes" className={s.fieldLabel}>
                            Thời lượng học mỗi ngày (phút)
                        </label>
                        <input
                            id="goal-minutes"
                            type="number"
                            min={15}
                            max={240}
                            step={5}
                            className={s.fieldInput}
                            value={dailyMinutesInput}
                            onChange={(e) =>
                                setDailyMinutesInput(e.target.value)
                            }
                        />
                    </div>
                    <button
                        type="button"
                        className={s.primaryBtn}
                        disabled={goalMutation.isPending}
                        onClick={handleSaveGoal}
                    >
                        {goalMutation.isPending
                            ? 'Đang lưu...'
                            : 'Lưu mục tiêu'}
                    </button>
                </section>
            )}

            <section className={s.kpiStrip} aria-label="Tổng quan tiến độ">
                <div className={s.kpiCard}>
                    <span className={s.kpiLabel}>Trình độ hiện tại</span>
                    <span className={s.kpiValue}>
                        Band {roadmap.current_band.toFixed(1)}
                    </span>
                    <span className={s.kpiSub}>
                        Ưu tiên kỹ năng: {weakLabel}
                    </span>
                </div>
                <div className={s.kpiCard}>
                    <span className={s.kpiLabel}>Mục tiêu</span>
                    <span className={s.kpiValue}>
                        Band {roadmap.target_band.toFixed(1)}
                    </span>
                    <span className={s.kpiSub}>
                        {roadmap.daily_study_minutes} phút / ngày
                    </span>
                </div>
                <div className={s.kpiCard}>
                    <span className={s.kpiLabel}>Thời gian dự kiến</span>
                    <span className={s.kpiValue}>
                        {roadmap.estimated_weeks} tuần
                    </span>
                    <span className={s.kpiSub}>
                        Chặng hiện tại: {roadmap.current_stage}
                    </span>
                </div>
                <div className={s.kpiCard}>
                    <span className={s.kpiLabel}>Hoàn thành lộ trình</span>
                    <span className={s.kpiValue}>
                        {roadmap.completion_pct.toFixed(0)}%
                    </span>
                    <span className={s.kpiSub}>
                        {
                            roadmap.units.filter(
                                (u) => u.status === 'completed'
                            ).length
                        }{' '}
                        / {roadmap.units.length} bài học
                    </span>
                </div>
            </section>

            <div className={s.mainGrid}>
                <div className={s.col}>
                    <section className={s.panel} aria-label="Phiên học hôm nay">
                        <div className={s.panelHeader}>
                            <div>
                                <h2 className={s.panelTitle}>
                                    Phiên học hôm nay (4 bước có hướng dẫn)
                                </h2>
                                <p className={s.panelSub}>
                                    Hoàn thành từng bước theo thứ tự tối ưu — tự
                                    tích khi bạn học xong.
                                </p>
                            </div>
                            <span className={s.chipMuted}>
                                {completedStepsCount} / {dailySteps.length} bước
                            </span>
                        </div>
                        <div className={s.progressTrack}>
                            <div
                                className={s.progressFill}
                                style={{ width: `${dailyPct}%` }}
                            />
                        </div>
                        <div className={s.stepList}>
                            {dailySteps.map((step) => (
                                <div
                                    key={step.id}
                                    className={`${s.stepRow} ${step.completed ? s.stepDone : ''}`}
                                >
                                    <span
                                        className={`${s.stepNum} ${step.completed ? s.stepNumDone : ''}`}
                                    >
                                        {step.completed ? (
                                            <CheckSvg />
                                        ) : (
                                            step.step_number
                                        )}
                                    </span>
                                    <div className={s.stepBody}>
                                        <div className={s.stepTitle}>
                                            {step.title}
                                        </div>
                                        <div className={s.stepReason}>
                                            {step.reason_vi}
                                        </div>
                                        <div className={s.stepActions}>
                                            <span className={s.chipMuted}>
                                                {step.duration_minutes} phút
                                            </span>
                                            <button
                                                type="button"
                                                className={s.primaryBtn}
                                                onClick={() =>
                                                    navigate(step.action_url)
                                                }
                                            >
                                                Bắt đầu
                                            </button>
                                            {step.completed ? (
                                                <span className={s.chipDone}>
                                                    Đã hoàn thành
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className={s.secondaryBtn}
                                                    disabled={
                                                        stepMutation.isPending
                                                    }
                                                    onClick={() =>
                                                        stepMutation.mutate(
                                                            step.id
                                                        )
                                                    }
                                                >
                                                    Đánh dấu xong
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section
                        className={s.panel}
                        aria-label="Bản đồ Chặng và Unit"
                    >
                        <div className={s.panelHeader}>
                            <div>
                                <h2 className={s.panelTitle}>
                                    Bản đồ Chặng &amp; Bài học theo trình độ
                                </h2>
                                <p className={s.panelSub}>
                                    Dữ liệu lộ trình được lưu cố định trong hệ
                                    thống và mở khóa dần theo checkpoint CAT.
                                </p>
                            </div>
                        </div>
                        {stages.map((stage) => {
                            const isOpen = expandedStage === stage.stageNumber
                            return (
                                <div
                                    key={stage.stageNumber}
                                    className={s.stageCard}
                                >
                                    <button
                                        type="button"
                                        className={s.stageHeader}
                                        onClick={() =>
                                            setExpandedStage(
                                                isOpen ? -1 : stage.stageNumber
                                            )
                                        }
                                        aria-expanded={isOpen}
                                    >
                                        <span>{stage.stageTitle}</span>
                                        <span
                                            className={
                                                stage.isUnlocked
                                                    ? s.chipMuted
                                                    : s.chipLocked
                                            }
                                        >
                                            {stage.completedCount}/
                                            {stage.units.length} bài
                                        </span>
                                    </button>
                                    {isOpen && (
                                        <div className={s.unitList}>
                                            {stage.units.map((unit) => {
                                                const locked =
                                                    unit.status === 'locked'
                                                const done =
                                                    unit.status === 'completed'
                                                return (
                                                    <div
                                                        key={unit.id}
                                                        className={`${s.unitRow} ${locked ? s.unitLocked : ''}`}
                                                    >
                                                        <div
                                                            className={
                                                                s.unitBody
                                                            }
                                                        >
                                                            <div
                                                                className={
                                                                    s.unitTitleRow
                                                                }
                                                            >
                                                                <span
                                                                    className={
                                                                        s.unitTitle
                                                                    }
                                                                >
                                                                    {unit.title}
                                                                </span>
                                                                {unit.is_checkpoint && (
                                                                    <span
                                                                        className={
                                                                            s.chipCheckpoint
                                                                        }
                                                                    >
                                                                        Checkpoint
                                                                        CAT
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {unit.description && (
                                                                <p
                                                                    className={
                                                                        s.panelSub
                                                                    }
                                                                >
                                                                    {
                                                                        unit.description
                                                                    }
                                                                </p>
                                                            )}
                                                            <div
                                                                className={
                                                                    s.stepActions
                                                                }
                                                            >
                                                                <span
                                                                    className={
                                                                        s.chipMuted
                                                                    }
                                                                >
                                                                    {SKILL_LABELS[
                                                                        unit
                                                                            .skill
                                                                    ] ??
                                                                        unit.skill}{' '}
                                                                    ·{' '}
                                                                    {
                                                                        unit.estimated_minutes
                                                                    }{' '}
                                                                    phút
                                                                </span>
                                                                {!locked && (
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            s.secondaryBtn
                                                                        }
                                                                        onClick={() =>
                                                                            navigate(
                                                                                unit.action_url
                                                                            )
                                                                        }
                                                                    >
                                                                        Mở bài
                                                                        học
                                                                    </button>
                                                                )}
                                                                {done ? (
                                                                    <span
                                                                        className={
                                                                            s.chipDone
                                                                        }
                                                                    >
                                                                        Đã xong
                                                                    </span>
                                                                ) : locked ? (
                                                                    <span
                                                                        className={`${s.chipLocked} ${s.chipLockedInline}`}
                                                                    >
                                                                        <LockSvg />
                                                                        Chưa mở
                                                                        khóa
                                                                    </span>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            s.primaryBtn
                                                                        }
                                                                        disabled={
                                                                            unitMutation.isPending
                                                                        }
                                                                        onClick={() =>
                                                                            unitMutation.mutate(
                                                                                unit.id
                                                                            )
                                                                        }
                                                                    >
                                                                        Đánh dấu
                                                                        hoàn
                                                                        thành
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </section>
                </div>

                <div className={s.col}>
                    <section
                        className={s.panel}
                        aria-label="Giải thích 6 tín hiệu đầu vào"
                    >
                        <div className={s.panelHeader}>
                            <div>
                                <h2 className={s.panelTitle}>
                                    Tại sao AI gợi ý bài này hôm nay?
                                </h2>
                                <p className={s.panelSub}>
                                    Tổng hợp minh bạch từ 6 tín hiệu học tập
                                    thời gian thực.
                                </p>
                            </div>
                        </div>

                        {roadmap.ai_narrative && (
                            <div className={s.narrativeBox}>
                                {roadmap.ai_narrative}
                            </div>
                        )}

                        <div className={s.signalsGrid}>
                            {signalCards.map((sig) => (
                                <div key={sig.key} className={s.signalCard}>
                                    <span className={s.signalLabel}>
                                        {sig.label}
                                    </span>
                                    <span className={s.signalValue}>
                                        {sig.value}
                                    </span>
                                    <span className={s.signalDetail}>
                                        {sig.detail}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section
                        className={s.panel}
                        aria-label="Nhật ký cập nhật tự động"
                    >
                        <div className={s.panelHeader}>
                            <div>
                                <h2 className={s.panelTitle}>
                                    Nhật ký cập nhật tự động
                                </h2>
                                <p className={s.panelSub}>
                                    Mọi thay đổi lộ trình đều được ghi lại theo
                                    sự kiện học tập.
                                </p>
                            </div>
                        </div>
                        <div className={s.eventList}>
                            {roadmap.events.length === 0 ? (
                                <p className={s.panelSub}>
                                    Chưa có sự kiện nào được ghi nhận.
                                </p>
                            ) : (
                                roadmap.events.map((ev) => (
                                    <div key={ev.id} className={s.eventRow}>
                                        <span
                                            className={s.eventDot}
                                            aria-hidden="true"
                                        />
                                        <div className={s.eventContent}>
                                            <div className={s.eventText}>
                                                {ev.summary_vi}
                                            </div>
                                            <div className={s.eventTime}>
                                                {formatEventTimeVi(
                                                    ev.created_at
                                                )}
                                                {ev.triggered_ai
                                                    ? ' · Đã cập nhật phân tích'
                                                    : ''}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    )
}
