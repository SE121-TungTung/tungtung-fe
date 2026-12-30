import type {
    SpeakingCueCardBankItem,
    SpeakingPracticeMode,
    SpeakingTopicBankItem,
} from '@/types/contentBank.types'
import { formatFacetLabel } from './bankLabels'
import s from './BankCardUnified.module.css'

function MicIcon() {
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
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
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

interface SpeakingTopicsGridProps {
    topics: SpeakingTopicBankItem[]
    busyKey: string | null
    viewMode?: 'grid' | 'list'
    onPracticeTopic: (topic: string) => void
}

export function SpeakingTopicsGrid({
    topics,
    busyKey,
    viewMode = 'grid',
    onPracticeTopic,
}: SpeakingTopicsGridProps) {
    return (
        <>
            {topics.map((item) => {
                const key = `topic:${item.topic}`
                const busy = busyKey === key
                if (viewMode === 'list') {
                    return (
                        <article
                            key={item.topic}
                            className={`${s.rowCard} ${s.accent_speaking}`}
                            data-testid="speaking-topic-card"
                        >
                            <div className={s.glassAura} aria-hidden="true" />
                            <div className={s.glassSheen} aria-hidden="true" />
                            <div className={s.rowMain}>
                                <div className={s.badgeStrip}>
                                    <span className={s.skillPill}>
                                        <MicIcon />
                                        <span>Speaking · Part 1</span>
                                    </span>
                                    <span className={s.neutralPill}>
                                        {item.question_count} câu hỏi
                                    </span>
                                </div>
                                <h3 className={s.title}>{item.topic}</h3>
                                {item.sample_questions.length > 0 && (
                                    <p className={s.description}>
                                        {item.sample_questions
                                            .slice(0, 2)
                                            .join(' · ')}
                                    </p>
                                )}
                            </div>
                            <div className={s.rowActions}>
                                <button
                                    type="button"
                                    className={s.primaryBtn}
                                    disabled={busy}
                                    onClick={() => onPracticeTopic(item.topic)}
                                >
                                    <span>
                                        {busy
                                            ? 'Đang tạo...'
                                            : 'Luyện chủ đề này'}
                                    </span>
                                    <ArrowIcon />
                                </button>
                            </div>
                        </article>
                    )
                }

                return (
                    <article
                        key={item.topic}
                        className={`${s.card} ${s.accent_speaking}`}
                        data-testid="speaking-topic-card"
                    >
                        <div className={s.glassAura} aria-hidden="true" />
                        <div className={s.glassSheen} aria-hidden="true" />

                        <header className={s.cardHeader}>
                            <span className={s.skillPill}>
                                <MicIcon />
                                <span>Speaking · Part 1</span>
                            </span>
                            <span className={s.neutralPill}>
                                {item.question_count} câu hỏi
                            </span>
                        </header>

                        <div className={s.bodySection}>
                            <h3 className={s.title}>{item.topic}</h3>
                            {item.sample_questions.length > 0 && (
                                <ul className={s.previewList}>
                                    {item.sample_questions
                                        .slice(0, 2)
                                        .map((qText, idx) => (
                                            <li key={idx}>{qText}</li>
                                        ))}
                                </ul>
                            )}
                        </div>

                        <div className={s.metaSection}>
                            <div className={s.specsRow}>
                                <span className={s.specItem}>
                                    <span>
                                        {item.sources[0] || 'Kho Speaking'}
                                    </span>
                                </span>
                            </div>
                        </div>

                        <footer className={s.cardFooter}>
                            <button
                                type="button"
                                className={s.primaryBtn}
                                disabled={busy}
                                onClick={() => onPracticeTopic(item.topic)}
                            >
                                <span>
                                    {busy ? 'Đang tạo...' : 'Luyện chủ đề này'}
                                </span>
                                <ArrowIcon />
                            </button>
                        </footer>
                    </article>
                )
            })}
        </>
    )
}

interface SpeakingCueCardsGridProps {
    cueCards: SpeakingCueCardBankItem[]
    busyKey: string | null
    viewMode?: 'grid' | 'list'
    onPracticeCueCard: (id: string, mode: SpeakingPracticeMode) => void
}

export function SpeakingCueCardsGrid({
    cueCards,
    busyKey,
    viewMode = 'grid',
    onPracticeCueCard,
}: SpeakingCueCardsGridProps) {
    return (
        <>
            {cueCards.map((card) => {
                const busyP2 = busyKey === `cue:${card.id}:only_part_2`
                const busyP23 = busyKey === `cue:${card.id}:part_2_3`
                const cardTitle = card.cue_card_title || card.title
                const cleanExcerpt = card.question_text.replace(/\*\*/g, '')

                if (viewMode === 'list') {
                    return (
                        <article
                            key={card.id}
                            className={`${s.rowCard} ${s.accent_speaking}`}
                            data-testid="speaking-cue-card"
                        >
                            <div className={s.glassAura} aria-hidden="true" />
                            <div className={s.glassSheen} aria-hidden="true" />
                            <div className={s.rowMain}>
                                <div className={s.badgeStrip}>
                                    <span className={s.skillPill}>
                                        <MicIcon />
                                        <span>
                                            {formatFacetLabel(
                                                card.category || 'Cue Card'
                                            )}
                                        </span>
                                    </span>
                                    <span className={s.neutralPill}>
                                        +{card.part3_count} câu Part 3
                                    </span>
                                </div>
                                <h3 className={s.title}>{cardTitle}</h3>
                                <p className={s.description}>{cleanExcerpt}</p>
                            </div>
                            <div className={s.rowActions}>
                                <button
                                    type="button"
                                    className={s.secondaryBtn}
                                    disabled={busyP2 || busyP23}
                                    onClick={() =>
                                        onPracticeCueCard(
                                            card.id,
                                            'only_part_2'
                                        )
                                    }
                                >
                                    {busyP2 ? 'Đang tạo...' : 'Chỉ Part 2'}
                                </button>
                                <button
                                    type="button"
                                    className={s.primaryBtn}
                                    disabled={busyP2 || busyP23}
                                    onClick={() =>
                                        onPracticeCueCard(card.id, 'part_2_3')
                                    }
                                >
                                    <span>
                                        {busyP23 ? 'Đang tạo...' : 'Part 2 + 3'}
                                    </span>
                                    <ArrowIcon />
                                </button>
                            </div>
                        </article>
                    )
                }

                return (
                    <article
                        key={card.id}
                        className={`${s.card} ${s.accent_speaking}`}
                        data-testid="speaking-cue-card"
                    >
                        <div className={s.glassAura} aria-hidden="true" />
                        <div className={s.glassSheen} aria-hidden="true" />

                        <header className={s.cardHeader}>
                            <span className={s.skillPill}>
                                <MicIcon />
                                <span>
                                    {formatFacetLabel(
                                        card.category || 'Cue Card'
                                    )}
                                </span>
                            </span>
                            <span className={s.neutralPill}>
                                +{card.part3_count} câu Part 3
                            </span>
                        </header>

                        <div className={s.bodySection}>
                            <h3 className={s.title}>{cardTitle}</h3>
                            <p className={s.description}>{cleanExcerpt}</p>
                        </div>

                        <footer className={s.cardFooter}>
                            <button
                                type="button"
                                className={s.secondaryBtn}
                                disabled={busyP2 || busyP23}
                                onClick={() =>
                                    onPracticeCueCard(card.id, 'only_part_2')
                                }
                            >
                                {busyP2 ? 'Đang tạo...' : 'Chỉ Part 2'}
                            </button>
                            <button
                                type="button"
                                className={s.primaryBtn}
                                disabled={busyP2 || busyP23}
                                onClick={() =>
                                    onPracticeCueCard(card.id, 'part_2_3')
                                }
                            >
                                <span>
                                    {busyP23 ? 'Đang tạo...' : 'Part 2 + 3'}
                                </span>
                                <ArrowIcon />
                            </button>
                        </footer>
                    </article>
                )
            })}
        </>
    )
}
