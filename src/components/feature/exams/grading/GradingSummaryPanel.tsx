import Card from '@/components/common/card/Card'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import s from './GradingSummaryPanel.module.css'

export interface GradingSummaryQuestion {
    questionId: string
    number: number
    reviewed: boolean
}

interface GradingSummaryPanelProps {
    currentTotal: number
    maxTotal: number
    questionsCount: number
    gradedCount: number
    questions?: GradingSummaryQuestion[]
    activeQuestionNumber?: number
    hasAiSuggestions?: boolean
    aiBandAvg?: number | null
    teacherBandAvg?: number | null
    draftSavedAt?: string | null
    mode?: 'light' | 'dark'
    readOnly?: boolean
    submitting?: boolean
    onJumpToQuestion?: (questionNumber: number) => void
    onApplyAllAi?: () => void
    onSubmit?: () => void
}

export default function GradingSummaryPanel({
    currentTotal,
    maxTotal,
    questionsCount,
    gradedCount,
    questions = [],
    activeQuestionNumber,
    hasAiSuggestions = false,
    aiBandAvg = null,
    teacherBandAvg = null,
    draftSavedAt = null,
    mode = 'light',
    readOnly = false,
    submitting = false,
    onJumpToQuestion,
    onApplyAllAi,
    onSubmit,
}: GradingSummaryPanelProps) {
    const safeTotal = Number.isNaN(currentTotal) ? 0 : currentTotal
    const safeMax = Number.isNaN(maxTotal) ? 0 : maxTotal
    const percentage = safeMax > 0 ? Math.round((safeTotal / safeMax) * 100) : 0
    const progressPct =
        questionsCount > 0
            ? Math.min(100, Math.round((gradedCount / questionsCount) * 100))
            : 0
    const allGraded = questionsCount > 0 && gradedCount >= questionsCount

    return (
        <div className={s.sidebar}>
            <Card variant="glass" mode={mode} className={s.summaryCard}>
                <h2 className={s.panelHeading}>Tổng kết chấm điểm</h2>
                <div className={s.summaryContent}>
                    <div className={s.scoreSection}>
                        <div className={s.scoreDisplay}>
                            <span className={s.currentScore}>
                                {safeTotal.toFixed(1)}
                            </span>
                            <span className={s.separator}>/</span>
                            <span className={s.maxScore}>{safeMax}</span>
                        </div>
                        <div className={s.percentage}>{percentage}%</div>
                    </div>

                    {(aiBandAvg !== null || teacherBandAvg !== null) && (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: 8,
                                padding: '10px 12px',
                                borderRadius: 12,
                                border: '1px solid var(--glass-panel-border)',
                                background: 'var(--glass-subcard-bg)',
                                fontSize: 12,
                                textAlign: 'center',
                            }}
                        >
                            <div>
                                <div
                                    style={{
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    AI Band TB
                                </div>
                                <strong
                                    style={{
                                        fontSize: 16,
                                        color: 'var(--color-brand-primary)',
                                    }}
                                >
                                    {aiBandAvg !== null
                                        ? aiBandAvg.toFixed(1)
                                        : '—'}
                                </strong>
                            </div>
                            <div>
                                <div
                                    style={{
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    GV Band TB
                                </div>
                                <strong
                                    style={{
                                        fontSize: 16,
                                        color: 'var(--color-brand-secondary)',
                                    }}
                                >
                                    {teacherBandAvg !== null
                                        ? teacherBandAvg.toFixed(1)
                                        : '—'}
                                </strong>
                            </div>
                        </div>
                    )}

                    <div className={s.progressSection}>
                        <div className={s.progressHeader}>
                            <span>Tiến độ rà soát</span>
                            <strong>
                                {gradedCount} / {questionsCount} câu
                            </strong>
                        </div>
                        <div className={s.progressBar}>
                            <div
                                className={`${s.progressFill} ${
                                    allGraded
                                        ? s.progressComplete
                                        : s.progressPending
                                }`}
                                style={{ width: `${progressPct}%` }}
                            />
                        </div>
                    </div>

                    <div
                        className={
                            allGraded ? s.statusComplete : s.statusPending
                        }
                    >
                        {questionsCount === 0
                            ? 'Không có câu hỏi'
                            : allGraded
                              ? 'Đã rà soát đủ tất cả câu hỏi'
                              : `Còn ${questionsCount - gradedCount} câu chưa xác nhận`}
                    </div>

                    {questions.length > 0 && (
                        <div className={s.jumpSection}>
                            <span className={s.jumpLabel}>
                                Chuyển nhanh đến câu hỏi
                            </span>
                            <div className={s.jumpGrid}>
                                {questions.map((q) => (
                                    <button
                                        key={q.questionId}
                                        type="button"
                                        className={`${s.jumpPill} ${
                                            q.reviewed ? s.jumpPillDone : ''
                                        } ${
                                            activeQuestionNumber === q.number
                                                ? s.jumpPillActive
                                                : ''
                                        }`}
                                        onClick={() =>
                                            onJumpToQuestion?.(q.number)
                                        }
                                        title={`Câu ${q.number}${q.reviewed ? ' (Đã xác nhận)' : ' (Chưa chấm)'}`}
                                    >
                                        {q.number}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {!readOnly && hasAiSuggestions && onApplyAllAi && (
                        <ButtonGhost
                            size="sm"
                            onClick={onApplyAllAi}
                            disabled={submitting}
                        >
                            Áp dụng gợi ý AI toàn bài
                        </ButtonGhost>
                    )}

                    {draftSavedAt && !readOnly && (
                        <div
                            style={{
                                fontSize: 12,
                                color: 'var(--color-text-secondary)',
                                textAlign: 'center',
                            }}
                        >
                            Đã lưu nháp cục bộ lúc {draftSavedAt}
                        </div>
                    )}

                    {!readOnly && onSubmit && (
                        <div className={s.sidebarSubmitWrap}>
                            <ButtonPrimary
                                onClick={onSubmit}
                                loading={submitting}
                                loadingText="Đang gửi điểm..."
                                variant="solid"
                                block
                            >
                                Hoàn tất chấm điểm
                            </ButtonPrimary>
                        </div>
                    )}
                </div>
            </Card>

            <Card variant="glass" mode={mode} className={s.tipsCard}>
                <h2 className={s.panelHeading}>Hướng dẫn &amp; Phím tắt</h2>
                <ul className={s.tipsList}>
                    <li>Nhấn J / K để chuyển nhanh giữa các câu hỏi</li>
                    <li>Tham khảo điểm và rubric gợi ý từ AI trước khi chốt</li>
                    <li>Band score nằm trong khoảng 0–9 (bước nhảy 0.5)</li>
                    <li>Điểm nháp được tự động lưu trên trình duyệt</li>
                </ul>
            </Card>
        </div>
    )
}
