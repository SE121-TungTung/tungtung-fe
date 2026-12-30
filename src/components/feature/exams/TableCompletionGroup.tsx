import React, { useMemo, useRef } from 'react'
import type { Question, QuestionGroup } from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'
import {
    splitTableCellSegments,
    type ParsedTableCompletion,
} from './tableCompletionParser'
import s from './TableCompletionGroup.module.css'

type AnswerMap = Record<string, string | undefined>

export type EnhancedTableQuestion = Question & { globalNumber: number }

interface TableCompletionGroupProps {
    table: ParsedTableCompletion
    group: Omit<QuestionGroup, 'questions'> & {
        questions: EnhancedTableQuestion[]
    }
    answers: AnswerMap
    onAnswerChange: (questionId: string, value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

export default function TableCompletionGroup({
    table,
    group,
    answers,
    onAnswerChange,
    registerRef,
    reviewed,
    onToggleReview,
}: TableCompletionGroupProps) {
    const inputRefs = useRef<Map<number, HTMLInputElement>>(new Map())

    const directLookup = useMemo(() => {
        const map = new Map<number, EnhancedTableQuestion>()
        group.questions.forEach((q) => {
            if (typeof q.globalNumber === 'number') {
                map.set(q.globalNumber, q)
            }
            if (typeof q.orderNumber === 'number' && !map.has(q.orderNumber)) {
                map.set(q.orderNumber, q)
            }
        })
        return map
    }, [group.questions])

    const { positionalLookup, allDirectMatched } = useMemo(() => {
        const blankNums = new Set<number>()
        table.rows.forEach((row) => {
            row.forEach((cell) => {
                splitTableCellSegments(cell).forEach((seg) => {
                    if (seg.kind === 'blank') {
                        blankNums.add(seg.number)
                    }
                })
            })
        })
        const sortedBlankNums = Array.from(blankNums).sort((a, b) => a - b)
        const map = new Map<number, EnhancedTableQuestion>()
        sortedBlankNums.forEach((num, idx) => {
            const q = group.questions[idx]
            if (q) {
                map.set(num, q)
            }
        })
        return {
            positionalLookup: map,
            allDirectMatched:
                sortedBlankNums.length > 0 &&
                sortedBlankNums.every((n) => directLookup.has(n)),
        }
    }, [table.rows, group.questions, directLookup])

    const orderedNumbers = useMemo(
        () =>
            group.questions.map(
                (q, idx) => q.globalNumber ?? q.orderNumber ?? idx + 1
            ),
        [group.questions]
    )

    const handleInputKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        currentNum: number
    ) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        const idx = orderedNumbers.indexOf(currentNum)
        if (idx >= 0 && idx < orderedNumbers.length - 1) {
            const nextNum = orderedNumbers[idx + 1]
            inputRefs.current.get(nextNum)?.focus()
        }
    }

    return (
        <div className={s.wrapper}>
            <div className={s.tableScroll}>
                <table className={s.table}>
                    <thead>
                        <tr>
                            {table.headers.map((header, idx) => (
                                <th key={`th-${idx}`} scope="col">
                                    {header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {table.rows.map((row, rIdx) => (
                            <tr key={`tr-${rIdx}`}>
                                {row.map((cell, cIdx) => {
                                    const segments =
                                        splitTableCellSegments(cell)
                                    return (
                                        <td key={`td-${rIdx}-${cIdx}`}>
                                            {segments.map((seg, segIdx) => {
                                                if (seg.kind === 'text') {
                                                    return (
                                                        <span
                                                            key={`txt-${segIdx}`}
                                                        >
                                                            {seg.value}
                                                        </span>
                                                    )
                                                }

                                                const q = allDirectMatched
                                                    ? directLookup.get(
                                                          seg.number
                                                      )
                                                    : positionalLookup.get(
                                                          seg.number
                                                      )
                                                if (!q) {
                                                    return (
                                                        <span
                                                            key={`miss-${segIdx}`}
                                                            className={
                                                                s.missingToken
                                                            }
                                                        >
                                                            ({seg.number})
                                                        </span>
                                                    )
                                                }

                                                const qNum =
                                                    q.globalNumber ?? seg.number
                                                const val = answers[q.id] || ''
                                                const isFilled =
                                                    val.trim().length > 0

                                                return (
                                                    <span
                                                        key={`blank-${q.id}-${segIdx}`}
                                                        ref={(el) =>
                                                            registerRef(
                                                                q.id,
                                                                el
                                                            )
                                                        }
                                                        className={
                                                            s.inlineBlankWrap
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                s.numBadge
                                                            }
                                                        >
                                                            {qNum}
                                                        </span>
                                                        <input
                                                            ref={(inputEl) => {
                                                                if (inputEl) {
                                                                    inputRefs.current.set(
                                                                        qNum,
                                                                        inputEl
                                                                    )
                                                                } else {
                                                                    inputRefs.current.delete(
                                                                        qNum
                                                                    )
                                                                }
                                                            }}
                                                            type="text"
                                                            value={val}
                                                            onChange={(e) =>
                                                                onAnswerChange(
                                                                    q.id,
                                                                    e.target
                                                                        .value
                                                                )
                                                            }
                                                            onKeyDown={(e) =>
                                                                handleInputKeyDown(
                                                                    e,
                                                                    qNum
                                                                )
                                                            }
                                                            placeholder="Type answer..."
                                                            aria-label={`Question ${qNum}`}
                                                            autoComplete="off"
                                                            spellCheck={false}
                                                            className={`${s.inlineInput} ${
                                                                isFilled
                                                                    ? s.inlineInputFilled
                                                                    : ''
                                                            }`}
                                                        />
                                                    </span>
                                                )
                                            })}
                                        </td>
                                    )
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {onToggleReview && (
                <div className={s.flagStrip}>
                    <span className={s.flagStripLabel}>Flag for review:</span>
                    <div className={s.flagStripItems}>
                        {group.questions.map((q, idx) => {
                            const displayNum =
                                q.globalNumber ?? q.orderNumber ?? idx + 1
                            return (
                                <div
                                    key={`flag-${q.id}`}
                                    className={s.flagChipItem}
                                >
                                    <span className={s.flagChipNum}>
                                        Q{displayNum}
                                    </span>
                                    <FlagReviewButton
                                        isReviewed={Boolean(
                                            reviewed?.has(displayNum)
                                        )}
                                        onToggle={() =>
                                            onToggleReview(displayNum)
                                        }
                                    />
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}
        </div>
    )
}
