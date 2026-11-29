import s from './SentenceCompletionQuestion.module.css'
import type { Question } from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'

interface SentenceCompletionQuestionProps {
    question: Question & { globalNumber: number }
    value: string
    onChange: (value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    isReviewed?: boolean
    onToggleReview?: () => void
}

function normalizePromptText(text: string | null | undefined): string {
    if (!text) return ''
    return text.replace(/(?:\[|\]|_)*_{2,}(?:\[|\]|_)*/g, '______')
}

export default function SentenceCompletionQuestion({
    question,
    value,
    onChange,
    registerRef,
    isReviewed,
    onToggleReview,
}: SentenceCompletionQuestionProps) {
    const promptText = normalizePromptText(question.questionText)
    const displayNum = question.globalNumber ?? question.orderNumber ?? 1

    return (
        <div
            className={s.questionBlock}
            ref={(el) => registerRef(question.id, el)}
        >
            <div className={s.headerRow}>
                <label htmlFor={`sc-${question.id}`} className={s.questionText}>
                    <strong>{displayNum}.</strong> {promptText}
                </label>
                <FlagReviewButton
                    isReviewed={isReviewed}
                    onToggle={onToggleReview}
                />
            </div>
            <input
                id={`sc-${question.id}`}
                type="text"
                className={s.inputField}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Your answer..."
                autoComplete="off"
            />
        </div>
    )
}
