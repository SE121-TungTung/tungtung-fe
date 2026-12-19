import { useQuery } from '@tanstack/react-query'
import {
    getMyQuotas,
    type UserQuotaMetric,
    type UserQuotasResponse,
} from '@/lib/users'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import Card from '@/components/common/card/Card'
import { formatResetCountdown } from '@/utils/quotaFormat'
import s from './QuotaUsageCard.module.css'

interface QuotaDescriptor {
    key: Exclude<keyof UserQuotasResponse, 'role' | 'is_freemium'>
    label: string
    unit: string
}

const QUOTA_ITEMS: QuotaDescriptor[] = [
    { key: 'chatbot', label: 'AI Chatbot RAG', unit: 'lượt' },
    { key: 'ai_grader', label: 'AI Chấm bài thi', unit: 'lượt' },
    { key: 'pronunciation', label: 'Luyện phát âm IPA', unit: 'lượt' },
    {
        key: 'flashcard_ai_generate',
        label: 'Flashcard AI tạo thẻ',
        unit: 'lượt',
    },
    {
        key: 'flashcard_ai_quiz',
        label: 'Flashcard AI Quiz/Game',
        unit: 'lượt',
    },
    {
        key: 'flashcard_ai_insight',
        label: 'Flashcard AI Insight',
        unit: 'lượt',
    },
    {
        key: 'flashcard_reviews',
        label: 'Lượt ôn Flashcard FSRS',
        unit: 'lượt',
    },
    { key: 'flashcard_decks', label: 'Bộ thẻ cá nhân', unit: 'bộ' },
    { key: 'adaptive_quiz', label: 'Đánh giá năng lực CAT', unit: 'lượt' },
]

function calcPercent(used: number, limit: number | null): number {
    if (!limit || limit <= 0) return 0
    return Math.min(100, Math.round((used / limit) * 100))
}

export default function QuotaUsageCard() {
    const user = useSession((st) => st.user)
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data, isLoading, isError } = useQuery<UserQuotasResponse>({
        queryKey: ['my_quotas', user?.id],
        queryFn: getMyQuotas,
        enabled: Boolean(user?.id),
    })

    const visibleItems = QUOTA_ITEMS.filter((item) => {
        if (!data) return false
        const metric = data[item.key] as UserQuotaMetric | undefined
        return metric !== undefined && metric !== null
    })

    return (
        <Card title="Hạn mức sử dụng" variant="glass" mode={uiMode}>
            {isLoading ? (
                <div className={s.skeletonGrid} aria-busy="true">
                    {[0, 1, 2, 3].map((idx) => (
                        <div key={idx} className={s.skeletonItem} />
                    ))}
                </div>
            ) : isError || !data ? (
                <p className={s.statusText}>
                    Không thể tải thông tin hạn mức lúc này.
                </p>
            ) : (
                <div className={s.grid}>
                    {visibleItems.map((item) => {
                        const metric = data[item.key] as UserQuotaMetric
                        const pct = calcPercent(metric.used, metric.limit)
                        const isNearLimit =
                            !metric.unlimited &&
                            metric.limit !== null &&
                            metric.limit > 0 &&
                            pct >= 85
                        const resetText = formatResetCountdown(
                            metric.reset_in_seconds
                        )

                        return (
                            <div key={item.key} className={s.item}>
                                <div className={s.itemHeader}>
                                    <span className={s.label}>
                                        {item.label}
                                    </span>
                                    {metric.unlimited ? (
                                        <span className={s.unlimitedPill}>
                                            Không giới hạn
                                        </span>
                                    ) : (
                                        <span className={s.value}>
                                            {metric.used}/{metric.limit ?? '--'}{' '}
                                            {item.unit}
                                        </span>
                                    )}
                                </div>

                                {!metric.unlimited && (
                                    <div className={s.progressTrack}>
                                        <div
                                            className={`${s.progressFill} ${isNearLimit ? s.progressFillWarn : ''}`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                )}

                                <div className={s.metaRow}>
                                    <span>
                                        {metric.unlimited
                                            ? 'Không giới hạn lượt sử dụng'
                                            : metric.remaining !== null
                                              ? `Còn ${metric.remaining} ${item.unit}`
                                              : 'Đang cập nhật'}
                                    </span>
                                    {resetText && <span>{resetText}</span>}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </Card>
    )
}
