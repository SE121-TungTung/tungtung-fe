import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { testApi } from '@/lib/test'
import { getMyQuotas } from '@/lib/users'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { useRegisterPageContext } from '@/stores/pageContext.store'
import type { TestAttemptHistoryResponse } from '@/types/test.types'
import Card from '@/components/common/card/Card'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import TextType from '@/components/common/text/TextType'
import UpgradeConsultationModal from '@/components/feature/guest/UpgradeConsultationModal'
import BookOpenIcon from '@/assets/Book Open.svg'
import MicrophoneIcon from '@/assets/Microphone.svg'
import ChartBarIcon from '@/assets/Chart Bar.svg'
import CardIcon from '@/assets/Card.svg'
import s from './GuestStudentDashboard.module.css'

interface LearningToolShortcut {
    id: string
    title: string
    subtitle: string
    href: string
    icon: string
    badge?: string
}

const FREE_LEARNING_TOOLS: LearningToolShortcut[] = [
    {
        id: 'tests',
        title: 'Luyện thi IELTS thử',
        subtitle: 'Listening, Reading, Writing chấm ngay',
        href: '/student/tests',
        icon: BookOpenIcon,
    },
    {
        id: 'flashcards',
        title: 'Flashcards FSRS',
        subtitle: 'Ôn từ vựng lặp lại ngắt quãng',
        href: '/student/flashcards',
        icon: CardIcon,
    },
    {
        id: 'pronunciation',
        title: 'Luyện phát âm AI',
        subtitle: 'Chấm điểm âm vị IPA chi tiết',
        href: '/student/pronunciation',
        icon: MicrophoneIcon,
        badge: '10 lượt/ngày',
    },
    {
        id: 'adaptive',
        title: 'Đánh giá năng lực CAT',
        subtitle: 'Ước lượng band điểm nhanh',
        href: '/student/adaptive-quiz',
        icon: ChartBarIcon,
    },
]

const UPGRADE_HIGHLIGHTS = [
    'Lớp học IELTS 8.5+',
    'Chấm Writing & Speaking đầy đủ',
    'Lộ trình AI cá nhân hóa',
]

function formatAttemptStatus(status: string): string {
    const normalized = status?.toLowerCase()
    if (normalized === 'graded') return 'Đã chấm'
    if (normalized === 'submitted') return 'Đã nộp'
    if (normalized === 'in_progress') return 'Đang làm'
    return status || 'Hoàn thành'
}

export default function GuestStudentDashboard() {
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const user = useSession((state) => state.user)
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [showUpgradeModal, setShowUpgradeModal] = useState(false)

    useEffect(() => {
        if (searchParams.get('upgrade') === '1') {
            setShowUpgradeModal(true)
            const next = new URLSearchParams(searchParams)
            next.delete('upgrade')
            setSearchParams(next, { replace: true })
        }
    }, [searchParams, setSearchParams])

    const { data: attemptsData, isLoading: attemptsLoading } = useQuery({
        queryKey: ['my_attempts', 'guest_student'],
        queryFn: () => testApi.getMyAttempts({ limit: 5 }),
    })

    const { data: quotasData, isLoading: quotasLoading } = useQuery({
        queryKey: ['my_quotas', user?.id],
        queryFn: getMyQuotas,
        enabled: !!user,
    })

    const attempts = (attemptsData?.items ?? []) as TestAttemptHistoryResponse[]
    const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()
    const displayName = fullName || 'Học viên trải nghiệm'

    const chatbotUsed = quotasData?.chatbot?.used ?? 0
    const chatbotLimit = quotasData?.chatbot?.limit ?? 10
    const pronUsed = quotasData?.pronunciation?.used ?? 0
    const pronLimit = quotasData?.pronunciation?.limit ?? 10

    const calcPct = (used: number, limit: number | null) => {
        if (!limit || limit <= 0) return 0
        return Math.min(100, Math.round((used / limit) * 100))
    }

    useRegisterPageContext({
        page_name: 'Bảng điều khiển tài khoản miễn phí',
        entity_type: 'dashboard',
        summary: `Đã làm ${attempts.length} bài thi thử gần đây. Hạn mức Chatbot ${chatbotUsed}/${chatbotLimit}, Phát âm AI ${pronUsed}/${pronLimit}.`,
        metrics: {
            'Bài thi gần đây': String(attempts.length),
            'Chatbot hôm nay': `${chatbotUsed}/${chatbotLimit}`,
            'Phát âm hôm nay': `${pronUsed}/${pronLimit}`,
        },
        highlights: UPGRADE_HIGHLIGHTS,
    })

    return (
        <div className={s.dashboard}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                <span className={`${s.ambientOrb} ${s.orbCyan}`} />
            </div>

            <main className={s.mainContent}>
                <header className={s.heroHeader}>
                    <span className={s.roleBadge}>Tài khoản miễn phí</span>
                    <h1 className={s.welcomeMessage}>
                        <TextType
                            text="Xin chào, "
                            typingSpeed={42}
                            loop={false}
                            showCursor={false}
                        />
                        <span className={s.gradientText}>{displayName}</span>
                    </h1>
                </header>

                <div className={s.mainGrid}>
                    <div className={s.leftColumn}>
                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Luyện tập nhanh"
                        >
                            <div className={s.toolsGrid}>
                                {FREE_LEARNING_TOOLS.map((tool) => (
                                    <button
                                        key={tool.id}
                                        type="button"
                                        className={s.toolCard}
                                        onClick={() => navigate(tool.href)}
                                    >
                                        <div className={s.toolHeader}>
                                            <img
                                                src={tool.icon}
                                                alt=""
                                                className={s.toolIcon}
                                                aria-hidden="true"
                                            />
                                            {tool.badge && (
                                                <span className={s.toolBadge}>
                                                    {tool.badge}
                                                </span>
                                            )}
                                        </div>
                                        <div className={s.toolTitle}>
                                            {tool.title}
                                        </div>
                                        <div className={s.toolSubtitle}>
                                            {tool.subtitle}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </Card>

                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Nâng cấp tài khoản chính thức"
                        >
                            <div className={s.highlightChips}>
                                {UPGRADE_HIGHLIGHTS.map((label) => (
                                    <span
                                        key={label}
                                        className={s.highlightChip}
                                    >
                                        {label}
                                    </span>
                                ))}
                            </div>
                            <div className={s.upgradeActionRow}>
                                <ButtonPrimary
                                    onClick={() => setShowUpgradeModal(true)}
                                >
                                    Đăng ký tư vấn & Nâng cấp
                                </ButtonPrimary>
                            </div>
                        </Card>
                    </div>

                    <div className={s.rightColumn}>
                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Hạn mức miễn phí hôm nay"
                        >
                            {quotasLoading ? (
                                <p className={s.mutedText}>
                                    Đang tải thông tin hạn mức...
                                </p>
                            ) : (
                                <div className={s.quotaList}>
                                    <div className={s.quotaItem}>
                                        <div className={s.quotaHeader}>
                                            <span className={s.quotaLabel}>
                                                Trợ lý AI Chatbot
                                            </span>
                                            <span className={s.quotaValue}>
                                                {chatbotUsed}/{chatbotLimit}{' '}
                                                lượt
                                            </span>
                                        </div>
                                        <div className={s.progressTrack}>
                                            <div
                                                className={s.progressFill}
                                                style={{
                                                    width: `${calcPct(chatbotUsed, chatbotLimit)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div className={s.quotaItem}>
                                        <div className={s.quotaHeader}>
                                            <span className={s.quotaLabel}>
                                                Luyện phát âm IPA
                                            </span>
                                            <span className={s.quotaValue}>
                                                {pronUsed}/{pronLimit} lượt
                                            </span>
                                        </div>
                                        <div className={s.progressTrack}>
                                            <div
                                                className={s.progressFillAccent}
                                                style={{
                                                    width: `${calcPct(pronUsed, pronLimit)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </Card>

                        <Card
                            variant="glass"
                            mode={uiMode}
                            title="Lịch sử bài thi thử"
                            controls={
                                <ButtonGhost
                                    mode={uiMode}
                                    onClick={() => navigate('/student/tests')}
                                >
                                    Thi thử tiếp
                                </ButtonGhost>
                            }
                        >
                            {attemptsLoading ? (
                                <p className={s.mutedText}>
                                    Đang tải lịch sử bài thi...
                                </p>
                            ) : attempts.length === 0 ? (
                                <div className={s.emptyHistory}>
                                    <p className={s.mutedText}>
                                        Bạn chưa có bài thi thử nào trong tài
                                        khoản này.
                                    </p>
                                    <ButtonPrimary
                                        onClick={() =>
                                            navigate('/student/tests')
                                        }
                                    >
                                        Làm bài kiểm tra đầu tiên
                                    </ButtonPrimary>
                                </div>
                            ) : (
                                <div className={s.historyList}>
                                    {attempts.map((attempt) => (
                                        <button
                                            key={attempt.id}
                                            type="button"
                                            className={s.historyItem}
                                            onClick={() =>
                                                navigate(
                                                    `/student/tests/results/${attempt.id}`
                                                )
                                            }
                                        >
                                            <div className={s.historyMeta}>
                                                <div className={s.historyTitle}>
                                                    {attempt.test_title ||
                                                        'Bài kiểm tra IELTS'}
                                                </div>
                                                <div className={s.historySub}>
                                                    Điểm:{' '}
                                                    {attempt.score !== null &&
                                                    attempt.score !== undefined
                                                        ? Number(
                                                              attempt.score
                                                          ).toFixed(1)
                                                        : 'Đang cập nhật'}
                                                </div>
                                            </div>
                                            <span className={s.statusPill}>
                                                {formatAttemptStatus(
                                                    attempt.status
                                                )}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </div>
                </div>
            </main>

            <UpgradeConsultationModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                sourceContext="GUEST_STUDENT_DASHBOARD"
            />
        </div>
    )
}
