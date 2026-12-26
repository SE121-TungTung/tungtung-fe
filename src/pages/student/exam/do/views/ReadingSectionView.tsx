import React, { useCallback, useEffect, useRef, useState } from 'react'
import s from './SectionViews.module.css'

import { PassageViewer } from '@/components/feature/exams/MediaViewers/PassageViewer'
import {
    QuestionGroupRenderer,
    type EnhancedSection,
} from '../../QuestionGroupRenderer'

interface ReadingSectionViewProps {
    section: EnhancedSection
    answers: Record<string, unknown>
    onAnswerChange: (id: string, val: unknown) => void
    registerRef: (id: string, el: HTMLElement | null) => void
    attemptId: string
    testId: string
    clearHighlightsRef?: React.RefObject<(() => void) | null>
    partIndex?: number
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
    isExamMode?: boolean
}

const MIN_SPLIT_PERCENT = 34
const MAX_SPLIT_PERCENT = 66

const ReadingSectionView: React.FC<ReadingSectionViewProps> = ({
    section,
    answers,
    onAnswerChange,
    registerRef,
    attemptId,
    testId,
    clearHighlightsRef,
    partIndex = 0,
    reviewed,
    onToggleReview,
    isExamMode = false,
}) => {
    const internalClearRef = useRef<(() => void) | null>(null)
    const effectiveClearRef = clearHighlightsRef || internalClearRef
    const containerRef = useRef<HTMLElement | null>(null)
    const [splitPercent, setSplitPercent] = useState(50)
    const [isDragging, setIsDragging] = useState(false)

    const activePart = section.parts[partIndex] || section.parts[0]
    const currentPassage =
        activePart?.passage ||
        section.parts.find((p) => Boolean(p.passage))?.passage ||
        null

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
            setSplitPercent(50)
        }
    }

    return (
        <main
            ref={containerRef}
            className={`${s.sectionMain} ${s.readingSplitMain} ${
                isDragging ? s.isResizing : ''
            }`}
        >
            <div
                className={s.readingPaneLeft}
                style={{ width: `${splitPercent}%` }}
            >
                <PassageViewer
                    passage={currentPassage}
                    sectionId={`${section.id}_part_${partIndex}`}
                    testId={testId}
                    clearHighlightsRef={effectiveClearRef}
                    isExamMode={isExamMode}
                />
            </div>

            <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="Adjust passage and question panel split ratio"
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
                onDoubleClick={() => setSplitPercent(50)}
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

            <div className={s.readingPaneRight}>
                <QuestionGroupRenderer
                    section={section}
                    partIndex={partIndex}
                    answers={answers}
                    onAnswerChange={onAnswerChange}
                    registerRef={registerRef}
                    attemptId={attemptId}
                    testId={testId}
                    reviewed={reviewed}
                    onToggleReview={onToggleReview}
                    isExamMode={isExamMode}
                    clearHighlightsRef={effectiveClearRef}
                />
            </div>
        </main>
    )
}

export default ReadingSectionView
