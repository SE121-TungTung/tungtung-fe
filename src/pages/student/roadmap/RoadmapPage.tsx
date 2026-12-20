import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    BarChart,
    Bar,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
} from 'recharts'
import Card from '@/components/common/card/Card'
import Skeleton from '@/components/effect/Skeleton'
import { StudentPageHeader } from '@/components/common/header/StudentPageHeader'
import {
    getTodayRecommendation,
    getRecommendationHistory,
    refreshMyRecommendation,
    updateMyStudyGoal,
    type RoadmapPhase,
} from '@/lib/recommendations'
import { useSession } from '@/stores/session.store'
import { useDialog } from '@/hooks/useDialog'
import s from './RoadmapPage.module.css'

const SKILL_LABELS: Record<string, string> = {
    reading: 'Reading',
    listening: 'Listening',
    writing: 'Writing',
    speaking: 'Speaking',
}

const RefreshIcon = () => (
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
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <polyline points="21 3 21 9 15 9" />
    </svg>
)

const TargetIcon = () => (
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

export default function RoadmapPage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const user = useSession((state) => state.user)

    const [showGoalEditor, setShowGoalEditor] = useState(false)
    const [targetBandInput, setTargetBandInput] = useState('6.5')
    const [examDateInput, setExamDateInput] = useState('')
    const [dailyMinutesInput, setDailyMinutesInput] = useState('45')
    const [expandedPhase, setExpandedPhase] = useState<number>(1)

    const { data: recData, isLoading: recLoading } = useQuery({
        queryKey: ['today-recommendation'],
        queryFn: getTodayRecommendation,
    })

    const { data: historyLogs = [] } = useQuery({
        queryKey: ['recommendation-history'],
        queryFn: getRecommendationHistory,
    })

    const refreshMutation = useMutation({
        mutationFn: refreshMyRecommendation,
        onSuccess: (updated) => {
            queryClient.setQueryData(['today-recommendation'], updated)
            queryClient.invalidateQueries({
                queryKey: ['recommendation-history'],
            })
            alert('Đã cập nhật lộ trình học tập mới nhất.', 'Thành công')
        },
        onError: (err) => {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể làm mới lộ trình lúc này.',
                'Thất bại'
            )
        },
    })

    const goalMutation = useMutation({
        mutationFn: updateMyStudyGoal,
        onSuccess: (updated) => {
            queryClient.setQueryData(['today-recommendation'], updated)
            queryClient.invalidateQueries({
                queryKey: ['recommendation-history'],
            })
            setShowGoalEditor(false)
            alert('Đã lưu mục tiêu và tính toán lại lộ trình.', 'Thành công')
        },
        onError: (err) => {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu mục tiêu học tập.',
                'Thất bại'
            )
        },
    })

    const targetBand =
        recData?.target_band ??
        (typeof user?.preferences?.target_band === 'number'
            ? user.preferences.target_band
            : 6.5)

    const predictedBand =
        recData?.predicted_band && recData.predicted_band > 0
            ? recData.predicted_band
            : null

    const examDateStr = user?.preferences?.expected_exam_date
    const daysToExam = useMemo(() => {
        if (!examDateStr) return null
        const targetTime = new Date(examDateStr).getTime()
        if (Number.isNaN(targetTime)) return null
        const diff = Math.ceil((targetTime - Date.now()) / (24 * 3600 * 1000))
        return diff > 0 ? diff : 0
    }, [examDateStr])

    const skillChartData = useMemo(() => {
        const scores = recData?.skill_scores ?? {}
        return ['reading', 'listening', 'writing', 'speaking'].map((key) => ({
            skill: SKILL_LABELS[key],
            score:
                typeof scores[key] === 'number'
                    ? Number(scores[key].toFixed(1))
                    : 0,
        }))
    }, [recData?.skill_scores])

    const hasRealSkillData = skillChartData.some((item) => item.score > 0)

    const historyChartData = useMemo(() => {
        const real = (historyLogs ?? [])
            .filter(
                (log) =>
                    log.generated_at &&
                    typeof log.predicted_band === 'number' &&
                    log.predicted_band > 0
            )
            .sort(
                (a, b) =>
                    new Date(a.generated_at!).getTime() -
                    new Date(b.generated_at!).getTime()
            )
        return real.map((log) => ({
            date: new Date(log.generated_at!).toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
            }),
            predicted: Number(log.predicted_band!.toFixed(1)),
            target: log.target_band ?? targetBand,
        }))
    }, [historyLogs, targetBand])

    const phases: RoadmapPhase[] = useMemo(() => {
        if (recData?.learning_path?.phases?.length) {
            return recData.learning_path.phases
        }
        const milestones = recData?.learning_path?.milestones ?? []
        return milestones.map((m, idx) => ({
            phase_number: m.month || idx + 1,
            title: `Tháng ${m.month || idx + 1}: ${m.focus}`,
            weeks_range: `Tháng ${m.month || idx + 1}`,
            target_band: m.target_band,
            target_cefr: m.target_cefr,
            status: idx === 0 ? 'in_progress' : 'upcoming',
            focus_skill: recData?.weakest_skill || 'general',
            weekly_tasks: [
                m.focus,
                'Duy trì luyện tập đều đặn hàng ngày và ôn lại sổ tay lỗi sai.',
            ],
        }))
    }, [recData])

    const actionPlan = recData?.recommendation_data?.action_plan ?? []
    const signals = recData?.recommendation_data?.signals

    const tipsRecord = useMemo(() => {
        const raw = recData?.recommendation_data?.tips
        if (!raw || Array.isArray(raw)) return []
        return Object.entries(raw)
            .filter(([, list]) => Array.isArray(list) && list.length > 0)
            .map(([skill, list]) => ({
                skill: SKILL_LABELS[skill] ?? skill,
                items: list.slice(0, 3),
            }))
    }, [recData?.recommendation_data?.tips])

    const openGoalEditor = () => {
        setTargetBandInput(String(targetBand))
        setExamDateInput(examDateStr ?? '')
        setDailyMinutesInput(
            String(
                typeof user?.preferences?.daily_study_minutes === 'number'
                    ? user.preferences.daily_study_minutes
                    : 45
            )
        )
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

    const dataCoveragePct = useMemo(() => {
        let filled = 0
        if (hasRealSkillData) filled += 1
        if (signals?.adaptive_quiz) filled += 1
        if (signals?.mistakes && signals.mistakes.unresolved_count >= 0)
            filled += 1
        if (signals?.flashcards) filled += 1
        if (
            signals?.pronunciation?.average_score !== null &&
            signals?.pronunciation?.average_score !== undefined
        )
            filled += 1
        return Math.round((filled / 5) * 100)
    }, [hasRealSkillData, signals])

    return (
        <div className={s.page}>
            <StudentPageHeader
                badge="Lộ trình học tập cá nhân hóa"
                badgeIcon={<TargetIcon />}
                title="Lộ trình"
                gradientTitle="IELTS của bạn"
                description="Tổng hợp trực tiếp từ bài thi, Adaptive Quiz, sổ tay lỗi sai, Flashcards FSRS và luyện phát âm AI."
                actions={
                    <div className={s.headerActions}>
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={openGoalEditor}
                        >
                            <TargetIcon />
                            <span>Chỉnh sửa mục tiêu</span>
                        </button>
                        <button
                            type="button"
                            className={s.primaryBtn}
                            disabled={refreshMutation.isPending}
                            onClick={() => refreshMutation.mutate()}
                        >
                            <RefreshIcon />
                            <span>
                                {refreshMutation.isPending
                                    ? 'Đang cập nhật...'
                                    : 'Làm mới lộ trình'}
                            </span>
                        </button>
                    </div>
                }
            />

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
                        <label htmlFor="goal-mins" className={s.fieldLabel}>
                            Thời lượng học mỗi ngày (phút)
                        </label>
                        <input
                            id="goal-mins"
                            type="number"
                            min={15}
                            max={240}
                            step={15}
                            className={s.fieldInput}
                            value={dailyMinutesInput}
                            onChange={(e) =>
                                setDailyMinutesInput(e.target.value)
                            }
                        />
                    </div>
                    <div className={s.editorBtns}>
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={() => setShowGoalEditor(false)}
                        >
                            Hủy
                        </button>
                        <button
                            type="button"
                            className={s.primaryBtn}
                            disabled={goalMutation.isPending}
                            onClick={handleSaveGoal}
                        >
                            {goalMutation.isPending
                                ? 'Đang lưu...'
                                : 'Lưu & Tính lại'}
                        </button>
                    </div>
                </section>
            )}

            {recLoading ? (
                <Skeleton height={110} variant="rect" count={3} />
            ) : (
                <>
                    {/* 1. Summary Metrics */}
                    <section
                        className={s.metricsGrid}
                        aria-label="Tổng quan mục tiêu"
                    >
                        <div className={s.metricCard}>
                            <span className={s.metricLabel}>
                                Band hiện tại / dự đoán
                            </span>
                            <span
                                className={`${s.metricValue} ${s.metricPrimary}`}
                            >
                                {predictedBand !== null
                                    ? predictedBand.toFixed(1)
                                    : 'Chưa có'}
                            </span>
                            <span className={s.metricHint}>
                                {recData?.predicted_cefr &&
                                recData.predicted_cefr !== 'N/A'
                                    ? `Trình độ CEFR: ${recData.predicted_cefr}`
                                    : 'Hãy hoàn thành bài kiểm tra đầu tiên'}
                            </span>
                        </div>

                        <div className={s.metricCard}>
                            <span className={s.metricLabel}>Band mục tiêu</span>
                            <span
                                className={`${s.metricValue} ${s.metricAccent}`}
                            >
                                {targetBand.toFixed(1)}
                            </span>
                            <span className={s.metricHint}>
                                {daysToExam !== null
                                    ? `Còn ${daysToExam} ngày tới kỳ thi`
                                    : 'Chưa đặt ngày thi dự kiến'}
                            </span>
                        </div>

                        <div className={s.metricCard}>
                            <span className={s.metricLabel}>
                                Thời gian ước tính
                            </span>
                            <span className={s.metricValue}>
                                {recData?.estimated_weeks &&
                                recData.estimated_weeks > 0
                                    ? `${recData.estimated_weeks} tuần`
                                    : '—'}
                            </span>
                            <span className={s.metricHint}>
                                Kỹ năng ưu tiên:{' '}
                                {SKILL_LABELS[recData?.weakest_skill ?? ''] ??
                                    'Chưa xác định'}
                            </span>
                        </div>

                        <div className={s.metricCard}>
                            <span className={s.metricLabel}>
                                Độ phủ dữ liệu phân tích
                            </span>
                            <span className={s.metricValue}>
                                {dataCoveragePct}%
                            </span>
                            <span className={s.metricHint}>
                                Chuỗi hiện tại:{' '}
                                {signals?.streak?.current_streak ?? 0} ngày
                            </span>
                        </div>
                    </section>

                    {/* 2. Cold-Start Onboarding */}
                    {!hasRealSkillData && (
                        <section className={s.onboardingCard}>
                            <h2 className={s.onboardingTitle}>
                                3 bước để hệ thống dựng lộ trình sát trình độ
                                của bạn
                            </h2>
                            <div className={s.onboardingSteps}>
                                <div className={s.onboardingStep}>
                                    <span className={s.stepNum}>Bước 1</span>
                                    <span className={s.stepText}>
                                        Đặt Band mục tiêu, ngày thi dự kiến và
                                        thời lượng học mỗi ngày.
                                    </span>
                                </div>
                                <div className={s.onboardingStep}>
                                    <span className={s.stepNum}>Bước 2</span>
                                    <span className={s.stepText}>
                                        Làm bài Đánh giá năng lực thích ứng (10
                                        phút) hoặc Placement Test.
                                    </span>
                                </div>
                                <div className={s.onboardingStep}>
                                    <span className={s.stepNum}>Bước 3</span>
                                    <span className={s.stepText}>
                                        Nhấn Làm mới lộ trình để nhận kế hoạch
                                        học tập cá nhân hóa theo từng tuần.
                                    </span>
                                </div>
                            </div>
                            <div className={s.onboardingActions}>
                                <button
                                    type="button"
                                    className={s.primaryBtn}
                                    onClick={() =>
                                        navigate('/student/adaptive-quiz')
                                    }
                                >
                                    Làm Adaptive Quiz ngay
                                </button>
                                <button
                                    type="button"
                                    className={s.secondaryBtn}
                                    onClick={() =>
                                        navigate('/student/placement-test')
                                    }
                                >
                                    Kiểm tra đầu vào
                                </button>
                            </div>
                        </section>
                    )}

                    {/* 3. Today's Action Plan */}
                    {actionPlan.length > 0 && (
                        <Card
                            title="Hôm nay bạn nên làm gì?"
                            subtitle="Các nhiệm vụ cụ thể gắn thẳng với dữ liệu học tập hiện tại của bạn"
                        >
                            {signals && (
                                <div className={s.signalsRow}>
                                    <span className={s.signalPill}>
                                        Lỗi sai chưa khắc phục:{' '}
                                        {signals.mistakes.unresolved_count}
                                    </span>
                                    <span className={s.signalPill}>
                                        Thẻ Flashcard đến hạn:{' '}
                                        {signals.flashcards.due_today}
                                    </span>
                                    <span className={s.signalPill}>
                                        Phát âm TB:{' '}
                                        {signals.pronunciation.average_score !==
                                        null
                                            ? signals.pronunciation
                                                  .average_score
                                            : '—'}
                                    </span>
                                </div>
                            )}

                            <div className={s.actionGrid}>
                                {actionPlan.map((item) => (
                                    <article
                                        key={item.id}
                                        className={s.actionCard}
                                    >
                                        <div className={s.actionTop}>
                                            <span className={s.actionBadge}>
                                                {item.badge}
                                            </span>
                                            <span className={s.durationText}>
                                                {item.duration_minutes} phút
                                            </span>
                                        </div>
                                        <h3 className={s.actionTitle}>
                                            {item.title}
                                        </h3>
                                        <p className={s.actionReason}>
                                            {item.reason}
                                        </p>
                                        <button
                                            type="button"
                                            className={s.actionCardBtn}
                                            onClick={() =>
                                                navigate(item.action_url)
                                            }
                                        >
                                            Bắt đầu ngay
                                        </button>
                                    </article>
                                ))}
                            </div>
                        </Card>
                    )}

                    {/* 4. Interactive Roadmap Phases */}
                    {phases.length > 0 && (
                        <Card
                            title="Bản đồ lộ trình theo giai đoạn"
                            subtitle={
                                recData?.learning_path?.narrative ||
                                'Mở từng giai đoạn để xem đầu việc chi tiết theo tuần'
                            }
                        >
                            <div className={s.phaseList}>
                                {phases.map((phase) => {
                                    const isOpen =
                                        expandedPhase === phase.phase_number
                                    const statusLabel =
                                        phase.status === 'completed'
                                            ? 'Đã hoàn thành'
                                            : phase.status === 'in_progress'
                                              ? 'Đang học'
                                              : 'Sắp tới'
                                    const statusCls =
                                        phase.status === 'completed'
                                            ? s.statusCompleted
                                            : phase.status === 'in_progress'
                                              ? s.statusInProgress
                                              : s.statusUpcoming
                                    return (
                                        <div
                                            key={phase.phase_number}
                                            className={`${s.phaseItem} ${
                                                phase.status === 'in_progress'
                                                    ? s.phaseActive
                                                    : ''
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                className={s.phaseHeaderBtn}
                                                aria-expanded={isOpen}
                                                onClick={() =>
                                                    setExpandedPhase(
                                                        isOpen
                                                            ? -1
                                                            : phase.phase_number
                                                    )
                                                }
                                            >
                                                <div className={s.phaseLeft}>
                                                    <div
                                                        className={
                                                            s.phaseMetaRow
                                                        }
                                                    >
                                                        <span
                                                            className={`${s.phaseStatusBadge} ${statusCls}`}
                                                        >
                                                            {statusLabel}
                                                        </span>
                                                        <span
                                                            className={
                                                                s.phaseWeeks
                                                            }
                                                        >
                                                            {phase.weeks_range}
                                                        </span>
                                                    </div>
                                                    <span
                                                        className={s.phaseTitle}
                                                    >
                                                        {phase.title}
                                                    </span>
                                                </div>
                                                <span className={s.phaseTarget}>
                                                    Mục tiêu Band{' '}
                                                    {phase.target_band.toFixed(
                                                        1
                                                    )}{' '}
                                                    ({phase.target_cefr})
                                                </span>
                                            </button>
                                            {isOpen && (
                                                <div className={s.phaseBody}>
                                                    <ul className={s.taskList}>
                                                        {phase.weekly_tasks.map(
                                                            (task, idx) => (
                                                                <li key={idx}>
                                                                    {task}
                                                                </li>
                                                            )
                                                        )}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </Card>
                    )}

                    {/* 5. Real Data Progress Charts (NO fake fallback data) */}
                    <section className={s.chartsGrid}>
                        <Card
                            title="Năng lực 4 kỹ năng hiện tại"
                            subtitle="So sánh với đường mục tiêu cá nhân"
                        >
                            {hasRealSkillData ? (
                                <div className={s.chartBox}>
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <BarChart data={skillChartData}>
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis dataKey="skill" />
                                            <YAxis domain={[0, 9]} />
                                            <Tooltip />
                                            <ReferenceLine
                                                y={targetBand}
                                                stroke="#d62839"
                                                strokeDasharray="4 4"
                                                label={{
                                                    value: `Mục tiêu ${targetBand}`,
                                                    position: 'insideTopRight',
                                                    fill: '#d62839',
                                                    fontSize: 12,
                                                }}
                                            />
                                            <Bar
                                                dataKey="score"
                                                name="Band hiện tại"
                                                fill="#175676"
                                                radius={[6, 6, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className={s.emptyChart}>
                                    <span>
                                        Chưa có dữ liệu điểm 4 kỹ năng để vẽ
                                        biểu đồ.
                                    </span>
                                </div>
                            )}
                        </Card>

                        <Card
                            title="Xu hướng tiến bộ theo thời gian"
                            subtitle="Chỉ hiển thị dữ liệu thực từ lịch sử đánh giá"
                        >
                            {historyChartData.length >= 2 ? (
                                <div className={s.chartBox}>
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <LineChart data={historyChartData}>
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis dataKey="date" />
                                            <YAxis domain={[3, 9]} />
                                            <Tooltip />
                                            <Line
                                                type="monotone"
                                                dataKey="predicted"
                                                name="Band dự đoán"
                                                stroke="#175676"
                                                strokeWidth={2.5}
                                                dot={{ r: 4 }}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="target"
                                                name="Mục tiêu"
                                                stroke="#d62839"
                                                strokeDasharray="4 4"
                                                dot={false}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className={s.emptyChart}>
                                    <span>
                                        Cần tối thiểu 2 mốc đánh giá để hiển thị
                                        đường xu hướng tiến bộ thực tế.
                                    </span>
                                </div>
                            )}
                        </Card>
                    </section>

                    {/* 6. Personalized Skill Tips */}
                    {tipsRecord.length > 0 && (
                        <Card
                            title="Mẹo cải thiện theo từng kỹ năng"
                            subtitle="Đề xuất thực hành ngắn gọn cho buổi học tiếp theo"
                        >
                            <div className={s.tipsGrid}>
                                {tipsRecord.map((group) => (
                                    <div key={group.skill} className={s.tipBox}>
                                        <div className={s.tipTitle}>
                                            {group.skill}
                                        </div>
                                        <ul className={s.tipList}>
                                            {group.items.map((tip, idx) => (
                                                <li key={idx}>{tip}</li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}
                </>
            )}
        </div>
    )
}
