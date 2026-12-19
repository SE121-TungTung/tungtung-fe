import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    publicApi,
    type PublicGuestAttemptItem,
    type PublicQuotaResponse,
} from '@/lib/public'
import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'
import { formatResetCountdown } from '@/utils/quotaFormat'
import s from './GuestProfilePopover.module.css'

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
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return iso
    }
}

function calcPercent(used: number, limit: number): number {
    if (limit <= 0) return 0
    return Math.min(100, Math.round((used / limit) * 100))
}

const CloseIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
)

export default function GuestProfilePopover() {
    const navigate = useNavigate()
    const guestSessionId = useGuestSession((st) => st.guestSessionId)
    const isOpen = useUIStore((st) => st.isGuestProfileOpen)
    const closeGuestProfile = useUIStore((st) => st.closeGuestProfile)

    const [quotaData, setQuotaData] = useState<PublicQuotaResponse | null>(null)
    const [history, setHistory] = useState<PublicGuestAttemptItem[]>([])
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) return

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeGuestProfile()
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isOpen, closeGuestProfile])

    useEffect(() => {
        if (!isOpen) return

        let cancelled = false
        setLoading(true)
        setErrorMsg(null)

        Promise.all([
            publicApi.getPublicQuota(guestSessionId || undefined),
            guestSessionId
                ? publicApi.getGuestAttemptsHistory(guestSessionId, 5)
                : Promise.resolve([]),
        ])
            .then(([quotaRes, historyRes]) => {
                if (cancelled) return
                setQuotaData(quotaRes)
                setHistory(historyRes)
            })
            .catch((err: unknown) => {
                if (cancelled) return
                setErrorMsg(
                    err instanceof Error
                        ? err.message
                        : 'Không thể tải dữ liệu hồ sơ khách.'
                )
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [isOpen, guestSessionId])

    if (!isOpen) return null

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

    const handleAttemptClick = (item: PublicGuestAttemptItem) => {
        closeGuestProfile()
        if (item.status.toLowerCase() === 'in_progress') {
            navigate(`/public/tests/${item.test_id}/take/${item.id}`)
            return
        }
        navigate(`/public/tests/results/${item.id}`)
    }

    return (
        <>
            <div
                className={s.backdrop}
                onClick={closeGuestProfile}
                aria-hidden="true"
            />
            <div
                className={s.popover}
                role="dialog"
                aria-modal="false"
                aria-label="Hồ sơ khách"
            >
                <div className={s.header}>
                    <div className={s.titleRow}>
                        <h3 className={s.title}>Hồ sơ khách</h3>
                        <span className={s.devicePill}>Thiết bị này</span>
                    </div>
                    <button
                        type="button"
                        className={s.closeBtn}
                        onClick={closeGuestProfile}
                        aria-label="Đóng hồ sơ khách"
                    >
                        <CloseIcon />
                    </button>
                </div>

                {errorMsg && <p className={s.errorText}>{errorMsg}</p>}

                <section className={s.section}>
                    <div className={s.sectionLabel}>Hạn mức AI hôm nay</div>
                    <div className={s.quotaList}>
                        <div className={s.quotaRow}>
                            <div className={s.quotaTop}>
                                <span className={s.quotaName}>AI Chatbot</span>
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
                                <span>Còn {chatbotRemaining} lượt</span>
                                {chatbotReset && <span>{chatbotReset}</span>}
                            </div>
                        </div>

                        <div className={s.quotaRow}>
                            <div className={s.quotaTop}>
                                <span className={s.quotaName}>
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
                                <span>Còn {aiGraderRemaining} lượt</span>
                                {aiGraderReset && <span>{aiGraderReset}</span>}
                            </div>
                        </div>
                    </div>
                </section>

                <section className={s.section}>
                    <div className={s.sectionLabel}>Bài thi thử gần đây</div>
                    {loading ? (
                        <p className={s.emptyText}>Đang tải lịch sử...</p>
                    ) : history.length === 0 ? (
                        <p className={s.emptyText}>
                            Chưa có bài thi thử trên thiết bị này.
                        </p>
                    ) : (
                        <div className={s.historyList}>
                            {history.map((item) => {
                                const isInProgress =
                                    item.status.toLowerCase() === 'in_progress'
                                const scoreText =
                                    item.band_score !== null &&
                                    item.band_score !== undefined
                                        ? `Band ${item.band_score.toFixed(1)}`
                                        : item.score !== null &&
                                            item.score !== undefined
                                          ? `${item.score.toFixed(1)}đ`
                                          : formatAttemptStatus(item.status)

                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={s.attemptItem}
                                        onClick={() => handleAttemptClick(item)}
                                    >
                                        <div className={s.attemptLeft}>
                                            <span className={s.attemptTitle}>
                                                {item.test_title}
                                            </span>
                                            <span className={s.attemptMeta}>
                                                {formatSkillLabel(item.skill)}{' '}
                                                &middot;{' '}
                                                {formatDate(
                                                    item.submitted_at ||
                                                        item.started_at
                                                )}
                                            </span>
                                        </div>
                                        <span
                                            className={`${s.attemptScore} ${isInProgress ? s.attemptScoreActive : ''}`}
                                        >
                                            {scoreText}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </section>

                <footer className={s.footer}>
                    <p className={s.footerNote}>
                        Đăng ký tài khoản miễn phí để lưu kết quả vĩnh viễn và
                        nhân đôi hạn mức AI.
                    </p>
                    <div className={s.footerActions}>
                        <button
                            type="button"
                            className={s.primaryBtn}
                            onClick={() => {
                                closeGuestProfile()
                                navigate('/register?redirect=/dashboard')
                            }}
                        >
                            Đăng ký miễn phí
                        </button>
                        <button
                            type="button"
                            className={s.secondaryBtn}
                            onClick={() => {
                                closeGuestProfile()
                                navigate('/login?redirect=/dashboard')
                            }}
                        >
                            Đăng nhập
                        </button>
                    </div>
                </footer>
            </div>
        </>
    )
}
