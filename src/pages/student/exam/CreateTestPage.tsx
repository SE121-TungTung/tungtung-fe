import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '@/stores/session.store'
import { isAdminRole } from '@/config/navigation.config'
import { testApi } from '@/lib/test'
import {
    TestStatus,
    type SkillArea,
    type TestCreatePayload,
    type TestSectionPartCreatePayload,
} from '@/types/test.types'
import { useCreateTest } from '@/hooks/useCreateTest'
import { useDialog } from '@/hooks/useDialog'
import {
    clearBuilderDraftSnapshot,
    getBuilderDraftKey,
    loadBuilderDraftSnapshot,
    saveBuilderDraftSnapshot,
    useBuilderSaveGuard,
} from '@/hooks/useBuilderSaveGuard'
import type { TestBasicInfo } from './builder/types'
import {
    applyImportedDraftImages,
    applyImportedPartAssets,
    mapImportedSections,
} from './builder/importMapper'
import ImportFromFileModal, {
    type ImportApplyPayload,
} from './builder/ImportFromFileModal'
import BankPickerDrawer from './builder/BankPickerDrawer'
import { mergeBankPartsIntoSections } from './builder/contentBankMapper'
import TestPreviewModal from './builder/TestPreviewModal'
import TestBuilderForm from './builder/TestBuilderForm'
import {
    collectTestValidationIssues,
    type ValidationIssue,
} from './builder/validateTestForm'

const INITIAL_BASIC_INFO: TestBasicInfo = {
    title: '',
    description: '',
    instructions: '',
    testType: null,
    timeLimitMinutes: 60,
    passingScore: 60,
    maxAttempts: 1,
    randomizeQuestions: false,
    showResultsImmediately: true,
    aiGradingEnabled: false,
    startTime: '',
    endTime: '',
}

export default function CreateTestPage() {
    const navigate = useNavigate()
    const userRole = useSession((state) => state.user?.role)
    const testsBasePath = isAdminRole(userRole)
        ? '/admin/tests'
        : '/teacher/tests'
    const { alert, confirm } = useDialog()
    const [submittingStatus, setSubmittingStatus] = useState<
        'idle' | 'draft' | 'published'
    >('idle')
    const [savingLabel, setSavingLabel] = useState<string | null>(null)
    const draftKey = getBuilderDraftKey()
    const checkedRestoreRef = useRef(false)
    useBuilderSaveGuard(submittingStatus !== 'idle')
    const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
        []
    )
    const [importModalOpen, setImportModalOpen] = useState(false)
    const [bankPickerOpen, setBankPickerOpen] = useState(false)
    const [previewOpen, setPreviewOpen] = useState(false)

    const [basicInfo, setBasicInfo] =
        useState<TestBasicInfo>(INITIAL_BASIC_INFO)

    const handleBasicInfoChange = (data: Partial<TestBasicInfo>) => {
        setBasicInfo((prev) => ({ ...prev, ...data }))
        if (validationIssues.length > 0 && data.title?.trim()) {
            setValidationIssues((prev) =>
                prev.filter((i) => i.id !== 'basic-title')
            )
        }
    }

    const {
        sections,
        setSections,
        uploadedFiles,
        setUploadedFiles,
        getFileKey,
        handleAddSection,
        handleRemoveSection,
        handleDuplicateSection,
        handleMoveSection,
        handleAddPart,
        handleRemovePart,
        handleDuplicatePart,
        handleMovePart,
        updatePartPassage,
        handleAddQuestionGroup,
        handleRemoveQuestionGroup,
        handleDuplicateQuestionGroup,
        handleMoveQuestionGroup,
        updateQuestionGroup,
        handleAddQuestion,
        updateQuestion,
        handleFileUpload,
        handleRemoveFile,
        handleRemoveQuestion,
        handleDuplicateQuestion,
        handleMoveQuestion,
        updateSection,
        updatePart,
        handleResetAll,
    } = useCreateTest()

    const actions = {
        getFileKey,
        handleAddSection,
        handleRemoveSection,
        handleDuplicateSection,
        handleMoveSection,
        handleAddPart,
        handleRemovePart,
        handleDuplicatePart,
        handleMovePart,
        updatePartPassage,
        handleAddQuestionGroup,
        handleRemoveQuestionGroup,
        handleDuplicateQuestionGroup,
        handleMoveQuestionGroup,
        updateQuestionGroup,
        handleAddQuestion,
        updateQuestion,
        handleFileUpload,
        handleRemoveFile,
        handleRemoveQuestion,
        handleDuplicateQuestion,
        handleMoveQuestion,
        updateSection,
        updatePart,
    }

    useEffect(() => {
        if (checkedRestoreRef.current) return
        checkedRestoreRef.current = true
        const saved = loadBuilderDraftSnapshot(draftKey)
        if (!saved) return
        void (async () => {
            const restore = await confirm(
                'Khôi phục bản nháp chưa lưu từ lần soạn trước?'
            )
            if (restore) {
                setBasicInfo(saved.basicInfo)
                setSections(saved.sections)
            } else {
                clearBuilderDraftSnapshot(draftKey)
            }
        })()
    }, [confirm, draftKey, setSections])

    const handleSubmit = async (status: TestStatus) => {
        const validationMode = status === TestStatus.DRAFT ? 'draft' : 'publish'
        const issues = collectTestValidationIssues(
            basicInfo,
            sections,
            validationMode
        )
        if (issues.length > 0) {
            setValidationIssues(issues)
            window.scrollTo({ top: 0, behavior: 'smooth' })
            return
        }
        setValidationIssues([])

        saveBuilderDraftSnapshot(draftKey, basicInfo, sections)
        setSubmittingStatus(status === TestStatus.DRAFT ? 'draft' : 'published')
        try {
            const activeKeys = new Set<string>()
            sections.forEach((sec) =>
                sec.parts.forEach((p) => {
                    if (p.passage?.audio_url?.startsWith('file:'))
                        activeKeys.add(p.passage.audio_url.replace('file:', ''))
                    if (p.passage?.image_url?.startsWith('file:'))
                        activeKeys.add(p.passage.image_url.replace('file:', ''))
                    p.question_groups.forEach((g) => {
                        if (g.image_url?.startsWith('file:'))
                            activeKeys.add(g.image_url.replace('file:', ''))
                    })
                })
            )

            const finalFiles: Record<string, File> = {}
            Object.entries(uploadedFiles).forEach(([key, file]) => {
                if (activeKeys.has(key)) {
                    finalFiles[key] = file
                }
            })

            const fileCount = Object.keys(finalFiles).length
            setSavingLabel(
                fileCount > 0
                    ? `Đang tải ${fileCount} tệp lên...`
                    : 'Đang lưu cấu trúc đề...'
            )

            const payload: TestCreatePayload = {
                title: basicInfo.title,
                description: basicInfo.description || undefined,
                instructions: basicInfo.instructions || undefined,
                test_type: basicInfo.testType || undefined,
                time_limit_minutes: basicInfo.timeLimitMinutes || undefined,
                passing_score: basicInfo.passingScore,
                max_attempts: basicInfo.maxAttempts,
                randomize_questions: basicInfo.randomizeQuestions,
                show_results_immediately: basicInfo.showResultsImmediately,
                ai_grading_enabled: basicInfo.aiGradingEnabled,
                start_time: basicInfo.startTime || undefined,
                end_time: basicInfo.endTime || undefined,
                difficulty_override: Boolean(basicInfo.difficultyOverride),
                difficulty_level: basicInfo.difficultyOverride
                    ? (basicInfo.difficultyLevel ?? undefined)
                    : undefined,
                target_band_min: basicInfo.difficultyOverride
                    ? (basicInfo.targetBandMin ?? null)
                    : null,
                target_band_max: basicInfo.difficultyOverride
                    ? (basicInfo.targetBandMax ?? null)
                    : null,
                status: status || TestStatus.DRAFT,
                sections,
            }

            const result = await testApi.createTest(payload, finalFiles)
            clearBuilderDraftSnapshot(draftKey)
            setSavingLabel('Đã lưu')
            alert(
                status === TestStatus.DRAFT
                    ? 'Đã lưu bản nháp bài thi!'
                    : 'Tạo và xuất bản bài thi thành công!'
            )
            navigate(`${testsBasePath}/${result.id}/view`)
        } catch (error: unknown) {
            console.error('Failed to create test:', error)
            alert(
                error instanceof Error ? error.message : 'Tạo bài thi thất bại'
            )
        } finally {
            setSavingLabel(null)
            setSubmittingStatus('idle')
        }
    }

    const handleResetForm = async () => {
        const ok = await confirm(
            'Bạn có chắc muốn xóa toàn bộ nội dung đang soạn và đưa biểu mẫu về trạng thái trống?'
        )
        if (!ok) return
        handleResetAll()
        setBasicInfo(INITIAL_BASIC_INFO)
        setValidationIssues([])
    }

    const handleApplyImport = async ({
        draft,
        mode,
        imageAssignments,
        partAssets,
    }: ImportApplyPayload) => {
        const mapped = mapImportedSections(draft.sections ?? [])
        const imageFiles = await applyImportedDraftImages(
            draft,
            mapped,
            imageAssignments,
            getFileKey
        )
        const partAssetFiles = applyImportedPartAssets(
            mapped,
            partAssets ?? {},
            getFileKey
        )
        const newFiles = { ...imageFiles, ...partAssetFiles }

        if (mode === 'replace') {
            setSections(mapped)
            setUploadedFiles(newFiles)
            setBasicInfo((prev) => ({
                ...prev,
                title: draft.title || prev.title,
                description: draft.description || prev.description,
                instructions: draft.instructions || prev.instructions,
                timeLimitMinutes:
                    draft.time_limit_minutes ?? prev.timeLimitMinutes,
            }))
        } else {
            setSections((prev) =>
                [...prev, ...mapped].map((sec, idx) => ({
                    ...sec,
                    order_number: idx + 1,
                }))
            )
            setUploadedFiles((prev) => ({ ...prev, ...newFiles }))
        }

        setValidationIssues([])
    }

    const handleInsertBankParts = (
        skill: SkillArea,
        parts: TestSectionPartCreatePayload[]
    ) => {
        setSections((prev) => mergeBankPartsIntoSections(prev, skill, parts))
        setValidationIssues([])
    }

    return (
        <>
            <TestBuilderForm
                mode="create"
                pageTitle="Tạo bài thi mới"
                basicInfo={basicInfo}
                onBasicInfoChange={handleBasicInfoChange}
                sections={sections}
                uploadedFiles={uploadedFiles}
                actions={actions}
                submittingStatus={submittingStatus}
                savingLabel={savingLabel}
                onSubmitPublish={() => void handleSubmit(TestStatus.PUBLISHED)}
                onSubmitDraft={() => void handleSubmit(TestStatus.DRAFT)}
                onResetAll={() => void handleResetForm()}
                onOpenBankPicker={() => setBankPickerOpen(true)}
                onOpenImportModal={() => setImportModalOpen(true)}
                onOpenPreview={() => setPreviewOpen(true)}
                onCancel={() => navigate(-1)}
                validationIssues={validationIssues}
                onClearValidationIssues={() => setValidationIssues([])}
            />

            <BankPickerDrawer
                isOpen={bankPickerOpen}
                onClose={() => setBankPickerOpen(false)}
                onInsertParts={handleInsertBankParts}
            />

            <ImportFromFileModal
                isOpen={importModalOpen}
                onClose={() => setImportModalOpen(false)}
                onApply={(payload) => void handleApplyImport(payload)}
            />

            <TestPreviewModal
                isOpen={previewOpen}
                title={basicInfo.title}
                sections={sections}
                uploadedFiles={uploadedFiles}
                onClose={() => setPreviewOpen(false)}
            />
        </>
    )
}
