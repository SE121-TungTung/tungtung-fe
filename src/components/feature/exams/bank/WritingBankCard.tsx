import type { WritingBankItem } from '@/types/contentBank.types'
import { QuestionType } from '@/types/test.types'
import { getDifficultyBadgeMeta } from '../examCardMeta'
import { formatFacetLabel, formatWritingCardTitle } from './bankLabels'
import s from './BankCardUnified.module.css'

interface WritingBankCardProps {
    item: WritingBankItem
    busy?: boolean
    viewMode?: 'grid' | 'list'
    onPractice: (item: WritingBankItem) => void
}

function PenIcon() {
    return (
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
            <path d="M12 19l7-7 3 3-7 7-3-3z" />
            <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
            <path d="M2 2l7.586 7.586" />
        </svg>
    )
}

function ArrowIcon() {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={s.ctaArrow}
            aria-hidden="true"
        >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
        </svg>
    )
}

export default function WritingBankCard({
    item,
    busy = false,
    viewMode = 'grid',
    onPractice,
}: WritingBankCardProps) {
    const isTask1 = item.question_type === QuestionType.WRITING_TASK_1
    const difficultyMeta = getDifficultyBadgeMeta(item.difficulty_level)
    const displayTitle = formatWritingCardTitle(item)

    const chips = [
        item.chart_type ? formatFacetLabel(item.chart_type) : null,
        item.essay_type ? formatFacetLabel(item.essay_type) : null,
        item.topic ? item.topic : null,
        isTask1 && item.image_url ? 'Có biểu đồ' : null,
    ].filter((c): c is string => Boolean(c))

    const specsContent = (
        <div className={s.specsRow}>
            <span className={s.specItem}>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{isTask1 ? '20 phút' : '40 phút'}</span>
            </span>
            <span className={s.specItem}>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                </svg>
                <span>{isTask1 ? 'Tối thiểu 150 từ' : 'Tối thiểu 250 từ'}</span>
            </span>
        </div>
    )

    if (viewMode === 'list') {
        return (
            <article
                className={`${s.rowCard} ${s.accent_writing}`}
                data-testid="writing-bank-card"
            >
                <div className={s.glassAura} aria-hidden="true" />
                <div className={s.glassSheen} aria-hidden="true" />

                <div className={s.rowMain}>
                    <div className={s.badgeStrip}>
                        <span className={s.skillPill}>
                            <PenIcon />
                            <span>
                                {isTask1
                                    ? 'Writing · Task 1'
                                    : 'Writing · Task 2'}
                            </span>
                        </span>
                        {item.chart_type && (
                            <span className={s.neutralPill}>
                                {formatFacetLabel(item.chart_type)}
                            </span>
                        )}
                        {item.essay_type && (
                            <span className={s.neutralPill}>
                                {formatFacetLabel(item.essay_type)}
                            </span>
                        )}
                        {item.has_sample_essay && (
                            <span className={s.statusPill}>Có bài mẫu</span>
                        )}
                        <span
                            className={`${s.difficultyPill} ${s[`tone_${difficultyMeta.tone}`] ?? s.tone_neutral}`}
                        >
                            {difficultyMeta.label}
                        </span>
                    </div>

                    <h3 className={s.title} title={displayTitle}>
                        {displayTitle}
                    </h3>
                    <p className={s.description}>{item.question_text}</p>
                    {specsContent}
                </div>

                <div className={s.rowActions}>
                    <button
                        type="button"
                        className={s.primaryBtn}
                        disabled={busy}
                        onClick={() => onPractice(item)}
                    >
                        <span>{busy ? 'Đang tạo...' : 'Luyện viết ngay'}</span>
                        <ArrowIcon />
                    </button>
                </div>
            </article>
        )
    }

    return (
        <article
            className={`${s.card} ${s.accent_writing}`}
            data-testid="writing-bank-card"
        >
            <div className={s.glassAura} aria-hidden="true" />
            <div className={s.glassSheen} aria-hidden="true" />

            <header className={s.cardHeader}>
                <span className={s.skillPill}>
                    <PenIcon />
                    <span>
                        {isTask1 ? 'Writing · Task 1' : 'Writing · Task 2'}
                    </span>
                </span>
                <div className={s.badgeGroup}>
                    {item.has_sample_essay && (
                        <span className={s.statusPill}>Có bài mẫu</span>
                    )}
                    <span
                        className={`${s.difficultyPill} ${s[`tone_${difficultyMeta.tone}`] ?? s.tone_neutral}`}
                    >
                        {difficultyMeta.label}
                    </span>
                </div>
            </header>

            <div className={s.bodySection}>
                <h3 className={s.title} title={displayTitle}>
                    {displayTitle}
                </h3>
                <p className={s.description}>{item.question_text}</p>
                {chips.length > 0 && (
                    <div className={s.chipRow}>
                        {chips.slice(0, 3).map((chip) => (
                            <span key={chip} className={s.metaChip}>
                                {chip}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            <div className={s.metaSection}>{specsContent}</div>

            <footer className={s.cardFooter}>
                <button
                    type="button"
                    className={s.primaryBtn}
                    disabled={busy}
                    onClick={() => onPractice(item)}
                >
                    <span>{busy ? 'Đang tạo...' : 'Luyện viết ngay'}</span>
                    <ArrowIcon />
                </button>
            </footer>
        </article>
    )
}
