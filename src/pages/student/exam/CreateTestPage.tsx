import { useState, useRef } from 'react'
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
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import type { TestBasicInfo } from './builder/types'
import { IconClose, IconSparkles, IconUpload } from './builder/BuilderIcons'
import TestBuilderForm from './builder/TestBuilderForm'
import {
    collectTestValidationIssues,
    type ValidationIssue,
} from './builder/validateTestForm'
import s from './CreateTestPage.module.css'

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
                    : null,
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
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [submittingStatus, setSubmittingStatus] = useState<
        'idle' | 'draft' | 'published'
    >('idle')
    const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
        []
    )
    const [importFile, setImportFile] = useState<File | null>(null)
    const [skillHint, setSkillHint] = useState('')
    const [isImporting, setIsImporting] = useState(false)
    const [importSummary, setImportSummary] = useState<{
        sections: number
        questions: number
        warnings: string[]
    } | null>(null)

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
        setImportFile(null)
        setImportSummary(null)
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    const handleImportFromFile = async () => {
        if (!importFile) {
            alert('Vui lòng chọn file đề thi trước khi phân tích.', 'Thông báo')
            return
        }
        setIsImporting(true)
        setImportSummary(null)
        try {
            const draft = await testApi.importTestFromFile(importFile, {
                skillHint: skillHint || undefined,
                autoExplanations: true,
            })
            const mapped = mapImportedSections(draft.sections ?? [])
            setSections(mapped)
            setValidationIssues([])
            setBasicInfo((prev) => ({
                ...prev,
                title: draft.title || prev.title,
                description: draft.description || prev.description,
                instructions: draft.instructions || prev.instructions,
                timeLimitMinutes:
                    draft.time_limit_minutes ?? prev.timeLimitMinutes,
            }))
            setImportSummary({
                sections: draft.summary.sections_count,
                questions: draft.summary.questions_count,
                warnings: draft.warnings ?? [],
            })
            alert(
                `AI Agent đã trích xuất ${draft.summary.sections_count} phần thi và ${draft.summary.questions_count} câu hỏi. Vui lòng rà soát trước khi lưu.`,
                'Thành công'
            )
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể trích xuất đề thi từ file.',
                'Thất bại'
            )
        } finally {
            setIsImporting(false)
        }
    }

    const importBanner = (
        <section className={s.importCard} aria-label="Nhập đề từ file bằng AI">
            <div className={s.importHeader}>
                <div>
                    <div className={s.importTitleRow}>
                        <IconSparkles size={16} />
                        <h2 className={s.importTitle}>
                            Tạo đề nhanh từ File bằng AI Agent
                        </h2>
                    </div>
                    <p className={s.importSubtitle}>
                        Hỗ trợ PDF, DOCX, TXT, MD hoặc ảnh chụp đề thi (tối đa
                        15MB). Kết quả được đổ thẳng vào biểu mẫu bên dưới để rà
                        soát.
                    </p>
                </div>
            </div>

            <div className={s.importControls}>
                <label className={s.filePickerLabel}>
                    <IconUpload size={15} />
                    <span className={s.filePickerText}>
                        {importFile
                            ? importFile.name
                            : 'Chọn file đề thi (PDF/DOCX/Ảnh)...'}
                    </span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        className={s.hiddenFileInput}
                        accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                            setImportFile(e.target.files?.[0] ?? null)
                        }
                    />
                </label>

                {importFile && (
                    <button
                        type="button"
                        className={s.deleteBtn}
                        onClick={() => {
                            setImportFile(null)
                            if (fileInputRef.current) {
                                fileInputRef.current.value = ''
                            }
                        }}
                        title="Bỏ chọn file"
                        aria-label="Bỏ chọn file"
                    >
                        <IconClose size={15} />
                    </button>
                )}

                <select
                    className={s.importSelect}
                    aria-label="Gợi ý kỹ năng"
                    value={skillHint}
                    onChange={(e) => setSkillHint(e.target.value)}
                >
                    <option value="">Tự động nhận diện kỹ năng</option>
                    <option value="reading">Reading</option>
                    <option value="listening">Listening</option>
                    <option value="writing">Writing</option>
                    <option value="speaking">Speaking</option>
                </select>

                <ButtonPrimary
                    size="sm"
                    loading={isImporting}
                    loadingText="Đang phân tích..."
                    disabled={!importFile}
                    leftIcon={<IconSparkles size={14} />}
                    onClick={() => void handleImportFromFile()}
                >
                    Phân tích &amp; Tạo bản nháp
                </ButtonPrimary>
            </div>

            {importSummary && (
                <div className={s.importSummaryBox}>
                    <strong>
                        Đã nhập {importSummary.sections} phần thi,{' '}
                        {importSummary.questions} câu hỏi.
                    </strong>
                    {importSummary.warnings.length > 0 && (
                        <ul className={s.importWarningList}>
                            {importSummary.warnings.map((w, idx) => (
                                <li key={idx}>{w}</li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </section>
    )

    return (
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
            onCancel={() => navigate(-1)}
            validationIssues={validationIssues}
            onClearValidationIssues={() => setValidationIssues([])}
            topSlot={importBanner}
        />
    )
}
