import type { Question } from '@/types/test.types'
import TrueFalseNotGivenQuestion from './TrueFalseNotGivenQuestion'

type YnngValue = 'YES' | 'NO' | 'NOT GIVEN' | null

interface YesNoNotGivenQuestionProps {
    question: Question & { globalNumber: number }
    selectedValue: YnngValue
    onChange: (value: YnngValue) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    isReviewed?: boolean
    onToggleReview?: () => void
}

const YNNG_OPTIONS = ['YES', 'NO', 'NOT GIVEN'] as const

export default function YesNoNotGivenQuestion(
    props: YesNoNotGivenQuestionProps
) {
    return (
        <TrueFalseNotGivenQuestion<Exclude<YnngValue, null>>
            {...props}
            options={YNNG_OPTIONS}
        />
    )
}
