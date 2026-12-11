import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    publicApi,
    type PublicGuestAttemptItem,
    type PublicQuotaResponse,
} from '@/lib/public'
import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'
import PublicHeader from './PublicHeader'
import EducationalBackground from '@/components/effect/EducationalBackground'
import Card from '@/components/common/card/Card'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { formatResetCountdown } from '@/utils/quotaFormat'
import s from './GuestProfilePage.module.css'

const SKILL_LABELS: Record<string, string> = {
    reading: 'Reading',
    listening: 'Listening',
    writing: 'Writing',
    speaking: 'Speaking',
}

function formatSkillLabel(skill?: string | null): string {
    if (!skill) return 'IELTS Mock'
    return SKILL_LABELS[skill.toLowerCase()] || skill
}

function formatAttemptStatus(status: string): string {
    const val = status.toLowerCase()
    if (val === 'in_progress') return 'Đang làm dở'
    if (val === 'submitted') return 'Đã nộp'
    if (val === 'graded') return 'Đã chấm'
    return status
}

function formatDate(iso?: string | null): string {
    if (!iso) return '--'
    try {
        return new Date(iso).toLocaleString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return iso
    }
}

export default function GuestProfilePage() {
    const navigate = useNavigate()
    const { guestSessionId } = useGuestSession()
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [quotaData, setQuotaData] = useState<PublicQuotaResponse | null>(null)
    const [history, setHistory] = useState<PublicGuestAttemptItem[]>([])
    const [loading, setLoading] = useState(true)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false

        const loadProfile = async () => {
            setLoading(true)
            setErrorMsg(null)
            try {
                const [quotaRes, historyRes] = await Promise.all([
                    publicApi.getPublicQuota(guestSessionId || undefined),
                    guestSessionId
                        ? publicApi.getGuestAttemptsHistory(guestSessionId, 20)
                        : Promise.resolve([]),
                ])
                if (cancelled) return
                setQuotaData(quotaRes)
                setHistory(historyRes)
            } catch (err: unknown) {
                if (cancelled) return
                const msg =
                    err instanceof Error
                        ? err.message
                        : 'Không thể tải dữ liệu hồ sơ khách.'
                setErrorMsg(msg)
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }

        void loadProfile()

        return () => {
            cancelled = true
        }
    }, [guestSessionId])

    const chatbotUsed = quotaData?.chatbot?.used ?? 0
    const chatbotLimit = quotaData?.chatbot?.limit ?? 5
    const chatbotRemaining =
        quotaData?.chatbot?.remaining ?? Math.max(0, chatbotLimit - chatbotUsed)
    const chatbotReset = formatResetCountdown(
        quotaData?.chatbot?.reset_in_seconds
    )

    const aiGraderUsed = quotaData?.ai_grader?.used ?? 0
    const aiGraderLimit = quotaData?.ai_grader?.limit ?? 10
    const aiGraderRemaining =
        quotaData?.ai_grader?.remaining ??
        Math.max(0, aiGraderLimit - aiGraderUsed)
    const aiGraderReset = formatResetCountdown(
        quotaData?.ai_grader?.reset_in_seconds
    )

    const calcPercent = (used: number, limit: number) =>
        limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0

    const handleAttemptClick = (item: PublicGuestAttemptItem) => {
        if (item.status.toLowerCase() === 'in_progress') {
            navigate(`/public/tests/${item.test_id}/take/${item.id}`)
            return
        }
        navigate(`/public/tests/results/${item.id}`)
    }

    return (
        <div className={s.container}>
            <div className={s.background} aria-hidden="true">
                <EducationalBackground />
            </div>

            <PublicHeader />

            <main className={s.main}>
                <header className={s.heroHeader}>
                    <span className={s.badge}>Khách chưa đăng nhập</span>
                    <h1 className={s.pageTitle}>
                        Hồ sơ trải nghiệm &amp; Lịch sử làm bài
                    </h1>
                    <p className={s.subtitle}>
                        Theo dõi hạn mức AI miễn phí theo thiết bị và quản lý
                        các bài thi thử IELTS bạn đã thực hiện trên trình duyệt
                        này.
                    </p>
                </header>

                {errorMsg && (
                    <Card variant="glass" mode={uiMode}>
                        <p className={s.noticeText}>{errorMsg}</p>
                    </Card>
                )}

                <Card
                    title="Hạn mức miễn phí hôm nay (theo thiết bị / IP)"
                    variant="glass"
                    mode={uiMode}
                >
                    <div className={s.quotaGrid}>
                        <div className={s.quotaBox}>
                            <div className={s.quotaHeader}>
                                <span className={s.quotaTitle}>
                                    AI Chatbot RAG
                                </span>
                                <span className={s.quotaCount}>
                                    {loading
                                        ? '...'
                                        : `${chatbotUsed}/${chatbotLimit} lượt`}
                                </span>
                            </div>
                            <div className={s.progressTrack}>
                                <div
                                    className={s.progressFill}
                                    style={{
                                        width: `${calcPercent(chatbotUsed, chatbotLimit)}%`,
                                    }}
                                />
                            </div>
                            <div className={s.quotaMeta}>
                                <span>Còn {chatbotRemaining} lượt hôm nay</span>
                                {chatbotReset && <span>{chatbotReset}</span>}
                            </div>
                        </div>

                        <div className={s.quotaBox}>
                            <div className={s.quotaHeader}>
                                <span className={s.quotaTitle}>
                                    AI Chấm Writing
                                </span>
                                <span className={s.quotaCount}>
                                    {loading
                                        ? '...'
                                        : `${aiGraderUsed}/${aiGraderLimit} lượt`}
                                </span>
                            </div>
                            <div className={s.progressTrack}>
                                <div
                                    className={s.progressFill}
                                    style={{
                                        width: `${calcPercent(aiGraderUsed, aiGraderLimit)}%`,
                                    }}
                                />
                            </div>
                            <div className={s.quotaMeta}>
                                <span>
                                    Còn {aiGraderRemaining} lượt hôm nay
                                </span>
                                {aiGraderReset && <span>{aiGraderReset}</span>}
                            </div>
                        </div>
                    </div>
                </Card>

                <Card
                    title="Lịch sử bài thi thử trên thiết bị này"
                    variant="glass"
                    mode={uiMode}
                >
                    <div className={s.noticeBanner}>
                        <p className={s.noticeText}>
                            Dữ liệu bài thi thử hiện được liên kết tạm thời với
                            phiên thiết bị (localStorage) và có thể mất nếu bạn
                            xóa dữ liệu trình duyệt.
                        </p>
                        <ButtonPrimary
                            size="sm"
                            onClick={() =>
                                navigate('/register?redirect=/dashboard')
                            }
                        >
                            Đăng ký miễn phí để đồng bộ vĩnh viễn
                        </ButtonPrimary>
                    </div>

                    {loading ? (
                        <div className={s.emptyState}>
                            Đang tải lịch sử bài thi...
                        </div>
                    ) : history.length === 0 ? (
                        <div className={s.emptyState}>
                            <p>
                                Bạn chưa làm bài thi thử nào trên thiết bị này.
                            </p>
                            <ButtonPrimary
                                size="md"
                                onClick={() => navigate('/public/tests')}
                            >
                                Làm bài thi thử ngay
                            </ButtonPrimary>
                        </div>
                    ) : (
                        <div className={s.historyList}>
                            {history.map((item) => {
                                const isInProgress =
                                    item.status.toLowerCase() === 'in_progress'
                                const displayScore =
                                    item.band_score !== null &&
                                    item.band_score !== undefined
                                        ? `Band ${item.band_score.toFixed(1)}`
                                        : item.score !== null &&
                                            item.score !== undefined
                                          ? `${item.score.toFixed(1)} điểm`
                                          : '--'

                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={s.attemptRow}
                                        onClick={() => handleAttemptClick(item)}
                                    >
                                        <div className={s.attemptInfo}>
                                            <span className={s.attemptTitle}>
                                                {item.test_title}
                                            </span>
                                            <div className={s.attemptMeta}>
                                                <span className={s.skillChip}>
                                                    {formatSkillLabel(
                                                        item.skill
                                                    )}
                                                </span>
                                                <span>
                                                    {formatDate(
                                                        item.submitted_at ||
                                                            item.started_at
                                                    )}
                                                </span>
                                            </div>
                                        </div>

                                        <div className={s.attemptRight}>
                                            <span className={s.scoreBadge}>
                                                {displayScore}
                                            </span>
                                            <span
                                                className={`${s.statusPill} ${isInProgress ? s.statusInProgress : ''}`}
                                            >
                                                {formatAttemptStatus(
                                                    item.status
                                                )}
                                            </span>
                                        </div>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </Card>

                <Card
                    title="So sánh quyền lợi Khách vs Tài khoản miễn phí"
                    variant="glass"
                    mode={uiMode}
                >
                    <div className={s.compareGrid}>
                        <div className={s.compareCol}>
                            <h3 className={s.compareHeading}>
                                Khách (chưa đăng nhập)
                            </h3>
                            <ul className={s.compareList}>
                                <li>
                                    <span
                                        className={s.dot}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        5 lượt hỏi AI Chatbot RAG mỗi ngày theo
                                        IP
                                    </span>
                                </li>
                                <li>
                                    <span
                                        className={s.dot}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Thi thử Reading, Listening, Writing kèm
                                        điểm tổng quan
                                    </span>
                                </li>
                                <li>
                                    <span
                                        className={s.dot}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Lịch sử chỉ lưu tạm theo trình duyệt
                                        hiện tại
                                    </span>
                                </li>
                            </ul>
                        </div>

                        <div className={s.compareCol}>
                            <h3 className={s.compareHeading}>
                                Tài khoản miễn phí (guest_student)
                            </h3>
                            <ul className={s.compareList}>
                                <li>
                                    <span
                                        className={`${s.dot} ${s.dotAccent}`}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        10 lượt AI Chatbot RAG + AI Chấm Writing
                                        mỗi ngày
                                    </span>
                                </li>
                                <li>
                                    <span
                                        className={`${s.dot} ${s.dotAccent}`}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Mở khóa đáp án chi tiết, giải thích AI
                                        &amp; Speaking IPA
                                    </span>
                                </li>
                                <li>
                                    <span
                                        className={`${s.dot} ${s.dotAccent}`}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Tự động đồng bộ toàn bộ bài thi thử lên
                                        tài khoản vĩnh viễn
                                    </span>
                                </li>
                                <li>
                                    <span
                                        className={`${s.dot} ${s.dotAccent}`}
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Mở khóa Flashcards FSRS, Luyện phát âm
                                        &amp; Đánh giá CAT
                                    </span>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className={s.ctaActions}>
                        <ButtonPrimary
                            size="md"
                            onClick={() =>
                                navigate('/register?redirect=/dashboard')
                            }
                        >
                            Đăng ký tài khoản miễn phí
                        </ButtonPrimary>
                        <ButtonGhost
                            mode={uiMode}
                            size="md"
                            onClick={() =>
                                navigate('/login?redirect=/dashboard')
                            }
                        >
                            Đã có tài khoản? Đăng nhập
                        </ButtonGhost>
                    </div>
                </Card>
            </main>
        </div>
    )
}
