import React, { useEffect, useState } from 'react'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import s from './CueCardViewer.module.css'

interface CueCardViewerProps {
    partNumber: 1 | 2 | 3
    title: string
    instructions: string
    questions: string[]
    imageUrl?: string | null
    prepTime?: number // seconds for Part 2
    speakTime?: number // seconds
}

function formatDurationShort(seconds: number): string {
    if (seconds >= 60 && seconds % 60 === 0) {
        const mins = seconds / 60
        return `${mins} min`
    }
    return `${seconds} sec`
}

function formatCountdown(seconds: number): string {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
}

export const CueCardViewer = React.memo(
    ({
        partNumber,
        title,
        instructions,
        questions,
        imageUrl,
        prepTime,
        speakTime,
    }: CueCardViewerProps) => {
        const [isZoomed, setIsZoomed] = useState(false)
        const [prepRemaining, setPrepRemaining] = useState<number>(
            prepTime ?? 60
        )
        const [isPrepRunning, setIsPrepRunning] = useState(false)
        const [notesOpen, setNotesOpen] = useState(true)
        const [scratchpad, setScratchpad] = useState('')

        useEffect(() => {
            setIsPrepRunning(false)
            setPrepRemaining(prepTime ?? 60)
        }, [partNumber, title, prepTime])

        useEffect(() => {
            if (!isPrepRunning) return
            if (prepRemaining <= 0) {
                setIsPrepRunning(false)
                return
            }

            const timer = window.setInterval(() => {
                setPrepRemaining((prev) => {
                    if (prev <= 1) {
                        setIsPrepRunning(false)
                        return 0
                    }
                    return prev - 1
                })
            }, 1000)

            return () => window.clearInterval(timer)
        }, [isPrepRunning, prepRemaining])

        useEffect(() => {
            if (!isZoomed) return
            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape') {
                    setIsZoomed(false)
                }
            }
            window.addEventListener('keydown', handleKeyDown)
            return () => window.removeEventListener('keydown', handleKeyDown)
        }, [isZoomed])

        const hasPrep = typeof prepTime === 'number' && prepTime > 0
        const hasSpeak = typeof speakTime === 'number' && speakTime > 0
        const timingSummaryParts: string[] = []
        if (hasPrep) {
            timingSummaryParts.push(`Prep: ${formatDurationShort(prepTime)}`)
        }
        if (hasSpeak) {
            timingSummaryParts.push(`Speak: ${formatDurationShort(speakTime)}`)
        }

        const prepProgress = hasPrep
            ? Math.min(100, Math.max(0, (prepRemaining / prepTime) * 100))
            : 0

        const cleanInstructions = instructions.trim()
        const filteredQuestions = questions.filter((q) => q.trim().length > 0)

        return (
            <div className={s.container}>
                <div className={s.header}>
                    <div className={s.headerTop}>
                        <span className={s.partBadge}>
                            Speaking Part {partNumber}
                        </span>
                        {timingSummaryParts.length > 0 && (
                            <span className={s.partMeta}>
                                {timingSummaryParts.join(' · ')}
                            </span>
                        )}
                    </div>

                    {title && <h3 className={s.title}>{title}</h3>}
                </div>

                {cleanInstructions && (
                    <div className={s.instructions}>{cleanInstructions}</div>
                )}

                {imageUrl && (
                    <div className={s.imageWrapper}>
                        <StyledTooltip content="Click to enlarge visual">
                            <button
                                type="button"
                                className={s.imageZoomBtn}
                                onClick={() => setIsZoomed(true)}
                                aria-label="Enlarge cue card visual"
                            >
                                <img
                                    src={imageUrl}
                                    alt="Cue card visual"
                                    className={s.image}
                                />
                                <span className={s.zoomHintPill}>
                                    <svg
                                        width="13"
                                        height="13"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.1"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <circle cx="11" cy="11" r="8" />
                                        <line
                                            x1="21"
                                            y1="21"
                                            x2="16.65"
                                            y2="16.65"
                                        />
                                        <line x1="11" y1="8" x2="11" y2="14" />
                                        <line x1="8" y1="11" x2="14" y2="11" />
                                    </svg>
                                    <span>Enlarge visual</span>
                                </span>
                            </button>
                        </StyledTooltip>
                    </div>
                )}

                <div className={s.questionsBox}>
                    <div className={s.questionsBoxHeader}>
                        <span className={s.questionsBoxTitle}>
                            {partNumber === 2
                                ? 'Topic Card'
                                : 'Part Question Overview'}
                        </span>
                        <span className={s.questionsCountPill}>
                            {filteredQuestions.length}{' '}
                            {filteredQuestions.length === 1
                                ? 'prompt'
                                : 'prompts'}
                        </span>
                    </div>

                    <div className={s.questionsList}>
                        {filteredQuestions.map((q, idx) => (
                            <div key={idx} className={s.questionItem}>
                                {partNumber === 2 ? (
                                    <span
                                        className={s.bulletDot}
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <span className={s.questionIndexBadge}>
                                        Q{idx + 1}
                                    </span>
                                )}
                                <span className={s.questionPromptText}>
                                    {q}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {hasPrep && (
                    <section
                        className={s.prepWorkspace}
                        aria-label="Part 2 preparation timer and scratchpad"
                    >
                        <div className={s.prepTimerRow}>
                            <div className={s.prepTimerMeta}>
                                <span className={s.prepTimerLabel}>
                                    Preparation Timer
                                </span>
                                <span
                                    className={`${s.prepCountdown} ${
                                        prepRemaining === 0
                                            ? s.prepCountdownDone
                                            : ''
                                    }`}
                                    aria-live="polite"
                                >
                                    {formatCountdown(prepRemaining)}
                                </span>
                            </div>

                            <div className={s.prepControls}>
                                <button
                                    type="button"
                                    className={s.prepPrimaryBtn}
                                    onClick={() =>
                                        setIsPrepRunning((prev) => {
                                            if (!prev && prepRemaining === 0) {
                                                setPrepRemaining(prepTime)
                                            }
                                            return !prev
                                        })
                                    }
                                >
                                    {isPrepRunning
                                        ? 'Pause'
                                        : prepRemaining < prepTime &&
                                            prepRemaining > 0
                                          ? 'Resume'
                                          : `Start ${formatCountdown(prepTime)} Prep`}
                                </button>

                                <button
                                    type="button"
                                    className={s.prepResetBtn}
                                    onClick={() => {
                                        setIsPrepRunning(false)
                                        setPrepRemaining(prepTime)
                                    }}
                                    disabled={
                                        !isPrepRunning &&
                                        prepRemaining === prepTime
                                    }
                                >
                                    Reset
                                </button>
                            </div>
                        </div>

                        <div className={s.prepProgressTrack} aria-hidden="true">
                            <div
                                className={s.prepProgressFill}
                                style={{ width: `${prepProgress}%` }}
                            />
                        </div>

                        <div className={s.notesHeaderRow}>
                            <label
                                htmlFor={`speaking-notes-part-${partNumber}`}
                                className={s.notesLabel}
                            >
                                Scratchpad Notes (optional)
                            </label>
                            <button
                                type="button"
                                className={s.notesToggleBtn}
                                onClick={() => setNotesOpen((prev) => !prev)}
                                aria-expanded={notesOpen}
                            >
                                {notesOpen ? 'Hide notes' : 'Show notes'}
                            </button>
                        </div>

                        {notesOpen && (
                            <textarea
                                id={`speaking-notes-part-${partNumber}`}
                                className={s.notesTextarea}
                                value={scratchpad}
                                onChange={(e) => setScratchpad(e.target.value)}
                                placeholder="Jot down quick keywords during your 1-minute preparation..."
                                rows={4}
                                spellCheck={false}
                            />
                        )}
                    </section>
                )}

                {(hasPrep || hasSpeak) && (
                    <div className={s.timeInfo}>
                        {hasPrep && (
                            <div className={s.timePill}>
                                <svg
                                    width="15"
                                    height="15"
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
                                <span className={s.timeLabel}>
                                    Preparation time:
                                </span>
                                <strong className={s.timeValue}>
                                    {prepTime} seconds
                                </strong>
                            </div>
                        )}
                        {hasSpeak && (
                            <div className={s.timePill}>
                                <svg
                                    width="15"
                                    height="15"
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
                                <span className={s.timeLabel}>
                                    Speaking time:
                                </span>
                                <strong className={s.timeValue}>
                                    {speakTime} seconds
                                </strong>
                            </div>
                        )}
                    </div>
                )}

                {isZoomed && imageUrl && (
                    <div
                        className={s.lightboxBackdrop}
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Speaking Part ${partNumber} visual preview`}
                        onClick={() => setIsZoomed(false)}
                    >
                        <div
                            className={s.lightboxCard}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className={s.lightboxHeader}>
                                <span className={s.lightboxTitle}>
                                    Speaking Part {partNumber} Visual
                                </span>
                                <button
                                    type="button"
                                    className={s.lightboxCloseBtn}
                                    onClick={() => setIsZoomed(false)}
                                    aria-label="Close visual preview"
                                >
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
                                </button>
                            </div>
                            <div className={s.lightboxBody}>
                                <img
                                    src={imageUrl}
                                    alt="Cue card visual enlarged"
                                    className={s.lightboxImage}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        )
    }
)
