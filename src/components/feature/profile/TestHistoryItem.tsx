import React from 'react'
import s from './TestHistoryItem.module.css'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useUIStore } from '@/stores/ui.store'

import ExamIcon from '@/assets/Card Question.svg'
import CalendarIcon from '@/assets/Calendar.svg'
import ScoreIcon from '@/assets/Action Favourite 3.svg'

export interface TestAttempt {
    id: string
    test_title: string
    completed_at: string
    scores: {
        listening: number
        reading: number
        writing: number
        speaking: number
        overall: number
    }
}

interface TestHistoryItemProps {
    attempt: TestAttempt
    onViewDetails: (id: string) => void
}

export const TestHistoryItem: React.FC<TestHistoryItemProps> = ({
    attempt,
    onViewDetails,
}) => {
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const formattedDate = new Date(attempt.completed_at).toLocaleDateString(
        'vi-VN',
        {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }
    )

    return (
        <li className={s.item}>
            <div className={s.iconWrapper}>
                <img src={ExamIcon} alt="" aria-hidden="true" />
            </div>
            <div className={s.content}>
                <h5 className={s.title}>{attempt.test_title}</h5>
                <div className={s.meta}>
                    <span>
                        <img src={CalendarIcon} alt="" aria-hidden="true" />
                        {formattedDate}
                    </span>
                    <span>
                        <img src={ScoreIcon} alt="" aria-hidden="true" />
                        Overall:{' '}
                        <strong>{attempt.scores.overall.toFixed(1)}</strong>
                    </span>
                </div>
            </div>
            <div className={s.actions}>
                <ButtonGhost
                    size="sm"
                    mode={uiMode}
                    onClick={() => onViewDetails(attempt.id)}
                >
                    Xem chi tiết
                </ButtonGhost>
            </div>
        </li>
    )
}
