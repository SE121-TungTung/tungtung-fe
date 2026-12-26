import s from './TrueFalseNotGivenQuestion.module.css'
import type { Question } from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'

type TfngValue = 'TRUE' | 'FALSE' | 'NOT GIVEN' | null

export interface BinaryChoiceQuestionProps<T extends string> {
    question: Question & { globalNumber: number }
    selectedValue: T | null
    onChange: (value: T | null) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    isReviewed?: boolean
    onToggleReview?: () => void
    options?: readonly T[]
}

const DEFAULT_OPTIONS = ['TRUE', 'FALSE', 'NOT GIVEN'] as const

export default function TrueFalseNotGivenQuestion<
    T extends string = Exclude<TfngValue, null>,
>({
    question,
    selectedValue,
    onChange,
    registerRef,
    isReviewed,
    onToggleReview,
    options,
}: BinaryChoiceQuestionProps<T>) {
    const resolvedOptions = (options ?? DEFAULT_OPTIONS) as readonly T[]

    return (
        <div
            className={s.questionBlock}
            ref={(el) => registerRef(question.id, el)}
        >
            <div className={s.headerRow}>
                <div className={s.questionLead}>
                    <span className={s.numberBadge}>
                        {question.globalNumber}
                    </span>
                    <p className={s.questionText}>{question.questionText}</p>
                </div>
                <FlagReviewButton
                    isReviewed={isReviewed}
                    onToggle={onToggleReview}
                />
            </div>

            <div
                className={s.options}
                role="radiogroup"
                aria-label={`Question ${question.globalNumber}`}
            >
                {resolvedOptions.map((option) => {
                    const isSelected = selectedValue === option
                    return (
                        <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            className={`${s.optionButton} ${
                                isSelected ? s.selected : ''
                            }`}
                            onClick={() => onChange(option)}
                        >
                            <span className={s.radioCircle} aria-hidden="true">
                                {isSelected && <span className={s.radioDot} />}
                            </span>
                            <span className={s.optionLabel}>{option}</span>
                        </button>
                    )
                })}
            </div>
        </div>
    )
}
