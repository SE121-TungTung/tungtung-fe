import React, { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import s from './PromptViewer.module.css'

interface PromptViewerProps {
    taskNumber: 1 | 2
    title: string
    prompt: string
    imageUrl?: string | null
    onImageClick?: (imageUrl: string) => void
}

export const PromptViewer = React.memo(
    ({
        taskNumber,
        title,
        prompt,
        imageUrl,
        onImageClick,
    }: PromptViewerProps) => {
        const [isZoomed, setIsZoomed] = useState(false)
        const minWords = taskNumber === 1 ? 150 : 250
        const suggestedMinutes = taskNumber === 1 ? 20 : 40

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

        const handleOpenImage = () => {
            if (!imageUrl) return
            onImageClick?.(imageUrl)
            setIsZoomed(true)
        }

        return (
            <div className={s.container}>
                <div className={s.header}>
                    <div className={s.headerTop}>
                        <span className={s.taskBadge}>
                            Writing Task {taskNumber}
                        </span>
                        <span className={s.taskMeta}>
                            {suggestedMinutes} min · Min {minWords} words
                        </span>
                    </div>

                    {title && <h3 className={s.title}>{title}</h3>}

                    <div className={s.cbtInstruction}>
                        <p className={s.cbtInstructionLine}>
                            You should spend about{' '}
                            <strong>{suggestedMinutes} minutes</strong> on this
                            task.
                        </p>
                        <p className={s.cbtInstructionLine}>
                            Write at least <strong>{minWords} words</strong>.
                        </p>
                    </div>
                </div>

                {imageUrl && (
                    <div className={s.imageWrapper}>
                        <StyledTooltip content="Click to enlarge visual">
                            <button
                                type="button"
                                className={s.imageZoomBtn}
                                onClick={handleOpenImage}
                                aria-label="Enlarge Task visual"
                            >
                                <img
                                    src={imageUrl}
                                    alt="Task visual"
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
                                    <span>Enlarge diagram</span>
                                </span>
                            </button>
                        </StyledTooltip>
                    </div>
                )}

                <div className={s.promptContent}>
                    <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                            p: ({ children }) => (
                                <p className={s.paragraph}>{children}</p>
                            ),
                            strong: ({ children }) => (
                                <strong className={s.bold}>{children}</strong>
                            ),
                            ul: ({ children }) => (
                                <ul className={s.list}>{children}</ul>
                            ),
                            li: ({ children }) => (
                                <li className={s.listItem}>{children}</li>
                            ),
                        }}
                    >
                        {prompt}
                    </ReactMarkdown>
                </div>

                <div className={s.requirements}>
                    <div className={s.requirementPill}>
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
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                        <span className={s.requirementLabel}>
                            Minimum words:
                        </span>
                        <strong className={s.requirementValue}>
                            {minWords}+ words
                        </strong>
                    </div>

                    <div className={s.requirementPill}>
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
                        <span className={s.requirementLabel}>
                            Suggested time:
                        </span>
                        <strong className={s.requirementValue}>
                            {suggestedMinutes} minutes
                        </strong>
                    </div>
                </div>

                {isZoomed && imageUrl && (
                    <div
                        className={s.lightboxBackdrop}
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Writing Task ${taskNumber} visual preview`}
                        onClick={() => setIsZoomed(false)}
                    >
                        <div
                            className={s.lightboxCard}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className={s.lightboxHeader}>
                                <span className={s.lightboxTitle}>
                                    Writing Task {taskNumber} Visual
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
                                    alt="Task visual enlarged"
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
