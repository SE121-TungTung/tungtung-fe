import type { Question } from '@/types/test.types'
import s from './TrueFalseNotGivenQuestion.module.css'
import { FlagReviewButton } from './shared/FlagReviewButton'

type YnngValue = 'YES' | 'NO' | 'NOT GIVEN' | null

interface YesNoNotGivenQuestionProps {
    question: Question & { globalNumber: number }
    selectedValue: YnngValue
    onChange: (value: YnngValue) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    isReviewed?: boolean
    onToggleReview?: () => void
}

const options: Exclude<YnngValue, null>[] = ['YES', 'NO', 'NOT GIVEN']

export default function YesNoNotGivenQuestion({
    question,
    selectedValue,
    onChange,
    registerRef,
    isReviewed,
    onToggleReview,
}: YesNoNotGivenQuestionProps) {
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
                {options.map((option) => {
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
