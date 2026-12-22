import { useEffect, useMemo, useRef, useState } from 'react'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import {
    testApi,
    type ImportedImageAsset,
    type ImportedTestDraft,
} from '@/lib/test'
import { IconCheck, IconClose, IconSparkles, IconUpload } from './BuilderIcons'
import s from './ImportFromFileModal.module.css'

export interface ImportApplyPayload {
    draft: ImportedTestDraft
    mode: 'replace' | 'append'
    imageAssignments: Record<string, string> // image.id -> `${sIdx}:${pIdx}`
}

interface ImportFromFileModalProps {
    isOpen: boolean
    onClose: () => void
    onApply: (payload: ImportApplyPayload) => void
}

const STAGES = [
    'Tải file lên máy chủ',
    'Đọc văn bản & trích xuất hình ảnh',
    'AI Agent phân tích cấu trúc & câu hỏi',
    'Chuẩn hóa bản nháp đề thi',
]

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function ImportFromFileModal({
    isOpen,
    onClose,
    onApply,
}: ImportFromFileModalProps) {
    const inputRef = useRef<HTMLInputElement | null>(null)
    const abortRef = useRef<AbortController | null>(null)
    const timerRef = useRef<number | null>(null)

    const [step, setStep] = useState<1 | 2 | 3>(1)
    const [file, setFile] = useState<File | null>(null)
    const [dragActive, setDragActive] = useState(false)
    const [skillHint, setSkillHint] = useState('')
    const [autoExplanations, setAutoExplanations] = useState(true)
    const [progress, setProgress] = useState(0)
    const [stageIdx, setStageIdx] = useState(0)
    const [elapsedSec, setElapsedSec] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [draft, setDraft] = useState<ImportedTestDraft | null>(null)
    const [applyMode, setApplyMode] = useState<'replace' | 'append'>('replace')
    const [imageAssignments, setImageAssignments] = useState<
        Record<string, string>
    >({})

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
            if (timerRef.current) window.clearInterval(timerRef.current)
        }
    }, [])

    const partChoices = useMemo(() => {
        if (!draft) return []
        const list: { value: string; label: string }[] = []
        draft.sections.forEach((sec, sIdx) => {
            sec.parts.forEach((part, pIdx) => {
                list.push({
                    value: `${sIdx}:${pIdx}`,
                    label: `${sec.name || `Section ${sIdx + 1}`} · ${part.name || `Part ${pIdx + 1}`}`,
                })
            })
        })
        return list
    }, [draft])

    if (!isOpen) return null

    const stopTimers = () => {
        if (timerRef.current) {
            window.clearInterval(timerRef.current)
            timerRef.current = null
        }
    }

    const handleReset = () => {
        abortRef.current?.abort()
        stopTimers()
        setStep(1)
        setProgress(0)
        setStageIdx(0)
        setElapsedSec(0)
        setError(null)
        setDraft(null)
        setImageAssignments({})
    }

    const handleClose = () => {
        if (step === 2) {
            abortRef.current?.abort()
            stopTimers()
        }
        handleReset()
        onClose()
    }

    const handleStartImport = async () => {
        if (!file) return
        setError(null)
        setStep(2)
        setProgress(5)
        setStageIdx(0)
        setElapsedSec(0)

        const controller = new AbortController()
        abortRef.current = controller

        const startedAt = Date.now()
        timerRef.current = window.setInterval(() => {
            const sec = Math.floor((Date.now() - startedAt) / 1000)
            setElapsedSec(sec)
            setProgress((prev) => {
                if (prev < 25) return prev
                if (prev < 52) {
                    setStageIdx(1)
                    return prev + 4
                }
                if (prev < 86) {
                    setStageIdx(2)
                    return prev + 2
                }
                if (prev < 94) {
                    setStageIdx(3)
                    return prev + 1
                }
                return prev
            })
        }, 900)

        try {
            const result = await testApi.importTestFromFile(file, {
                skillHint: skillHint || undefined,
                autoExplanations,
                signal: controller.signal,
                onUploadProgress: (pct) => {
                    const scaled = Math.round(5 + pct * 0.22)
                    setProgress((prev) => Math.max(prev, scaled))
                    if (pct >= 100) setStageIdx(1)
                },
            })

            stopTimers()
            setProgress(100)
            setStageIdx(3)
            setDraft(result)

            const imgs: ImportedImageAsset[] = result.extracted_images ?? []
            const initialAssign: Record<string, string> = {}
            imgs.forEach((img, idx) => {
                const target =
                    result.sections.flatMap((sec, sIdx) =>
                        sec.parts.map((_, pIdx) => `${sIdx}:${pIdx}`)
                    )[idx] ?? ''
                if (target) initialAssign[img.id] = target
            })
            setImageAssignments(initialAssign)
            setStep(3)
        } catch (err) {
            stopTimers()
            setStep(1)
            setProgress(0)
            setStageIdx(0)
            setError(
                err instanceof Error
                    ? err.message
                    : 'Không thể phân tích file đề thi.'
            )
        }
    }

    const handleConfirmApply = () => {
        if (!draft) return
        onApply({
            draft,
            mode: applyMode,
            imageAssignments,
        })
        handleReset()
        onClose()
    }

    const extractedImages = draft?.extracted_images ?? []

    return (
        <div className={s.backdrop} role="dialog" aria-modal="true">
            <div className={s.modal}>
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
                            15MB) — tự trích xuất câu hỏi và hình ảnh.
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

                {/* STEP 1: Choose file */}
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
                                const dropped = e.dataTransfer.files?.[0]
                                if (dropped) setFile(dropped)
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
                                    setFile(e.target.files?.[0] ?? null)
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
                        </div>
                    </>
                )}

                {/* STEP 2: Progress */}
                {step === 2 && (
                    <div className={s.progressBox}>
                        <div className={s.progressTop}>
                            <span>
                                {STAGES[stageIdx] ?? 'Đang xử lý...'} (
                                {progress}
                                %)
                            </span>
                            <span>{elapsedSec}s</span>
                        </div>
                        <div className={s.progressTrack}>
                            <div
                                className={s.progressFill}
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <ul className={s.stageList}>
                            {STAGES.map((label, idx) => {
                                const done = idx < stageIdx
                                const current = idx === stageIdx
                                return (
                                    <li
                                        key={label}
                                        className={`${s.stageItem} ${done ? s.stageDone : ''} ${current ? s.stageCurrent : ''}`}
                                    >
                                        <span className={s.stageDot} />
                                        <span>{label}</span>
                                    </li>
                                )
                            })}
                        </ul>
                    </div>
                )}

                {/* STEP 3: Preview Summary & Images */}
                {step === 3 && draft && (
                    <>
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
                                <span className={s.statLabel}>
                                    Hình ảnh trích xuất
                                </span>
                            </div>
                        </div>

                        {draft.warnings.length > 0 && (
                            <div className={s.warningBox}>
                                <strong>Lưu ý khi rà soát:</strong>
                                <ul>
                                    {draft.warnings.map((w, idx) => (
                                        <li key={idx}>{w}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {extractedImages.length > 0 && (
                            <div className={s.fieldGroup}>
                                <span className={s.fieldLabel}>
                                    Hình ảnh trích xuất được — chọn Part cần gắn
                                </span>
                                <div className={s.imagesGrid}>
                                    {extractedImages.map((img) => (
                                        <div
                                            key={img.id}
                                            className={s.imageCard}
                                        >
                                            <img
                                                src={img.data_url}
                                                alt={img.label}
                                                className={s.imageThumb}
                                            />
                                            <span className={s.imageMeta}>
                                                {img.label} ({img.width}×
                                                {img.height})
                                            </span>
                                            <select
                                                className={s.select}
                                                value={
                                                    imageAssignments[img.id] ??
                                                    ''
                                                }
                                                onChange={(e) =>
                                                    setImageAssignments(
                                                        (prev) => ({
                                                            ...prev,
                                                            [img.id]:
                                                                e.target.value,
                                                        })
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    Bỏ qua ảnh này
                                                </option>
                                                {partChoices.map((pc) => (
                                                    <option
                                                        key={pc.value}
                                                        value={pc.value}
                                                    >
                                                        Gắn vào: {pc.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    ))}
                                </div>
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
