import React, { useMemo, useRef } from 'react'
import type { Question, QuestionGroup } from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'
import {
    parseFallbackNoteLines,
    parseNoteTemplateLines,
    type NoteSegment,
    type ParsedNoteLine,
} from './noteTemplateParser'
import s from './NoteCompletionGroup.module.css'

type AnswerMap = Record<string, string | undefined>

export type EnhancedNoteQuestion = Question & { globalNumber: number }

interface NoteCompletionGroupProps {
    group: Omit<QuestionGroup, 'questions'> & {
        questions: EnhancedNoteQuestion[]
    }
    answers: AnswerMap
    onAnswerChange: (questionId: string, value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

export default function NoteCompletionGroup({
    group,
    answers,
    onAnswerChange,
    registerRef,
    reviewed,
    onToggleReview,
}: NoteCompletionGroupProps) {
    const inputRefs = useRef<Map<number, HTMLInputElement>>(new Map())

    const directLookup = useMemo(() => {
        const map = new Map<number, EnhancedNoteQuestion>()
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

    const orderedNumbers = useMemo(
        () =>
            group.questions.map(
                (q, idx) => q.globalNumber ?? q.orderNumber ?? idx + 1
            ),
        [group.questions]
    )

    const template =
        typeof group.metadata?.template === 'string'
            ? group.metadata.template.trim()
            : ''

    const parsedLines = useMemo<ParsedNoteLine[]>(() => {
        if (template) {
            return parseNoteTemplateLines(template)
        }
        return parseFallbackNoteLines(group.questions)
    }, [template, group.questions])

    const { positionalLookup, allDirectMatched } = useMemo(() => {
        const blankNums = new Set<number>()
        parsedLines.forEach((line) => {
            if (line.kind === 'bullet' || line.kind === 'line') {
                line.segments.forEach((seg) => {
                    if (seg.kind === 'blank') {
                        blankNums.add(seg.number)
                    }
                })
            }
        })
        const sortedBlankNums = Array.from(blankNums).sort((a, b) => a - b)
        const map = new Map<number, EnhancedNoteQuestion>()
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
    }, [parsedLines, group.questions, directLookup])

    const resolveQuestion = (
        blankNum: number,
        isFallback: boolean
    ): EnhancedNoteQuestion | undefined => {
        if (isFallback) {
            return directLookup.get(blankNum) ?? group.questions[blankNum - 1]
        }
        return allDirectMatched
            ? directLookup.get(blankNum)
            : positionalLookup.get(blankNum)
    }

    const handleInputKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        currentNum: number
    ) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        const pos = orderedNumbers.indexOf(currentNum)
        if (pos >= 0 && pos < orderedNumbers.length - 1) {
            const nextNum = orderedNumbers[pos + 1]
            inputRefs.current.get(nextNum)?.focus()
        }
    }

    const renderInlineSegments = (
        segments: NoteSegment[],
        isFallback: boolean
    ) =>
        segments.map((seg, segIdx) => {
            if (seg.kind === 'text') {
                const colonIdx = segIdx === 0 ? seg.value.indexOf(':') : -1
                if (colonIdx > 0 && colonIdx < 42) {
                    const labelPart = seg.value.slice(0, colonIdx + 1)
                    const restPart = seg.value.slice(colonIdx + 1)
                    return (
                        <span key={`txt-${segIdx}`}>
                            <span className={s.fieldLabel}>{labelPart}</span>
                            {restPart}
                        </span>
                    )
                }
                return <span key={`txt-${segIdx}`}>{seg.value}</span>
            }

            const targetQ = resolveQuestion(seg.number, isFallback)

            if (!targetQ) {
                return (
                    <span key={`missing-${segIdx}`} className={s.missingToken}>
                        ({seg.number})
                    </span>
                )
            }

            const qNum = targetQ.globalNumber ?? seg.number
            const rawValue = answers[targetQ.id] || ''
            const hasValue = rawValue.trim().length > 0

            return (
                <span
                    key={`blank-${targetQ.id}-${segIdx}`}
                    ref={(el) => registerRef(targetQ.id, el)}
                    className={s.inlineBlankWrap}
                >
                    <span className={s.blankNumBadge} aria-hidden="true">
                        {qNum}
                    </span>
                    <input
                        ref={(inputEl) => {
                            if (inputEl) {
                                inputRefs.current.set(qNum, inputEl)
                            } else {
                                inputRefs.current.delete(qNum)
                            }
                        }}
                        type="text"
                        value={rawValue}
                        onChange={(e) =>
                            onAnswerChange(targetQ.id, e.target.value)
                        }
                        onKeyDown={(e) => handleInputKeyDown(e, qNum)}
                        placeholder={String(qNum)}
                        aria-label={`Question ${qNum}`}
                        autoComplete="off"
                        spellCheck={false}
                        className={`${s.inlineBlankInput} ${
                            hasValue ? s.inlineBlankFilled : ''
                        }`}
                    />
                </span>
            )
        })

    const hasExplicitTitle = parsedLines.some((l) => l.kind === 'title')
    const isFallbackMode = template.length === 0

    return (
        <div className={s.sheetContainer}>
            {!hasExplicitTitle && group.name && (
                <h3 className={s.sheetTitle}>{group.name}</h3>
            )}

            <div className={s.sheetBody}>
                {parsedLines.map((line, idx) => {
                    if (line.kind === 'title') {
                        return (
                            <h3 key={`title-${idx}`} className={s.sheetTitle}>
                                {line.text}
                            </h3>
                        )
                    }

                    if (line.kind === 'heading') {
                        return (
                            <h4
                                key={`heading-${idx}`}
                                className={s.sectionHeading}
                            >
                                {line.text}
                            </h4>
                        )
                    }

                    const blankNums = line.segments
                        .filter(
                            (seg): seg is { kind: 'blank'; number: number } =>
                                seg.kind === 'blank'
                        )
                        .map((seg) => seg.number)
                    const primaryBlankNum = blankNums[0]
                    const primaryQ =
                        typeof primaryBlankNum === 'number'
                            ? resolveQuestion(primaryBlankNum, isFallbackMode)
                            : undefined
                    const resolvedFlagNum =
                        primaryQ?.globalNumber ?? primaryBlankNum
                    const isLineReviewed =
                        typeof resolvedFlagNum === 'number'
                            ? Boolean(reviewed?.has(resolvedFlagNum))
                            : false

                    const isContextOnly = blankNums.length === 0

                    return (
                        <div
                            key={`line-${idx}`}
                            className={`${s.noteRow} ${
                                line.kind === 'bullet'
                                    ? s.bulletRow
                                    : s.plainRow
                            } ${isContextOnly ? s.contextRow : s.questionRow}`}
                        >
                            {line.kind === 'bullet' && (
                                <span
                                    className={s.bulletDot}
                                    aria-hidden="true"
                                />
                            )}

                            <div className={s.rowContent}>
                                {renderInlineSegments(
                                    line.segments,
                                    isFallbackMode
                                )}
                            </div>

                            {primaryQ &&
                                typeof resolvedFlagNum === 'number' &&
                                onToggleReview && (
                                    <div className={s.rowFlagAction}>
                                        <FlagReviewButton
                                            isReviewed={isLineReviewed}
                                            onToggle={() =>
                                                onToggleReview(resolvedFlagNum)
                                            }
                                        />
                                    </div>
                                )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
