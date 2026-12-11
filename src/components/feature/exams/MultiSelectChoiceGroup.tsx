import type { Question } from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'
import s from './MultiSelectChoiceGroup.module.css'

export type EnhancedMultiChoiceQuestion = Question & { globalNumber: number }

interface MultiSelectChoiceGroupProps {
    questions: [EnhancedMultiChoiceQuestion, EnhancedMultiChoiceQuestion]
    answers: Record<string, string | undefined>
    onAnswerChange: (questionId: string, value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

function cleanChooseTwoPrompt(text: string | null | undefined): string {
    if (!text) return ''
    return text.replace(/\s*\((?:first|second)\s+choice[^)]*\)\s*$/i, '').trim()
}

export default function MultiSelectChoiceGroup({
    questions,
    answers,
    onAnswerChange,
    registerRef,
    reviewed,
    onToggleReview,
}: MultiSelectChoiceGroupProps) {
    const [q1, q2] = questions
    const options = q1.options ?? []

    const selectedKeys = [answers[q1.id], answers[q2.id]]
        .map((v) => (v ? String(v).trim() : ''))
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)

    const maxSelections = 2
    const atLimit = selectedKeys.length >= maxSelections
    const promptText =
        cleanChooseTwoPrompt(q1.questionText) ||
        cleanChooseTwoPrompt(q2.questionText) ||
        `Questions ${q1.globalNumber}–${q2.globalNumber}`

    const q1Reviewed = Boolean(reviewed?.has(q1.globalNumber))
    const q2Reviewed = Boolean(reviewed?.has(q2.globalNumber))
    const isReviewed = q1Reviewed || q2Reviewed

    const handleFlagToggle = () => {
        if (!onToggleReview) return
        if (q1Reviewed === q2Reviewed) {
            onToggleReview(q1.globalNumber)
            if (q2.globalNumber !== q1.globalNumber) {
                onToggleReview(q2.globalNumber)
            }
        } else if (isReviewed) {
            if (q1Reviewed) onToggleReview(q1.globalNumber)
            if (q2Reviewed) onToggleReview(q2.globalNumber)
        }
    }

    const handleToggleOption = (optKey: string) => {
        const exists = selectedKeys.includes(optKey)
        let nextKeys: string[]

        if (exists) {
            nextKeys = selectedKeys.filter((k) => k !== optKey)
        } else {
            if (selectedKeys.length >= maxSelections) {
                return
            }
            nextKeys = [...selectedKeys, optKey]
        }

        const sorted = [...nextKeys].sort((a, b) => a.localeCompare(b))
        onAnswerChange(q1.id, sorted[0] ?? '')
        onAnswerChange(q2.id, sorted[1] ?? '')
    }

    if (options.length === 0) {
        return (
            <div className={s.emptyNotice}>
                No options available for these questions.
            </div>
        )
    }

    return (
        <div
            className={s.questionBlock}
            ref={(el) => {
                registerRef(q1.id, el)
                registerRef(q2.id, el)
            }}
        >
            <div className={s.questionHeader}>
                <div className={s.questionHeaderLeft}>
                    <span className={s.numberBadge}>
                        {q1.globalNumber}–{q2.globalNumber}
                    </span>
                    <div className={s.promptBlock}>
                        <div className={s.questionText}>{promptText}</div>
                        <span
                            className={`${s.selectionCounter} ${
                                atLimit ? s.selectionCounterComplete : ''
                            }`}
                        >
                            Selected {selectedKeys.length} / {maxSelections}
                        </span>
                    </div>
                </div>
                <FlagReviewButton
                    isReviewed={isReviewed}
                    onToggle={onToggleReview ? handleFlagToggle : undefined}
                />
            </div>

            <div
                className={s.optionsList}
                role="group"
                aria-label={`Questions ${q1.globalNumber} to ${q2.globalNumber}`}
            >
                {options.map((option, idx) => {
                    const optKey = option.key || String.fromCharCode(65 + idx)
                    const isSelected = selectedKeys.includes(optKey)
                    const isDisabled = atLimit && !isSelected

                    return (
                        <div
                            key={optKey || `opt-${idx}`}
                            role="checkbox"
                            aria-checked={isSelected}
                            aria-disabled={isDisabled}
                            tabIndex={isDisabled ? -1 : 0}
                            className={`${s.optionCard} ${
                                isSelected ? s.selected : ''
                            } ${isDisabled ? s.disabled : ''}`}
                            onClick={() => {
                                if (!isDisabled) handleToggleOption(optKey)
                            }}
                            onKeyDown={(e) => {
                                if (
                                    !isDisabled &&
                                    (e.key === ' ' || e.key === 'Enter')
                                ) {
                                    e.preventDefault()
                                    handleToggleOption(optKey)
                                }
                            }}
                        >
                            <span className={s.optionKeyBadge}>{optKey}</span>
                            <span className={s.optionText}>{option.text}</span>
                            <div className={s.selectionIndicator}>
                                <div className={s.checkboxSquare}>
                                    {isSelected && (
                                        <svg
                                            width="12"
                                            height="12"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden="true"
                                        >
                                            <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                    )}
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
