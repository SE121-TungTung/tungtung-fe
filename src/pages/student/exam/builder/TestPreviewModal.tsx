import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
    QuestionType,
    SkillArea,
    type Passage,
    type QuestionOption,
    type TestSectionCreatePayload,
} from '@/types/test.types'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { PassageViewer } from '@/components/feature/exams/MediaViewers/PassageViewer'
import { AudioPlayer } from '@/components/feature/exams/AudioPlayer'
import TableCompletionGroup from '@/components/feature/exams/TableCompletionGroup'
import { parseMarkdownTableInstructions } from '@/components/feature/exams/tableCompletionParser'
import {
    UniversalQuestionRenderer,
    type EnhancedQuestionGroup,
} from '@/pages/student/exam/QuestionGroupRenderer'
import { IconClose, IconEye } from './BuilderIcons'
import s from './TestPreviewModal.module.css'

interface TestPreviewModalProps {
    isOpen: boolean
    title: string
    sections: TestSectionCreatePayload[]
    uploadedFiles: Record<string, File>
    onClose: () => void
}

export default function TestPreviewModal({
    isOpen,
    title,
    sections,
    uploadedFiles,
    onClose,
}: TestPreviewModalProps) {
    const clearHighlightsRef = useRef<(() => void) | null>(null)
    const [sectionIdx, setSectionIdx] = useState(0)
    const [partIdx, setPartIdx] = useState(0)
    const [showAnswers, setShowAnswers] = useState(false)
    const [answers, setAnswers] = useState<Record<string, any>>({})

    useEffect(() => {
        if (!isOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [isOpen, onClose])

    // Manage object URLs for uploaded audio/image previews cleanly
    const objectUrls = useMemo(() => {
        const map: Record<string, string> = {}
        Object.entries(uploadedFiles).forEach(([key, file]) => {
            map[key] = URL.createObjectURL(file)
        })
        return map
    }, [uploadedFiles])

    useEffect(() => {
        return () => {
            Object.values(objectUrls).forEach((url) => URL.revokeObjectURL(url))
        }
    }, [objectUrls])

    const safeSectionIdx = Math.min(
        sectionIdx,
        Math.max(0, sections.length - 1)
    )
    const currentSection = sections[safeSectionIdx]
    const safePartIdx = Math.min(
        partIdx,
        Math.max(0, (currentSection?.parts.length ?? 1) - 1)
    )
    const currentPart = currentSection?.parts[safePartIdx]

    const resolveUrl = (raw?: string | null): string | null => {
        if (!raw) return null
        if (raw.startsWith('file:')) {
            const key = raw.replace('file:', '')
            return objectUrls[key] ?? null
        }
        return raw
    }

    const previewPassage: Passage | null = useMemo(() => {
        if (!currentPart?.passage) return null
        const p = currentPart.passage
        return {
            id: `preview-${safeSectionIdx}-${safePartIdx}`,
            title: p.title || currentPart.name,
            contentType: p.content_type || 'reading_passage',
            textContent: p.text_content || null,
            audioUrl: resolveUrl(p.audio_url),
            imageUrl: resolveUrl(p.image_url),
            durationSeconds: p.duration_seconds ?? null,
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPart, safeSectionIdx, safePartIdx, objectUrls])

    const enhancedGroups: EnhancedQuestionGroup[] = useMemo(() => {
        if (!currentPart) return []
        let globalCounter = 1
        return currentPart.question_groups.map((grp, gIdx) => {
            const groupId =
                grp.id || `preview-grp-${safeSectionIdx}-${safePartIdx}-${gIdx}`
            return {
                id: groupId,
                name: grp.name || `Group ${gIdx + 1}`,
                orderNumber: gIdx + 1,
                questionType: grp.question_type,
                instructions: grp.instructions ?? null,
                imageUrl: resolveUrl(grp.image_url),
                metadata:
                    (grp.metadata as EnhancedQuestionGroup['metadata']) ?? null,
                questions: grp.questions.map((q, qIdx) => {
                    const num = globalCounter++
                    const mappedOpts: QuestionOption[] | null = q.options
                        ? q.options.map((opt) => ({
                              key: opt.key,
                              text: opt.text,
                              isCorrect: Boolean(opt.is_correct),
                          }))
                        : null
                    return {
                        id: q.id || `preview-q-${gIdx}-${qIdx}`,
                        title: q.title || `Question ${num}`,
                        questionText: q.question_text || '',
                        questionType: q.question_type,
                        difficultyLevel: q.difficulty_level ?? null,
                        skillArea: q.skill_area ?? null,
                        options: mappedOpts,
                        imageUrl: resolveUrl(q.image_url),
                        audioUrl: resolveUrl(q.audio_url),
                        points: q.points ?? 1,
                        tags: q.tags ?? null,
                        metadata:
                            (q.extra_metadata as Record<string, unknown>) ??
                            null,
                        orderNumber: num,
                        globalNumber: num,
                        status: null,
                    }
                }),
            }
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPart, safeSectionIdx, safePartIdx, objectUrls])

    if (!isOpen) return null

    const isListening = currentSection?.skill_area === SkillArea.LISTENING
    const hasLeftPane = Boolean(
        previewPassage?.textContent ||
            previewPassage?.audioUrl ||
            previewPassage?.imageUrl
    )

    return (
        <div
            className={s.overlay}
            role="dialog"
            aria-modal="true"
            aria-label="Xem trước bài thi"
        >
            <header className={s.topBar}>
                <div className={s.topLeft}>
                    <span className={s.previewBadge}>
                        <IconEye size={13} />
                        <span>Xem trước (không lưu bài)</span>
                    </span>
                    <h2 className={s.title}>
                        {title || 'Đề thi chưa đặt tên'}
                    </h2>
                </div>

                <div className={s.topRight}>
                    {sections.length > 1 && (
                        <select
                            className={s.select}
                            value={safeSectionIdx}
                            onChange={(e) => {
                                setSectionIdx(Number(e.target.value))
                                setPartIdx(0)
                            }}
                        >
                            {sections.map((sec, idx) => (
                                <option key={sec.id ?? idx} value={idx}>
                                    {sec.name || `Section ${idx + 1}`}
                                </option>
                            ))}
                        </select>
                    )}

                    <label className={s.toggleLabel}>
                        <input
                            type="checkbox"
                            checked={showAnswers}
                            onChange={(e) => setShowAnswers(e.target.checked)}
                        />
                        <span>Hiện đáp án đúng</span>
                    </label>

                    <ButtonGhost
                        size="sm"
                        leftIcon={<IconClose size={15} />}
                        onClick={onClose}
                    >
                        Đóng
                    </ButtonGhost>
                </div>
            </header>

            {currentSection && currentSection.parts.length > 1 && (
                <div className={s.partTabBar}>
                    {currentSection.parts.map((part, idx) => (
                        <button
                            key={part.id ?? idx}
                            type="button"
                            className={`${s.partTabBtn} ${idx === safePartIdx ? s.partTabActive : ''}`}
                            onClick={() => setPartIdx(idx)}
                        >
                            {part.name || `Part ${idx + 1}`}
                        </button>
                    ))}
                </div>
            )}

            {!currentPart ? (
                <div className={s.emptyState}>
                    Chưa có nội dung Part nào để xem trước.
                </div>
            ) : (
                <div
                    data-theme="light"
                    className={`${s.body} ${!hasLeftPane ? s.bodySingle : ''}`}
                >
                    {hasLeftPane && (
                        <div className={`${s.pane} ${s.paneLeft}`}>
                            {isListening && previewPassage?.audioUrl && (
                                <AudioPlayer
                                    audioUrl={previewPassage.audioUrl}
                                    mode="practice"
                                    trackLabel={previewPassage.title}
                                />
                            )}

                            {previewPassage?.imageUrl && (
                                <img
                                    src={previewPassage.imageUrl}
                                    alt={previewPassage.title}
                                    className={s.mediaImage}
                                />
                            )}

                            {previewPassage?.textContent && (
                                <PassageViewer
                                    passage={previewPassage}
                                    sectionId={`preview-sec-${safeSectionIdx}`}
                                    testId="teacher-preview"
                                    clearHighlightsRef={clearHighlightsRef}
                                />
                            )}
                        </div>
                    )}

                    <div className={s.pane}>
                        {enhancedGroups.length === 0 ? (
                            <div className={s.emptyState}>
                                Part này chưa có nhóm câu hỏi nào.
                            </div>
                        ) : (
                            enhancedGroups.map((grp, gIdx) => {
                                const rawGroup =
                                    currentPart.question_groups[gIdx]
                                const isSubjective =
                                    grp.questionType ===
                                        QuestionType.WRITING_TASK_1 ||
                                    grp.questionType ===
                                        QuestionType.WRITING_TASK_2 ||
                                    grp.questionType ===
                                        QuestionType.SPEAKING_PART_1 ||
                                    grp.questionType ===
                                        QuestionType.SPEAKING_PART_2 ||
                                    grp.questionType ===
                                        QuestionType.SPEAKING_PART_3
                                const parsedTable =
                                    parseMarkdownTableInstructions(
                                        grp.instructions
                                    )
                                const displayedInstructions = parsedTable
                                    ? parsedTable.proseInstructions
                                    : grp.instructions

                                return (
                                    <div key={grp.id} className={s.groupCard}>
                                        <h3 className={s.groupTitle}>
                                            {grp.name}
                                        </h3>
                                        {displayedInstructions && (
                                            <div
                                                className={s.groupInstructions}
                                            >
                                                <ReactMarkdown
                                                    remarkPlugins={[remarkGfm]}
                                                >
                                                    {displayedInstructions}
                                                </ReactMarkdown>
                                            </div>
                                        )}
                                        {grp.imageUrl && (
                                            <img
                                                src={grp.imageUrl}
                                                alt={grp.name}
                                                className={s.mediaImage}
                                            />
                                        )}

                                        {parsedTable ? (
                                            <TableCompletionGroup
                                                table={parsedTable}
                                                group={grp}
                                                answers={answers}
                                                onAnswerChange={(qid, val) =>
                                                    setAnswers((prev) => ({
                                                        ...prev,
                                                        [qid]: val,
                                                    }))
                                                }
                                                registerRef={() => {}}
                                            />
                                        ) : (
                                            <UniversalQuestionRenderer
                                                group={grp}
                                                answers={answers}
                                                onAnswerChange={(qid, val) =>
                                                    setAnswers((prev) => ({
                                                        ...prev,
                                                        [qid]: val,
                                                    }))
                                                }
                                                registerRef={() => {}}
                                                attemptId="preview"
                                            />
                                        )}

                                        {showAnswers &&
                                            !isSubjective &&
                                            rawGroup && (
                                                <div className={s.answerKeyBox}>
                                                    <div
                                                        className={
                                                            s.answerKeyTitle
                                                        }
                                                    >
                                                        Đáp án tham chiếu
                                                    </div>
                                                    <div
                                                        className={
                                                            s.answerKeyList
                                                        }
                                                    >
                                                        {rawGroup.questions.map(
                                                            (rq, rqIdx) => (
                                                                <span
                                                                    key={
                                                                        rq.id ??
                                                                        rqIdx
                                                                    }
                                                                    className={
                                                                        s.answerKeyChip
                                                                    }
                                                                >
                                                                    <strong>
                                                                        Câu{' '}
                                                                        {grp
                                                                            .questions[
                                                                            rqIdx
                                                                        ]
                                                                            ?.globalNumber ??
                                                                            rqIdx +
                                                                                1}
                                                                        :
                                                                    </strong>{' '}
                                                                    {rq.correct_answer ||
                                                                        '(chưa nhập)'}
                                                                </span>
                                                            )
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
