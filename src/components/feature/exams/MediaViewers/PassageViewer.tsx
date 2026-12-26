import React, { useRef, useEffect, useState } from 'react'
import s from './PassageViewer.module.css'
import HighlightToolbar from '../HighlightToolbar'
import SaveWordModal from '../SaveWordModal'
import StyledTooltip from '@/components/common/tooltip/StyledTooltip'
import { useTextHighlighter } from '@/hooks/useTextHighlighter'
import type { Passage } from '@/types/test.types'

interface PassageViewerProps {
    passage: Passage | null
    sectionId: string
    testId: string
    clearHighlightsRef: React.RefObject<(() => void) | null>
    isExamMode?: boolean
}

export const PassageViewer = React.memo(
    ({
        passage,
        sectionId,
        testId,
        clearHighlightsRef,
        isExamMode = false,
    }: PassageViewerProps) => {
        const contentRef = useRef<HTMLDivElement | null>(null)
        const [wordToSave, setWordToSave] = useState<string | null>(null)
        const [savedToast, setSavedToast] = useState(false)

        const passageStorageKey = passage?.id
            ? `${sectionId}_${passage.id}`
            : sectionId

        const {
            toolbarState,
            highlightsCount,
            addHighlight,
            recolorHighlight,
            removeHighlight,
            clearAllHighlights,
            dismissToolbar,
        } = useTextHighlighter(contentRef, testId, passageStorageKey)

        useEffect(() => {
            clearHighlightsRef.current = clearAllHighlights
        }, [clearAllHighlights, clearHighlightsRef])

        useEffect(() => {
            if (!savedToast) return
            const timer = window.setTimeout(() => setSavedToast(false), 2600)
            return () => window.clearTimeout(timer)
        }, [savedToast])

        if (!passage) {
            return (
                <div className={s.container}>
                    <p className={s.emptyState}>
                        No passage available for this part.
                    </p>
                </div>
            )
        }

        return (
            <div className={s.container} id={sectionId}>
                <div className={s.passageHeader}>
                    <div className={s.titleGroup}>
                        <h3 className={s.title}>{passage.title}</h3>
                    </div>

                    <div className={s.headerActions}>
                        {savedToast && (
                            <span className={s.savedToast} role="status">
                                Saved to Flashcards
                            </span>
                        )}

                        {highlightsCount > 0 && (
                            <StyledTooltip content="Clear all highlights in this passage">
                                <button
                                    type="button"
                                    className={s.clearAllBtn}
                                    onClick={clearAllHighlights}
                                >
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                    </svg>
                                    <span>
                                        Clear highlights ({highlightsCount})
                                    </span>
                                </button>
                            </StyledTooltip>
                        )}
                    </div>
                </div>

                <div className={s.content} ref={contentRef}>
                    {passage.textContent?.split('\n\n').map((text, idx) => (
                        <p key={idx}>{text}</p>
                    ))}
                </div>

                {toolbarState && (
                    <HighlightToolbar
                        state={toolbarState}
                        onAdd={addHighlight}
                        onRecolor={recolorHighlight}
                        onRemove={removeHighlight}
                        onSaveWord={
                            isExamMode
                                ? undefined
                                : (selected) => {
                                      if (!selected) return
                                      dismissToolbar()
                                      setWordToSave(selected)
                                  }
                        }
                    />
                )}

                {!isExamMode && wordToSave !== null && (
                    <SaveWordModal
                        initialWord={wordToSave}
                        onClose={() => setWordToSave(null)}
                        onSuccess={() => {
                            setWordToSave(null)
                            setSavedToast(true)
                        }}
                    />
                )}
            </div>
        )
    }
)
