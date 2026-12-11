import { useMemo } from 'react'
import s from './EssayQuestion.module.css'

interface EssayQuestionProps {
    questionId: string
    questionNumber: number
    questionText: string
    value: string
    onChange: (value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    minWords?: number
    maxWords?: number
    hideHeader?: boolean
}

export function EssayQuestion({
    questionId,
    questionNumber,
    questionText,
    value,
    onChange,
    registerRef,
    minWords = 150,
    hideHeader = false,
}: EssayQuestionProps) {
    const wordCount = useMemo(() => {
        const trimmed = value.trim()
        if (!trimmed) return 0
        return trimmed.split(/\s+/).filter(Boolean).length
    }, [value])

    const charCount = value.length
    const hasMetMinimum = wordCount >= minWords

    return (
        <div
            ref={(el) => registerRef(questionId, el)}
            className={s.essayContainer}
        >
            <div className={s.essayToolbar}>
                <div className={s.toolbarLeft}>
                    {!hideHeader && questionText ? (
                        <p className={s.questionText}>
                            <strong>{questionNumber}.</strong> {questionText}
                        </p>
                    ) : (
                        <span className={s.editorLabel}>Your Response</span>
                    )}
                </div>

                <div
                    className={`${s.wordCountPill} ${
                        hasMetMinimum
                            ? s.wordCountPillMet
                            : wordCount > 0
                              ? s.wordCountPillActive
                              : ''
                    }`}
                    aria-live="polite"
                >
                    <span className={s.wordCountNum}>{wordCount}</span>
                    <span className={s.wordCountTarget}>
                        / {minWords}+ words
                    </span>
                </div>
            </div>

            <div className={s.textareaWrap}>
                <textarea
                    id={`essay-editor-${questionId}`}
                    className={s.essayTextarea}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="Type your response here..."
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    aria-label="Essay response editor"
                />
            </div>

            <div className={s.essayFooterBar}>
                <div className={s.footerStats}>
                    <span>
                        Words: <strong>{wordCount}</strong>
                    </span>
                    <span className={s.statDivider} aria-hidden="true">
                        ·
                    </span>
                    <span>
                        Characters: <strong>{charCount}</strong>
                    </span>
                </div>

                <span
                    className={`${s.requirementStatus} ${
                        hasMetMinimum ? s.requirementStatusMet : ''
                    }`}
                >
                    {hasMetMinimum
                        ? `Minimum word count met (${minWords}+ words)`
                        : `Minimum required: ${minWords} words`}
                </span>
            </div>
        </div>
    )
}
