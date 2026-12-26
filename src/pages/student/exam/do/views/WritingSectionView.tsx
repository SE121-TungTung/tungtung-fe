import React, { useCallback, useEffect, useRef, useState } from 'react'
import s from './SectionViews.module.css'

import { PromptViewer } from '@/components/feature/exams/MediaViewers/PromptViewer'
import { EssayQuestion } from '@/components/feature/exams/EssayQuestion'
import { QuestionType } from '@/types/test.types'
import type { EnhancedSection } from '../../QuestionGroupRenderer'

interface WritingSectionViewProps {
    section: EnhancedSection
    answers: Record<string, unknown>
    onAnswerChange: (id: string, val: unknown) => void
    registerRef: (id: string, el: HTMLElement | null) => void
    attemptId?: string
    partIndex?: number
    onPartChange?: (index: number) => void
}

const MIN_SPLIT_PERCENT = 34
const MAX_SPLIT_PERCENT = 66
const DEFAULT_SPLIT_PERCENT = 48

const WritingSectionView: React.FC<WritingSectionViewProps> = ({
    section,
    answers,
    onAnswerChange,
    registerRef,
    partIndex = 0,
    onPartChange,
}) => {
    const [localPartIndex, setLocalPartIndex] = useState(partIndex)
    const [splitPercent, setSplitPercent] = useState(DEFAULT_SPLIT_PERCENT)
    const [isDragging, setIsDragging] = useState(false)
    const containerRef = useRef<HTMLElement | null>(null)

    useEffect(() => {
        setLocalPartIndex(partIndex)
    }, [partIndex])

    const updateSplitFromClientX = useCallback((clientX: number) => {
        const el = containerRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        if (rect.width <= 0) return
        const raw = ((clientX - rect.left) / rect.width) * 100
        const clamped = Math.min(
            MAX_SPLIT_PERCENT,
            Math.max(MIN_SPLIT_PERCENT, raw)
        )
        setSplitPercent(clamped)
    }, [])

    useEffect(() => {
        if (!isDragging) return

        const handlePointerMove = (e: PointerEvent) => {
            updateSplitFromClientX(e.clientX)
        }
        const handlePointerUp = () => {
            setIsDragging(false)
        }

        window.addEventListener('pointermove', handlePointerMove)
        window.addEventListener('pointerup', handlePointerUp)
        return () => {
            window.removeEventListener('pointermove', handlePointerMove)
            window.removeEventListener('pointerup', handlePointerUp)
        }
    }, [isDragging, updateSplitFromClientX])

    const handleSeparatorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault()
            setSplitPercent((prev) => Math.max(MIN_SPLIT_PERCENT, prev - 2))
        } else if (e.key === 'ArrowRight') {
            e.preventDefault()
            setSplitPercent((prev) => Math.min(MAX_SPLIT_PERCENT, prev + 2))
        } else if (e.key === 'Home') {
            e.preventDefault()
            setSplitPercent(DEFAULT_SPLIT_PERCENT)
        }
    }

    const handleSwitchPart = (index: number) => {
        setLocalPartIndex(index)
        onPartChange?.(index)
    }

    const currentPart = section.parts[localPartIndex] || section.parts[0]
    const passage = currentPart?.passage
    const questionGroup = currentPart?.questionGroups?.[0]
    const question = questionGroup?.questions?.[0]

    const taskNumber =
        questionGroup?.questionType === QuestionType.WRITING_TASK_2 ||
        localPartIndex === 1
            ? 2
            : 1

    const promptText =
        passage?.textContent ||
        question?.questionText ||
        currentPart?.instructions ||
        'Read the prompt carefully and complete your response within the recommended time.'

    const promptTitle =
        passage?.title || currentPart?.name || `Task ${taskNumber}`

    const imageUrl = passage?.imageUrl || currentPart?.imageUrl || undefined

    const minWords = taskNumber === 1 ? 150 : 250
    const maxWords = taskNumber === 1 ? 250 : 400

    if (!question) {
        return <div className={s.errorMessage}>Writing prompt not found.</div>
    }

    return (
        <div className={s.writingWrapper}>
            {/* Top Task Switcher Bar (Tabs) */}
            {section.parts.length > 1 && (
                <div className={s.taskTabBar}>
                    {section.parts.map((p, idx) => {
                        const isCurrent = idx === localPartIndex
                        const wordCount = answers[
                            p.questionGroups?.[0]?.questions?.[0]?.id
                        ]
                            ? String(
                                  answers[p.questionGroups[0].questions[0].id]
                              )
                                  .trim()
                                  .split(/\s+/)
                                  .filter(Boolean).length
                            : 0

                        return (
                            <button
                                key={p.id || idx}
                                type="button"
                                className={`${s.taskTabBtn} ${isCurrent ? s.activeTaskTab : ''}`}
                                onClick={() => handleSwitchPart(idx)}
                            >
                                <span className={s.taskTabName}>
                                    {idx === 0
                                        ? 'Task 1 (Report)'
                                        : 'Task 2 (Essay)'}
                                </span>
                                <span className={s.taskTabBadge}>
                                    {wordCount} words
                                </span>
                            </button>
                        )
                    })}
                </div>
            )}

            <main
                ref={containerRef}
                className={`${s.sectionMain} ${s.readingSplitMain} ${
                    isDragging ? s.isResizing : ''
                }`}
            >
                {/* Left: Task Prompt */}
                <div
                    className={s.readingPaneLeft}
                    style={{ width: `${splitPercent}%` }}
                >
                    <PromptViewer
                        taskNumber={taskNumber as 1 | 2}
                        title={promptTitle}
                        prompt={promptText}
                        imageUrl={imageUrl}
                    />
                </div>

                <div
                    role="separator"
                    tabIndex={0}
                    aria-orientation="vertical"
                    aria-label="Adjust task prompt and essay editor split ratio"
                    aria-valuemin={MIN_SPLIT_PERCENT}
                    aria-valuemax={MAX_SPLIT_PERCENT}
                    aria-valuenow={Math.round(splitPercent)}
                    className={`${s.splitHandle} ${
                        isDragging ? s.splitHandleActive : ''
                    }`}
                    onPointerDown={(e) => {
                        e.preventDefault()
                        setIsDragging(true)
                    }}
                    onDoubleClick={() => setSplitPercent(DEFAULT_SPLIT_PERCENT)}
                    onKeyDown={handleSeparatorKeyDown}
                >
                    <span className={s.splitGripPill} aria-hidden="true">
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <polyline points="8 9 4 12 8 15" />
                            <polyline points="16 9 20 12 16 15" />
                            <line x1="4" y1="12" x2="20" y2="12" />
                        </svg>
                    </span>
                </div>

                {/* Right: Essay Editor */}
                <div className={s.readingPaneRight}>
                    <div className={s.editorContainer}>
                        <EssayQuestion
                            questionId={question.id}
                            questionNumber={question.globalNumber}
                            questionText=""
                            value={
                                typeof answers[question.id] === 'string'
                                    ? (answers[question.id] as string)
                                    : ''
                            }
                            onChange={(v: string) =>
                                onAnswerChange(question.id, v)
                            }
                            registerRef={registerRef}
                            minWords={minWords}
                            maxWords={maxWords}
                            hideHeader
                        />
                    </div>
                </div>
            </main>
        </div>
    )
}

export default WritingSectionView
