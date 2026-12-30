import React, { useEffect, useState } from 'react'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import {
    IMPORT_FLAG_LABELS,
    countSelectedImportItems,
    hasBlockingImportFlag,
} from '@/utils/catBank'
import type {
    CatImportJobSnapshot,
    CatImportPreviewItem,
} from '@/types/adaptive-quiz'
import { useDialog } from '@/hooks/useDialog'
import { Modal } from '@/components/core/Modal'

interface CatQuestionImportModalProps {
    isOpen: boolean
    onClose: () => void
    onImported: () => void
}

export const CatQuestionImportModal: React.FC<CatQuestionImportModalProps> = ({
    isOpen,
    onClose,
    onImported,
}) => {
    const { alert } = useDialog()
    const [selectedFile, setSelectedFile] = useState<File | null>(null)
    const [skillHint, setSkillHint] = useState('')
    const [job, setJob] = useState<CatImportJobSnapshot | null>(null)
    const [items, setItems] = useState<CatImportPreviewItem[]>([])
    const [isUploading, setIsUploading] = useState(false)
    const [isConfirming, setIsConfirming] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    useEffect(() => {
        if (!job || (job.status !== 'queued' && job.status !== 'running')) {
            return
        }
        const timer = window.setInterval(async () => {
            try {
                const snap = await adaptiveQuizApi.pollImportJob(job.job_id)
                setJob(snap)
                if (snap.status === 'completed') {
                    setItems(snap.items || [])
                    window.clearInterval(timer)
                } else if (snap.status === 'failed') {
                    setErrorMsg(snap.error || 'Trích xuất thất bại')
                    window.clearInterval(timer)
                }
            } catch (err: unknown) {
                setErrorMsg(
                    err instanceof Error
                        ? err.message
                        : 'Lỗi theo dõi tiến trình import'
                )
                window.clearInterval(timer)
            }
        }, 1200)
        return () => window.clearInterval(timer)
    }, [job])

    const resetState = () => {
        setSelectedFile(null)
        setJob(null)
        setItems([])
        setErrorMsg(null)
    }

    const handleStartImport = async () => {
        if (!selectedFile) return
        setIsUploading(true)
        setErrorMsg(null)
        try {
            const snap = await adaptiveQuizApi.createImportJob(
                selectedFile,
                skillHint || undefined
            )
            setJob(snap)
            if (snap.status === 'completed') {
                setItems(snap.items || [])
            } else if (snap.status === 'failed') {
                setErrorMsg(snap.error || 'Phân tích thất bại')
            }
        } catch (err: unknown) {
            setErrorMsg(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải file lên hệ thống'
            )
        } finally {
            setIsUploading(false)
        }
    }

    const updateItem = (
        tempId: string,
        patch: Partial<CatImportPreviewItem>
    ) => {
        setItems((prev) =>
            prev.map((it) => (it.temp_id === tempId ? { ...it, ...patch } : it))
        )
    }

    const handleConfirm = async () => {
        setIsConfirming(true)
        try {
            const result = await adaptiveQuizApi.confirmImport(items)
            await alert(
                `Đã nhập ${result.created} câu hỏi vào ngân hàng CAT (bỏ qua ${result.skipped} câu).`,
                'Hoàn tất nhập dữ liệu'
            )
            onImported()
            resetState()
            onClose()
        } catch (err: unknown) {
            setErrorMsg(
                err instanceof Error
                    ? err.message
                    : 'Không thể xác nhận nhập câu hỏi'
            )
        } finally {
            setIsConfirming(false)
        }
    }

    const summary = countSelectedImportItems(items)
    const isProcessing =
        job !== null && (job.status === 'queued' || job.status === 'running')

    return (
        <Modal
            isOpen={isOpen}
            onClose={() => {
                if (!isUploading && !isConfirming) {
                    resetState()
                    onClose()
                }
            }}
            title="Nhập câu hỏi CAT từ File (AI / JSON / CSV)"
            size="lg"
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                }}
            >
                {/* Step 1: File Picker */}
                {!job && (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.85rem',
                            padding: '1.25rem',
                            borderRadius: 12,
                            border: '1px dashed #94a3b8',
                            background: 'rgba(23, 86, 118, 0.03)',
                        }}
                    >
                        <div style={{ fontSize: '0.9rem', color: '#334155' }}>
                            Hỗ trợ tải <strong>JSON / CSV</strong> (phân tích
                            tức thì) hoặc{' '}
                            <strong>PDF / DOCX / TXT / ảnh</strong> (AI Gemini
                            tự trích xuất và gắn cảnh báo cần rà soát).
                        </div>
                        <div
                            style={{
                                display: 'flex',
                                gap: '0.75rem',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                            }}
                        >
                            <input
                                type="file"
                                accept=".json,.csv,.pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                                onChange={(e) =>
                                    setSelectedFile(e.target.files?.[0] ?? null)
                                }
                            />
                            <select
                                value={skillHint}
                                onChange={(e) => setSkillHint(e.target.value)}
                                style={{
                                    padding: '0.45rem 0.65rem',
                                    borderRadius: 8,
                                    border: '1px solid #cbd5e1',
                                    fontSize: '0.85rem',
                                }}
                            >
                                <option value="">Tự nhận diện kỹ năng</option>
                                <option value="reading">Reading</option>
                                <option value="listening">Listening</option>
                                <option value="grammar">Grammar</option>
                                <option value="vocabulary">Vocabulary</option>
                            </select>
                            <button
                                type="button"
                                disabled={!selectedFile || isUploading}
                                onClick={handleStartImport}
                                style={{
                                    padding: '0.5rem 1.1rem',
                                    borderRadius: 8,
                                    border: 'none',
                                    background: '#175676',
                                    color: '#fff',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                {isUploading
                                    ? 'Đang tải lên...'
                                    : 'Bắt đầu phân tích'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Progress Bar */}
                {isProcessing && job && (
                    <div
                        style={{
                            padding: '1rem',
                            borderRadius: 12,
                            border: '1px solid #cbd5e1',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.875rem',
                                marginBottom: 8,
                            }}
                        >
                            <strong>{job.stage_label}</strong>
                            <span>{job.progress_percent}%</span>
                        </div>
                        <div
                            style={{
                                height: 8,
                                borderRadius: 999,
                                background: '#e2e8f0',
                                overflow: 'hidden',
                            }}
                        >
                            <div
                                style={{
                                    width: `${job.progress_percent}%`,
                                    height: '100%',
                                    background: '#175676',
                                    transition: 'width 0.3s ease',
                                }}
                            />
                        </div>
                    </div>
                )}

                {errorMsg && (
                    <div
                        role="alert"
                        style={{
                            padding: '0.75rem 1rem',
                            borderRadius: 8,
                            background: 'rgba(214,40,57,0.08)',
                            border: '1px solid rgba(214,40,57,0.3)',
                            color: '#991b1b',
                            fontSize: '0.875rem',
                        }}
                    >
                        {errorMsg}
                    </div>
                )}

                {/* Step 2: Review Table */}
                {job?.status === 'completed' && (
                    <>
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 8,
                                fontSize: '0.85rem',
                            }}
                        >
                            <span>
                                Tổng: <strong>{items.length}</strong> câu · Đã
                                chọn nhập: <strong>{summary.selected}</strong> ·
                                Có cảnh báo: <strong>{summary.warnings}</strong>
                            </span>
                            <button
                                type="button"
                                onClick={resetState}
                                style={{
                                    padding: '0.35rem 0.7rem',
                                    borderRadius: 6,
                                    border: '1px solid #cbd5e1',
                                    background: '#fff',
                                    cursor: 'pointer',
                                    fontSize: '0.8rem',
                                }}
                            >
                                Chọn file khác
                            </button>
                        </div>

                        <div
                            style={{
                                maxHeight: 360,
                                overflowY: 'auto',
                                border: '1px solid #e2e8f0',
                                borderRadius: 10,
                            }}
                        >
                            <table
                                style={{
                                    width: '100%',
                                    borderCollapse: 'collapse',
                                    fontSize: '0.8rem',
                                }}
                            >
                                <thead
                                    style={{
                                        position: 'sticky',
                                        top: 0,
                                        background: '#f8fafc',
                                    }}
                                >
                                    <tr
                                        style={{
                                            textAlign: 'left',
                                            borderBottom: '1px solid #e2e8f0',
                                        }}
                                    >
                                        <th style={{ padding: '0.5rem' }}>
                                            Chọn
                                        </th>
                                        <th style={{ padding: '0.5rem' }}>
                                            Tiêu đề
                                        </th>
                                        <th style={{ padding: '0.5rem' }}>
                                            Kỹ năng
                                        </th>
                                        <th style={{ padding: '0.5rem' }}>
                                            Độ khó b
                                        </th>
                                        <th style={{ padding: '0.5rem' }}>
                                            Đáp án
                                        </th>
                                        <th style={{ padding: '0.5rem' }}>
                                            Cảnh báo
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item) => {
                                        const isBlocking =
                                            hasBlockingImportFlag(
                                                item.review_flags
                                            )
                                        return (
                                            <tr
                                                key={item.temp_id}
                                                style={{
                                                    borderBottom:
                                                        '1px solid #f1f5f9',
                                                }}
                                            >
                                                <td
                                                    style={{
                                                        padding: '0.45rem',
                                                    }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={item.selected}
                                                        disabled={isBlocking}
                                                        onChange={(e) =>
                                                            updateItem(
                                                                item.temp_id,
                                                                {
                                                                    selected:
                                                                        e.target
                                                                            .checked,
                                                                }
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.45rem',
                                                    }}
                                                >
                                                    <input
                                                        type="text"
                                                        value={item.title}
                                                        onChange={(e) =>
                                                            updateItem(
                                                                item.temp_id,
                                                                {
                                                                    title: e
                                                                        .target
                                                                        .value,
                                                                }
                                                            )
                                                        }
                                                        style={{
                                                            width: '100%',
                                                            padding:
                                                                '0.25rem 0.4rem',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: 6,
                                                            fontSize: '0.78rem',
                                                        }}
                                                    />
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.45rem',
                                                    }}
                                                >
                                                    <select
                                                        value={item.skill_area}
                                                        onChange={(e) =>
                                                            updateItem(
                                                                item.temp_id,
                                                                {
                                                                    skill_area:
                                                                        e.target
                                                                            .value,
                                                                }
                                                            )
                                                        }
                                                        style={{
                                                            padding: '0.25rem',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: 6,
                                                            fontSize: '0.78rem',
                                                        }}
                                                    >
                                                        <option value="reading">
                                                            reading
                                                        </option>
                                                        <option value="listening">
                                                            listening
                                                        </option>
                                                        <option value="grammar">
                                                            grammar
                                                        </option>
                                                        <option value="vocabulary">
                                                            vocabulary
                                                        </option>
                                                    </select>
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.45rem',
                                                    }}
                                                >
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        min="-4"
                                                        max="4"
                                                        value={
                                                            item.irt_difficulty
                                                        }
                                                        onChange={(e) =>
                                                            updateItem(
                                                                item.temp_id,
                                                                {
                                                                    irt_difficulty:
                                                                        parseFloat(
                                                                            e
                                                                                .target
                                                                                .value
                                                                        ) || 0,
                                                                }
                                                            )
                                                        }
                                                        style={{
                                                            width: 64,
                                                            padding: '0.25rem',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: 6,
                                                            fontSize: '0.78rem',
                                                        }}
                                                    />
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.45rem',
                                                    }}
                                                >
                                                    <input
                                                        type="text"
                                                        value={
                                                            item.correct_answer
                                                        }
                                                        onChange={(e) =>
                                                            updateItem(
                                                                item.temp_id,
                                                                {
                                                                    correct_answer:
                                                                        e.target
                                                                            .value,
                                                                }
                                                            )
                                                        }
                                                        style={{
                                                            width: 82,
                                                            padding: '0.25rem',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: 6,
                                                            fontSize: '0.78rem',
                                                        }}
                                                    />
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.45rem',
                                                    }}
                                                >
                                                    {item.review_flags
                                                        .length === 0 ? (
                                                        <span
                                                            style={{
                                                                color: '#15803d',
                                                                fontWeight: 500,
                                                            }}
                                                        >
                                                            Hợp lệ
                                                        </span>
                                                    ) : (
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                gap: 4,
                                                                flexWrap:
                                                                    'wrap',
                                                            }}
                                                        >
                                                            {item.review_flags.map(
                                                                (f) => {
                                                                    const meta =
                                                                        IMPORT_FLAG_LABELS[
                                                                            f
                                                                        ]
                                                                    return (
                                                                        <span
                                                                            key={
                                                                                f
                                                                            }
                                                                            style={{
                                                                                padding:
                                                                                    '1px 6px',
                                                                                borderRadius: 999,
                                                                                fontSize:
                                                                                    '0.7rem',
                                                                                fontWeight: 600,
                                                                                background:
                                                                                    meta?.isError
                                                                                        ? 'rgba(214,40,57,0.12)'
                                                                                        : 'rgba(217,119,6,0.14)',
                                                                                color: meta?.isError
                                                                                    ? '#b91c1c'
                                                                                    : '#b45309',
                                                                            }}
                                                                        >
                                                                            {meta?.label ||
                                                                                f}
                                                                        </span>
                                                                    )
                                                                }
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                                gap: 8,
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => {
                                    resetState()
                                    onClose()
                                }}
                                style={{
                                    padding: '0.5rem 1rem',
                                    borderRadius: 8,
                                    border: '1px solid #cbd5e1',
                                    background: '#fff',
                                    cursor: 'pointer',
                                }}
                            >
                                Đóng
                            </button>
                            <button
                                type="button"
                                disabled={
                                    summary.selected === 0 || isConfirming
                                }
                                onClick={handleConfirm}
                                style={{
                                    padding: '0.5rem 1.15rem',
                                    borderRadius: 8,
                                    border: 'none',
                                    background: '#175676',
                                    color: '#fff',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                {isConfirming
                                    ? 'Đang nhập...'
                                    : `Xác nhận nhập vào ngân hàng CAT (${summary.selected})`}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    )
}

export default CatQuestionImportModal
