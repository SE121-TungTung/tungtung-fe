import type { SkillAccent } from '@/components/common/card/SkillIllustrations'
import s from './ExamSectionHeader.module.css'

export interface ExamSectionHeaderProps {
    title: string
    subtitle?: string
    accent?: SkillAccent
    count: number
    onBackClick?: () => void
    backLabel?: string
}

const ACCENT_CLASS_MAP: Record<SkillAccent, string> = {
    listening: s.accentListening,
    reading: s.accentReading,
    writing: s.accentWriting,
    speaking: s.accentSpeaking,
}

export default function ExamSectionHeader({
    title,
    subtitle,
    accent = 'reading',
    count,
    onBackClick,
    backLabel = 'Quay lại',
}: ExamSectionHeaderProps) {
    const accentClass = ACCENT_CLASS_MAP[accent]

    return (
        <header className={`${s.headerBar} ${accentClass}`}>
            <div className={s.headerAura} aria-hidden="true" />
            <div className={s.leadingGroup}>
                {onBackClick && (
                    <>
                        <button
                            type="button"
                            className={s.backBtn}
                            onClick={onBackClick}
                            aria-label={`${backLabel} danh mục kỹ năng`}
                        >
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={s.backArrow}
                                aria-hidden="true"
                            >
                                <line x1="19" y1="12" x2="5" y2="12" />
                                <polyline points="12 19 5 12 12 5" />
                            </svg>
                            <span>{backLabel}</span>
                        </button>
                        <span className={s.headerDivider} aria-hidden="true" />
                    </>
                )}

                <div className={s.titleBlock}>
                    <div className={s.titleRow}>
                        <h2 className={s.title}>{title}</h2>
                        <span className={s.countBadge}>{count} đề thi</span>
                    </div>
                    {subtitle && <p className={s.subtitle}>{subtitle}</p>}
                </div>
            </div>
        </header>
    )
}
