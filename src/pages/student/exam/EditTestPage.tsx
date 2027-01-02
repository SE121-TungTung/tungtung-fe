import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useSession } from '@/stores/session.store'
import { isAdminRole } from '@/config/navigation.config'
import { testApi } from '@/lib/test'
import {
    TestStatus,
    type SkillArea,
    type TestCreatePayload,
    type TestSectionPartCreatePayload,
} from '@/types/test.types'
import { useEditTest } from '@/hooks/useEditTest'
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

export default function EditTestPage() {
    const { testId } = useParams<{ testId: string }>()
    const navigate = useNavigate()
    const userRole = useSession((state) => state.user?.role)
    const testsBasePath = isAdminRole(userRole)
        ? '/admin/tests'
        : '/teacher/tests'
    const { alert, confirm } = useDialog()

    const {
        sections,
        setSections,
        uploadedFiles,
        setUploadedFiles,
        loading: loadingTest,
        error: loadError,
        originalTest,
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
    } = useEditTest(testId || '')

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

    const [submittingStatus, setSubmittingStatus] = useState<
        'idle' | 'saving' | 'publishing'
    >('idle')
    const [savingLabel, setSavingLabel] = useState<string | null>(null)
    const draftKey = getBuilderDraftKey(testId)
    const checkedRestoreRef = useRef(false)
    useBuilderSaveGuard(submittingStatus !== 'idle')
    const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
        []
    )
    const [importModalOpen, setImportModalOpen] = useState(false)
    const [bankPickerOpen, setBankPickerOpen] = useState(false)
    const [previewOpen, setPreviewOpen] = useState(false)

    const [basicInfo, setBasicInfo] = useState<TestBasicInfo>({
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
    })

    useEffect(() => {
        if (!testId) {
            navigate(testsBasePath)
        }
    }, [testId, navigate, testsBasePath])

    useEffect(() => {
        if (originalTest) {
            setBasicInfo({
                title: originalTest.title,
                description: originalTest.description || '',
                instructions: originalTest.instructions || '',
                testType: originalTest.testType,
                timeLimitMinutes: originalTest.timeLimitMinutes || 60,
                passingScore: originalTest.passingScore,
                maxAttempts: originalTest.maxAttempts,
                randomizeQuestions: originalTest.randomizeQuestions,
                showResultsImmediately: originalTest.showResultsImmediately,
                aiGradingEnabled: originalTest.aiGradingEnabled,
                startTime: originalTest.startTime || '',
                endTime: originalTest.endTime || '',
                difficultyOverride: Boolean(originalTest.difficultyOverride),
                difficultyLevel: originalTest.difficultyLevel ?? null,
                targetBandMin: originalTest.targetBandMin ?? null,
                targetBandMax: originalTest.targetBandMax ?? null,
            })
            if (!checkedRestoreRef.current) {
                checkedRestoreRef.current = true
                const saved = loadBuilderDraftSnapshot(draftKey)
                const serverUpdated = originalTest.updatedAt
                    ? new Date(originalTest.updatedAt).getTime()
                    : 0
                if (
                    saved &&
                    (!serverUpdated ||
                        new Date(saved.savedAt).getTime() > serverUpdated)
                ) {
                    void (async () => {
                        const restore = await confirm(
                            'Phát hiện bản nháp chưa lưu mới hơn dữ liệu trên máy chủ. Khôi phục bản nháp?'
                        )
                        if (restore) {
                            setBasicInfo(saved.basicInfo)
                            setSections(saved.sections)
                        } else {
                            clearBuilderDraftSnapshot(draftKey)
                        }
                    })()
                }
            }
        }
    }, [originalTest, confirm, draftKey, setSections])

    const handleBasicInfoChange = (data: Partial<TestBasicInfo>) => {
        setBasicInfo((prev) => ({ ...prev, ...data }))
        if (validationIssues.length > 0 && data.title?.trim()) {
            setValidationIssues((prev) =>
                prev.filter((i) => i.id !== 'basic-title')
            )
        }
    }

    const isDraft = originalTest?.status === TestStatus.DRAFT

    const buildSavePayload = () => {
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
            status: originalTest?.status || TestStatus.DRAFT,
            sections,
        }

        return { payload, finalFiles }
    }

    const handleUpdate = async () => {
        const validationMode = isDraft ? 'draft' : 'publish'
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
        setSubmittingStatus('saving')
        try {
            const { payload, finalFiles } = buildSavePayload()
            const fileCount = Object.keys(finalFiles).length
            setSavingLabel(
                fileCount > 0
                    ? `Đang tải ${fileCount} tệp lên...`
                    : 'Đang lưu cấu trúc đề...'
            )
            await testApi.updateTest(testId!, payload, finalFiles)
            clearBuilderDraftSnapshot(draftKey)
            setSavingLabel('Đã lưu')
            alert('Cập nhật bài thi thành công!')
            navigate(`${testsBasePath}/${testId}/view`)
        } catch (error: unknown) {
            console.error('Failed to update test:', error)
            alert(
                error instanceof Error
                    ? error.message
                    : 'Cập nhật bài thi thất bại'
            )
        } finally {
            setSavingLabel(null)
            setSubmittingStatus('idle')
        }
    }

    const handlePublish = async () => {
        const issues = collectTestValidationIssues(
            basicInfo,
            sections,
            'publish'
        )
        if (issues.length > 0) {
            setValidationIssues(issues)
            window.scrollTo({ top: 0, behavior: 'smooth' })
            return
        }
        setValidationIssues([])

        const confirmed = await confirm(
            'Hệ thống sẽ lưu các thay đổi mới nhất rồi xuất bản bài thi. Tiếp tục?'
        )
        if (!confirmed) {
            return
        }

        saveBuilderDraftSnapshot(draftKey, basicInfo, sections)
        setSubmittingStatus('publishing')
        try {
            // Save pending form edits first so nothing is lost on publish
            const { payload, finalFiles } = buildSavePayload()
            const fileCount = Object.keys(finalFiles).length
            setSavingLabel(
                fileCount > 0
                    ? `Đang tải ${fileCount} tệp lên...`
                    : 'Đang lưu cấu trúc đề...'
            )
            await testApi.updateTest(testId!, payload, finalFiles)
            setSavingLabel('Đang xuất bản...')
            await testApi.publishTest(testId!)
            clearBuilderDraftSnapshot(draftKey)
            setSavingLabel('Đã lưu')
            alert('Đã lưu và xuất bản bài thi!')
            navigate(`${testsBasePath}/${testId}/view`)
        } catch (error: unknown) {
            console.error('Failed to publish test:', error)
            alert(error instanceof Error ? error.message : 'Xuất bản thất bại')
        } finally {
            setSavingLabel(null)
            setSubmittingStatus('idle')
        }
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

    if (!testId) {
        return null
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
                mode="edit"
                pageTitle="Chỉnh sửa bài thi"
                basicInfo={basicInfo}
                onBasicInfoChange={handleBasicInfoChange}
                sections={sections}
                uploadedFiles={uploadedFiles}
                actions={actions}
                submittingStatus={submittingStatus}
                savingLabel={savingLabel}
                onSubmitSave={() => void handleUpdate()}
                onSubmitPublish={() => void handlePublish()}
                onOpenBankPicker={() => setBankPickerOpen(true)}
                onOpenImportModal={() => setImportModalOpen(true)}
                onOpenPreview={() => setPreviewOpen(true)}
                onCancel={() => navigate(`${testsBasePath}/${testId}/view`)}
                validationIssues={validationIssues}
                onClearValidationIssues={() => setValidationIssues([])}
                isDraft={isDraft}
                loading={loadingTest}
                loadError={loadError}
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
