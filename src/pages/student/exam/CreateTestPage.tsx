import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { testApi, type ImportedSectionDraft } from '@/lib/test'
import {
    DifficultyLevel,
    QuestionType,
    SkillArea,
    TestStatus,
    type TestCreatePayload,
    type TestSectionCreatePayload,
} from '@/types/test.types'
import { useCreateTest } from '@/hooks/useCreateTest'
import { useDialog } from '@/hooks/useDialog'
import type { TestBasicInfo } from './builder/types'
import ImportFromFileModal, {
    type ImportApplyPayload,
} from './builder/ImportFromFileModal'
import TestPreviewModal from './builder/TestPreviewModal'
import TestBuilderForm from './builder/TestBuilderForm'
import {
    collectTestValidationIssues,
    type ValidationIssue,
} from './builder/validateTestForm'

const generateTempId = () =>
    `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

const VALID_SKILLS = new Set<string>(Object.values(SkillArea))
const VALID_Q_TYPES = new Set<string>(Object.values(QuestionType))
const VALID_DIFFS = new Set<string>(Object.values(DifficultyLevel))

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

async function dataUrlToFile(dataUrl: string, fileName: string, mime: string) {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    return new File([blob], fileName, {
        type: mime || blob.type || 'image/png',
    })
}

function mapImportedSections(
    imported: ImportedSectionDraft[]
): TestSectionCreatePayload[] {
    return imported.map((sec, sIdx) => {
        const skillArea = VALID_SKILLS.has(sec.skill_area)
            ? (sec.skill_area as SkillArea)
            : SkillArea.READING
        const contentType =
            skillArea === SkillArea.LISTENING
                ? 'listening_audio'
                : skillArea === SkillArea.SPEAKING
                  ? 'speaking_cue_card'
                  : 'reading_passage'

        return {
            id: generateTempId(),
            name: sec.name || `Section ${sIdx + 1}`,
            order_number: sIdx + 1,
            skill_area: skillArea,
            time_limit_minutes: sec.time_limit_minutes ?? undefined,
            instructions: sec.instructions || undefined,
            parts: (sec.parts ?? []).map((part, pIdx) => ({
                id: generateTempId(),
                name: part.name || `Part ${pIdx + 1}`,
                order_number: pIdx + 1,
                instructions: part.instructions || undefined,
                passage: part.passage
                    ? {
                          title: part.passage.title || `Part ${pIdx + 1}`,
                          content_type: contentType,
                          text_content: part.passage.content || '',
                      }
                    : {
                          title: `Part ${pIdx + 1}`,
                          content_type: contentType,
                          text_content: '',
                      },
                question_groups: (part.question_groups ?? []).map(
                    (grp, gIdx) => {
                        const groupType = VALID_Q_TYPES.has(grp.question_type)
                            ? (grp.question_type as QuestionType)
                            : QuestionType.MULTIPLE_CHOICE
                        return {
                            id: generateTempId(),
                            name: grp.name || `Group ${gIdx + 1}`,
                            order_number: gIdx + 1,
                            question_type: groupType,
                            instructions: grp.instructions || undefined,
                            questions: (grp.questions ?? []).map((q) => {
                                const qType = VALID_Q_TYPES.has(q.question_type)
                                    ? (q.question_type as QuestionType)
                                    : groupType
                                const diff =
                                    q.difficulty_level &&
                                    VALID_DIFFS.has(q.difficulty_level)
                                        ? (q.difficulty_level as DifficultyLevel)
                                        : DifficultyLevel.MEDIUM
                                return {
                                    id: generateTempId(),
                                    title: `Câu ${q.question_number}`,
                                    question_text: q.question_text,
                                    question_type: qType,
                                    skill_area: skillArea,
                                    difficulty_level: diff,
                                    options: q.options ?? undefined,
                                    correct_answer: q.correct_answer ?? '',
                                    explanation:
                                        q.metadata_json?.explanation ||
                                        undefined,
                                    points: q.points ?? 1,
                                }
                            }),
                        }
                    }
                ),
            })),
        }
    })
}

export default function CreateTestPage() {
    const navigate = useNavigate()
    const { alert, confirm } = useDialog()
    const [submittingStatus, setSubmittingStatus] = useState<
        'idle' | 'draft' | 'published'
    >('idle')
    const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
        []
    )
    const [importModalOpen, setImportModalOpen] = useState(false)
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

        setSubmittingStatus(status === TestStatus.DRAFT ? 'draft' : 'published')
        try {
            const activeKeys = new Set<string>()
            sections.forEach((sec) =>
                sec.parts.forEach((p) => {
                    if (p.passage?.audio_url?.startsWith('file:'))
                        activeKeys.add(p.passage.audio_url.replace('file:', ''))
                    if (p.passage?.image_url?.startsWith('file:'))
                        activeKeys.add(p.passage.image_url.replace('file:', ''))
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
                status: status || TestStatus.DRAFT,
                sections,
            }

            const result = await testApi.createTest(payload, finalFiles)
            alert(
                status === TestStatus.DRAFT
                    ? 'Đã lưu bản nháp bài thi!'
                    : 'Tạo và xuất bản bài thi thành công!'
            )
            navigate(`/teacher/tests/${result.id}/view`)
        } catch (error: any) {
            console.error('Failed to create test:', error)
            if (error.response?.data?.detail) {
                const detail = error.response.data.detail
                if (Array.isArray(detail)) {
                    const messages = detail
                        .map((err) => `${err.loc.join('.')}: ${err.msg}`)
                        .join('\n')
                    alert(`Validation errors:\n${messages}`)
                } else {
                    alert(`Error: ${detail}`)
                }
            } else {
                alert(error.message || 'Tạo bài thi thất bại')
            }
        } finally {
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
    }: ImportApplyPayload) => {
        const mapped = mapImportedSections(draft.sections ?? [])
        const newFiles: Record<string, File> = {}

        const extractedImages = draft.extracted_images ?? []
        for (const img of extractedImages) {
            const target = imageAssignments[img.id]
            if (!target) continue
            const [sStr, pStr] = target.split(':')
            const sIdx = Number(sStr)
            const pIdx = Number(pStr)
            const targetPart = mapped[sIdx]?.parts[pIdx]
            if (!targetPart?.id) continue
            try {
                const fileObj = await dataUrlToFile(
                    img.data_url,
                    img.name,
                    img.mime_type
                )
                const key = getFileKey(targetPart.id, 'image')
                newFiles[key] = fileObj
                targetPart.passage = {
                    ...(targetPart.passage ?? {
                        title: targetPart.name,
                        content_type: 'reading_passage',
                        text_content: '',
                    }),
                    image_url: `file:${key}`,
                }
            } catch {
                // Skip invalid data URL gracefully
            }
        }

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
                onSubmitPublish={() => void handleSubmit(TestStatus.PUBLISHED)}
                onSubmitDraft={() => void handleSubmit(TestStatus.DRAFT)}
                onResetAll={() => void handleResetForm()}
                onOpenImportModal={() => setImportModalOpen(true)}
                onOpenPreview={() => setPreviewOpen(true)}
                onCancel={() => navigate(-1)}
                validationIssues={validationIssues}
                onClearValidationIssues={() => setValidationIssues([])}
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
