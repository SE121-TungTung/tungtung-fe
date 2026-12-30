import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Skeleton from '@/components/effect/Skeleton'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import {
    getDifficultyBadgeMeta,
    getSkillPillLabel,
} from '@/components/feature/exams/examCardMeta'
import { formatQuestionTypeChip } from '@/components/feature/exams/bank/bankLabels'
import {
    fetchActiveStudentExamSessions,
    resumeExamSession,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import { contentBankApi } from '@/lib/contentBank'
import { testApi } from '@/lib/test'
import { useUIStore } from '@/stores/ui.store'
import type { Test, TestSectionPart } from '@/types/test.types'
import s from './StudentTestDetailPage.module.css'

interface AttemptSummary {
    id: string
    status?: string | null
    started_at?: string | null
    score?: number | null
}

interface FlatPartItem {
    part: TestSectionPart
    sectionName: string
    questionCount: number
    questionTypes: string[]
}

const MODE_ITEMS: SegItem[] = [
    { label: 'Làm Full Test (Tính Band 9.0)', value: 'full' },
    { label: 'Luyện từng phần (Tự chọn)', value: 'section' },
]

export default function StudentTestDetailPage() {
    const { testId } = useParams<{ testId: string }>()
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const uiMode = theme === 'dark' ? 'dark' : 'light'

    const [test, setTest] = useState<Test | null>(null)
    const [attempts, setAttempts] = useState<AttemptSummary[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [mode, setMode] = useState<'full' | 'section'>('full')

    const [selectedPartIds, setSelectedPartIds] = useState<string[]>([])
    // null = unlimited; number = custom minutes; 'standard' = use test's timeLimitMinutes
    const [timeChoice, setTimeChoice] = useState<number | 'standard' | null>(
        'standard'
    )
    const [submitting, setSubmitting] = useState(false)
    const [actionError, setActionError] = useState<string | null>(null)

    const [resumeConflict, setResumeConflict] = useState<{
        activeSession: ActiveExamSession
        pendingAction: () => Promise<void>
    } | null>(null)

    const loadData = useCallback(async () => {
        if (!testId) return
        setLoading(true)
        setError(null)
        try {
            const [detail, myAttempts] = await Promise.all([
                testApi.getTest(testId),
                testApi
                    .listMyAttempts(testId)
                    .then((res) => (Array.isArray(res) ? res : []))
                    .catch(() => []),
            ])
            setTest(detail)
            setAttempts(myAttempts as AttemptSummary[])
            const firstPartId = detail.sections[0]?.parts[0]?.id
            if (firstPartId) {
                setSelectedPartIds([firstPartId])
            }
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải thông tin đề thi.'
            )
        } finally {
            setLoading(false)
        }
    }, [testId])

    useEffect(() => {
        void loadData()
    }, [loadData])

    const flatParts: FlatPartItem[] = useMemo(() => {
        if (!test) return []
        const list: FlatPartItem[] = []
        for (const sec of test.sections) {
            for (const part of sec.parts) {
                const computedCount =
                    typeof part.questionCount === 'number' &&
                    part.questionCount > 0
                        ? part.questionCount
                        : part.questionGroups.reduce(
                              (sum, g) => sum + g.questions.length,
                              0
                          )
                const computedTypes =
                    part.questionTypes && part.questionTypes.length > 0
                        ? part.questionTypes
                        : Array.from(
                              new Set(
                                  part.questionGroups.map((g) => g.questionType)
                              )
                          )
                list.push({
                    part,
                    sectionName: sec.name,
                    questionCount: computedCount,
                    questionTypes: computedTypes,
                })
            }
        }
        return list
    }, [test])

    const totalQuestions = useMemo(
        () => flatParts.reduce((sum, item) => sum + item.questionCount, 0),
        [flatParts]
    )

    const selectedSummary = useMemo(() => {
        const chosen = flatParts.filter((item) =>
            selectedPartIds.includes(item.part.id)
        )
        return {
            partsCount: chosen.length,
            questionsCount: chosen.reduce(
                (sum, item) => sum + item.questionCount,
                0
            ),
        }
    }, [flatParts, selectedPartIds])

    const primarySkill = test?.sections[0]?.skillArea ?? null
    const difficultyMeta = getDifficultyBadgeMeta(
        test?.difficultyLevel,
        test?.targetBandMin,
        test?.targetBandMax
    )

    const togglePart = (partId: string) => {
        setSelectedPartIds((prev) =>
            prev.includes(partId)
                ? prev.filter((id) => id !== partId)
                : [...prev, partId]
        )
        setActionError(null)
    }

    const startWithConflictCheck = async (action: () => Promise<void>) => {
        setActionError(null)
        try {
            const active = await fetchActiveStudentExamSessions().catch(
                () => []
            )
            if (active.length > 0) {
                setResumeConflict({
                    activeSession: active[0],
                    pendingAction: action,
                })
                return
            }
        } catch {
            // proceed directly
        }
        await action()
    }

    const runFullTest = async () => {
        if (!testId) return
        setSubmitting(true)
        setActionError(null)
        try {
            const attempt = await testApi.startAttempt(testId)
            localStorage.setItem(
                `attempt_${attempt.attemptId}`,
                JSON.stringify(attempt)
            )
            setResumeConflict(null)
            navigate(`/student/tests/${testId}/take/${attempt.attemptId}`)
        } catch (err: unknown) {
            setResumeConflict(null)
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể bắt đầu bài thi.'
            )
        } finally {
            setSubmitting(false)
        }
    }

    const runSectionPractice = async () => {
        if (!testId || selectedPartIds.length === 0) return
        setSubmitting(true)
        setActionError(null)
        try {
            const customMinutes =
                timeChoice === 'standard'
                    ? test?.timeLimitMinutes && test.timeLimitMinutes > 0
                        ? test.timeLimitMinutes
                        : null
                    : timeChoice
            const res = await contentBankApi.generatePractice({
                source_test_id: testId,
                selected_part_ids: selectedPartIds,
                custom_time_limit_minutes: customMinutes,
            })
            localStorage.setItem(
                `attempt_${res.attempt_id}`,
                JSON.stringify({
                    attemptId: res.attempt_id,
                    testId: res.test_id,
                    startedAt: new Date().toISOString(),
                })
            )
            setResumeConflict(null)
            navigate(`/student/tests/${res.test_id}/take/${res.attempt_id}`)
        } catch (err: unknown) {
            setResumeConflict(null)
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo phiên luyện tập từng phần.'
            )
        } finally {
            setSubmitting(false)
        }
    }

    if (loading) {
        return (
            <div className={s.page}>
                <div className={s.loadingWrap}>
                    <Skeleton width={160} height={32} />
                    <Skeleton height={160} />
                    <Skeleton height={260} />
                </div>
            </div>
        )
    }

    if (error || !test) {
        return (
            <div className={s.page}>
                <div className={s.modeCard}>
                    <p className={s.errorBox}>
                        {error || 'Không tìm thấy đề thi.'}
                    </p>
                    <div>
                        <ButtonGhost onClick={() => navigate('/student/tests')}>
                            Quay lại kho đề IELTS
                        </ButtonGhost>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={s.page} data-testid="student-test-detail">
            <div className={s.backRow}>
                <button
                    type="button"
                    className={s.backBtn}
                    onClick={() => navigate('/student/tests')}
                >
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
                        <line x1="19" y1="12" x2="5" y2="12" />
                        <polyline points="12 19 5 12 12 5" />
                    </svg>
                    <span>Kho đề IELTS</span>
                </button>
            </div>

            <section className={s.heroCard}>
                <div className={s.badgeStrip}>
                    <span className={s.skillPill}>
                        {getSkillPillLabel(primarySkill)}
                    </span>
                    <span
                        className={`${s.difficultyPill} ${s[`tone_${difficultyMeta.tone}`] ?? s.tone_neutral}`}
                    >
                        {difficultyMeta.fullLabel}
                    </span>
                </div>

                <h1 className={s.title}>{test.title}</h1>
                {test.description && (
                    <p className={s.description}>{test.description}</p>
                )}

                <div className={s.metaRow}>
                    <span className={s.metaItem}>
                        <strong>{flatParts.length}</strong> phần thi
                    </span>
                    <span className={s.metaItem}>
                        <strong>{totalQuestions}</strong> câu hỏi
                    </span>
                    <span className={s.metaItem}>
                        Thời gian chuẩn:{' '}
                        <strong>
                            {test.timeLimitMinutes
                                ? `${test.timeLimitMinutes} phút`
                                : 'Không giới hạn'}
                        </strong>
                    </span>
                    {attempts.length > 0 && (
                        <span className={s.metaItem}>
                            Đã làm <strong>{attempts.length}</strong> lượt
                        </span>
                    )}
                </div>
            </section>

            <div className={s.switcherWrap}>
                <SegmentedControl
                    items={MODE_ITEMS}
                    value={mode}
                    onChange={(val) => {
                        setMode(val as 'full' | 'section')
                        setActionError(null)
                    }}
                    variant="glass"
                    mode={uiMode}
                    size="md"
                    aria-label="Chọn chế độ làm bài"
                />
            </div>

            {mode === 'full' ? (
                <section className={s.modeCard}>
                    <div className={s.noticeBanner}>
                        Chế độ <strong>Full Test</strong> mô phỏng áp lực thời
                        gian thật và tự động quy đổi điểm theo thang{' '}
                        <strong>IELTS Band 9.0</strong> sau khi nộp bài.
                    </div>

                    <div className={s.partList}>
                        {flatParts.map((item) => (
                            <div key={item.part.id} className={s.partRow}>
                                <div className={s.partMain}>
                                    <div className={s.partTopLine}>
                                        <span className={s.partName}>
                                            {item.part.name}
                                        </span>
                                        <span className={s.partMeta}>
                                            <span>
                                                {item.questionCount} câu hỏi
                                            </span>
                                        </span>
                                    </div>
                                    {item.questionTypes.length > 0 && (
                                        <div className={s.chipRow}>
                                            {item.questionTypes.map((qt) => (
                                                <span
                                                    key={qt}
                                                    className={s.qTypeChip}
                                                >
                                                    {formatQuestionTypeChip(qt)}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {actionError && (
                        <div className={s.errorBox} role="alert">
                            {actionError}
                        </div>
                    )}

                    <div className={s.ctaBar}>
                        <span className={s.ctaSummary}>
                            Tổng cộng {flatParts.length} phần · {totalQuestions}{' '}
                            câu ·{' '}
                            {test.timeLimitMinutes
                                ? `${test.timeLimitMinutes} phút`
                                : 'Tự do'}
                        </span>
                        <ButtonPrimary
                            loading={submitting}
                            disabled={submitting}
                            onClick={() =>
                                void startWithConflictCheck(runFullTest)
                            }
                        >
                            Bắt đầu làm Full Test
                        </ButtonPrimary>
                    </div>
                </section>
            ) : (
                <section className={s.modeCard}>
                    <div className={s.noticeBanner}>
                        Chế độ luyện từng phần giúp tập trung rèn kỹ năng theo
                        nhịp độ riêng. Chỉ chế độ <strong>Làm Full Test</strong>{' '}
                        mới quy đổi điểm Band 9.0 chính thức.
                    </div>

                    <div className={s.sectionHeader}>
                        <h2 className={s.sectionTitle}>
                            Chọn phần thi bạn muốn luyện
                        </h2>
                        <button
                            type="button"
                            className={s.linkBtn}
                            onClick={() =>
                                setSelectedPartIds(
                                    selectedPartIds.length === flatParts.length
                                        ? []
                                        : flatParts.map((x) => x.part.id)
                                )
                            }
                        >
                            {selectedPartIds.length === flatParts.length
                                ? 'Bỏ chọn tất cả'
                                : 'Chọn tất cả'}
                        </button>
                    </div>

                    <div className={s.partList}>
                        {flatParts.map((item) => {
                            const checked = selectedPartIds.includes(
                                item.part.id
                            )
                            const partDiff = getDifficultyBadgeMeta(
                                item.part.difficultyLevel ??
                                    test.difficultyLevel,
                                item.part.targetBandMin,
                                item.part.targetBandMax
                            )
                            return (
                                <label
                                    key={item.part.id}
                                    className={`${s.partRow} ${checked ? s.partRowSelected : ''}`}
                                    data-testid="selectable-part-card"
                                >
                                    <input
                                        type="checkbox"
                                        className={s.partCheckbox}
                                        checked={checked}
                                        onChange={() =>
                                            togglePart(item.part.id)
                                        }
                                    />
                                    <div className={s.partMain}>
                                        <div className={s.partTopLine}>
                                            <span className={s.partName}>
                                                {item.part.name}
                                            </span>
                                            <span className={s.partMeta}>
                                                <span>
                                                    {item.questionCount} câu hỏi
                                                </span>
                                                <span
                                                    className={`${s.difficultyPill} ${s[`tone_${partDiff.tone}`] ?? s.tone_neutral}`}
                                                >
                                                    {partDiff.label}
                                                </span>
                                            </span>
                                        </div>
                                        {item.questionTypes.length > 0 && (
                                            <div className={s.chipRow}>
                                                {item.questionTypes.map(
                                                    (qt) => (
                                                        <span
                                                            key={qt}
                                                            className={
                                                                s.qTypeChip
                                                            }
                                                        >
                                                            {formatQuestionTypeChip(
                                                                qt
                                                            )}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </label>
                            )
                        })}
                    </div>

                    <div className={s.sectionHeader}>
                        <h2 className={s.sectionTitle}>Giới hạn thời gian</h2>
                    </div>
                    <div
                        className={s.timePillRow}
                        role="group"
                        aria-label="Chọn giới hạn thời gian"
                    >
                        {(
                            [
                                { value: null, label: 'Không giới hạn' },
                                { value: 15, label: '15 phút' },
                                { value: 20, label: '20 phút' },
                                { value: 30, label: '30 phút' },
                                {
                                    value: 'standard',
                                    label: test.timeLimitMinutes
                                        ? `Theo chuẩn đề (${test.timeLimitMinutes} phút)`
                                        : 'Theo chuẩn đề',
                                },
                            ] as const
                        ).map((opt) => (
                            <button
                                key={String(opt.value)}
                                type="button"
                                className={s.timePill}
                                aria-pressed={timeChoice === opt.value}
                                onClick={() => setTimeChoice(opt.value)}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    {actionError && (
                        <div className={s.errorBox} role="alert">
                            {actionError}
                        </div>
                    )}

                    <div className={s.ctaBar}>
                        <span className={s.ctaSummary}>
                            Đã chọn{' '}
                            <strong>{selectedSummary.partsCount}</strong> phần ·{' '}
                            <strong>{selectedSummary.questionsCount}</strong>{' '}
                            câu hỏi
                        </span>
                        <ButtonPrimary
                            loading={submitting}
                            disabled={
                                submitting || selectedSummary.partsCount === 0
                            }
                            onClick={() =>
                                void startWithConflictCheck(runSectionPractice)
                            }
                        >
                            Bắt đầu Luyện tập ({selectedSummary.partsCount} phần
                            · {selectedSummary.questionsCount} câu)
                        </ButtonPrimary>
                    </div>
                </section>
            )}

            {attempts.length > 0 && (
                <section className={s.modeCard}>
                    <h2 className={s.sectionTitle}>Lịch sử làm bài gần đây</h2>
                    <div className={s.historyList}>
                        {attempts.slice(0, 5).map((att, idx) => (
                            <div key={att.id} className={s.historyItem}>
                                <span>
                                    Lần {attempts.length - idx} ·{' '}
                                    {att.started_at
                                        ? new Date(
                                              att.started_at
                                          ).toLocaleString('vi-VN')
                                        : 'N/A'}
                                </span>
                                <ButtonGhost
                                    size="sm"
                                    mode={uiMode}
                                    onClick={() =>
                                        att.status?.toLowerCase() ===
                                        'in_progress'
                                            ? navigate(
                                                  `/student/tests/${test.id}/take/${att.id}`
                                              )
                                            : navigate(
                                                  `/student/tests/results/${att.id}`
                                              )
                                    }
                                >
                                    {att.status?.toLowerCase() === 'in_progress'
                                        ? 'Làm tiếp'
                                        : 'Xem kết quả'}
                                </ButtonGhost>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <ExamSessionModal
                isOpen={resumeConflict !== null}
                tone="brand"
                badgeText="Phiên làm bài đang diễn ra"
                title="Bạn đang có bài kiểm tra chưa hoàn thành"
                primaryLabel="Làm tiếp bài đang dở"
                onPrimary={() => {
                    if (!resumeConflict) return
                    const target = resumeConflict.activeSession
                    setResumeConflict(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel="Bắt đầu phiên mới này"
                secondaryDisabled={submitting}
                onSecondary={() => {
                    if (!resumeConflict) return
                    void resumeConflict.pendingAction()
                }}
                tertiaryLabel="Hủy"
                onTertiary={() => setResumeConflict(null)}
                onDismiss={() => setResumeConflict(null)}
            >
                {resumeConflict && (
                    <p>
                        Bạn đang làm dở{' '}
                        <strong>{resumeConflict.activeSession.title}</strong> (
                        {resumeConflict.activeSession.progressLabel}). Bạn muốn
                        làm tiếp hay bắt đầu phiên mới?
                    </p>
                )}
            </ExamSessionModal>
        </div>
    )
}
