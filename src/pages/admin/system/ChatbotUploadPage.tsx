import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { chatbotApi } from '@/lib/chatbot'
import type {
    ChatbotDocument,
    ChatbotDocumentPreview,
    DocumentAudience,
} from '@/lib/chatbot'

import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import {
    TableActionButton,
    TableActions,
} from '@/components/common/button/TableActionButton'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import Pagination from '@/components/common/menu/Pagination'
import { useUIStore } from '@/stores/ui.store'

import s from './ChatbotUploadPage.module.css'
import UploadIcon from '@/assets/File Add.svg'
import FileIcon from '@/assets/File.svg'
import { useDialog } from '@/hooks/useDialog'

const formatFileSize = (bytes?: number | null): string => {
    if (!bytes || bytes <= 0) return 'Không rõ dung lượng'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

const getFileExt = (filename: string): string => {
    const idx = filename.lastIndexOf('.')
    return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : ''
}

const PreviewCloseIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
)

const WarningTriangleIcon = () => (
    <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
)

const CheckCircleIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
)

const LARGE_FILE_THRESHOLD_BYTES = 25 * 1024 * 1024

interface FileCheckState {
    status: 'idle' | 'checking' | 'ok' | 'warning' | 'error'
    isScannedPdf: boolean
    pageCount: number | null
    extractedChars: number
    warningMessage: string | null
    isLargeFile: boolean
}

const INITIAL_FILE_CHECK_STATE: FileCheckState = {
    status: 'idle',
    isScannedPdf: false,
    pageCount: null,
    extractedChars: 0,
    warningMessage: null,
    isLargeFile: false,
}

const AUDIENCE_OPTIONS: ReadonlyArray<{
    value: DocumentAudience
    label: string
    badgeClass: string
}> = [
    { value: 'public', label: 'Công khai (Khách)', badgeClass: s.audPublic },
    { value: 'student', label: 'Học viên', badgeClass: s.audStudent },
    { value: 'teacher', label: 'Giáo viên', badgeClass: s.audTeacher },
    { value: 'staff', label: 'Nhân viên', badgeClass: s.audStaff },
    { value: 'admin', label: 'Quản trị viên', badgeClass: s.audAdmin },
]

const DEFAULT_AUDIENCES: DocumentAudience[] = [
    'student',
    'teacher',
    'staff',
    'admin',
]

function getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message
    }
    return String(error)
}

export default function ChatbotUploadPage() {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const { alert: showAlert, confirm } = useDialog()
    const queryClient = useQueryClient()

    // Document history filter & pagination state
    const DOC_PAGE_SIZE = 10
    const [docSearch, setDocSearch] = useState('')
    const [docCatFilter, setDocCatFilter] = useState('')
    const [docPage, setDocPage] = useState(0)

    // Upload state
    const [selectedFile, setSelectedFile] = useState<File | null>(null)
    const [fileCheckState, setFileCheckState] = useState<FileCheckState>(
        INITIAL_FILE_CHECK_STATE
    )
    const [docCategory, setDocCategory] = useState<string>('business')
    const [uploadAudiences, setUploadAudiences] =
        useState<DocumentAudience[]>(DEFAULT_AUDIENCES)
    const [isDragOver, setIsDragOver] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (!selectedFile) {
            setFileCheckState(INITIAL_FILE_CHECK_STATE)
            return
        }

        let cancelled = false
        const ext = getFileExt(selectedFile.name)
        const isLargeFile = selectedFile.size > LARGE_FILE_THRESHOLD_BYTES

        if (ext === 'pdf' || ext === 'doc') {
            setFileCheckState({
                status: 'checking',
                isScannedPdf: false,
                pageCount: null,
                extractedChars: 0,
                warningMessage: null,
                isLargeFile,
            })

            chatbotApi
                .previewLocalFile(selectedFile, { inspectOnly: true })
                .then((res) => {
                    if (cancelled) return
                    const isScannedPdf = Boolean(res.is_scanned_pdf)
                    const warningMessage = res.warning_message ?? null
                    const hasWarning =
                        isScannedPdf || Boolean(warningMessage) || isLargeFile
                    setFileCheckState({
                        status: hasWarning ? 'warning' : 'ok',
                        isScannedPdf,
                        pageCount: res.page_count ?? null,
                        extractedChars: res.extracted_chars ?? 0,
                        warningMessage,
                        isLargeFile,
                    })
                })
                .catch(() => {
                    if (cancelled) return
                    setFileCheckState({
                        status: isLargeFile ? 'warning' : 'error',
                        isScannedPdf: false,
                        pageCount: null,
                        extractedChars: 0,
                        warningMessage: null,
                        isLargeFile,
                    })
                })
        } else if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
            selectedFile
                .text()
                .then((text) => {
                    if (cancelled) return
                    const trimmed = text.trim()
                    if (!trimmed) {
                        setFileCheckState({
                            status: 'warning',
                            isScannedPdf: false,
                            pageCount: null,
                            extractedChars: 0,
                            warningMessage:
                                'Tài liệu đang rỗng, không có nội dung văn bản để Chatbot học.',
                            isLargeFile,
                        })
                    } else {
                        setFileCheckState({
                            status: isLargeFile ? 'warning' : 'ok',
                            isScannedPdf: false,
                            pageCount: null,
                            extractedChars: trimmed.length,
                            warningMessage: null,
                            isLargeFile,
                        })
                    }
                })
                .catch(() => {
                    if (cancelled) return
                    setFileCheckState({
                        status: isLargeFile ? 'warning' : 'error',
                        isScannedPdf: false,
                        pageCount: null,
                        extractedChars: 0,
                        warningMessage: null,
                        isLargeFile,
                    })
                })
        } else {
            setFileCheckState({
                status: isLargeFile ? 'warning' : 'idle',
                isScannedPdf: false,
                pageCount: null,
                extractedChars: 0,
                warningMessage: null,
                isLargeFile,
            })
        }

        return () => {
            cancelled = true
        }
    }, [selectedFile])

    // File replace state
    const replaceInputRef = useRef<HTMLInputElement>(null)
    const [editingDocId, setEditingDocId] = useState<string | null>(null)

    // Bulk selection & Audience modal state
    const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set())
    const [audienceModalState, setAudienceModalState] = useState<{
        open: boolean
        mode: 'single' | 'bulk'
        targetDoc: ChatbotDocument | null
        targetIds: string[]
        audiences: DocumentAudience[]
    }>({
        open: false,
        mode: 'single',
        targetDoc: null,
        targetIds: [],
        audiences: DEFAULT_AUDIENCES,
    })

    // Polling state: track docs that are still processing
    const [processingDocIds, setProcessingDocIds] = useState<Set<string>>(
        new Set()
    )

    // Document preview modal state (used both before and after submit to RAG)
    const [previewState, setPreviewState] = useState<{
        open: boolean
        source: 'local' | 'saved'
        filename: string
        loading: boolean
        error: string | null
        data: ChatbotDocumentPreview | null
        pdfUrl: string | null
        viewMode: 'formatted' | 'raw'
        docMeta?: ChatbotDocument | null
    }>({
        open: false,
        source: 'local',
        filename: '',
        loading: false,
        error: null,
        data: null,
        pdfUrl: null,
        viewMode: 'raw',
        docMeta: null,
    })

    const closePreviewModal = useCallback(() => {
        setPreviewState((prev) => {
            if (prev.pdfUrl) {
                URL.revokeObjectURL(prev.pdfUrl)
            }
            return {
                open: false,
                source: 'local',
                filename: '',
                loading: false,
                error: null,
                data: null,
                pdfUrl: null,
                viewMode: 'raw',
                docMeta: null,
            }
        })
    }, [])

    useEffect(() => {
        if (!previewState.open) return
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closePreviewModal()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [previewState.open, closePreviewModal])

    useEffect(() => {
        return () => {
            if (previewState.pdfUrl) {
                URL.revokeObjectURL(previewState.pdfUrl)
            }
        }
    }, [previewState.pdfUrl])

    const handlePreviewLocalFile = async (file: File) => {
        const ext = getFileExt(file.name)
        if (ext === 'pdf') {
            const pdfUrl = URL.createObjectURL(file)
            setPreviewState({
                open: true,
                source: 'local',
                filename: file.name,
                loading: false,
                error: null,
                data: {
                    filename: file.name,
                    file_size: file.size,
                    mime_type: file.type || 'application/pdf',
                    has_preview: true,
                    truncated: false,
                },
                pdfUrl,
                viewMode: 'raw',
                docMeta: null,
            })
            return
        }

        if (ext === 'md' || ext === 'markdown' || ext === 'txt') {
            setPreviewState({
                open: true,
                source: 'local',
                filename: file.name,
                loading: true,
                error: null,
                data: null,
                pdfUrl: null,
                viewMode: ext === 'txt' ? 'raw' : 'formatted',
                docMeta: null,
            })
            try {
                const text = await file.text()
                setPreviewState((prev) => ({
                    ...prev,
                    loading: false,
                    data: {
                        filename: file.name,
                        file_size: file.size,
                        mime_type: file.type || 'text/plain',
                        content_preview: text,
                        has_preview: Boolean(text.trim()),
                        truncated: false,
                    },
                }))
            } catch (err) {
                setPreviewState((prev) => ({
                    ...prev,
                    loading: false,
                    error: getErrorMessage(err),
                }))
            }
            return
        }

        // .docx / .doc -> extract preview via backend without saving or sending to RAG
        setPreviewState({
            open: true,
            source: 'local',
            filename: file.name,
            loading: true,
            error: null,
            data: null,
            pdfUrl: null,
            viewMode: 'raw',
            docMeta: null,
        })
        try {
            const res = await chatbotApi.previewLocalFile(file)
            setPreviewState((prev) => ({
                ...prev,
                loading: false,
                data: res,
            }))
        } catch (err) {
            setPreviewState((prev) => ({
                ...prev,
                loading: false,
                error: getErrorMessage(err),
            }))
        }
    }

    const handlePreviewSavedDocument = async (doc: ChatbotDocument) => {
        const ext = getFileExt(doc.filename)
        setPreviewState({
            open: true,
            source: 'saved',
            filename: doc.filename,
            loading: true,
            error: null,
            data: null,
            pdfUrl: null,
            viewMode: ext === 'md' || ext === 'markdown' ? 'formatted' : 'raw',
            docMeta: doc,
        })
        try {
            const res = await chatbotApi.getDocumentPreview(doc.id)
            setPreviewState((prev) => ({
                ...prev,
                loading: false,
                data: res,
            }))
        } catch (err) {
            setPreviewState((prev) => ({
                ...prev,
                loading: false,
                error: getErrorMessage(err),
            }))
        }
    }

    // Fetch documents
    const {
        data: documentsData,
        isLoading,
        isError,
        error: loadError,
        refetch,
    } = useQuery({
        queryKey: ['chatbotDocuments'],
        queryFn: () => chatbotApi.getDocuments({ limit: 100 }),
    })
    const documents = useMemo<ChatbotDocument[]>(() => {
        if (Array.isArray(documentsData)) {
            return documentsData
        }
        return documentsData?.data ?? []
    }, [documentsData])

    const filteredDocuments = useMemo(() => {
        const q = docSearch.trim().toLowerCase()
        return documents.filter((doc) => {
            if (docCatFilter && doc.category !== docCatFilter) {
                return false
            }
            if (!q) return true
            const filename = (doc.filename ?? '').toLowerCase()
            const uploader = (doc.uploaded_by_name ?? '').toLowerCase()
            return filename.includes(q) || uploader.includes(q)
        })
    }, [documents, docSearch, docCatFilter])

    const docTotalPages = Math.ceil(filteredDocuments.length / DOC_PAGE_SIZE)
    const safeDocPage =
        docTotalPages > 0 ? Math.min(docPage, docTotalPages - 1) : 0
    const paginatedDocuments = useMemo(
        () =>
            filteredDocuments.slice(
                safeDocPage * DOC_PAGE_SIZE,
                (safeDocPage + 1) * DOC_PAGE_SIZE
            ),
        [filteredDocuments, safeDocPage]
    )

    const unreviewedDocs = useMemo(
        () =>
            documents.filter(
                (doc: ChatbotDocument) => doc.audience_reviewed === false
            ),
        [documents]
    )

    // ─── Polling for processing documents ──────────────────────────
    const pollProcessingDocs = useCallback(async () => {
        if (processingDocIds.size === 0) return

        let anyChanged = false
        for (const docId of processingDocIds) {
            try {
                const updated = await chatbotApi.getDocumentStatus(docId)
                if (updated.status !== 'processing') {
                    anyChanged = true
                    setProcessingDocIds((prev) => {
                        const next = new Set(prev)
                        next.delete(docId)
                        return next
                    })
                }
            } catch {
                // Ignore polling errors
            }
        }
        if (anyChanged) {
            queryClient.invalidateQueries({ queryKey: ['chatbotDocuments'] })
        }
    }, [processingDocIds, queryClient])

    useEffect(() => {
        if (processingDocIds.size === 0) return
        const interval = setInterval(pollProcessingDocs, 5000)
        return () => clearInterval(interval)
    }, [processingDocIds, pollProcessingDocs])

    // Track processing docs from the documents list
    useEffect(() => {
        const ids = documents
            .filter((doc: ChatbotDocument) => doc.status === 'processing')
            .map((doc: ChatbotDocument) => doc.id)
        if (ids.length > 0) {
            setProcessingDocIds((prev) => {
                const next = new Set(prev)
                ids.forEach((id: string) => next.add(id))
                return next
            })
        }
    }, [documents])

    // ─── API Mutations ─────────────────────────────────────────────
    const uploadMutation = useMutation({
        mutationFn: (file: File) =>
            chatbotApi.uploadDocument(file, docCategory, uploadAudiences),
        onSuccess: (data: ChatbotDocument) => {
            showAlert(
                'Tài liệu đang được tải lên AI Server kèm phân quyền truy cập. Bạn sẽ nhận thông báo khi hoàn tất.',
                'Đang xử lý'
            )
            setSelectedFile(null)
            setUploadAudiences(DEFAULT_AUDIENCES)
            setProcessingDocIds((prev) => new Set(prev).add(data.id))
            queryClient.invalidateQueries({ queryKey: ['chatbotDocuments'] })
        },
        onError: (error: unknown) => {
            console.error(error)
            showAlert(
                'Có lỗi xảy ra khi tải tài liệu: ' + getErrorMessage(error),
                'Lỗi'
            )
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (docId: string) => chatbotApi.deleteDocument(docId),
        onSuccess: () => {
            showAlert('Đã xóa tài liệu thành công.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['chatbotDocuments'] })
        },
        onError: (error: unknown) => {
            console.error(error)
            showAlert('Có lỗi xảy ra khi xóa: ' + getErrorMessage(error), 'Lỗi')
        },
    })

    const updateMutation = useMutation({
        mutationFn: ({ docId, file }: { docId: string; file: File }) =>
            chatbotApi.updateDocument(docId, file),
        onSuccess: () => {
            showAlert('Đã thay thế tài liệu thành công.', 'Thành công')
            queryClient.invalidateQueries({ queryKey: ['chatbotDocuments'] })
            setEditingDocId(null)
        },
        onError: (error: unknown) => {
            console.error(error)
            showAlert(
                'Có lỗi xảy ra khi cập nhật: ' + getErrorMessage(error),
                'Lỗi'
            )
            setEditingDocId(null)
        },
    })

    const audienceMutation = useMutation({
        mutationFn: async (params: {
            mode: 'single' | 'bulk'
            docId?: string
            documentIds?: string[]
            audience: DocumentAudience[]
        }) => {
            if (params.mode === 'single' && params.docId) {
                return chatbotApi.updateDocumentAudience(
                    params.docId,
                    params.audience,
                    true
                )
            }
            return chatbotApi.bulkUpdateDocumentAudience(
                params.documentIds || [],
                params.audience,
                true
            )
        },
        onSuccess: () => {
            showAlert(
                'Đã cập nhật quyền truy cập (Audience) cho tài liệu ngay lập tức mà không cần nhúng lại vector.',
                'Thành công'
            )
            setAudienceModalState((prev) => ({ ...prev, open: false }))
            setSelectedDocIds(new Set())
            queryClient.invalidateQueries({ queryKey: ['chatbotDocuments'] })
        },
        onError: (error: unknown) => {
            console.error(error)
            showAlert(
                'Không thể cập nhật phân quyền tài liệu: ' +
                    getErrorMessage(error),
                'Lỗi'
            )
        },
    })

    // ─── Audience Toggle Helpers ───────────────────────────────────
    const toggleAudienceInList = (
        list: DocumentAudience[],
        target: DocumentAudience
    ): DocumentAudience[] => {
        const exists = list.includes(target)
        const next = exists
            ? list.filter((item) => item !== target)
            : [...list, target]
        return AUDIENCE_OPTIONS.map((opt) => opt.value).filter((val) =>
            next.includes(val)
        )
    }

    const handleToggleUploadAudience = (aud: DocumentAudience) => {
        setUploadAudiences((prev) => toggleAudienceInList(prev, aud))
    }

    const handleToggleModalAudience = (aud: DocumentAudience) => {
        setAudienceModalState((prev) => ({
            ...prev,
            audiences: toggleAudienceInList(prev.audiences, aud),
        }))
    }

    // ─── Selection & Modal Handlers ────────────────────────────────
    const handleToggleSelectDoc = (docId: string) => {
        setSelectedDocIds((prev) => {
            const next = new Set(prev)
            if (next.has(docId)) {
                next.delete(docId)
            } else {
                next.add(docId)
            }
            return next
        })
    }

    const handleToggleSelectAll = () => {
        if (
            selectedDocIds.size === filteredDocuments.length &&
            filteredDocuments.length > 0
        ) {
            setSelectedDocIds(new Set())
        } else {
            setSelectedDocIds(new Set(filteredDocuments.map((d) => d.id)))
        }
    }

    const openSingleAudienceModal = (doc: ChatbotDocument) => {
        const currentAud =
            doc.audience && doc.audience.length > 0
                ? doc.audience
                : DEFAULT_AUDIENCES
        setAudienceModalState({
            open: true,
            mode: 'single',
            targetDoc: doc,
            targetIds: [doc.id],
            audiences: currentAud,
        })
    }

    const openBulkAudienceModal = (idsOverride?: string[]) => {
        const ids = idsOverride || Array.from(selectedDocIds)
        if (ids.length === 0) return
        setAudienceModalState({
            open: true,
            mode: 'bulk',
            targetDoc: null,
            targetIds: ids,
            audiences: DEFAULT_AUDIENCES,
        })
    }

    const handleConfirmAudienceUpdate = () => {
        if (audienceModalState.audiences.length === 0) return
        if (
            audienceModalState.mode === 'single' &&
            audienceModalState.targetDoc
        ) {
            audienceMutation.mutate({
                mode: 'single',
                docId: audienceModalState.targetDoc.id,
                audience: audienceModalState.audiences,
            })
        } else {
            audienceMutation.mutate({
                mode: 'bulk',
                documentIds: audienceModalState.targetIds,
                audience: audienceModalState.audiences,
            })
        }
    }

    // ─── File Upload / Replace / Delete Handlers ───────────────────
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0])
        }
    }

    const handleReplaceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0] && editingDocId) {
            updateMutation.mutate({
                docId: editingDocId,
                file: e.target.files[0],
            })
            if (replaceInputRef.current) {
                replaceInputRef.current.value = ''
            }
        }
    }

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault()
        setIsDragOver(true)
    }

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault()
        setIsDragOver(false)
    }

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault()
        setIsDragOver(false)
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setSelectedFile(e.dataTransfer.files[0])
        }
    }

    const handleUpload = async () => {
        if (!selectedFile) return
        if (uploadAudiences.length === 0) {
            showAlert(
                'Vui lòng chọn ít nhất một đối tượng được phép truy cập tài liệu.',
                'Thiếu thông tin phân quyền'
            )
            return
        }
        if (fileCheckState.isScannedPdf) {
            const ok = await confirm({
                title: 'Phát hiện PDF scan không có văn bản',
                message:
                    'File PDF này không có lớp văn bản (PDF scan dạng ảnh). Chatbot RAG có thể không đọc được nội dung và bản xem trước sau khi tải lên sẽ không khả dụng. Bạn vẫn muốn tiếp tục tải lên?',
                type: 'warning',
                confirmText: 'Vẫn tải lên',
                cancelText: 'Hủy',
            })
            if (!ok) return
        }
        uploadMutation.mutate(selectedFile)
    }

    const handleDelete = async (doc: ChatbotDocument) => {
        const deleteId =
            doc.status === 'completed' && doc.doc_id ? doc.doc_id : doc.id

        const ok = await confirm({
            title: 'Xác nhận xóa',
            message:
                'Bạn có chắc chắn muốn xóa tài liệu này? Chatbot sẽ không thể trả lời dựa trên tài liệu này nữa.',
            type: 'danger',
            confirmText: 'Xóa',
            cancelText: 'Hủy',
        })

        if (ok) {
            deleteMutation.mutate(deleteId)
        }
    }

    const triggerReplace = (docId: string) => {
        setEditingDocId(docId)
        replaceInputRef.current?.click()
    }

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('vi-VN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    const isPending =
        uploadMutation.isPending ||
        deleteMutation.isPending ||
        updateMutation.isPending ||
        audienceMutation.isPending

    // ─── Render Helpers ────────────────────────────────────────────
    const renderAudienceBadges = (doc: ChatbotDocument) => {
        const audList: DocumentAudience[] =
            doc.audience && doc.audience.length > 0
                ? doc.audience
                : DEFAULT_AUDIENCES

        return (
            <div className={s.audienceBadgeList}>
                {AUDIENCE_OPTIONS.filter((opt) =>
                    audList.includes(opt.value)
                ).map((opt) => (
                    <span
                        key={opt.value}
                        className={`${s.audBadge} ${opt.badgeClass}`}
                    >
                        {opt.label}
                    </span>
                ))}
                {doc.audience_reviewed === false && (
                    <span
                        className={s.audUnreviewedTag}
                        title="Tài liệu cũ được gán quyền mặc định, cần Quản trị viên xác nhận lại."
                    >
                        Chưa rà soát
                    </span>
                )}
            </div>
        )
    }

    const renderStatusBadge = (doc: ChatbotDocument) => {
        switch (doc.status) {
            case 'processing':
                return (
                    <span className={`${s.tag} ${s.tagProcessing}`}>
                        <span className={s.spinner} />
                        Đang tải lên
                    </span>
                )
            case 'failed':
                return (
                    <span
                        className={`${s.tag} ${s.tagFailed}`}
                        title={doc.error_message || 'Unknown error'}
                    >
                        Thất bại
                    </span>
                )
            case 'completed':
            default:
                return (
                    <span className={`${s.tag} ${s.tagCompleted}`}>
                        Hoàn tất
                    </span>
                )
        }
    }

    const renderRowActions = (doc: ChatbotDocument) => {
        if (doc.status === 'processing') {
            return (
                <TableActions>
                    <TableActionButton
                        icon="view"
                        onClick={() => void handlePreviewSavedDocument(doc)}
                        title="Xem tài liệu"
                        aria-label="Xem tài liệu"
                    />
                    <span
                        className={s.processingActionHint}
                        title="Đang xử lý trên AI Server..."
                        aria-label="Đang xử lý trên AI Server"
                    >
                        <span className={s.spinner} />
                    </span>
                </TableActions>
            )
        }

        if (doc.status === 'failed') {
            return (
                <TableActions>
                    <TableActionButton
                        icon="view"
                        onClick={() => void handlePreviewSavedDocument(doc)}
                        title="Xem tài liệu"
                        aria-label="Xem tài liệu"
                    />
                    <TableActionButton
                        icon="delete"
                        tone="danger"
                        onClick={() => handleDelete(doc)}
                        disabled={isPending}
                        title="Xóa tài liệu"
                        aria-label="Xóa tài liệu"
                    />
                </TableActions>
            )
        }

        const isReplacingThis =
            updateMutation.isPending && editingDocId === doc.doc_id

        return (
            <TableActions>
                <TableActionButton
                    icon="view"
                    onClick={() => void handlePreviewSavedDocument(doc)}
                    title="Xem tài liệu"
                    aria-label="Xem tài liệu"
                />
                <TableActionButton
                    icon="shield"
                    onClick={() => openSingleAudienceModal(doc)}
                    disabled={isPending}
                    title="Phân quyền truy cập"
                    aria-label="Phân quyền truy cập"
                />
                {doc.doc_id && (
                    <TableActionButton
                        icon="replace"
                        iconNode={
                            isReplacingThis ? (
                                <span className={s.spinner} />
                            ) : undefined
                        }
                        onClick={() => triggerReplace(doc.doc_id!)}
                        disabled={isPending}
                        title={
                            isReplacingThis
                                ? 'Đang thay thế...'
                                : 'Thay thế file'
                        }
                        aria-label={
                            isReplacingThis
                                ? 'Đang thay thế file'
                                : 'Thay thế file'
                        }
                    />
                )}
                <TableActionButton
                    icon="delete"
                    tone="danger"
                    onClick={() => handleDelete(doc)}
                    disabled={isPending}
                    title="Xóa tài liệu"
                    aria-label="Xóa tài liệu"
                />
            </TableActions>
        )
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <AdminPageHeader
                    title="Quản lý Kiến thức Chatbot"
                    subtitle="Tải lên, rà soát quyền truy cập (Audience) và quản lý kho tài liệu tri thức phục vụ trợ lý AI."
                />

                {unreviewedDocs.length > 0 && (
                    <div className={s.unreviewedBanner} role="status">
                        <div className={s.unreviewedBannerText}>
                            <span className={s.unreviewedBannerTitle}>
                                Có {unreviewedDocs.length} tài liệu cũ chưa được
                                rà soát quyền truy cập (Audience)
                            </span>
                            <span>
                                Các tài liệu cũ đang được đặt mặc định cho Học
                                viên, Giáo viên, Nhân viên và Quản trị viên (ẩn
                                khỏi Widget công khai của Khách).
                            </span>
                        </div>
                        <button
                            type="button"
                            className={s.unreviewedBannerBtn}
                            onClick={() => {
                                const ids = unreviewedDocs.map((d) => d.id)
                                setSelectedDocIds(new Set(ids))
                                openBulkAudienceModal(ids)
                            }}
                        >
                            Rà soát hàng loạt ({unreviewedDocs.length})
                        </button>
                    </div>
                )}

                <Card variant="glass" mode={cardMode} className={s.uploadCard}>
                    {!selectedFile ? (
                        <div
                            className={`${s.dropZone} ${isDragOver ? s.dragOver : ''}`}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <input
                                type="file"
                                ref={fileInputRef}
                                style={{ display: 'none' }}
                                onChange={handleFileSelect}
                                accept=".pdf,.doc,.docx,.txt,.md"
                            />
                            <img
                                src={UploadIcon}
                                alt=""
                                className={s.uploadIcon}
                            />
                            <p className={s.uploadText}>
                                Kéo thả tài liệu vào đây hoặc bấm để chọn
                            </p>
                            <p className={s.uploadSubText}>
                                Hỗ trợ: PDF, Word, TXT, MD
                            </p>
                        </div>
                    ) : (
                        <div className={s.fileInfo}>
                            <div className={s.fileName}>
                                <img
                                    src={FileIcon}
                                    alt=""
                                    className={s.fileIconImg}
                                />
                                <div>
                                    <div className={s.fileTitleText}>
                                        {selectedFile.name}
                                    </div>
                                    <div className={s.secondaryMetaText}>
                                        {(
                                            selectedFile.size /
                                            1024 /
                                            1024
                                        ).toFixed(2)}{' '}
                                        MB
                                    </div>
                                </div>
                            </div>
                            <div className={s.fileActions}>
                                <button
                                    type="button"
                                    className={s.previewBtn}
                                    onClick={() =>
                                        void handlePreviewLocalFile(
                                            selectedFile
                                        )
                                    }
                                    disabled={isPending}
                                >
                                    Xem trước
                                </button>
                                <button
                                    type="button"
                                    className={s.removeBtn}
                                    onClick={() => setSelectedFile(null)}
                                    disabled={isPending}
                                >
                                    Xóa
                                </button>
                            </div>
                        </div>
                    )}

                    {selectedFile && fileCheckState.status === 'checking' && (
                        <div className={s.fileCheckStatus} role="status">
                            <span className={s.spinner} />
                            <span>
                                Đang kiểm tra lớp văn bản của tài liệu...
                            </span>
                        </div>
                    )}

                    {selectedFile &&
                        fileCheckState.status === 'ok' &&
                        getFileExt(selectedFile.name) === 'pdf' && (
                            <div className={s.fileCheckOk} role="status">
                                <CheckCircleIcon />
                                <span>
                                    PDF có lớp văn bản hợp lệ
                                    {fileCheckState.pageCount
                                        ? ` (${fileCheckState.pageCount} trang)`
                                        : ''}
                                    .
                                </span>
                            </div>
                        )}

                    {selectedFile && fileCheckState.status === 'warning' && (
                        <div className={s.fileCheckWarning} role="alert">
                            <div className={s.fileCheckWarningHeader}>
                                <WarningTriangleIcon />
                                <span>
                                    {fileCheckState.isScannedPdf
                                        ? `Phát hiện PDF scan (không có lớp văn bản)${
                                              fileCheckState.pageCount
                                                  ? ` (${fileCheckState.pageCount} trang)`
                                                  : ''
                                          }`
                                        : 'Cảnh báo tài liệu tải lên'}
                                </span>
                            </div>
                            {fileCheckState.warningMessage && (
                                <p className={s.fileCheckWarningBody}>
                                    {fileCheckState.warningMessage}
                                </p>
                            )}
                            {fileCheckState.isLargeFile && (
                                <p className={s.fileCheckWarningMeta}>
                                    Dung lượng file{' '}
                                    {formatFileSize(selectedFile.size)} lớn hơn
                                    25 MB — quá trình gửi sang AI Server có thể
                                    bị chậm hoặc quá thời gian chờ (timeout).
                                </p>
                            )}
                        </div>
                    )}

                    {selectedFile && (
                        <>
                            <div className={s.formGroup}>
                                <label className={s.formLabel}>
                                    Phân loại tài liệu:
                                </label>
                                <select
                                    value={docCategory}
                                    onChange={(e) =>
                                        setDocCategory(e.target.value)
                                    }
                                    disabled={isPending}
                                    className={s.selectInput}
                                >
                                    <option value="business">
                                        Tài liệu Nghiệp vụ (Nội quy, Học phí,
                                        Lịch trình, HDSD...)
                                    </option>
                                    <option value="learning">
                                        Tài liệu Học tập (Kiến thức tiếng Anh,
                                        Ngữ pháp, IELTS...)
                                    </option>
                                </select>
                            </div>

                            <div className={s.formGroup}>
                                <label className={s.formLabel}>
                                    Đối tượng được phép truy cập (Bắt buộc chọn
                                    ít nhất 1):
                                </label>
                                <span className={s.formHint}>
                                    Chỉ người dùng thuộc các nhóm được chọn mới
                                    nhận được thông tin trích xuất từ tài liệu
                                    này khi hỏi Chatbot.
                                </span>
                                <div className={s.audienceOptionGrid}>
                                    {AUDIENCE_OPTIONS.map((opt) => {
                                        const checked =
                                            uploadAudiences.includes(opt.value)
                                        return (
                                            <label
                                                key={opt.value}
                                                className={`${s.audienceCheckboxLabel} ${checked ? s.audienceCheckboxLabelActive : ''}`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    className={s.checkboxInput}
                                                    checked={checked}
                                                    onChange={() =>
                                                        handleToggleUploadAudience(
                                                            opt.value
                                                        )
                                                    }
                                                    disabled={isPending}
                                                />
                                                <span>{opt.label}</span>
                                            </label>
                                        )
                                    })}
                                </div>
                                {uploadAudiences.length === 0 && (
                                    <span className={s.audienceValidationError}>
                                        Vui lòng chọn ít nhất một nhóm đối tượng
                                        được phép truy cập.
                                    </span>
                                )}
                            </div>
                        </>
                    )}

                    <div className={s.actions}>
                        <ButtonGhost
                            onClick={() => setSelectedFile(null)}
                            disabled={!selectedFile || isPending}
                        >
                            Hủy bỏ
                        </ButtonGhost>
                        <ButtonPrimary
                            onClick={handleUpload}
                            disabled={
                                !selectedFile ||
                                uploadAudiences.length === 0 ||
                                isPending
                            }
                        >
                            {uploadMutation.isPending
                                ? 'Đang gửi...'
                                : 'Xác nhận tải lên'}
                        </ButtonPrimary>
                    </div>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.uploadCard}>
                    <div className={s.tableHeaderToolbar}>
                        <div>
                            <h2 className={s.sectionHeading}>
                                Lịch sử và Phân quyền Tài liệu
                            </h2>
                            <p className={s.uploadSubText}>
                                Danh sách các tài liệu Chatbot đã học và phạm vi
                                vai trò được phép truy xuất
                            </p>
                        </div>
                    </div>

                    <div className={s.docFilterGrid}>
                        <InputField
                            id="chatbot-doc-search"
                            label="Tìm kiếm"
                            placeholder="Tìm theo tên file hoặc người tải lên..."
                            value={docSearch}
                            onChange={(e) => {
                                setDocSearch(e.target.value)
                                setDocPage(0)
                            }}
                            variant="glass"
                            mode={cardMode}
                            fullWidth
                        />
                        <SelectField
                            id="chatbot-doc-cat"
                            label="Phân loại"
                            placeholder=""
                            value={docCatFilter}
                            onChange={(e) => {
                                setDocCatFilter(e.target.value)
                                setDocPage(0)
                            }}
                            variant="glass"
                            mode={cardMode}
                            options={[
                                { label: 'Tất cả phân loại', value: '' },
                                { label: 'Nghiệp vụ', value: 'business' },
                                { label: 'Học tập', value: 'learning' },
                            ]}
                        />
                    </div>

                    {selectedDocIds.size > 0 && (
                        <div className={s.bulkToolbar}>
                            <span>
                                Đã chọn {selectedDocIds.size} tài liệu trong
                                danh sách
                            </span>
                            <div className={s.bulkToolbarActions}>
                                <button
                                    type="button"
                                    className={s.btnText}
                                    onClick={() => setSelectedDocIds(new Set())}
                                >
                                    Bỏ chọn
                                </button>
                                <button
                                    type="button"
                                    className={s.bulkActionBtn}
                                    onClick={() => openBulkAudienceModal()}
                                >
                                    Sửa quyền truy cập hàng loạt
                                </button>
                            </div>
                        </div>
                    )}

                    <input
                        type="file"
                        ref={replaceInputRef}
                        style={{ display: 'none' }}
                        onChange={handleReplaceFile}
                        accept=".pdf,.doc,.docx,.txt,.md"
                    />

                    <div className={s.tableContainer}>
                        {isLoading ? (
                            <AdminLoadingSkeleton
                                variant="table"
                                rows={5}
                                bare
                            />
                        ) : isError ? (
                            <div className={s.emptyState} role="alert">
                                <p>
                                    Không thể tải danh sách tài liệu:{' '}
                                    {getErrorMessage(loadError)}
                                </p>
                                <button
                                    type="button"
                                    className={s.btnText}
                                    onClick={() => void refetch()}
                                >
                                    Thử lại
                                </button>
                            </div>
                        ) : filteredDocuments.length === 0 ? (
                            <div className={s.emptyState}>
                                {documents.length === 0
                                    ? 'Chưa có tài liệu nào được tải lên.'
                                    : 'Không có tài liệu phù hợp với bộ lọc.'}
                            </div>
                        ) : (
                            <table className={s.documentTable}>
                                <thead>
                                    <tr>
                                        <th style={{ width: 36 }}>
                                            <input
                                                type="checkbox"
                                                className={s.checkboxInput}
                                                checked={
                                                    filteredDocuments.length >
                                                        0 &&
                                                    filteredDocuments.every(
                                                        (d) =>
                                                            selectedDocIds.has(
                                                                d.id
                                                            )
                                                    )
                                                }
                                                onChange={handleToggleSelectAll}
                                                aria-label="Chọn tất cả tài liệu"
                                            />
                                        </th>
                                        <th>Tên file</th>
                                        <th>Phân loại</th>
                                        <th>Đối tượng (Audience)</th>
                                        <th>Trạng thái</th>
                                        <th>Người tải lên</th>
                                        <th>Ngày tải</th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedDocuments.map(
                                        (doc: ChatbotDocument) => (
                                            <tr
                                                key={doc.id}
                                                className={
                                                    doc.status === 'processing'
                                                        ? s.rowProcessing
                                                        : doc.status ===
                                                            'failed'
                                                          ? s.rowFailed
                                                          : ''
                                                }
                                            >
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        className={
                                                            s.checkboxInput
                                                        }
                                                        checked={selectedDocIds.has(
                                                            doc.id
                                                        )}
                                                        onChange={() =>
                                                            handleToggleSelectDoc(
                                                                doc.id
                                                            )
                                                        }
                                                        aria-label={`Chọn ${doc.filename}`}
                                                    />
                                                </td>
                                                <td style={{ fontWeight: 500 }}>
                                                    {doc.filename}
                                                </td>
                                                <td>
                                                    <span
                                                        className={`${s.tag} ${doc.category === 'business' ? s.tagBusiness : s.tagLearning}`}
                                                    >
                                                        {doc.category ===
                                                        'business'
                                                            ? 'Nghiệp vụ'
                                                            : 'Học tập'}
                                                    </span>
                                                </td>
                                                <td>
                                                    {renderAudienceBadges(doc)}
                                                </td>
                                                <td>
                                                    {renderStatusBadge(doc)}
                                                </td>
                                                <td>{doc.uploaded_by_name}</td>
                                                <td
                                                    className={
                                                        s.secondaryMetaText
                                                    }
                                                >
                                                    {formatDate(doc.created_at)}
                                                </td>
                                                <td>{renderRowActions(doc)}</td>
                                            </tr>
                                        )
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {!isLoading && filteredDocuments.length > 0 && (
                        <div className={s.docTableFooter}>
                            <span className={s.paginationSummary}>
                                Hiển thị {safeDocPage * DOC_PAGE_SIZE + 1}–
                                {Math.min(
                                    (safeDocPage + 1) * DOC_PAGE_SIZE,
                                    filteredDocuments.length
                                )}{' '}
                                / {filteredDocuments.length} tài liệu
                            </span>
                            <Pagination
                                currentPage={safeDocPage}
                                totalPages={docTotalPages}
                                onPageChange={setDocPage}
                            />
                        </div>
                    )}
                </Card>

                {audienceModalState.open && (
                    <div
                        className={s.modalOverlay}
                        onClick={() =>
                            setAudienceModalState((prev) => ({
                                ...prev,
                                open: false,
                            }))
                        }
                    >
                        <div
                            className={s.modalContent}
                            onClick={(e) => e.stopPropagation()}
                            role="dialog"
                            aria-modal="true"
                        >
                            <h3 className={s.modalTitle}>
                                {audienceModalState.mode === 'single'
                                    ? 'Phân quyền truy cập tài liệu'
                                    : `Phân quyền hàng loạt (${audienceModalState.targetIds.length} tài liệu)`}
                            </h3>
                            <p className={s.modalSubtitle}>
                                {audienceModalState.mode === 'single' &&
                                audienceModalState.targetDoc
                                    ? `Tài liệu: ${audienceModalState.targetDoc.filename}. Thay đổi có hiệu lực ngay trên Qdrant Vector Store mà không cần nhúng lại.`
                                    : 'Chọn các nhóm vai trò được phép truy xuất nội dung từ các tài liệu đã chọn.'}
                            </p>

                            <div className={s.audienceOptionGrid}>
                                {AUDIENCE_OPTIONS.map((opt) => {
                                    const checked =
                                        audienceModalState.audiences.includes(
                                            opt.value
                                        )
                                    return (
                                        <label
                                            key={opt.value}
                                            className={`${s.audienceCheckboxLabel} ${checked ? s.audienceCheckboxLabelActive : ''}`}
                                        >
                                            <input
                                                type="checkbox"
                                                className={s.checkboxInput}
                                                checked={checked}
                                                onChange={() =>
                                                    handleToggleModalAudience(
                                                        opt.value
                                                    )
                                                }
                                                disabled={
                                                    audienceMutation.isPending
                                                }
                                            />
                                            <span>{opt.label}</span>
                                        </label>
                                    )
                                })}
                            </div>

                            {audienceModalState.audiences.length === 0 && (
                                <span className={s.audienceValidationError}>
                                    Phải chọn ít nhất một nhóm đối tượng được
                                    phép truy cập.
                                </span>
                            )}

                            <div className={s.modalFooter}>
                                <ButtonGhost
                                    onClick={() =>
                                        setAudienceModalState((prev) => ({
                                            ...prev,
                                            open: false,
                                        }))
                                    }
                                    disabled={audienceMutation.isPending}
                                >
                                    Hủy
                                </ButtonGhost>
                                <ButtonPrimary
                                    onClick={handleConfirmAudienceUpdate}
                                    disabled={
                                        audienceModalState.audiences.length ===
                                            0 || audienceMutation.isPending
                                    }
                                >
                                    {audienceMutation.isPending
                                        ? 'Đang lưu...'
                                        : 'Lưu phân quyền'}
                                </ButtonPrimary>
                            </div>
                        </div>
                    </div>
                )}

                {previewState.open && (
                    <div className={s.modalOverlay} onClick={closePreviewModal}>
                        <div
                            className={s.previewModalContent}
                            onClick={(e) => e.stopPropagation()}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="doc-preview-title"
                        >
                            <div className={s.previewHeader}>
                                <div className={s.previewHeaderInfo}>
                                    <h3
                                        id="doc-preview-title"
                                        className={s.modalTitle}
                                    >
                                        {previewState.filename}
                                    </h3>
                                    <div className={s.previewMetaRow}>
                                        <span
                                            className={`${s.tag} ${previewState.source === 'local' ? s.tagProcessing : s.tagBusiness}`}
                                        >
                                            {previewState.source === 'local'
                                                ? 'Xem trước (chưa gửi RAG)'
                                                : 'Tài liệu đã lưu RAG'}
                                        </span>
                                        {previewState.data?.file_size ? (
                                            <span>
                                                {formatFileSize(
                                                    previewState.data.file_size
                                                )}
                                            </span>
                                        ) : null}
                                        {previewState.docMeta &&
                                            renderStatusBadge(
                                                previewState.docMeta
                                            )}
                                    </div>
                                    {previewState.docMeta &&
                                        renderAudienceBadges(
                                            previewState.docMeta
                                        )}
                                </div>
                                <button
                                    type="button"
                                    className={s.previewCloseBtn}
                                    onClick={closePreviewModal}
                                    aria-label="Đóng xem trước"
                                >
                                    <PreviewCloseIcon />
                                </button>
                            </div>

                            {!previewState.loading &&
                                !previewState.error &&
                                previewState.data?.content_preview &&
                                (getFileExt(previewState.filename) === 'md' ||
                                    getFileExt(previewState.filename) ===
                                        'markdown') && (
                                    <div className={s.previewToolbar}>
                                        <div className={s.previewModeTabs}>
                                            <button
                                                type="button"
                                                className={`${s.previewTabBtn} ${previewState.viewMode === 'formatted' ? s.previewTabBtnActive : ''}`}
                                                onClick={() =>
                                                    setPreviewState((prev) => ({
                                                        ...prev,
                                                        viewMode: 'formatted',
                                                    }))
                                                }
                                            >
                                                Markdown
                                            </button>
                                            <button
                                                type="button"
                                                className={`${s.previewTabBtn} ${previewState.viewMode === 'raw' ? s.previewTabBtnActive : ''}`}
                                                onClick={() =>
                                                    setPreviewState((prev) => ({
                                                        ...prev,
                                                        viewMode: 'raw',
                                                    }))
                                                }
                                            >
                                                Văn bản gốc
                                            </button>
                                        </div>
                                    </div>
                                )}

                            {previewState.pdfUrl && (
                                <div className={s.previewToolbar}>
                                    <span className={s.secondaryMetaText}>
                                        Xem trực tiếp file PDF gốc trên trình
                                        duyệt
                                    </span>
                                    <a
                                        href={previewState.pdfUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={s.btnText}
                                    >
                                        Mở tab mới
                                    </a>
                                </div>
                            )}

                            <div className={s.previewBody}>
                                {previewState.loading ? (
                                    <AdminLoadingSkeleton
                                        variant="detail"
                                        rows={8}
                                        bare
                                        label="Đang trích xuất nội dung tài liệu..."
                                    />
                                ) : previewState.error ? (
                                    <div className={s.emptyState} role="alert">
                                        Không thể xem trước tài liệu:{' '}
                                        {previewState.error}
                                    </div>
                                ) : previewState.pdfUrl ? (
                                    <iframe
                                        src={previewState.pdfUrl}
                                        title={previewState.filename}
                                        className={s.previewFrame}
                                    />
                                ) : previewState.data?.content_preview ? (
                                    previewState.viewMode === 'formatted' &&
                                    (getFileExt(previewState.filename) ===
                                        'md' ||
                                        getFileExt(previewState.filename) ===
                                            'markdown') ? (
                                        <div className={s.previewMarkdown}>
                                            <ReactMarkdown
                                                remarkPlugins={[remarkGfm]}
                                            >
                                                {
                                                    previewState.data
                                                        .content_preview
                                                }
                                            </ReactMarkdown>
                                        </div>
                                    ) : (
                                        <pre className={s.previewPre}>
                                            {previewState.data.content_preview}
                                        </pre>
                                    )
                                ) : (
                                    <div className={s.emptyState}>
                                        {previewState.data?.warning_message
                                            ? previewState.data.warning_message
                                            : previewState.source === 'saved'
                                              ? 'Tài liệu này chưa có bản xem trước đã lưu (được tải lên trước khi hỗ trợ tính năng xem trước hoặc là file nhị phân không trích xuất được văn bản).'
                                              : 'Không trích xuất được nội dung văn bản đọc được từ file này (ví dụ file .doc cũ hoặc PDF scan ảnh).'}
                                    </div>
                                )}
                            </div>

                            {previewState.data?.truncated && (
                                <div className={s.previewNotice}>
                                    Nội dung tài liệu khá dài — bản xem trước
                                    đang hiển thị 100.000 ký tự đầu tiên. Toàn
                                    bộ file gốc vẫn được gửi vào RAG khi tải
                                    lên.
                                </div>
                            )}

                            <div className={s.modalFooter}>
                                <ButtonGhost onClick={closePreviewModal}>
                                    Đóng
                                </ButtonGhost>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    )
}
