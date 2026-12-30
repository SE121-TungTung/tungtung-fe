import type { SectionBundleBankItem } from '@/types/contentBank.types'
import { SkillArea } from '@/types/test.types'
import { getDifficultyBadgeMeta } from '../examCardMeta'
import {
    estimateSectionMinutes,
    formatPartLabel,
    formatQuestionTypeChip,
} from './bankLabels'
import s from './BankCardUnified.module.css'

interface SectionBundleCardProps {
    item: SectionBundleBankItem
    busy?: boolean
    viewMode?: 'grid' | 'list'
    onPractice: (item: SectionBundleBankItem) => void
}

function SkillIcon({ isListening }: { isListening: boolean }) {
    if (isListening) {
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
                <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
        )
    }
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
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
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

export default function SectionBundleCard({
    item,
    busy = false,
    viewMode = 'grid',
    onPractice,
}: SectionBundleCardProps) {
    const isListening = item.skill.toLowerCase() === SkillArea.LISTENING
    const accentClass = isListening ? s.accent_listening : s.accent_reading
    const difficultyMeta = getDifficultyBadgeMeta(
        item.difficulty_level,
        item.target_band_min,
        item.target_band_max
    )
    const minutes = estimateSectionMinutes(
        item.skill,
        item.question_count,
        item.duration_seconds
    )
    const visibleTypes = item.question_types.slice(
        0,
        viewMode === 'list' ? 5 : 3
    )
    const overflowCount = Math.max(
        0,
        item.question_types.length - visibleTypes.length
    )
    const subtitle = [item.source_test_title || item.source, item.topic]
        .filter(Boolean)
        .join(' · ')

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
                <span>~{minutes} phút</span>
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
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
                <span>{item.question_count} câu hỏi</span>
            </span>
        </div>
    )

    if (viewMode === 'list') {
        return (
            <article
                className={`${s.rowCard} ${accentClass}`}
                data-testid="section-bundle-card"
            >
                <div className={s.glassAura} aria-hidden="true" />
                <div className={s.glassSheen} aria-hidden="true" />

                <div className={s.rowMain}>
                    <div className={s.badgeStrip}>
                        <span className={s.skillPill}>
                            <SkillIcon isListening={isListening} />
                            <span>
                                {formatPartLabel(item.skill, item.part_number)}
                            </span>
                        </span>
                        <span
                            className={`${s.difficultyPill} ${s[`tone_${difficultyMeta.tone}`] ?? s.tone_neutral}`}
                        >
                            {difficultyMeta.fullLabel}
                        </span>
                        {item.user_attempted && (
                            <span className={s.statusPill}>Đã làm</span>
                        )}
                    </div>

                    <h3 className={s.title} title={item.title}>
                        {item.title}
                    </h3>
                    {subtitle && <p className={s.description}>{subtitle}</p>}

                    {visibleTypes.length > 0 && (
                        <div className={s.chipRow}>
                            {visibleTypes.map((qt) => (
                                <span key={qt} className={s.metaChip}>
                                    {formatQuestionTypeChip(qt)}
                                </span>
                            ))}
                            {overflowCount > 0 && (
                                <span className={s.metaChip}>
                                    +{overflowCount}
                                </span>
                            )}
                        </div>
                    )}
                    {specsContent}
                </div>

                <div className={s.rowActions}>
                    <button
                        type="button"
                        className={s.primaryBtn}
                        disabled={busy}
                        onClick={() => onPractice(item)}
                    >
                        <span>{busy ? 'Đang tạo...' : 'Luyện ngay'}</span>
                        <ArrowIcon />
                    </button>
                </div>
            </article>
        )
    }

    return (
        <article
            className={`${s.card} ${accentClass}`}
            data-testid="section-bundle-card"
        >
            <div className={s.glassAura} aria-hidden="true" />
            <div className={s.glassSheen} aria-hidden="true" />

            <header className={s.cardHeader}>
                <span className={s.skillPill}>
                    <SkillIcon isListening={isListening} />
                    <span>{formatPartLabel(item.skill, item.part_number)}</span>
                </span>
                <div className={s.badgeGroup}>
                    {item.user_attempted && (
                        <span className={s.statusPill}>Đã làm</span>
                    )}
                    <span
                        className={`${s.difficultyPill} ${s[`tone_${difficultyMeta.tone}`] ?? s.tone_neutral}`}
                    >
                        {difficultyMeta.fullLabel}
                    </span>
                </div>
            </header>

            <div className={s.bodySection}>
                <h3 className={s.title} title={item.title}>
                    {item.title}
                </h3>
                {subtitle && <p className={s.description}>{subtitle}</p>}
                {visibleTypes.length > 0 && (
                    <div className={s.chipRow}>
                        {visibleTypes.map((qt) => (
                            <span key={qt} className={s.metaChip}>
                                {formatQuestionTypeChip(qt)}
                            </span>
                        ))}
                        {overflowCount > 0 && (
                            <span className={s.metaChip}>+{overflowCount}</span>
                        )}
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
                    <span>{busy ? 'Đang tạo...' : 'Luyện ngay'}</span>
                    <ArrowIcon />
                </button>
            </footer>
        </article>
    )
}
