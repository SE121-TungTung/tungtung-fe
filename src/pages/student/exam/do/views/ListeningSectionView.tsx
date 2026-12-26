import React from 'react'
import s from './SectionViews.module.css'

import { AudioPlayer } from '@/components/feature/exams/AudioPlayer'
import {
    QuestionGroupRenderer,
    type EnhancedSection,
} from '../../QuestionGroupRenderer'

interface ListeningSectionViewProps {
    section: EnhancedSection
    answers: Record<string, unknown>
    onAnswerChange: (id: string, val: unknown) => void
    registerRef: (id: string, el: HTMLElement | null) => void
    attemptId: string
    testId: string
    clearHighlightsRef?: React.RefObject<(() => void) | null>
    partIndex?: number
    onPartChange?: (index: number) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
    isReviewMode?: boolean
    isExamMode?: boolean
    canToggleExamMode?: boolean
    onToggleExamMode?: (strict: boolean) => void
    onAudioPlayingChange?: (playing: boolean) => void
}

const ListeningSectionView: React.FC<ListeningSectionViewProps> = ({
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
    isReviewMode = false,
    isExamMode = true,
    canToggleExamMode = false,
    onToggleExamMode,
    onAudioPlayingChange,
}) => {
    const activePartIndex = partIndex ?? 0
    const currentPart = section.parts[activePartIndex] || section.parts[0]
    const audioUrl =
        currentPart?.audioUrl ||
        currentPart?.passage?.audioUrl ||
        section.parts.find((p) => p.audioUrl)?.audioUrl ||
        null

    return (
        <main className={s.sectionMain}>
            {/* Left Side: Audio Hub & Controls */}
            <aside className={s.listeningSidebar}>
                <div className={s.sidebarInner}>
                    {/* Section Header Card */}
                    <div className={s.listeningHeaderCard}>
                        <div className={s.headerBadge}>
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                                <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                            </svg>
                            <span>
                                {isExamMode
                                    ? 'IELTS Listening Exam'
                                    : 'IELTS Listening Practice'}
                            </span>
                        </div>
                        <h2 className={s.partTitle}>
                            {currentPart?.name ||
                                section.name ||
                                'Listening Section'}
                        </h2>
                        <p className={s.listeningGuide}>
                            {isExamMode
                                ? 'Chế độ thi thật: phát liên tục 1 lượt, không tua.'
                                : 'Chế độ luyện tập: tự do tua lại và chỉnh tốc độ phát.'}
                        </p>
                        {canToggleExamMode && onToggleExamMode && (
                            <div
                                className={s.modeToggleRow}
                                role="group"
                                aria-label="Chế độ làm bài"
                            >
                                <button
                                    type="button"
                                    className={`${s.modeToggleBtn} ${!isExamMode ? s.modeToggleBtnActive : ''}`}
                                    aria-pressed={!isExamMode}
                                    onClick={() => onToggleExamMode(false)}
                                >
                                    Luyện tập
                                </button>
                                <button
                                    type="button"
                                    className={`${s.modeToggleBtn} ${isExamMode ? s.modeToggleBtnActive : ''}`}
                                    aria-pressed={isExamMode}
                                    onClick={() => onToggleExamMode(true)}
                                >
                                    Thi thật (1 lượt)
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Modern Audio Player */}
                    <div className={s.playerWrapper}>
                        <AudioPlayer
                            key={audioUrl || activePartIndex}
                            audioUrl={audioUrl}
                            mode={isExamMode ? 'exam' : 'practice'}
                            showTranscript={false}
                            onPlayingChange={onAudioPlayingChange}
                            storageKey={
                                attemptId
                                    ? `listeningFinished_${attemptId}`
                                    : undefined
                            }
                        />
                    </div>

                    {/* Only show transcript if review mode after exam */}
                    {isReviewMode && currentPart?.passage && (
                        <div className={s.transcriptBlock}>
                            <p className={s.transcriptTitle}>Transcript:</p>
                            <div className={s.transcriptContent}>
                                {currentPart.passage.textContent}
                            </div>
                        </div>
                    )}
                </div>
            </aside>

            {/* Right Side: Questions Area */}
            <section className={s.questionsArea}>
                <QuestionGroupRenderer
                    section={section}
                    partIndex={activePartIndex}
                    answers={answers}
                    onAnswerChange={onAnswerChange}
                    registerRef={registerRef}
                    attemptId={attemptId}
                    testId={testId}
                    hidePartAudio={true}
                    reviewed={reviewed}
                    onToggleReview={onToggleReview}
                    isExamMode={isExamMode}
                    clearHighlightsRef={clearHighlightsRef}
                />
            </section>
        </main>
    )
}

export default ListeningSectionView
