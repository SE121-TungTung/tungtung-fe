import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import s from './SectionViews.module.css'

import { CueCardViewer } from '@/components/feature/exams/MediaViewers/CueCardViewer'
import { SpeakingQuestion } from '@/components/feature/exams/SpeakingQuestion'
import { useSpeakingUpload } from '@/hooks/useSpeakingUpload'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import type { EnhancedSection } from '../../QuestionGroupRenderer'
import {
    QuestionType,
    type BatchSubmitSpeakingResponse,
    type Question,
} from '@/types/test.types'
import { useDialog } from '@/hooks/useDialog'

interface SpeakingSectionViewProps {
    section: EnhancedSection
    registerRef: (id: string, el: HTMLElement | null) => void
    attemptId: string
    partIndex: number
    onSpeakingProgress: (results: BatchSubmitSpeakingResponse) => void
}

const MIN_SPLIT_PERCENT = 34
const MAX_SPLIT_PERCENT = 66
const DEFAULT_SPLIT_PERCENT = 44

const SpeakingSectionView: React.FC<SpeakingSectionViewProps> = ({
    section,
    registerRef,
    attemptId,
    partIndex,
    onSpeakingProgress,
}) => {
    const currentPart = section.parts[partIndex] || section.parts[0]
    const currentQuestions = useMemo(
        () => currentPart?.questionGroups?.flatMap((g) => g.questions) || [],
        [currentPart]
    )
    const allSectionQuestions = useMemo(
        () =>
            section.parts.flatMap(
                (p) => p.questionGroups?.flatMap((g) => g.questions) || []
            ),
        [section.parts]
    )

    const partNumber: 1 | 2 | 3 = useMemo(() => {
        const qType =
            currentPart?.questionGroups?.[0]?.questionType ||
            currentQuestions[0]?.questionType
        if (qType === QuestionType.SPEAKING_PART_1) return 1
        if (qType === QuestionType.SPEAKING_PART_2) return 2
        if (qType === QuestionType.SPEAKING_PART_3) return 3
        return Math.min(3, Math.max(1, partIndex + 1)) as 1 | 2 | 3
    }, [currentPart, currentQuestions, partIndex])
    const { alert } = useDialog()

    const [splitPercent, setSplitPercent] = useState(DEFAULT_SPLIT_PERCENT)
    const [isDragging, setIsDragging] = useState(false)
    const containerRef = useRef<HTMLElement | null>(null)
    const successTimerRef = useRef<number | null>(null)

    const {
        uploadState,
        isSubmitting,
        uploadAudio,
        batchSubmit,
        retryUpload,
        isReadyToSubmit,
    } = useSpeakingUpload(attemptId)

    const [showSuccessMessage, setShowSuccessMessage] = useState(false)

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

    useEffect(() => {
        return () => {
            if (successTimerRef.current !== null) {
                window.clearTimeout(successTimerRef.current)
            }
        }
    }, [])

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

    const handleUpload = useCallback(
        async (questionId: string, audioBlob: Blob, duration: number) => {
            try {
                await uploadAudio(questionId, audioBlob, duration)
            } catch (error) {
                console.error('Upload error:', error)
            }
        },
        [uploadAudio]
    )

    const handleSaveRecordings = async () => {
        try {
            const results = await batchSubmit()
            onSpeakingProgress(results)
            setShowSuccessMessage(true)
            if (successTimerRef.current !== null) {
                window.clearTimeout(successTimerRef.current)
            }
            successTimerRef.current = window.setTimeout(
                () => setShowSuccessMessage(false),
                4000
            )
        } catch (error) {
            console.error('Save error:', error)
            alert(
                'Failed to save audio recordings: ' + (error as Error).message
            )
        }
    }

    const partTotal = currentQuestions.length
    const partUploaded = currentQuestions.filter(
        (q: Question) => uploadState[q.id]?.status === 'uploaded'
    ).length
    const partPercentage =
        partTotal > 0 ? Math.round((partUploaded / partTotal) * 100) : 0

    const sectionTotal = allSectionQuestions.length
    const sectionUploaded = allSectionQuestions.filter(
        (q: Question) => uploadState[q.id]?.status === 'uploaded'
    ).length

    const questionIds = currentQuestions.map((q: Question) => q.id)
    const canSubmit =
        questionIds.length > 0 && isReadyToSubmit(questionIds) && !isSubmitting

    const prepTime = partNumber === 2 ? 60 : undefined
    const speakTime = partNumber === 2 ? 120 : 180

    return (
        <main
            ref={containerRef}
            className={`${s.sectionMain} ${s.readingSplitMain} ${
                isDragging ? s.isResizing : ''
            }`}
        >
            {/* Left: Cue Card */}
            <div
                className={s.readingPaneLeft}
                style={{ width: `${splitPercent}%` }}
            >
                <CueCardViewer
                    partNumber={partNumber}
                    title={currentPart?.name || `Part ${partNumber}`}
                    instructions={currentPart?.instructions || ''}
                    questions={currentQuestions.map(
                        (q: Question) => q.questionText || ''
                    )}
                    imageUrl={currentPart?.imageUrl}
                    prepTime={prepTime}
                    speakTime={speakTime}
                />
            </div>

            <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="Adjust cue card and recording panel split ratio"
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

            {/* Right: Recording Controls */}
            <div className={s.readingPaneRight}>
                <div className={s.recordingContainer}>
                    {/* Progress Card */}
                    <section
                        className={s.speakingProgressCard}
                        aria-label="Recording progress"
                    >
                        <div className={s.progressHeader}>
                            <div className={s.progressTitleGroup}>
                                <span className={s.progressTitle}>
                                    Part {partNumber} recordings:{' '}
                                    <strong>
                                        {partUploaded} / {partTotal}
                                    </strong>
                                </span>
                                {section.parts.length > 1 && (
                                    <span className={s.progressSubmeta}>
                                        Overall section: {sectionUploaded} /{' '}
                                        {sectionTotal}
                                    </span>
                                )}
                            </div>
                            <span className={s.progressPercent}>
                                {partPercentage}%
                            </span>
                        </div>
                        <div
                            className={s.progressBar}
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={partPercentage}
                        >
                            <div
                                className={s.progressFill}
                                style={{ width: `${partPercentage}%` }}
                            />
                        </div>
                    </section>

                    {/* Questions */}
                    <div className={s.speakingQuestionsList}>
                        {currentQuestions.map((q) => {
                            const state = uploadState[q.id]

                            return (
                                <SpeakingQuestion
                                    key={q.id}
                                    questionId={q.id}
                                    globalNumber={q.globalNumber}
                                    questionText={q.questionText || ''}
                                    audioUrl={q.audioUrl ?? undefined}
                                    onUpload={handleUpload}
                                    onReRecord={retryUpload}
                                    recommendedSeconds={speakTime}
                                    uploadStatus={state?.status || 'idle'}
                                    uploadError={state?.error}
                                    uploadedAudioUrl={state?.file?.audioUrl}
                                    registerRef={registerRef}
                                />
                            )
                        })}
                    </div>

                    {/* Save Section */}
                    <div className={s.saveSection}>
                        <div className={s.saveSectionRow}>
                            <div className={s.saveMetaGroup}>
                                <span className={s.saveTitle}>
                                    {partUploaded} of {partTotal} recordings
                                    ready in Part {partNumber}
                                </span>
                                <span className={s.saveHint}>
                                    Your recordings are saved safely. You can
                                    re-record any response before submitting the
                                    test.
                                </span>
                            </div>

                            <ButtonPrimary
                                onClick={handleSaveRecordings}
                                loading={isSubmitting}
                                disabled={!canSubmit}
                                size="md"
                                tone="brand"
                            >
                                Save Recordings
                            </ButtonPrimary>
                        </div>

                        {showSuccessMessage && (
                            <div className={s.saveSuccessBanner} role="status">
                                <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                                <span>
                                    All recordings saved successfully. You can
                                    continue to other parts or submit your test.
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </main>
    )
}

export default SpeakingSectionView
