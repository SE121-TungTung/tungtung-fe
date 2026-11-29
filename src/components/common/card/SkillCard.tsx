import React from 'react'
import { SkillIllustration, type SkillAccent } from './SkillIllustrations'
import s from './SkillCard.module.css'

export interface SkillCardProps {
    skillName: string
    icon?: React.ReactNode
    eyebrow?: string
    subtitle?: string
    countLabel?: string
    ctaLabel?: string
    accent?: SkillAccent
    illustration?: React.ReactNode
    onClick?: () => void
    className?: string
}

const ACCENT_CLASS_MAP: Record<SkillAccent, string> = {
    listening: s.accentListening,
    reading: s.accentReading,
    writing: s.accentWriting,
    speaking: s.accentSpeaking,
}

export default function SkillCard({
    skillName,
    icon,
    eyebrow,
    subtitle,
    countLabel,
    ctaLabel = 'Khám phá đề thi',
    accent = 'reading',
    illustration,
    onClick,
    className = '',
}: SkillCardProps) {
    const accentClass = ACCENT_CLASS_MAP[accent]

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (!onClick) return
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
        }
    }

    return (
        <div
            className={`${s.card} ${accentClass} ${className}`}
            onClick={onClick}
            onKeyDown={handleKeyDown}
            role="button"
            tabIndex={0}
            aria-label={countLabel ? `${skillName} — ${countLabel}` : skillName}
        >
            {/* Ambient refracted glow behind frosted glass */}
            <div className={s.glassAura} aria-hidden="true" />
            {/* Diagonal specular glass sheen */}
            <div className={s.glassSheen} aria-hidden="true" />

            <div className={s.contentCol}>
                <div className={s.headerRow}>
                    {eyebrow && <span className={s.eyebrow}>{eyebrow}</span>}
                    {countLabel && (
                        <span className={s.countPill}>{countLabel}</span>
                    )}
                </div>

                <h3 className={s.skillName}>{skillName}</h3>
                {subtitle && <p className={s.subtitle}>{subtitle}</p>}

                <div className={s.footerCta}>
                    <span>{ctaLabel}</span>
                    <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={s.ctaArrow}
                        aria-hidden="true"
                    >
                        <line x1="5" y1="12" x2="19" y2="12" />
                        <polyline points="12 5 19 12 12 19" />
                    </svg>
                </div>
            </div>

            {/* Dimensional 3D-styled illustration anchored at bottom-right */}
            <div className={s.visualCorner} aria-hidden="true">
                {illustration ?? (
                    <SkillIllustration
                        kind={accent}
                        className={s.illustrationSvg}
                    />
                )}
                {!illustration && icon && (
                    <span className={s.srOnlyFallback}>{icon}</span>
                )}
            </div>
        </div>
    )
}
