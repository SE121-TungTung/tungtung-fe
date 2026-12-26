import { useEffect, useMemo, useRef, useState } from 'react'
import type {
    Question,
    QuestionGroup,
    QuestionOption,
} from '@/types/test.types'
import { FlagReviewButton } from './shared/FlagReviewButton'
import s from './DiagramLabelingQuestion.module.css'

type AnswerMap = Record<string, string | undefined>

export type EnhancedDiagramQuestion = Question & { globalNumber: number }

interface DiagramLabelingQuestionProps {
    group: Omit<QuestionGroup, 'questions'> & {
        questions: EnhancedDiagramQuestion[]
    }
    answers: AnswerMap
    onAnswerChange: (questionId: string, value: string) => void
    registerRef: (id: string, element: HTMLElement | null) => void
    reviewed?: Set<number>
    onToggleReview?: (num: number) => void
}

function resolveOptionKey(opt: QuestionOption, idx: number): string {
    return (opt.key || String.fromCharCode(65 + idx)).trim()
}

export default function DiagramLabelingQuestion({
    group,
    answers,
    onAnswerChange,
    registerRef,
    reviewed,
    onToggleReview,
}: DiagramLabelingQuestionProps) {
    const [isLightboxOpen, setIsLightboxOpen] = useState(false)
    const dialogRef = useRef<HTMLDialogElement | null>(null)
    const diagramUrl = group.imageUrl

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (isLightboxOpen && !dialog.open) {
            dialog.showModal()
        } else if (!isLightboxOpen && dialog.open) {
            dialog.close()
        }
    }, [isLightboxOpen])

    const sharedOptions = useMemo<QuestionOption[]>(() => {
        const metaOpts = group.metadata?.options
        if (Array.isArray(metaOpts) && metaOpts.length > 0) {
            return metaOpts.map((o) => ({
                key: o.key,
                text: o.text,
                isCorrect: false,
            }))
        }
        const firstQOpts = group.questions[0]?.options
        if (Array.isArray(firstQOpts) && firstQOpts.length > 0) {
            return firstQOpts
        }
        const instr = group.instructions || ''
        if (/\b(?:letter|label|plan|map|diagram)\b/i.test(instr)) {
            const rangeMatch = instr.match(
                /\b([A-Z])\s*(?:[-–—]|to)\s*([A-Z])\b/
            )
            if (rangeMatch) {
                const start = rangeMatch[1].charCodeAt(0)
                const end = rangeMatch[2].charCodeAt(0)
                if (start < end && end - start + 1 <= 15) {
                    return Array.from({ length: end - start + 1 }, (_, i) => {
                        const letter = String.fromCharCode(start + i)
                        return { key: letter, text: letter, isCorrect: false }
                    })
                }
            }
        }
        return []
    }, [group.instructions, group.metadata?.options, group.questions])

    const useLetterMatrix =
        sharedOptions.length > 0 &&
        sharedOptions.length <= 12 &&
        sharedOptions.every((o, i) => resolveOptionKey(o, i).length <= 3)

    const hasDescriptiveLabels = sharedOptions.some((o, i) => {
        const key = resolveOptionKey(o, i).toUpperCase()
        const text = (o.text || '').trim()
        if (!text) return false
        if (text.toUpperCase() === key) return false
        return !new RegExp(`^(Location|Option|Area|Zone)\\s+${key}$`, 'i').test(
            text
        )
    })

    return (
        <div className={s.diagramWorkspace}>
            {/* Visual Map / Diagram Panel */}
            {diagramUrl ? (
                <div className={s.mapCard}>
                    <div className={s.mapToolbar}>
                        <span className={s.mapBadge}>
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                                <line x1="8" y1="2" x2="8" y2="18" />
                                <line x1="16" y1="6" x2="16" y2="22" />
                            </svg>
                            <span>Sơ đồ / Bản đồ</span>
                        </span>

                        <button
                            type="button"
                            onClick={() => setIsLightboxOpen(true)}
                            className={s.zoomButton}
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
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                <line x1="11" y1="8" x2="11" y2="14" />
                                <line x1="8" y1="11" x2="14" y2="11" />
                            </svg>
                            <span>Phóng to</span>
                        </button>
                    </div>

                    <div className={s.mapImageWrap}>
                        <img
                            src={diagramUrl}
                            alt={group.name || 'Sơ đồ bài nghe'}
                            className={s.mapImage}
                            onClick={() => setIsLightboxOpen(true)}
                        />
                    </div>
                </div>
            ) : (
                <div className={s.missingDiagramNotice}>
                    Chưa có hình ảnh sơ đồ cho nhóm câu hỏi này.
                </div>
            )}

            {/* Answer Controls Panel */}
            <div className={s.questionsPanel}>
                {hasDescriptiveLabels && sharedOptions.length > 0 && (
                    <div className={s.legendCard}>
                        <div className={s.legendTitle}>Các vị trí lựa chọn</div>
                        <ul className={s.legendList}>
                            {sharedOptions.map((opt, idx) => {
                                const key = resolveOptionKey(opt, idx)
                                return (
                                    <li key={key} className={s.legendItem}>
                                        <span className={s.legendKey}>
                                            {key}
                                        </span>
                                        <span>{opt.text}</span>
                                    </li>
                                )
                            })}
                        </ul>
                    </div>
                )}

                {useLetterMatrix ? (
                    <>
                        {/* Desktop IELTS CBT Letter Matrix */}
                        <div className={s.matrixTableWrap}>
                            <table className={s.matrixTable}>
                                <thead>
                                    <tr>
                                        <th
                                            scope="col"
                                            className={s.itemColHeader}
                                        >
                                            Hạng mục / Khu vực
                                        </th>
                                        {sharedOptions.map((opt, idx) => {
                                            const key = resolveOptionKey(
                                                opt,
                                                idx
                                            )
                                            return (
                                                <th
                                                    key={key}
                                                    scope="col"
                                                    className={
                                                        s.letterColHeader
                                                    }
                                                    title={opt.text || key}
                                                >
                                                    {key}
                                                </th>
                                            )
                                        })}
                                        {onToggleReview && (
                                            <th
                                                scope="col"
                                                className={s.flagColHeader}
                                                aria-label="Đánh dấu xem lại"
                                            />
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {group.questions.map((q, qIdx) => {
                                        const qNum =
                                            q.globalNumber ??
                                            q.orderNumber ??
                                            qIdx + 1
                                        const currentVal = (
                                            answers[q.id] || ''
                                        ).toUpperCase()
                                        const isFlagged = Boolean(
                                            reviewed?.has(qNum)
                                        )

                                        return (
                                            <tr
                                                key={q.id}
                                                ref={(el) =>
                                                    registerRef(q.id, el)
                                                }
                                                className={s.matrixRow}
                                            >
                                                <th
                                                    scope="row"
                                                    className={s.itemCell}
                                                >
                                                    <span
                                                        className={s.qNumBadge}
                                                    >
                                                        {qNum}
                                                    </span>
                                                    <span
                                                        className={s.itemName}
                                                    >
                                                        {q.questionText ||
                                                            `Câu ${qNum}`}
                                                    </span>
                                                </th>

                                                {sharedOptions.map(
                                                    (opt, oIdx) => {
                                                        const key =
                                                            resolveOptionKey(
                                                                opt,
                                                                oIdx
                                                            ).toUpperCase()
                                                        const checked =
                                                            currentVal === key
                                                        return (
                                                            <td
                                                                key={key}
                                                                className={
                                                                    s.radioCell
                                                                }
                                                            >
                                                                <label
                                                                    className={`${s.radioPill} ${
                                                                        checked
                                                                            ? s.radioPillActive
                                                                            : ''
                                                                    }`}
                                                                >
                                                                    <input
                                                                        type="radio"
                                                                        name={`diagram-${q.id}`}
                                                                        value={
                                                                            key
                                                                        }
                                                                        checked={
                                                                            checked
                                                                        }
                                                                        onChange={() =>
                                                                            onAnswerChange(
                                                                                q.id,
                                                                                key
                                                                            )
                                                                        }
                                                                        aria-label={`Câu ${qNum} chọn ${key}`}
                                                                        className={
                                                                            s.srOnlyRadio
                                                                        }
                                                                    />
                                                                    <span>
                                                                        {key}
                                                                    </span>
                                                                </label>
                                                            </td>
                                                        )
                                                    }
                                                )}

                                                {onToggleReview && (
                                                    <td className={s.flagCell}>
                                                        <FlagReviewButton
                                                            isReviewed={
                                                                isFlagged
                                                            }
                                                            onToggle={() =>
                                                                onToggleReview(
                                                                    qNum
                                                                )
                                                            }
                                                        />
                                                    </td>
                                                )}
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Compact Mobile / Small Container List */}
                        <div className={s.compactList}>
                            {group.questions.map((q, qIdx) => {
                                const qNum =
                                    q.globalNumber ?? q.orderNumber ?? qIdx + 1
                                const currentVal = (
                                    answers[q.id] || ''
                                ).toUpperCase()
                                const isFlagged = Boolean(reviewed?.has(qNum))

                                return (
                                    <div
                                        key={`m-${q.id}`}
                                        className={s.compactRow}
                                    >
                                        <div className={s.compactHeader}>
                                            <span className={s.qNumBadge}>
                                                {qNum}
                                            </span>
                                            <span className={s.itemName}>
                                                {q.questionText ||
                                                    `Câu ${qNum}`}
                                            </span>
                                            {onToggleReview && (
                                                <FlagReviewButton
                                                    isReviewed={isFlagged}
                                                    onToggle={() =>
                                                        onToggleReview(qNum)
                                                    }
                                                />
                                            )}
                                        </div>
                                        <select
                                            className={s.mobileSelect}
                                            value={currentVal}
                                            onChange={(e) =>
                                                onAnswerChange(
                                                    q.id,
                                                    e.target.value
                                                )
                                            }
                                            aria-label={`Chọn đáp án câu ${qNum}`}
                                        >
                                            <option value="">
                                                Chọn vị trí (A–G)...
                                            </option>
                                            {sharedOptions.map((opt, oIdx) => {
                                                const key = resolveOptionKey(
                                                    opt,
                                                    oIdx
                                                ).toUpperCase()
                                                return (
                                                    <option
                                                        key={key}
                                                        value={key}
                                                    >
                                                        {hasDescriptiveLabels
                                                            ? `${key} — ${opt.text}`
                                                            : key}
                                                    </option>
                                                )
                                            })}
                                        </select>
                                    </div>
                                )
                            })}
                        </div>
                    </>
                ) : (
                    /* Text Label Completion Fallback (when diagram uses open labels) */
                    <div className={s.textLabelsList}>
                        {group.questions.map((q, qIdx) => {
                            const qNum =
                                q.globalNumber ?? q.orderNumber ?? qIdx + 1
                            const isFlagged = Boolean(reviewed?.has(qNum))
                            return (
                                <div
                                    key={q.id}
                                    ref={(el) => registerRef(q.id, el)}
                                    className={s.textLabelRow}
                                >
                                    <label
                                        htmlFor={`diag-${q.id}`}
                                        className={s.textLabelPrompt}
                                    >
                                        <span className={s.qNumBadge}>
                                            {qNum}
                                        </span>
                                        <span>{q.questionText}</span>
                                    </label>
                                    <input
                                        id={`diag-${q.id}`}
                                        type="text"
                                        className={s.textLabelInput}
                                        value={answers[q.id] || ''}
                                        onChange={(e) =>
                                            onAnswerChange(q.id, e.target.value)
                                        }
                                        placeholder="Nhập đáp án..."
                                        autoComplete="off"
                                    />
                                    {onToggleReview && (
                                        <FlagReviewButton
                                            isReviewed={isFlagged}
                                            onToggle={() =>
                                                onToggleReview(qNum)
                                            }
                                        />
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Native Lightbox Dialog for Zoomed Map Inspection */}
            {diagramUrl && (
                <dialog
                    ref={dialogRef}
                    className={s.zoomDialog}
                    onClose={() => setIsLightboxOpen(false)}
                    onClick={(e) => {
                        if (e.target === dialogRef.current) {
                            setIsLightboxOpen(false)
                        }
                    }}
                    aria-label="Phóng to sơ đồ"
                >
                    <div className={s.zoomDialogInner}>
                        <div className={s.zoomDialogHeader}>
                            <span>{group.name || 'Sơ đồ chi tiết'}</span>
                            <button
                                type="button"
                                onClick={() => setIsLightboxOpen(false)}
                                className={s.closeZoomBtn}
                                aria-label="Đóng bản đồ phóng to"
                            >
                                Đóng
                            </button>
                        </div>
                        <img
                            src={diagramUrl}
                            alt={group.name || 'Sơ đồ chi tiết'}
                            className={s.zoomDialogImg}
                        />
                    </div>
                </dialog>
            )}
        </div>
    )
}
