import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { getAttemptStatusInfo, testApi } from '@/lib/test'
import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'
import { AttemptStatus, type SubmitResult } from '@/types/test.types'
import {
    formatDuration,
    formatSubmittedDate,
    getSkillDisplayLabel,
    roundToIeltsHalf,
    type ResultSkill,
} from '../student/exam/result/resultHelpers'
import {
    AlertCircleIcon,
    ArrowLeftIcon,
    CalendarIcon,
    ClockIcon,
    LockIcon,
    SkillIcon,
} from '../student/exam/result/ResultIcons'
import PublicHeader from './PublicHeader'
import s from '../student/exam/TestResultPage.module.css'

const BAND_SEGMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

function normalizeSkill(raw?: string | null): ResultSkill {
    const val = (raw || '').toLowerCase()
    if (
        val === 'reading' ||
        val === 'listening' ||
        val === 'writing' ||
        val === 'speaking'
    ) {
        return val
    }
    return 'reading'
}

export default function GuestTestResultPage() {
    const { attemptId } = useParams<{ attemptId: string }>()
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { getGuestSessionId } = useGuestSession()
    const [result, setResult] = useState<SubmitResult | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const loadResults = useCallback(async () => {
        if (!attemptId) return
        setLoading(true)
        setError(null)
        try {
            const guestSessionId = getGuestSessionId()
            if (!guestSessionId) {
                throw new Error('Không tìm thấy phiên làm bài khách')
            }
            const data = await testApi.getGuestAttemptSummary(
                attemptId,
                guestSessionId
            )
            setResult(data)
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể tải kết quả bài thi'
            setError(msg)
        } finally {
            setLoading(false)
        }
    }, [attemptId, getGuestSessionId])

    useEffect(() => {
        if (!attemptId) {
            setError('Thiếu mã lượt thi')
            setLoading(false)
            return
        }
        loadResults()
    }, [attemptId, loadResults])

    if (loading) {
        return (
            <>
                <PublicHeader />
                <div
                    className={`${s.pageWrapperWithoutHeader} ${s.publicResultPageShell}`}
                >
                    <div
                        className={s.resultPageShell}
                        aria-busy="true"
                        aria-label="Đang tải kết quả bài thi"
                    >
                        <div className={s.skeletonHeaderStrip}>
                            <div className={s.shimmerPill} />
                            <div className={s.shimmerTitle} />
                        </div>
                        <div className={s.resultGridLayout}>
                            <div className={s.skeletonSidebarCard}>
                                <div className={s.shimmerHeroBlock} />
                                <div className={s.shimmerLine} />
                                <div className={s.shimmerLineShort} />
                                <div className={s.shimmerNavGrid} />
                            </div>
                            <div className={s.workspaceStack}>
                                <div className={s.skeletonWorkspaceCard}>
                                    <div className={s.shimmerLineShort} />
                                    <div className={s.shimmerLine} />
                                    <div className={s.shimmerPanelBlock} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </>
        )
    }

    if (error || !result) {
        return (
            <>
                <PublicHeader />
                <div
                    className={`${s.pageWrapperWithoutHeader} ${s.publicResultPageShell}`}
                >
                    <main className={s.resultPageShell}>
                        <section className={s.glassCard}>
                            <div className={s.errorContainer}>
                                <span className={s.errorIconCircle}>
                                    <AlertCircleIcon size={24} />
                                </span>
                                <p className={s.errorMessage}>
                                    {error ||
                                        'Không tìm thấy dữ liệu kết quả bài thi'}
                                </p>
                                <div className={s.errorActions}>
                                    <ButtonPrimary
                                        size="md"
                                        onClick={loadResults}
                                    >
                                        Thử tải lại
                                    </ButtonPrimary>
                                    <ButtonGhost
                                        mode={uiMode}
                                        size="md"
                                        onClick={() =>
                                            navigate('/public/tests')
                                        }
                                    >
                                        Quay lại danh sách bài thi
                                    </ButtonGhost>
                                </div>
                            </div>
                        </section>
                    </main>
                </div>
            </>
        )
    }

    const activeSkill = normalizeSkill(result.primarySkill)
    const statusInfo = getAttemptStatusInfo(result.status)
    const isPending = result.status === AttemptStatus.SUBMITTED
    const isObjectiveSkill =
        activeSkill === 'reading' || activeSkill === 'listening'

    const hasBand =
        result.bandScore !== null &&
        result.bandScore !== undefined &&
        Number.isFinite(result.bandScore)
    const bandValue = hasBand
        ? roundToIeltsHalf(result.bandScore as number)
        : null
    const filledSegments = bandValue !== null ? Math.round(bandValue) : 0

    const totalQuestions = result.totalQuestions ?? 0
    const correctCount = result.correctCount ?? 0
    const incorrectCount = result.incorrectCount ?? 0
    const unansweredCount = result.unansweredCount ?? 0

    const radius = 42
    const circumference = 2 * Math.PI * radius
    const correctArc =
        totalQuestions > 0
            ? (correctCount / totalQuestions) * circumference
            : ((result.percentageScore || 0) / 100) * circumference

    return (
        <>
            <PublicHeader />
            <div
                className={`${s.pageWrapperWithoutHeader} ${s.publicResultPageShell}`}
            >
                <div className={s.resultPageShell}>
                    <header className={s.pageHeroHeader}>
                        <div className={s.pageEyebrowRow}>
                            <span className={s.skillHeaderTag}>
                                {getSkillDisplayLabel(activeSkill)}
                            </span>
                            <span className={s.attemptNumberTag}>
                                Bài thi thử miễn phí
                            </span>
                        </div>
                        <div className={s.resultTitleRow}>
                            <h1 className={s.resultMainTitle}>
                                {result.testTitle || 'Kết quả bài thi'}
                            </h1>
                        </div>
                    </header>

                    {isPending && (
                        <div className={s.pendingGlassBanner}>
                            <ClockIcon size={18} />
                            <p>
                                Bài thi của bạn đã được ghi nhận và hoàn tất
                                chấm điểm sơ bộ.
                            </p>
                        </div>
                    )}

                    <div className={s.resultGridLayout}>
                        <aside
                            className={s.sidebarColumn}
                            aria-label="Tổng quan kết quả bài thi"
                        >
                            <section className={s.bandHeroCard}>
                                <div className={s.bandHeroTop}>
                                    <div className={s.bandHeroHeader}>
                                        <span className={s.bandEyebrow}>
                                            {hasBand
                                                ? 'Band ước tính'
                                                : 'Điểm tổng'}
                                        </span>
                                        <span
                                            className={`${s.statusPill} ${
                                                statusInfo.color === 'green'
                                                    ? s.statusGreen
                                                    : statusInfo.color ===
                                                        'yellow'
                                                      ? s.statusYellow
                                                      : statusInfo.color ===
                                                          'blue'
                                                        ? s.statusBlue
                                                        : s.statusNeutral
                                            }`}
                                        >
                                            {statusInfo.label}
                                        </span>
                                    </div>

                                    <div
                                        className={s.bandWatermark}
                                        aria-hidden="true"
                                    >
                                        <SkillIcon
                                            skill={activeSkill}
                                            size={76}
                                        />
                                    </div>

                                    <div className={s.bandScoreRow}>
                                        <div className={s.bandNumber}>
                                            {isPending && !hasBand
                                                ? '--'
                                                : bandValue !== null
                                                  ? bandValue.toFixed(1)
                                                  : result.totalScore.toFixed(
                                                        1
                                                    )}
                                        </div>
                                        <div className={s.bandScoreSub}>
                                            {isPending && !hasBand ? (
                                                <span>Đang chờ chấm điểm</span>
                                            ) : bandValue !== null ? (
                                                <span>Thang điểm 9.0</span>
                                            ) : (
                                                <span>
                                                    {Math.round(
                                                        result.percentageScore ||
                                                            0
                                                    )}
                                                    % chính xác
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div
                                        className={s.bandSegmentStrip}
                                        aria-hidden="true"
                                    >
                                        {BAND_SEGMENTS.map((seg) => (
                                            <span
                                                key={seg}
                                                className={`${s.bandSegment} ${
                                                    seg <= filledSegments
                                                        ? s.bandSegmentFilled
                                                        : ''
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className={s.bandHeroBody}>
                                    {isObjectiveSkill && (
                                        <div className={s.accuracyWidget}>
                                            <div className={s.donutWrap}>
                                                <svg
                                                    viewBox="0 0 100 100"
                                                    className={s.donutSvg}
                                                    aria-hidden="true"
                                                >
                                                    <circle
                                                        cx="50"
                                                        cy="50"
                                                        r={radius}
                                                        className={s.donutTrack}
                                                    />
                                                    <circle
                                                        cx="50"
                                                        cy="50"
                                                        r={radius}
                                                        className={
                                                            s.donutProgress
                                                        }
                                                        strokeDasharray={`${correctArc} ${circumference}`}
                                                        transform="rotate(-90 50 50)"
                                                    />
                                                </svg>
                                                <div className={s.donutCenter}>
                                                    <span
                                                        className={s.donutRatio}
                                                    >
                                                        {totalQuestions > 0
                                                            ? `${correctCount}/${totalQuestions}`
                                                            : `${Math.round(result.percentageScore || 0)}%`}
                                                    </span>
                                                    <span
                                                        className={
                                                            s.donutCaption
                                                        }
                                                    >
                                                        đúng
                                                    </span>
                                                </div>
                                            </div>

                                            <div
                                                className={s.accuracyStatsList}
                                            >
                                                <div className={s.accStatRow}>
                                                    <span
                                                        className={`${s.accDot} ${s.dotCorrect}`}
                                                    />
                                                    <span
                                                        className={s.accLabel}
                                                    >
                                                        Đúng
                                                    </span>
                                                    <strong
                                                        className={s.accVal}
                                                    >
                                                        {correctCount} câu
                                                    </strong>
                                                </div>
                                                <div className={s.accStatRow}>
                                                    <span
                                                        className={`${s.accDot} ${s.dotIncorrect}`}
                                                    />
                                                    <span
                                                        className={s.accLabel}
                                                    >
                                                        Sai
                                                    </span>
                                                    <strong
                                                        className={s.accVal}
                                                    >
                                                        {incorrectCount} câu
                                                    </strong>
                                                </div>
                                                <div className={s.accStatRow}>
                                                    <span
                                                        className={`${s.accDot} ${s.dotSkipped}`}
                                                    />
                                                    <span
                                                        className={s.accLabel}
                                                    >
                                                        Bỏ qua
                                                    </span>
                                                    <strong
                                                        className={s.accVal}
                                                    >
                                                        {unansweredCount} câu
                                                    </strong>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <dl className={s.metaList}>
                                        <div className={s.metaRow}>
                                            <dt className={s.metaKey}>
                                                <SkillIcon
                                                    skill={activeSkill}
                                                    size={15}
                                                />
                                                <span>Kỹ năng</span>
                                            </dt>
                                            <dd className={s.metaVal}>
                                                {getSkillDisplayLabel(
                                                    activeSkill
                                                )}
                                            </dd>
                                        </div>

                                        <div className={s.metaRow}>
                                            <dt className={s.metaKey}>
                                                <ClockIcon size={15} />
                                                <span>Thời gian làm</span>
                                            </dt>
                                            <dd className={s.metaVal}>
                                                {formatDuration(
                                                    result.timeTakenSeconds
                                                )}
                                            </dd>
                                        </div>

                                        <div className={s.metaRow}>
                                            <dt className={s.metaKey}>
                                                <CalendarIcon size={15} />
                                                <span>Ngày nộp</span>
                                            </dt>
                                            <dd className={s.metaVal}>
                                                {formatSubmittedDate(
                                                    result.submittedAt
                                                )}
                                            </dd>
                                        </div>

                                        <div className={s.metaRow}>
                                            <dt className={s.metaKey}>
                                                <span>Điểm quy đổi</span>
                                            </dt>
                                            <dd className={s.metaVal}>
                                                {isPending && !hasBand
                                                    ? 'Đang chờ chấm'
                                                    : `${result.totalScore.toFixed(1)} / 10`}
                                            </dd>
                                        </div>
                                    </dl>

                                    <div className={s.sidebarActions}>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                navigate('/public/tests')
                                            }
                                            className={s.backToTestsBtn}
                                        >
                                            <span
                                                className={s.backBtnIconBadge}
                                                aria-hidden="true"
                                            >
                                                <ArrowLeftIcon size={15} />
                                            </span>
                                            <span className={s.backBtnLabel}>
                                                Quay lại danh sách đề
                                            </span>
                                        </button>
                                    </div>
                                </div>
                            </section>
                        </aside>

                        <main
                            className={s.workspaceStack}
                            aria-label="Phân tích chi tiết bài làm"
                        >
                            <section
                                className={`${s.glassCard} ${s.freemiumWrapper}`}
                            >
                                <div
                                    className={`${s.freemiumBlur} ${s.guestBlurPreview}`}
                                    aria-hidden="true"
                                >
                                    <div className={s.guestMockStrip}>
                                        <span className={s.guestMockPill} />
                                        <span className={s.guestMockPill} />
                                        <span className={s.guestMockPill} />
                                    </div>
                                    <div className={s.guestMockSplit}>
                                        <div className={s.guestMockPanel}>
                                            <span className={s.guestMockLine} />
                                            <span
                                                className={`${s.guestMockLine} ${s.guestMockLineShort}`}
                                            />
                                            <span className={s.guestMockLine} />
                                            <span className={s.guestMockLine} />
                                            <span
                                                className={`${s.guestMockLine} ${s.guestMockLineShort}`}
                                            />
                                        </div>
                                        <div className={s.guestMockPanel}>
                                            <span
                                                className={`${s.guestMockLine} ${s.guestMockLineShort}`}
                                            />
                                            <span
                                                className={s.guestMockChoice}
                                            />
                                            <span
                                                className={s.guestMockChoice}
                                            />
                                            <span
                                                className={s.guestMockChoice}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className={s.freemiumOverlay}>
                                    <div
                                        className={s.freemiumIcon}
                                        aria-hidden="true"
                                    >
                                        <LockIcon size={24} />
                                    </div>
                                    <div className={s.freemiumText}>
                                        Mở khóa giải thích &amp; đáp án chi tiết
                                    </div>
                                    <p className={s.freemiumSubtext}>
                                        Tạo tài khoản miễn phí để xem đáp án
                                        từng câu, dẫn chứng trực tiếp trong bài
                                        đọc và lưu lịch sử luyện thi.
                                    </p>
                                    <div className={s.freemiumActions}>
                                        <ButtonPrimary
                                            size="md"
                                            onClick={() =>
                                                navigate(
                                                    `/register?redirect=${encodeURIComponent(`/student/tests/results/${attemptId}`)}&from=guest_test`
                                                )
                                            }
                                        >
                                            Mở khóa giải thích chi tiết
                                        </ButtonPrimary>
                                        <ButtonGhost
                                            mode={uiMode}
                                            size="md"
                                            onClick={() =>
                                                navigate(
                                                    `/login?redirect=${encodeURIComponent(`/student/tests/results/${attemptId}`)}`
                                                )
                                            }
                                        >
                                            Đã có tài khoản? Đăng nhập
                                        </ButtonGhost>
                                        <ButtonGhost
                                            mode={uiMode}
                                            size="md"
                                            onClick={() =>
                                                navigate('/public/tests')
                                            }
                                        >
                                            Làm đề thi thử khác
                                        </ButtonGhost>
                                    </div>
                                </div>
                            </section>
                        </main>
                    </div>
                </div>
            </div>
        </>
    )
}
