import { useEffect, useMemo, useRef, useState } from 'react'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import {
    getQuestionTypeLabel,
    testApi,
    type ImportedImageAsset,
    type ImportedTestDraft,
    type ImportJobSnapshot,
    type ImportReviewDetail,
} from '@/lib/test'
import type { QuestionType } from '@/types/test.types'
import { IconCheck, IconClose, IconSparkles, IconUpload } from './BuilderIcons'
import type { ImportedPartAssets } from './importMapper'
import s from './ImportFromFileModal.module.css'

export interface ImportApplyPayload {
    draft: ImportedTestDraft
    mode: 'replace' | 'append'
    imageAssignments: Record<string, string> // image.id -> "part:s:p" or "group:s:p:g"
    partAssets: Record<string, ImportedPartAssets> // "s:p" -> { audioFile, transcript, imageFile }
}

interface ImportFromFileModalProps {
    isOpen: boolean
    onClose: () => void
    onApply: (payload: ImportApplyPayload) => void
}

type ReviewTab = 'structure' | 'issues' | 'assets'

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024
const MAX_AUDIO_SIZE_BYTES = 25 * 1024 * 1024

const STAGES: Array<{ key: string; label: string }> = [
    { key: 'extracting_media', label: 'Đọc file & tách ảnh' },
    { key: 'parsing_structure', label: 'Phân tích cấu trúc 16 dạng' },
    { key: 'inferring_answers', label: 'Gợi ý đáp án & rà soát độ tin cậy' },
]

const REVIEW_CODE_LABELS: Record<string, string> = {
    NUMBERING_GAP: 'Nhảy số thứ tự câu hỏi',
    MISSING_ANSWER: 'Thiếu đáp án gốc',
    TYPE_UNCERTAIN: 'Loại câu hỏi AI chưa chắc chắn',
    LOW_CONFIDENCE: 'Độ tin cậy thấp',
    MISSING_VISUAL: 'Cần kiểm tra hình ảnh minh họa',
    MISSING_OPTIONS: 'Thiếu phương án lựa chọn',
    MISSING_AUDIO: 'Thiếu file audio Listening',
    MISSING_TRANSCRIPT: 'Thiếu transcript Listening',
    MISSING_TASK1_VISUAL: 'Writing Task 1 thiếu biểu đồ/bảng số liệu',
}

const FLAG_LABELS: Record<string, string> = {
    MISSING_ANSWER: 'Thiếu đáp án',
    MISSING_VISUAL: 'Cần ảnh',
    MISSING_OPTIONS: 'Thiếu lựa chọn',
    TYPE_UNCERTAIN: 'Chưa chắc dạng',
    LOW_CONFIDENCE: 'Tin cậy thấp',
    NUMBERING_GAP: 'Nhảy số thứ tự',
}

function stageToIndex(stage?: ImportJobSnapshot['stage']): number {
    switch (stage) {
        case 'queued':
        case 'extracting_media':
            return 0
        case 'parsing_structure':
            return 1
        case 'inferring_answers':
        case 'completed':
            return 2
        default:
            return 0
    }
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function detectExamFormatLabel(draft: ImportedTestDraft): string {
    const skills = Array.from(
        new Set(
            draft.sections
                .map((sec) => sec.skill_area?.toLowerCase())
                .filter(Boolean)
        )
    )
    const display = skills.map((sk) => {
        if (sk === 'listening') return 'Listening'
        if (sk === 'reading') return 'Reading'
        if (sk === 'writing') return 'Writing'
        if (sk === 'speaking') return 'Speaking'
        return sk
    })
    if (display.length >= 3) {
        return `IELTS Academic — ${display.join(' · ')}`
    }
    if (display.length > 0) {
        return `IELTS ${display.join(' + ')}`
    }
    return 'Đề thi tiếng Anh'
}

export default function ImportFromFileModal({
    isOpen,
    onClose,
    onApply,
}: ImportFromFileModalProps) {
    const inputRef = useRef<HTMLInputElement | null>(null)
    const abortRef = useRef<AbortController | null>(null)
    const pollTimerRef = useRef<number | null>(null)
    const elapsedTimerRef = useRef<number | null>(null)
    const nodeRefs = useRef<Record<string, HTMLElement | null>>({})

    const [step, setStep] = useState<1 | 2 | 3>(1)
    const [reviewTab, setReviewTab] = useState<ReviewTab>('structure')
    const [file, setFile] = useState<File | null>(null)
    const [dragActive, setDragActive] = useState(false)
    const [skillHint, setSkillHint] = useState('')
    const [autoExplanations, setAutoExplanations] = useState(true)
    const [autoSuggestAnswers, setAutoSuggestAnswers] = useState(true)
    const [jobSnapshot, setJobSnapshot] = useState<ImportJobSnapshot | null>(
        null
    )
    const [elapsedSec, setElapsedSec] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [draft, setDraft] = useState<ImportedTestDraft | null>(null)
    const [applyMode, setApplyMode] = useState<'replace' | 'append'>('replace')
    const [imageAssignments, setImageAssignments] = useState<
        Record<string, string>
    >({})
    const [partAssets, setPartAssets] = useState<
        Record<string, ImportedPartAssets>
    >({})
    const [expandedGroups, setExpandedGroups] = useState<
        Record<string, boolean>
    >({})
    const [highlightedNode, setHighlightedNode] = useState<string | null>(null)
    const [transcribingKey, setTranscribingKey] = useState<string | null>(null)
    const [suggestingKey, setSuggestingKey] = useState<string | null>(null)
    const [assetMessage, setAssetMessage] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && step !== 2) onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [isOpen, step, onClose])

    useEffect(() => {
        return () => {
            abortRef.current?.abort()
            if (pollTimerRef.current) window.clearInterval(pollTimerRef.current)
            if (elapsedTimerRef.current)
                window.clearInterval(elapsedTimerRef.current)
        }
    }, [])

    const assignTargets = useMemo(() => {
        if (!draft) return []
        const list: { value: string; label: string }[] = []
        draft.sections.forEach((sec, sIdx) => {
            sec.parts.forEach((part, pIdx) => {
                list.push({
                    value: `part:${sIdx}:${pIdx}`,
                    label: `Part · ${sec.name || `Section ${sIdx + 1}`} · ${part.name || `Part ${pIdx + 1}`}`,
                })
                part.question_groups.forEach((grp, gIdx) => {
                    if (grp.question_type === 'diagram_labeling') {
                        list.push({
                            value: `group:${sIdx}:${pIdx}:${gIdx}`,
                            label: `Sơ đồ · ${part.name || `Part ${pIdx + 1}`} · ${grp.name || `Group ${gIdx + 1}`}`,
                        })
                    }
                })
            })
        })
        return list
    }, [draft])

    const groupedReviewDetails = useMemo(() => {
        const list = draft?.review_details ?? []
        const map = new Map<string, ImportReviewDetail[]>()
        for (const item of list) {
            const arr = map.get(item.code) ?? []
            arr.push(item)
            map.set(item.code, arr)
        }
        return Array.from(map.entries())
    }, [draft])

    if (!isOpen) return null

    const stopTimers = () => {
        if (pollTimerRef.current) {
            window.clearInterval(pollTimerRef.current)
            pollTimerRef.current = null
        }
        if (elapsedTimerRef.current) {
            window.clearInterval(elapsedTimerRef.current)
            elapsedTimerRef.current = null
        }
    }

    const handleReset = () => {
        abortRef.current?.abort()
        stopTimers()
        setStep(1)
        setReviewTab('structure')
        setJobSnapshot(null)
        setElapsedSec(0)
        setError(null)
        setDraft(null)
        setImageAssignments({})
        setPartAssets({})
        setExpandedGroups({})
        setHighlightedNode(null)
        setAssetMessage(null)
    }

    const handleClose = () => {
        if (step === 2) {
            abortRef.current?.abort()
            stopTimers()
        }
        handleReset()
        onClose()
    }

    const selectFile = (candidate: File | null) => {
        setError(null)
        if (!candidate) {
            setFile(null)
            return
        }
        if (candidate.size > MAX_FILE_SIZE_BYTES) {
            setFile(null)
            setError(
                'Kích thước file vượt quá giới hạn 15MB. Vui lòng nén hoặc tách file nhỏ hơn.'
            )
            return
        }
        setFile(candidate)
    }

    const applyResultToStep3 = (result: ImportedTestDraft) => {
        setDraft(result)
        setReviewTab('structure')

        // Auto-assign images: prefer a unique Writing Task 1 part if present
        const imgs: ImportedImageAsset[] = result.extracted_images ?? []
        const initialAssign: Record<string, string> = {}
        const task1Parts: string[] = []
        const allPartKeys: string[] = []
        const initialAssets: Record<string, ImportedPartAssets> = {}

        result.sections.forEach((sec, sIdx) => {
            sec.parts.forEach((part, pIdx) => {
                const key = `${sIdx}:${pIdx}`
                allPartKeys.push(`part:${key}`)
                if (part.passage?.content?.trim()) {
                    initialAssets[key] = { transcript: part.passage.content }
                }
                const hasTask1 = part.question_groups.some(
                    (g) =>
                        g.question_type === 'writing_task_1' ||
                        g.questions.some(
                            (q) => q.question_type === 'writing_task_1'
                        )
                )
                if (sec.skill_area === 'writing' && hasTask1) {
                    task1Parts.push(`part:${key}`)
                }
            })
        })

        imgs.forEach((img, idx) => {
            if (task1Parts.length === 1 && idx === 0) {
                initialAssign[img.id] = task1Parts[0]
            } else {
                const target = allPartKeys[idx] ?? allPartKeys[0] ?? ''
                if (target) initialAssign[img.id] = target
            }
        })

        setImageAssignments(initialAssign)
        setPartAssets(initialAssets)
        setStep(3)
    }

    const handleStartImport = async () => {
        if (!file) return
        setError(null)
        setStep(2)
        setElapsedSec(0)
        setJobSnapshot(null)

        const controller = new AbortController()
        abortRef.current = controller

        const startedAt = Date.now()
        elapsedTimerRef.current = window.setInterval(() => {
            setElapsedSec(Math.floor((Date.now() - startedAt) / 1000))
        }, 1000)

        try {
            const created = await testApi.startImportTestJob(file, {
                skillHint: skillHint || undefined,
                autoExplanations,
                autoSuggestAnswers,
                signal: controller.signal,
            })
            setJobSnapshot(created)

            if (created.status === 'completed' && created.result) {
                stopTimers()
                applyResultToStep3(created.result)
                return
            }
            if (created.status === 'failed') {
                throw new Error(created.error || 'Phân tích file thất bại.')
            }

            pollTimerRef.current = window.setInterval(async () => {
                try {
                    const snap = await testApi.getImportTestJob(
                        created.job_id,
                        controller.signal
                    )
                    setJobSnapshot(snap)
                    if (snap.status === 'completed' && snap.result) {
                        stopTimers()
                        applyResultToStep3(snap.result)
                    } else if (snap.status === 'failed') {
                        stopTimers()
                        setStep(1)
                        setError(
                            snap.error ||
                                'Không thể phân tích file đề thi. Vui lòng thử lại.'
                        )
                    }
                } catch (pollErr) {
                    if (controller.signal.aborted) return
                    stopTimers()
                    setStep(1)
                    setError(
                        pollErr instanceof Error
                            ? pollErr.message
                            : 'Mất kết nối khi theo dõi tiến trình phân tích.'
                    )
                }
            }, 1200)
        } catch (err) {
            stopTimers()
            setStep(1)
            setJobSnapshot(null)
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể phân tích file đề thi.'
            )
        }
    }

    const handleJumpToDetail = (item: ImportReviewDetail) => {
        setReviewTab('structure')
        const groupKey =
            item.group_index !== null
                ? `${item.section_index}:${item.part_index}:${item.group_index}`
                : null
        if (groupKey) {
            setExpandedGroups((prev) => ({ ...prev, [groupKey]: true }))
        }
        const targetId =
            item.question_number !== null
                ? `q:${item.question_number}`
                : `part:${item.section_index}:${item.part_index}`
        setHighlightedNode(targetId)
        window.setTimeout(() => {
            nodeRefs.current[targetId]?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
            })
        }, 80)
    }

    const handleTranscribePart = async (sIdx: number, pIdx: number) => {
        const key = `${sIdx}:${pIdx}`
        const audioFile = partAssets[key]?.audioFile
        if (!audioFile) {
            setAssetMessage('Vui lòng chọn file audio cho Part này trước.')
            return
        }
        setAssetMessage(null)
        setTranscribingKey(key)
        try {
            const res = await testApi.transcribeListeningAudio({
                file: audioFile,
            })
            setPartAssets((prev) => ({
                ...prev,
                [key]: { ...prev[key], transcript: res.transcript },
            }))
            setDraft((prev) => {
                if (!prev) return prev
                const nextSections = prev.sections.map((sec, si) =>
                    si !== sIdx
                        ? sec
                        : {
                              ...sec,
                              parts: sec.parts.map((pt, pi) =>
                                  pi !== pIdx
                                      ? pt
                                      : {
                                            ...pt,
                                            passage: {
                                                title:
                                                    pt.passage?.title ||
                                                    pt.name,
                                                content: res.transcript,
                                            },
                                        }
                              ),
                          }
                )
                return { ...prev, sections: nextSections }
            })
            setAssetMessage('Đã tạo transcript từ audio thành công.')
        } catch (err) {
            setAssetMessage(
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo transcript từ file audio.'
            )
        } finally {
            setTranscribingKey(null)
        }
    }

    const handleSuggestFromTranscript = async (sIdx: number, pIdx: number) => {
        if (!draft) return
        const key = `${sIdx}:${pIdx}`
        const part = draft.sections[sIdx]?.parts[pIdx]
        const transcript = (
            partAssets[key]?.transcript ??
            part?.passage?.content ??
            ''
        ).trim()
        if (!part || !transcript) {
            setAssetMessage(
                'Cần có nội dung transcript trước khi gợi ý đáp án.'
            )
            return
        }
        setAssetMessage(null)
        setSuggestingKey(key)
        try {
            let applied = 0
            const nextGroups = await Promise.all(
                part.question_groups.map(async (grp) => {
                    const missing = grp.questions.filter(
                        (q) => !(q.correct_answer || '').trim()
                    )
                    if (missing.length === 0) return grp
                    const suggestions = await testApi.suggestAnswers({
                        questions: missing.map((q) => ({
                            question_id: String(q.question_number),
                            question_type: q.question_type,
                            question_text: q.question_text,
                            options: q.options ?? [],
                        })),
                        passage_title: part.passage?.title || part.name,
                        passage_content: transcript,
                        group_instructions: grp.instructions,
                    })
                    const byId = new Map(
                        suggestions.map((sg) => [String(sg.question_id), sg])
                    )
                    return {
                        ...grp,
                        questions: grp.questions.map((q) => {
                            const sg = byId.get(String(q.question_number))
                            if (!sg?.correct_answer) return q
                            applied += 1
                            return {
                                ...q,
                                ai_review_meta: {
                                    ...(q.ai_review_meta ?? {}),
                                    suggested_answer: sg.correct_answer,
                                    confidence: sg.confidence,
                                    evidence_quote: sg.evidence_quote || null,
                                    reasoning: sg.reasoning || null,
                                    answer_source: 'ai_inferred' as const,
                                },
                            }
                        }),
                    }
                })
            )
            setDraft((prev) => {
                if (!prev) return prev
                return {
                    ...prev,
                    sections: prev.sections.map((sec, si) =>
                        si !== sIdx
                            ? sec
                            : {
                                  ...sec,
                                  parts: sec.parts.map((pt, pi) =>
                                      pi !== pIdx
                                          ? pt
                                          : {
                                                ...pt,
                                                question_groups: nextGroups,
                                            }
                                  ),
                              }
                    ),
                }
            })
            setAssetMessage(
                applied > 0
                    ? `Đã gợi ý đáp án từ transcript cho ${applied} câu hỏi.`
                    : 'Không tìm thấy câu nào thiếu đáp án hoặc AI chưa đủ dẫn chứng.'
            )
        } catch (err) {
            setAssetMessage(
                err instanceof Error
                    ? err.message
                    : 'Không thể gợi ý đáp án từ transcript.'
            )
        } finally {
            setSuggestingKey(null)
        }
    }

    const handleConfirmApply = () => {
        if (!draft) return
        onApply({
            draft,
            mode: applyMode,
            imageAssignments,
            partAssets,
        })
        handleReset()
        onClose()
    }

    const extractedImages = draft?.extracted_images ?? []
    const progress = jobSnapshot?.progress_percent ?? 5
    const stageIdx = stageToIndex(jobSnapshot?.stage)
    const needsReviewCount =
        draft?.summary.review_details_count ??
        draft?.review_details?.length ??
        draft?.summary.needs_review_count ??
        0

    return (
        <div className={s.backdrop} role="dialog" aria-modal="true">
            <div className={`${s.modal} ${step === 3 ? s.modalWide : ''}`}>
                <header className={s.header}>
                    <div>
                        <div className={s.titleRow}>
                            <IconSparkles size={18} />
                            <h2 className={s.title}>
                                Nhập đề từ File bằng AI Agent
                            </h2>
                        </div>
                        <p className={s.subtitle}>
                            Hỗ trợ PDF, DOCX, TXT, MD và ảnh chụp đề thi (tối đa
                            15MB) — tự trích xuất bảng, hình ảnh và đánh giá độ
                            tin cậy.
                        </p>
                    </div>
                    <button
                        type="button"
                        className={s.closeBtn}
                        onClick={handleClose}
                        aria-label="Đóng"
                    >
                        <IconClose size={18} />
                    </button>
                </header>

                {/* Stepper */}
                <div className={s.stepper}>
                    {[
                        [1, 'Chọn tài liệu'],
                        [2, 'AI phân tích'],
                        [3, 'Rà soát & Áp dụng'],
                    ].map(([num, label]) => {
                        const n = Number(num)
                        const isActive = step === n
                        const isDone = step > n
                        return (
                            <div
                                key={n}
                                className={`${s.stepItem} ${isActive ? s.stepActive : ''} ${isDone ? s.stepDone : ''}`}
                            >
                                <span className={s.stepNum}>
                                    {isDone ? <IconCheck size={12} /> : n}
                                </span>
                                <span>{label}</span>
                            </div>
                        )
                    })}
                </div>

                {error && <div className={s.errorText}>{error}</div>}

                {/* STEP 1 */}
                {step === 1 && (
                    <>
                        <div
                            className={`${s.dropzone} ${dragActive ? s.dropzoneActive : ''}`}
                            onClick={() => inputRef.current?.click()}
                            onDragOver={(e) => {
                                e.preventDefault()
                                setDragActive(true)
                            }}
                            onDragLeave={() => setDragActive(false)}
                            onDrop={(e) => {
                                e.preventDefault()
                                setDragActive(false)
                                selectFile(e.dataTransfer.files?.[0] ?? null)
                            }}
                        >
                            <IconUpload size={26} />
                            <div className={s.dropTitle}>
                                Kéo thả file đề thi vào đây hoặc bấm để chọn
                            </div>
                            <div className={s.dropHint}>
                                Chấp nhận .pdf, .docx, .txt, .md, .png, .jpg,
                                .webp (tối đa 15MB)
                            </div>
                            {file && (
                                <span className={s.fileBadge}>
                                    {file.name} · {formatFileSize(file.size)}
                                </span>
                            )}
                            <input
                                ref={inputRef}
                                type="file"
                                className={s.hiddenInput}
                                accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                                onChange={(e) =>
                                    selectFile(e.target.files?.[0] ?? null)
                                }
                            />
                        </div>

                        <div className={s.optionsGrid}>
                            <div className={s.fieldGroup}>
                                <span className={s.fieldLabel}>
                                    Gợi ý kỹ năng chính
                                </span>
                                <select
                                    className={s.select}
                                    value={skillHint}
                                    onChange={(e) =>
                                        setSkillHint(e.target.value)
                                    }
                                >
                                    <option value="">
                                        Tự động nhận diện kỹ năng
                                    </option>
                                    <option value="reading">Reading</option>
                                    <option value="listening">Listening</option>
                                    <option value="writing">Writing</option>
                                    <option value="speaking">Speaking</option>
                                </select>
                            </div>

                            <label className={s.checkboxLabel}>
                                <input
                                    type="checkbox"
                                    checked={autoExplanations}
                                    onChange={(e) =>
                                        setAutoExplanations(e.target.checked)
                                    }
                                />
                                <span>
                                    Tự sinh giải thích ngắn bằng tiếng Việt
                                </span>
                            </label>

                            <label className={s.checkboxLabel}>
                                <input
                                    type="checkbox"
                                    checked={autoSuggestAnswers}
                                    onChange={(e) =>
                                        setAutoSuggestAnswers(e.target.checked)
                                    }
                                />
                                <span>
                                    Tự gợi ý đáp án AI cho câu thiếu Answer Key
                                </span>
                            </label>
                        </div>
                    </>
                )}

                {/* STEP 2 */}
                {step === 2 && (
                    <div className={s.progressBox}>
                        <div className={s.progressTop}>
                            <span>
                                {jobSnapshot?.stage_label ||
                                    'Đang khởi tạo tiến trình phân tích...'}{' '}
                                ({progress}%)
                            </span>
                            <span>{elapsedSec}s</span>
                        </div>
                        <div className={s.progressTrack}>
                            <div
                                className={s.progressFill}
                                style={{ width: `${progress}%` }}
                            />
                        </div>

                        {jobSnapshot && (
                            <div className={s.liveMetricsRow}>
                                {jobSnapshot.pages_total > 1 && (
                                    <span>
                                        Trang: {jobSnapshot.pages_processed}/
                                        {jobSnapshot.pages_total}
                                    </span>
                                )}
                                <span>
                                    Ảnh tách được:{' '}
                                    {jobSnapshot.images_extracted}
                                </span>
                                <span>
                                    Câu hỏi nhận diện:{' '}
                                    {jobSnapshot.questions_detected}
                                </span>
                            </div>
                        )}

                        <ul className={s.stageList}>
                            {STAGES.map((st, idx) => {
                                const done = idx < stageIdx
                                const current = idx === stageIdx
                                return (
                                    <li
                                        key={st.key}
                                        className={`${s.stageItem} ${done ? s.stageDone : ''} ${current ? s.stageCurrent : ''}`}
                                    >
                                        <span className={s.stageDot} />
                                        <span>{st.label}</span>
                                    </li>
                                )
                            })}
                        </ul>
                    </div>
                )}

                {/* STEP 3 */}
                {step === 3 && draft && (
                    <>
                        <div className={s.examFormatBanner}>
                            <span className={s.examFormatTitle}>
                                {detectExamFormatLabel(draft)}
                            </span>
                            <span>
                                {draft.title} · {draft.time_limit_minutes ?? 60}{' '}
                                phút
                            </span>
                        </div>

                        <div className={s.statsRow}>
                            <div className={s.statCard}>
                                <span className={s.statNum}>
                                    {draft.summary.sections_count}
                                </span>
                                <span className={s.statLabel}>Phần thi</span>
                            </div>
                            <div className={s.statCard}>
                                <span className={s.statNum}>
                                    {draft.summary.questions_count}
                                </span>
                                <span className={s.statLabel}>Câu hỏi</span>
                            </div>
                            <div className={s.statCard}>
                                <span className={s.statNum}>
                                    {extractedImages.length}
                                </span>
                                <span className={s.statLabel}>Hình ảnh</span>
                            </div>
                            <div
                                className={`${s.statCard} ${needsReviewCount > 0 ? s.statCardWarn : ''}`}
                            >
                                <span className={s.statNum}>
                                    {needsReviewCount}
                                </span>
                                <span className={s.statLabel}>Cần rà soát</span>
                            </div>
                        </div>

                        {(draft.summary.ai_suggested_count ?? 0) > 0 && (
                            <div className={s.infoBox}>
                                AI đã gợi ý sẵn{' '}
                                <strong>
                                    {draft.summary.ai_suggested_count}
                                </strong>{' '}
                                đáp án kèm dẫn chứng cho các câu thiếu Answer
                                Key.
                            </div>
                        )}

                        {/* 3 Review Tabs */}
                        <div className={s.tabsBar} role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={reviewTab === 'structure'}
                                className={`${s.tabBtn} ${reviewTab === 'structure' ? s.tabBtnActive : ''}`}
                                onClick={() => setReviewTab('structure')}
                            >
                                Cấu trúc đề
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={reviewTab === 'issues'}
                                className={`${s.tabBtn} ${reviewTab === 'issues' ? s.tabBtnActive : ''}`}
                                onClick={() => setReviewTab('issues')}
                            >
                                Cần rà soát ({needsReviewCount})
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={reviewTab === 'assets'}
                                className={`${s.tabBtn} ${reviewTab === 'assets' ? s.tabBtnActive : ''}`}
                                onClick={() => setReviewTab('assets')}
                            >
                                Hình ảnh &amp; tệp bổ sung
                            </button>
                        </div>

                        {/* TAB 1: Structure Tree */}
                        {reviewTab === 'structure' && (
                            <div className={s.tabBody}>
                                {draft.sections.map((sec, sIdx) => (
                                    <div key={sIdx} className={s.treeSection}>
                                        <div className={s.treeSectionHeader}>
                                            <span>
                                                {sec.name} ({sec.skill_area})
                                            </span>
                                            <span className={s.pill}>
                                                {sec.time_limit_minutes
                                                    ? `${sec.time_limit_minutes} phút`
                                                    : `${sec.parts.length} phần`}
                                            </span>
                                        </div>
                                        {sec.parts.map((part, pIdx) => {
                                            const partKey = `${sIdx}:${pIdx}`
                                            const partNodeId = `part:${partKey}`
                                            const asset = partAssets[partKey]
                                            const excerpt = (
                                                asset?.transcript ??
                                                part.passage?.content ??
                                                ''
                                            ).slice(0, 200)
                                            return (
                                                <div
                                                    key={partKey}
                                                    ref={(el) => {
                                                        nodeRefs.current[
                                                            partNodeId
                                                        ] = el
                                                    }}
                                                    className={`${s.treePart} ${highlightedNode === partNodeId ? s.treePartHighlight : ''}`}
                                                >
                                                    <div
                                                        className={
                                                            s.treePartHeader
                                                        }
                                                    >
                                                        <span>
                                                            {part.name}
                                                            {part.passage?.title
                                                                ? ` — ${part.passage.title}`
                                                                : ''}
                                                        </span>
                                                        <div
                                                            className={
                                                                s.pillRow
                                                            }
                                                        >
                                                            {sec.skill_area ===
                                                                'listening' && (
                                                                <>
                                                                    <span
                                                                        className={`${s.pill} ${asset?.audioFile ? s.pillOk : s.pillWarn}`}
                                                                    >
                                                                        {asset?.audioFile
                                                                            ? 'Đã gắn audio'
                                                                            : 'Thiếu audio'}
                                                                    </span>
                                                                    <span
                                                                        className={`${s.pill} ${excerpt ? s.pillOk : s.pillWarn}`}
                                                                    >
                                                                        {excerpt
                                                                            ? 'Có transcript'
                                                                            : 'Thiếu transcript'}
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {excerpt && (
                                                        <p
                                                            className={
                                                                s.treeExcerpt
                                                            }
                                                        >
                                                            {excerpt}
                                                            {(
                                                                asset?.transcript ??
                                                                part.passage
                                                                    ?.content ??
                                                                ''
                                                            ).length > 200
                                                                ? '…'
                                                                : ''}
                                                        </p>
                                                    )}
                                                    {part.question_groups.map(
                                                        (grp, gIdx) => {
                                                            const gKey = `${partKey}:${gIdx}`
                                                            const expanded =
                                                                Boolean(
                                                                    expandedGroups[
                                                                        gKey
                                                                    ]
                                                                )
                                                            const nums =
                                                                grp.questions.map(
                                                                    (q) =>
                                                                        q.question_number
                                                                )
                                                            const rangeLabel =
                                                                nums.length > 0
                                                                    ? nums.length ===
                                                                      1
                                                                        ? `Câu ${nums[0]}`
                                                                        : `Câu ${Math.min(...nums)}–${Math.max(...nums)}`
                                                                    : '0 câu'
                                                            return (
                                                                <div
                                                                    key={gKey}
                                                                    className={
                                                                        s.treeGroup
                                                                    }
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            s.treeGroupToggle
                                                                        }
                                                                        onClick={() =>
                                                                            setExpandedGroups(
                                                                                (
                                                                                    prev
                                                                                ) => ({
                                                                                    ...prev,
                                                                                    [gKey]: !prev[
                                                                                        gKey
                                                                                    ],
                                                                                })
                                                                            )
                                                                        }
                                                                    >
                                                                        <span>
                                                                            {
                                                                                grp.name
                                                                            }{' '}
                                                                            ·{' '}
                                                                            {getQuestionTypeLabel(
                                                                                grp.question_type as QuestionType
                                                                            )}{' '}
                                                                            (
                                                                            {
                                                                                rangeLabel
                                                                            }
                                                                            )
                                                                        </span>
                                                                        <span>
                                                                            {expanded
                                                                                ? 'Thu gọn'
                                                                                : `Xem ${grp.questions.length} câu`}
                                                                        </span>
                                                                    </button>
                                                                    {expanded && (
                                                                        <div
                                                                            className={
                                                                                s.treeQuestionList
                                                                            }
                                                                        >
                                                                            {grp.questions.map(
                                                                                (
                                                                                    q
                                                                                ) => {
                                                                                    const qNodeId = `q:${q.question_number}`
                                                                                    const flags =
                                                                                        q
                                                                                            .ai_review_meta
                                                                                            ?.review_flags ??
                                                                                        []
                                                                                    return (
                                                                                        <div
                                                                                            key={
                                                                                                q.question_number
                                                                                            }
                                                                                            ref={(
                                                                                                el
                                                                                            ) => {
                                                                                                nodeRefs.current[
                                                                                                    qNodeId
                                                                                                ] =
                                                                                                    el
                                                                                            }}
                                                                                            className={`${s.treeQuestionItem} ${highlightedNode === qNodeId ? s.treeQuestionHighlight : ''}`}
                                                                                        >
                                                                                            <div>
                                                                                                <strong>
                                                                                                    Câu{' '}
                                                                                                    {
                                                                                                        q.question_number
                                                                                                    }

                                                                                                    :
                                                                                                </strong>{' '}
                                                                                                {
                                                                                                    q.question_text
                                                                                                }
                                                                                            </div>
                                                                                            <div
                                                                                                className={
                                                                                                    s.pillRow
                                                                                                }
                                                                                            >
                                                                                                <span
                                                                                                    className={`${s.pill} ${q.correct_answer ? s.pillOk : s.pillWarn}`}
                                                                                                >
                                                                                                    Đáp
                                                                                                    án:{' '}
                                                                                                    {q.correct_answer ||
                                                                                                        'Chưa có đáp án'}
                                                                                                </span>
                                                                                                {q
                                                                                                    .ai_review_meta
                                                                                                    ?.suggested_answer && (
                                                                                                    <span
                                                                                                        className={
                                                                                                            s.pill
                                                                                                        }
                                                                                                    >
                                                                                                        AI
                                                                                                        gợi
                                                                                                        ý:{' '}
                                                                                                        {
                                                                                                            q
                                                                                                                .ai_review_meta
                                                                                                                .suggested_answer
                                                                                                        }
                                                                                                    </span>
                                                                                                )}
                                                                                                {flags.map(
                                                                                                    (
                                                                                                        f
                                                                                                    ) => (
                                                                                                        <span
                                                                                                            key={
                                                                                                                f
                                                                                                            }
                                                                                                            className={`${s.pill} ${s.pillWarn}`}
                                                                                                        >
                                                                                                            {FLAG_LABELS[
                                                                                                                f
                                                                                                            ] ||
                                                                                                                f}
                                                                                                        </span>
                                                                                                    )
                                                                                                )}
                                                                                            </div>
                                                                                            {q
                                                                                                .ai_review_meta
                                                                                                ?.evidence_quote && (
                                                                                                <div
                                                                                                    className={
                                                                                                        s.reviewEvidence
                                                                                                    }
                                                                                                >
                                                                                                    Dẫn
                                                                                                    chứng:
                                                                                                    &ldquo;
                                                                                                    {
                                                                                                        q
                                                                                                            .ai_review_meta
                                                                                                            .evidence_quote
                                                                                                    }
                                                                                                    &rdquo;
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    )
                                                                                }
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )
                                                        }
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* TAB 2: Issues with Evidence */}
                        {reviewTab === 'issues' && (
                            <div className={s.tabBody}>
                                {groupedReviewDetails.length === 0 ? (
                                    <div className={s.infoBox}>
                                        Không phát hiện mục nào cần rà soát đặc
                                        biệt.
                                    </div>
                                ) : (
                                    groupedReviewDetails.map(
                                        ([code, items]) => (
                                            <div
                                                key={code}
                                                className={s.reviewGroupBlock}
                                            >
                                                <div
                                                    className={
                                                        s.reviewGroupTitle
                                                    }
                                                >
                                                    {REVIEW_CODE_LABELS[code] ||
                                                        code}{' '}
                                                    ({items.length})
                                                </div>
                                                {items.map((item, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        className={
                                                            s.reviewDetailRow
                                                        }
                                                        onClick={() =>
                                                            handleJumpToDetail(
                                                                item
                                                            )
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                s.reviewLoc
                                                            }
                                                        >
                                                            {
                                                                item.location_label
                                                            }
                                                        </span>
                                                        <span
                                                            className={
                                                                s.reviewMsg
                                                            }
                                                        >
                                                            {item.message}
                                                        </span>
                                                        {item.evidence && (
                                                            <span
                                                                className={
                                                                    s.reviewEvidence
                                                                }
                                                            >
                                                                {item.evidence}
                                                            </span>
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )
                                    )
                                )}
                            </div>
                        )}

                        {/* TAB 3: Images & Supplementary Assets */}
                        {reviewTab === 'assets' && (
                            <div className={s.tabBody}>
                                {assetMessage && (
                                    <div className={s.infoBox}>
                                        {assetMessage}
                                    </div>
                                )}

                                {extractedImages.length > 0 && (
                                    <div className={s.fieldGroup}>
                                        <span className={s.fieldLabel}>
                                            Hình ảnh trích xuất được — chọn Part
                                            hoặc nhóm Sơ đồ cần gắn
                                        </span>
                                        <div className={s.imagesGrid}>
                                            {extractedImages.map((img) => (
                                                <div
                                                    key={img.id}
                                                    className={s.imageCard}
                                                >
                                                    <img
                                                        src={
                                                            img.url ||
                                                            img.data_url
                                                        }
                                                        alt={img.label}
                                                        className={s.imageThumb}
                                                    />
                                                    <span
                                                        className={s.imageMeta}
                                                    >
                                                        {img.label} ({img.width}
                                                        ×{img.height})
                                                    </span>
                                                    <select
                                                        className={s.select}
                                                        value={
                                                            imageAssignments[
                                                                img.id
                                                            ] ?? ''
                                                        }
                                                        onChange={(e) =>
                                                            setImageAssignments(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    [img.id]:
                                                                        e.target
                                                                            .value,
                                                                })
                                                            )
                                                        }
                                                    >
                                                        <option value="">
                                                            Bỏ qua ảnh này
                                                        </option>
                                                        {assignTargets.map(
                                                            (pc) => (
                                                                <option
                                                                    key={
                                                                        pc.value
                                                                    }
                                                                    value={
                                                                        pc.value
                                                                    }
                                                                >
                                                                    Gắn vào:{' '}
                                                                    {pc.label}
                                                                </option>
                                                            )
                                                        )}
                                                    </select>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {draft.sections.map((sec, sIdx) =>
                                    sec.parts.map((part, pIdx) => {
                                        const key = `${sIdx}:${pIdx}`
                                        const cur = partAssets[key] ?? {}
                                        const isListening =
                                            sec.skill_area === 'listening'
                                        return (
                                            <div
                                                key={key}
                                                className={s.partAssetCard}
                                            >
                                                <strong>
                                                    {sec.name} · {part.name}
                                                </strong>

                                                <div
                                                    className={
                                                        s.assetActionsRow
                                                    }
                                                >
                                                    <label
                                                        className={
                                                            s.fileBtnLabel
                                                        }
                                                    >
                                                        <IconUpload size={13} />
                                                        <span>
                                                            {cur.imageFile
                                                                ? cur.imageFile
                                                                      .name
                                                                : 'Thêm ảnh minh họa'}
                                                        </span>
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className={
                                                                s.hiddenInput
                                                            }
                                                            onChange={(e) => {
                                                                const f =
                                                                    e.target
                                                                        .files?.[0]
                                                                if (!f) return
                                                                setPartAssets(
                                                                    (prev) => ({
                                                                        ...prev,
                                                                        [key]: {
                                                                            ...prev[
                                                                                key
                                                                            ],
                                                                            imageFile:
                                                                                f,
                                                                        },
                                                                    })
                                                                )
                                                            }}
                                                        />
                                                    </label>

                                                    {isListening && (
                                                        <label
                                                            className={
                                                                s.fileBtnLabel
                                                            }
                                                        >
                                                            <IconUpload
                                                                size={13}
                                                            />
                                                            <span>
                                                                {cur.audioFile
                                                                    ? cur
                                                                          .audioFile
                                                                          .name
                                                                    : 'Chọn file audio (≤ 25MB)'}
                                                            </span>
                                                            <input
                                                                type="file"
                                                                accept=".mp3,.wav,.m4a,.webm,.ogg,audio/*"
                                                                className={
                                                                    s.hiddenInput
                                                                }
                                                                onChange={(
                                                                    e
                                                                ) => {
                                                                    const f =
                                                                        e.target
                                                                            .files?.[0]
                                                                    if (!f)
                                                                        return
                                                                    if (
                                                                        f.size >
                                                                        MAX_AUDIO_SIZE_BYTES
                                                                    ) {
                                                                        setAssetMessage(
                                                                            'File audio vượt quá 25MB.'
                                                                        )
                                                                        return
                                                                    }
                                                                    setPartAssets(
                                                                        (
                                                                            prev
                                                                        ) => ({
                                                                            ...prev,
                                                                            [key]: {
                                                                                ...prev[
                                                                                    key
                                                                                ],
                                                                                audioFile:
                                                                                    f,
                                                                            },
                                                                        })
                                                                    )
                                                                }}
                                                            />
                                                        </label>
                                                    )}
                                                </div>

                                                {isListening && (
                                                    <>
                                                        <textarea
                                                            className={
                                                                s.textarea
                                                            }
                                                            placeholder="Dán transcript Listening vào đây hoặc bấm “Tạo transcript từ audio”..."
                                                            value={
                                                                cur.transcript ??
                                                                ''
                                                            }
                                                            onChange={(e) =>
                                                                setPartAssets(
                                                                    (prev) => ({
                                                                        ...prev,
                                                                        [key]: {
                                                                            ...prev[
                                                                                key
                                                                            ],
                                                                            transcript:
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                        },
                                                                    })
                                                                )
                                                            }
                                                        />
                                                        <div
                                                            className={
                                                                s.assetActionsRow
                                                            }
                                                        >
                                                            <ButtonGhost
                                                                size="xs"
                                                                loading={
                                                                    transcribingKey ===
                                                                    key
                                                                }
                                                                disabled={
                                                                    !cur.audioFile
                                                                }
                                                                onClick={() =>
                                                                    void handleTranscribePart(
                                                                        sIdx,
                                                                        pIdx
                                                                    )
                                                                }
                                                            >
                                                                Tạo transcript
                                                                từ audio
                                                            </ButtonGhost>
                                                            <ButtonPrimary
                                                                size="xs"
                                                                loading={
                                                                    suggestingKey ===
                                                                    key
                                                                }
                                                                disabled={
                                                                    !(
                                                                        cur.transcript ??
                                                                        ''
                                                                    ).trim()
                                                                }
                                                                onClick={() =>
                                                                    void handleSuggestFromTranscript(
                                                                        sIdx,
                                                                        pIdx
                                                                    )
                                                                }
                                                            >
                                                                Gợi ý đáp án từ
                                                                transcript
                                                            </ButtonPrimary>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        )}

                        <div className={s.modeRow}>
                            <label className={s.checkboxLabel}>
                                <input
                                    type="radio"
                                    name="importMode"
                                    checked={applyMode === 'replace'}
                                    onChange={() => setApplyMode('replace')}
                                />
                                <span>Thay thế toàn bộ nội dung hiện tại</span>
                            </label>
                            <label className={s.checkboxLabel}>
                                <input
                                    type="radio"
                                    name="importMode"
                                    checked={applyMode === 'append'}
                                    onChange={() => setApplyMode('append')}
                                />
                                <span>Gộp thêm vào cuối đề thi</span>
                            </label>
                        </div>
                    </>
                )}

                <footer className={s.footer}>
                    {step === 1 && (
                        <>
                            <ButtonGhost size="sm" onClick={handleClose}>
                                Hủy
                            </ButtonGhost>
                            <ButtonPrimary
                                size="sm"
                                disabled={!file}
                                leftIcon={<IconSparkles size={14} />}
                                onClick={() => void handleStartImport()}
                            >
                                Bắt đầu phân tích
                            </ButtonPrimary>
                        </>
                    )}
                    {step === 2 && (
                        <ButtonGhost size="sm" onClick={handleReset}>
                            Hủy phân tích
                        </ButtonGhost>
                    )}
                    {step === 3 && (
                        <>
                            <ButtonGhost size="sm" onClick={handleReset}>
                                Chọn file khác
                            </ButtonGhost>
                            <ButtonPrimary
                                size="sm"
                                leftIcon={<IconCheck size={14} />}
                                onClick={handleConfirmApply}
                            >
                                Đổ vào biểu mẫu đề thi
                            </ButtonPrimary>
                        </>
                    )}
                </footer>
            </div>
        </div>
    )
}
