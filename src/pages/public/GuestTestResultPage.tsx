import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import DualHookModal from '@/components/feature/exams/shared/DualHookModal'
import { testApi } from '@/lib/test'
import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'
import { AttemptStatus, type SubmitResult } from '@/types/test.types'
import { AlertCircleIcon, ClockIcon } from '../student/exam/result/ResultIcons'
import s from '../student/exam/TestResultPage.module.css'

type GuestSummaryWithTitle = SubmitResult & { testTitle?: string }

export default function GuestTestResultPage() {
    const { attemptId } = useParams<{ attemptId: string }>()
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { getGuestSessionId } = useGuestSession()
    const [result, setResult] = useState<GuestSummaryWithTitle | null>(null)
    const [showModal, setShowModal] = useState(false)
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
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.mainContent}>
                    <div className={s.loadingContainer}>
                        <div className={s.spinner} />
                        <p>Đang tải kết quả...</p>
                    </div>
                </main>
            </div>
        )
    }

    if (error) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.mainContent}>
                    <div className={s.errorContainer}>
                        <span className={s.errorIconCircle}>
                            <AlertCircleIcon size={24} />
                        </span>
                        <p className={s.errorMessage}>{error}</p>
                        <ButtonPrimary
                            onClick={() => navigate('/public/tests')}
                        >
                            Quay lại danh sách bài thi
                        </ButtonPrimary>
                    </div>
                </main>
            </div>
        )
    }

    if (!result) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.mainContent}>
                    <div className={s.errorContainer}>
                        <p className={s.errorMessage}>Không tìm thấy kết quả</p>
                    </div>
                </main>
            </div>
        )
    }

    const isPending = result.status === AttemptStatus.SUBMITTED
    const isAutoGraded = true

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <h1 className={s.pageTitle}>Kết quả bài thi</h1>

                <Card className={s.headerCard} variant="glass" mode={uiMode}>
                    <div className={s.headerInner}>
                        <h2 className={s.testTitle}>
                            {result.testTitle || 'Bài kiểm tra năng lực IELTS'}
                        </h2>
                    </div>

                    <div className={s.statusBadge}>
                        <span className={`${s.statusLabel} ${s.statusBlue}`}>
                            Đã hoàn thành
                        </span>
                    </div>

                    {isPending && !isAutoGraded && (
                        <div className={s.pendingGlassBanner}>
                            <ClockIcon size={18} />
                            <p>Bài thi của bạn đang chờ giáo viên chấm điểm.</p>
                        </div>
                    )}

                    <div className={s.summaryGrid}>
                        <div className={s.statCard}>
                            <div className={s.statValue}>
                                {result.totalScore !== null
                                    ? result.totalScore.toFixed(1)
                                    : 'N/A'}
                            </div>
                            <div className={s.statLabel}>Điểm số</div>
                        </div>

                        <div className={s.statCard}>
                            <div className={s.statValue}>
                                {result.percentageScore !== undefined
                                    ? `${Math.round(result.percentageScore)}%`
                                    : 'N/A'}
                            </div>
                            <div className={s.statLabel}>Tỷ lệ đúng</div>
                        </div>

                        <div className={s.statCard}>
                            <div className={s.statValue}>
                                {result.timeTakenSeconds}s
                            </div>
                            <div className={s.statLabel}>Thời gian</div>
                        </div>
                    </div>
                </Card>

                <Card
                    className={s.questionsSection}
                    variant="glass"
                    mode={uiMode}
                    title="Chi tiết từng câu hỏi"
                >
                    <div className={s.emptyDetails}>
                        <p className={s.guestHookCopy}>
                            Bạn cần cung cấp thông tin để mở khóa lời giải chi
                            tiết và nhận tư vấn lộ trình học từ chuyên gia.
                        </p>
                        <ButtonPrimary onClick={() => setShowModal(true)}>
                            Mở khóa giải thích chi tiết
                        </ButtonPrimary>
                    </div>
                    <div className={s.actions}>
                        <ButtonGhost
                            mode={uiMode}
                            onClick={() => navigate('/public/tests')}
                        >
                            Quay lại danh sách
                        </ButtonGhost>
                    </div>
                </Card>

                <DualHookModal
                    isOpen={showModal}
                    onClose={() => setShowModal(false)}
                    attemptId={attemptId!}
                />
            </main>
        </div>
    )
}
