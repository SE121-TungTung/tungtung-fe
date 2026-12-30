import { API, api, getAccessToken } from '@/lib/api'
import {
    // Backend types
    type BackendTestResponse,
    type BackendTestTeacherResponse,
    type BackendTestListResponse,
    type BackendStudentTestListItem,
    type BackendQuestionResponse,
    type BackendQuestionTeacherResponse,
    type BackendQuestionGroupResponse,
    type BackendQuestionGroupTeacherResponse,
    type BackendPartResponse,
    type BackendPartTeacherResponse,
    type BackendSectionResponse,
    type BackendSectionTeacherResponse,
    type BackendStartAttemptResponse,
    type BackendSubmitAttemptResponse,
    type BackendQuestionResult,
    type BackendSpeakingSubmissionResponse,
    type BackendAttemptDetailResponse,
    type BackendQuestionResultDetail,
    type BackendTestSummary,
    type BackendQuestionOption,

    // Frontend types
    type Test,
    type TestTeacher,
    type TestListItem,
    type StudentTestListItem,
    type Question,
    type QuestionTeacher,
    type QuestionGroup,
    type QuestionGroupTeacher,
    type TestSectionPart,
    type TestSectionPartTeacher,
    type TestSection,
    type TestSectionTeacher,
    type TestAttempt,
    type SubmitResult,
    type QuestionResult,
    type SpeakingSubmissionResult,
    type AttemptDetail,
    type QuestionResultDetail,
    type TestSummary,
    type QuestionOption,

    // Request types
    type SubmitAttemptRequest,
    type TestCreatePayload,
    type TestDifficultyUpdatePayload,
    type TestDifficultyUpdateResponse,
    type ListTestsParams,
    type ListStudentTestsParams,
    type TestManageOverview,

    // Enums
    QuestionType,
    SkillArea,
    DifficultyLevel,
    TestStatus,
    TestType,
    AttemptStatus,
    ContentStatus,
    type BackendPassageResponse,
    type Passage,
    type BatchSubmitSpeakingResponse,
    type OverallSpeakingScores,
    type QuestionGradingResult,
    type BatchSubmitSpeakingRequest,
    type PreUploadResponse,
    type GradeAttemptRequest,
    type TestAttemptSummaryResponse,
    type TestAttemptHistoryResponse,
    type DetailedQuestionExplanation,
    type TeacherGenerateExplanationPayload,
    type AttemptGradingStatusResponse,
    type AiTeacherCalibrationResponse,
    type AiReviewMeta,
} from '@/types/test.types'

const BASE_URL = '/api/v1/tests'

// ============================================
// MAPPING UTILITIES
// ============================================

/**
 * Map backend question option (string or object) to frontend QuestionOption.
 */
function mapQuestionOption(option: unknown, fallbackIndex = 0): QuestionOption {
    const fallbackKey = String.fromCharCode(65 + fallbackIndex)
    if (typeof option === 'string') {
        const trimmed = option.trim()
        const match = trimmed.match(/^([A-Za-z0-9]{1,3})\s*[.)\]:-]\s*(.+)$/)
        if (match) {
            return {
                key: match[1].trim().toUpperCase(),
                text: match[2].trim(),
                isCorrect: false,
            }
        }
        return {
            key: fallbackKey,
            text: trimmed,
            isCorrect: false,
        }
    }

    if (option && typeof option === 'object') {
        const record = option as Record<string, unknown>
        const rawKey = record.key ?? record.id ?? record.label
        const rawText = record.text ?? record.content ?? record.value
        return {
            key:
                typeof rawKey === 'string' && rawKey.trim()
                    ? rawKey.trim()
                    : fallbackKey,
            text: typeof rawText === 'string' ? rawText : String(rawText ?? ''),
            isCorrect: Boolean(record.is_correct ?? record.isCorrect),
        }
    }

    return {
        key: fallbackKey,
        text: '',
        isCorrect: false,
    }
}

/**
 * Map frontend question option to backend
 */
export function mapQuestionOptionToBackend(
    option: QuestionOption
): BackendQuestionOption {
    return {
        key: option.key,
        text: option.text,
        is_correct: option.isCorrect,
    }
}

/**
 * Parse enum value safely
 */
function parseEnum<T extends Record<string, string>>(
    enumObj: T,
    value: string | null | undefined
): T[keyof T] | null {
    if (!value) return null
    const enumValue = Object.values(enumObj).find((v) => v === value)
    return (enumValue as T[keyof T]) || null
}

/**
 * Normalize options from backend into a consistent array format.
 * Backend may return:
 *   - An array of {key, text, is_correct} objects (standard)
 *   - An array of {id, text} or {label, text} objects
 *   - An array of formatted strings like "A. To accommodate..." (raw seed data)
 *   - A dict like {"A": "text", "B": "text"} (legacy/seed data)
 *   - null/undefined
 */
export function normalizeOptions(raw: unknown): QuestionOption[] | null {
    if (!raw) return null

    if (Array.isArray(raw)) {
        return raw.map((item, idx) => mapQuestionOption(item, idx))
    }

    if (typeof raw === 'object') {
        return Object.entries(raw as Record<string, unknown>).map(
            ([key, text]) => ({
                key,
                text: String(text),
                isCorrect: false,
            })
        )
    }

    return null
}

/**
 * Map backend question response to frontend Question
 */
function mapQuestion(dto: BackendQuestionResponse): Question {
    return {
        id: dto.id,
        title: dto.title,
        questionText: dto.question_text,
        questionType:
            parseEnum(QuestionType, dto.question_type) ||
            QuestionType.MULTIPLE_CHOICE,
        difficultyLevel: parseEnum(DifficultyLevel, dto.difficulty_level),
        skillArea: parseEnum(SkillArea, dto.skill_area),
        options: normalizeOptions(dto.options),
        imageUrl: dto.image_url,
        audioUrl: dto.audio_url,
        points: dto.points,
        tags: dto.tags,
        metadata: dto.visible_metadata,

        orderNumber: dto.order_number,
        status: parseEnum(ContentStatus, dto.status),
    }
}

/**
 * Map backend question (teacher view) to frontend QuestionTeacher
 */
function mapQuestionTeacher(
    dto: BackendQuestionTeacherResponse
): QuestionTeacher {
    return {
        ...mapQuestion(dto),
        metadata: dto.internal_metadata ?? dto.visible_metadata ?? null,
        correctAnswer: dto.correct_answer,
        rubric: dto.rubric,
        explanation: dto.explanation,
        usageCount: dto.usage_count,
        successRate: dto.success_rate,
    }
}

/**
 * Map backend question group to frontend
 */
function mapQuestionGroup(dto: BackendQuestionGroupResponse): QuestionGroup {
    return {
        id: dto.id,
        name: dto.name,
        orderNumber: dto.order_number,
        questionType:
            parseEnum(QuestionType, dto.question_type) ||
            QuestionType.MULTIPLE_CHOICE,
        instructions: dto.instructions,
        imageUrl: dto.image_url,
        metadata: (dto.metadata as QuestionGroup['metadata']) ?? null,
        questions: dto.questions.map(mapQuestion),
    }
}

/**
 * Map backend question group (teacher view) to frontend
 */
function mapQuestionGroupTeacher(
    dto: BackendQuestionGroupTeacherResponse
): QuestionGroupTeacher {
    return {
        id: dto.id,
        name: dto.name,
        orderNumber: dto.order_number,
        questionType:
            parseEnum(QuestionType, dto.question_type) ||
            QuestionType.MULTIPLE_CHOICE,
        instructions: dto.instructions,
        imageUrl: dto.image_url,
        metadata: (dto.metadata as QuestionGroup['metadata']) ?? null,
        questions: dto.questions.map(mapQuestionTeacher),
    }
}

/**
 * Map backend part response to frontend TestSectionPart
 */
function mapPart(dto: BackendPartResponse): TestSectionPart {
    return {
        id: dto.id,
        name: dto.name,
        orderNumber: dto.order_number,
        passage: dto.passage ? mapPassage(dto.passage) : null,
        minQuestions: dto.min_questions,
        maxQuestions: dto.max_questions,
        imageUrl: dto.image_url,
        audioUrl: dto.audio_url,
        instructions: dto.instructions,
        questionTypes: Array.isArray(dto.question_types)
            ? dto.question_types
            : undefined,
        questionCount:
            typeof dto.question_count === 'number'
                ? dto.question_count
                : undefined,
        difficultyLevel: parseEnum(DifficultyLevel, dto.difficulty_level),
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        questionGroups: dto.question_groups.map(mapQuestionGroup),
    }
}

function mapPassage(dto: BackendPassageResponse): Passage {
    return {
        id: dto.id,
        title: dto.title,
        textContent: dto.text_content,
        audioUrl: dto.audio_url,
        imageUrl: dto.image_url,
        durationSeconds: dto.duration_seconds,
        difficultyLevel: parseEnum(DifficultyLevel, dto.difficulty_level),
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        tags: dto.tags ?? null,
    }
}

/**
 * Map backend part (teacher view) to frontend TestSectionPartTeacher
 */
function mapPartTeacher(
    dto: BackendPartTeacherResponse
): TestSectionPartTeacher {
    return {
        id: dto.id,
        name: dto.name,
        orderNumber: dto.order_number,
        passage: dto.passage ? mapPassage(dto.passage) : null,
        minQuestions: dto.min_questions,
        maxQuestions: dto.max_questions,
        imageUrl: dto.image_url,
        audioUrl: dto.audio_url,
        instructions: dto.instructions,
        questionTypes: Array.isArray(dto.question_types)
            ? dto.question_types
            : undefined,
        questionCount:
            typeof dto.question_count === 'number'
                ? dto.question_count
                : undefined,
        difficultyLevel: parseEnum(DifficultyLevel, dto.difficulty_level),
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        structurePartId: dto.structure_part_id,
        questionGroups: dto.question_groups.map(mapQuestionGroupTeacher),
    }
}

/**
 * Map backend section response to frontend TestSection
 */
function mapSection(dto: BackendSectionResponse): TestSection {
    return {
        id: dto.id,
        name: dto.name,
        orderNumber: dto.order_number,
        skillArea: parseEnum(SkillArea, dto.skill_area),
        timeLimitMinutes: dto.time_limit_minutes,
        instructions: dto.instructions,
        parts: dto.parts.map(mapPart),
    }
}

/**
 * Map backend section (teacher view) to frontend TestSectionTeacher
 */
function mapSectionTeacher(
    dto: BackendSectionTeacherResponse
): TestSectionTeacher {
    return {
        id: dto.id,
        name: dto.name,
        orderNumber: dto.order_number,
        skillArea: parseEnum(SkillArea, dto.skill_area),
        timeLimitMinutes: dto.time_limit_minutes,
        instructions: dto.instructions,
        structureSectionId: dto.structure_section_id,
        parts: dto.parts.map(mapPartTeacher),
    }
}

/**
 * Map backend test response to frontend Test
 */
function mapTest(dto: BackendTestResponse): Test {
    return {
        id: dto.id,
        title: dto.title,
        description: dto.description,
        instructions: dto.instructions,
        testType: parseEnum(TestType, dto.test_type),
        timeLimitMinutes: dto.time_limit_minutes,
        totalPoints: dto.total_points,
        passingScore: dto.passing_score,
        maxAttempts: dto.max_attempts,
        randomizeQuestions: dto.randomize_questions,
        showResultsImmediately: dto.show_results_immediately,
        startTime: dto.start_time,
        endTime: dto.end_time,
        status: parseEnum(TestStatus, dto.status) || TestStatus.DRAFT,
        aiGradingEnabled: dto.ai_grading_enabled,
        classId: dto.class_id ?? null,
        visibility: dto.visibility ?? null,
        difficultyLevel: parseEnum(DifficultyLevel, dto.difficulty_level),
        difficultyOverride: Boolean(dto.difficulty_override),
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        sections: dto.sections.map(mapSection),
    }
}

/**
 * Map backend test (teacher view) to frontend TestTeacher
 */
function mapTestTeacher(dto: BackendTestTeacherResponse): TestTeacher {
    return {
        id: dto.id,
        title: dto.title,
        description: dto.description,
        instructions: dto.instructions,
        testType: parseEnum(TestType, dto.test_type),
        timeLimitMinutes: dto.time_limit_minutes,
        totalPoints: dto.total_points,
        passingScore: dto.passing_score,
        maxAttempts: dto.max_attempts,
        randomizeQuestions: dto.randomize_questions,
        showResultsImmediately: dto.show_results_immediately,
        startTime: dto.start_time,
        endTime: dto.end_time,
        status: parseEnum(TestStatus, dto.status) || TestStatus.DRAFT,
        aiGradingEnabled: dto.ai_grading_enabled,
        visibility: dto.visibility ?? null,
        difficultyLevel: parseEnum(DifficultyLevel, dto.difficulty_level),
        difficultyOverride: Boolean(dto.difficulty_override),
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        // ✅ Teacher-specific fields
        classId: dto.class_id,
        courseId: dto.course_id,
        createdBy: dto.created_by,
        updatedBy: dto.updated_by,
        createdAt: dto.created_at,
        updatedAt: dto.updated_at,
        examTypeId: dto.exam_type_id,
        structureId: dto.structure_id,
        reviewedBy: dto.reviewed_by,
        reviewedAt: dto.reviewed_at,
        sections: dto.sections.map(mapSectionTeacher),
    }
}

/**
 * Map backend test list item to frontend TestListItem
 */
function mapTestListItem(dto: BackendTestListResponse): TestListItem {
    return {
        id: dto.id,
        title: dto.title,
        description: dto.description,
        skill: parseEnum(SkillArea, dto.skill) || SkillArea.READING,
        difficulty:
            parseEnum(DifficultyLevel, dto.difficulty) ||
            DifficultyLevel.MEDIUM,
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        testType: parseEnum(TestType, dto.test_type),
        durationMinutes: dto.duration_minutes,
        totalQuestions: dto.total_questions,
        createdAt: dto.created_at,
        status: parseEnum(TestStatus, dto.status),
        pendingAttemptsCount: dto.pending_attempts_count ?? 0,
        totalAttemptsCount: dto.total_attempts_count ?? 0,
        classId: dto.class_id ?? null,
        className: dto.class_name ?? null,
        createdById: dto.created_by_id ?? null,
        createdByName: dto.created_by_name ?? null,
        updatedAt: dto.updated_at ?? null,
        startTime: dto.start_time ?? null,
        endTime: dto.end_time ?? null,
        totalPoints: dto.total_points ?? 0,
        gradedAttemptsCount: dto.graded_attempts_count ?? 0,
        inProgressAttemptsCount: dto.in_progress_attempts_count ?? 0,
        uniqueStudentsCount: dto.unique_students_count ?? 0,
        avgPercentage: dto.avg_percentage ?? null,
        passRate: dto.pass_rate ?? null,
        lastAttemptAt: dto.last_attempt_at ?? null,
        skills: Array.isArray(dto.skills) ? dto.skills : [],
        canManage: dto.can_manage ?? true,
    }
}

/**
 * Map backend student test list item to frontend
 */
function mapStudentTestListItem(
    dto: BackendStudentTestListItem
): StudentTestListItem {
    return {
        id: dto.id,
        title: dto.title,
        description: dto.description,
        testType: parseEnum(TestType, dto.test_type),
        timeLimitMinutes: dto.time_limit_minutes,
        totalQuestions: dto.total_questions,
        totalPoints: dto.total_points,
        passingScore: dto.passing_score,
        startTime: dto.start_time,
        endTime: dto.end_time,
        attemptsCount: dto.attempts_count,
        maxAttempts: dto.max_attempts,
        canAttempt: dto.can_attempt,
        latestAttemptStatus: parseEnum(
            AttemptStatus,
            dto.latest_attempt_status
        ),
        latestAttemptScore: dto.latest_attempt_score,
        status: parseEnum(TestStatus, dto.status) || TestStatus.DRAFT,
        skill: dto.skill,
        difficulty: dto.difficulty,
        targetBandMin: dto.target_band_min ?? null,
        targetBandMax: dto.target_band_max ?? null,
        durationMinutes:
            (dto as any).duration_minutes ?? dto.time_limit_minutes ?? 0,
        createdAt: (dto as any).created_at ?? '',
    }
}

/**
 * Map backend start attempt response to frontend TestAttempt
 */
function mapTestAttempt(dto: BackendStartAttemptResponse): TestAttempt {
    return {
        attemptId: dto.attempt_id,
        testId: dto.test_id,
        attemptNumber: dto.attempt_number,
        startedAt: dto.started_at,
    }
}

/**
 * Map backend question result to frontend QuestionResult
 */
function mapQuestionResult(dto: BackendQuestionResult): QuestionResult {
    return {
        questionId: dto.question_id,
        answered: dto.answered,
        isCorrect: dto.is_correct,
        autoGraded: dto.auto_graded,

        pointsEarned: dto.points_earned,
        maxPoints: dto.max_points,
        bandScore: dto.band_score,
        rubricScores: dto.rubric_scores,

        aiPointsEarned: dto.ai_points_earned,
        aiBandScore: dto.ai_band_score,
        aiRubricScores: dto.ai_rubric_scores,
        aiFeedback: dto.ai_feedback,

        teacherPointsEarned: dto.teacher_points_earned,
        teacherBandScore: dto.teacher_band_score,
        teacherRubricScores: dto.teacher_rubric_scores,
        teacherFeedback: dto.teacher_feedback,
    }
}

/**
 * Map backend submit attempt response to frontend SubmitResult
 */
function mapSubmitResult(dto: BackendSubmitAttemptResponse): SubmitResult {
    return {
        attemptId: dto.attempt_id,
        status: parseEnum(AttemptStatus, dto.status) || AttemptStatus.SUBMITTED,
        submittedAt: dto.submitted_at,
        timeTakenSeconds: dto.time_taken_seconds,
        totalScore: dto.total_score,
        percentageScore: dto.percentage_score,
        bandScore: dto.band_score,
        passed: dto.passed,
        gradedAt: dto.graded_at,
        gradedBy: dto.graded_by,
        testTitle: dto.test_title ?? null,
        primarySkill: dto.primary_skill ?? null,
        totalQuestions: dto.total_questions,
        correctCount: dto.correct_count,
        incorrectCount: dto.incorrect_count,
        unansweredCount: dto.unanswered_count,
        aiFeedback: dto.ai_feedback,
        teacherFeedback: dto.teacher_feedback,
        questionResults: dto.question_results
            ? dto.question_results.map(mapQuestionResult)
            : [],
    }
}

/**
 * Map backend speaking submission response to frontend
 */
function mapSpeakingSubmission(
    dto: BackendSpeakingSubmissionResponse
): SpeakingSubmissionResult {
    return {
        questionId: dto.question_id,
        pointsEarned: dto.points_earned,
        maxPoints: dto.max_points,
        audioUrl: dto.audio_url,
        aiScore: dto.ai_score,
        transcript: dto.transcript,
        feedback: dto.feedback,
    }
}

/**
 * Map backend pre-upload response to frontend
 */
function mapPreUploadResponse(dto: any): PreUploadResponse {
    return {
        fileUploadId: dto.file_upload_id,
        audioUrl: dto.audio_url,
        questionId: dto.question_id,
        fileSize: dto.file_size,
        durationSeconds: dto.duration_seconds,
        uploadedAt: dto.uploaded_at,
    }
}

/**
 * Map backend question grading result to frontend
 */
function mapQuestionGradingResult(dto: any): QuestionGradingResult {
    return {
        questionId: dto.question_id,
        questionPart: dto.question_part,
        questionText: dto.question_text,
        audioUrl: dto.audio_url,
        durationSeconds: dto.duration_seconds,
        aiBandScore: dto.ai_band_score,
        aiRubricScores: dto.ai_rubric_scores,
        aiFeedback: dto.ai_feedback,
        aiTranscript: dto.ai_transcript,
        aiPointsEarned: dto.ai_points_earned,
        processed: dto.processed,
        errorMessage: dto.error_message,
        maxPoints: dto.max_points,
    }
}

/**
 * Map backend overall speaking scores to frontend
 */
function mapOverallSpeakingScores(dto: any): OverallSpeakingScores {
    return {
        fluencyCoherence: dto.fluency_coherence,
        lexicalResource: dto.lexical_resource,
        grammaticalRange: dto.grammatical_range,
        pronunciation: dto.pronunciation,
        overallBand: dto.overall_band,
        part1AvgBand: dto.part_1_avg_band,
        part2AvgBand: dto.part_2_avg_band,
        part3AvgBand: dto.part_3_avg_band,
    }
}

/**
 * Map backend batch submit speaking response to frontend
 */
function mapBatchSubmitSpeaking(dto: any): BatchSubmitSpeakingResponse {
    return {
        attemptId: dto.attempt_id,
        testId: dto.test_id,
        submittedAt: dto.submitted_at,
        totalQuestions: dto.total_questions,
        processedCount: dto.processed_count,
        failedCount: dto.failed_count,
        questionResults: dto.question_results.map(mapQuestionGradingResult),
        aiOverallScores: dto.ai_overall_scores
            ? mapOverallSpeakingScores(dto.ai_overall_scores)
            : undefined,
        aiOverallFeedback: dto.ai_overall_feedback,
        aiTotalPoints: dto.ai_total_points,
        maxTotalPoints: dto.max_total_points,
        status: dto.status,
        requiresTeacherReview: dto.requires_teacher_review,
        processingTimeSeconds: dto.processing_time_seconds,
    }
}

/**
 * Map backend question result detail to frontend
 */
function mapQuestionResultDetail(
    dto: BackendQuestionResultDetail
): QuestionResultDetail {
    return {
        questionId: dto.question_id,
        questionText: dto.question_text ?? '',
        questionType:
            parseEnum(QuestionType, dto.question_type) ||
            QuestionType.MULTIPLE_CHOICE,
        orderNumber: dto.order_number ?? null,
        skillArea: parseEnum(SkillArea, dto.skill_area),
        sectionName: dto.section_name ?? null,
        partName: dto.part_name ?? null,
        partOrder: dto.part_order ?? null,
        groupName: dto.group_name ?? null,
        groupInstructions: dto.group_instructions ?? null,

        options: normalizeOptions(dto.options),
        correctAnswer: dto.correct_answer ?? null,
        explanation: dto.explanation ?? null,
        structuredExplanation: dto.structured_explanation ?? null,
        imageUrl: dto.image_url ?? null,
        audioUrl: dto.audio_url ?? null,
        passageTitle: dto.passage_title ?? null,
        passageContent: dto.passage_content ?? null,
        passageAudioUrl: dto.passage_audio_url ?? null,

        userAnswer: dto.user_answer,
        responseData: dto.response_data,
        audioResponseUrl: dto.audio_response_url,

        isCorrect: dto.is_correct,
        autoGraded: dto.auto_graded,

        pointsEarned: dto.points_earned,
        maxPoints: dto.max_points,
        bandScore: dto.band_score,
        rubricScores: dto.rubric_scores,

        aiPointsEarned: dto.ai_points_earned,
        aiBandScore: dto.ai_band_score,
        aiRubricScores: dto.ai_rubric_scores,
        aiFeedback: dto.ai_feedback,

        teacherPointsEarned: dto.teacher_points_earned,
        teacherBandScore: dto.teacher_band_score,
        teacherRubricScores: dto.teacher_rubric_scores,
        teacherFeedback: dto.teacher_feedback,

        timeSpentSeconds: dto.time_spent_seconds,
        flaggedForReview: dto.flagged_for_review,
    }
}

/**
 * Map backend attempt detail to frontend AttemptDetail
 */
function mapAttemptDetail(dto: BackendAttemptDetailResponse): AttemptDetail {
    const mappedSkills = Array.isArray(dto.skills)
        ? dto.skills
              .map((sk) => parseEnum(SkillArea, sk))
              .filter((sk): sk is SkillArea => sk !== null)
        : undefined

    return {
        id: dto.id,
        testId: dto.test_id,
        testTitle: dto.test_title ?? '',
        testType: dto.test_type ?? null,
        passingScore: dto.passing_score ?? null,
        showResultsImmediately: dto.show_results_immediately ?? null,
        primarySkill: dto.primary_skill ?? null,
        skills: mappedSkills,
        studentId: dto.student_id ?? '',
        studentName: dto.student_name ?? null,

        attemptNumber: dto.attempt_number,
        startedAt: dto.started_at,
        submittedAt: dto.submitted_at,
        timeTakenSeconds: dto.time_taken_seconds,

        totalScore: dto.total_score,
        percentageScore: dto.percentage_score,
        bandScore: dto.band_score,
        aiBandScore: dto.ai_band_score ?? null,
        teacherBandScore: dto.teacher_band_score ?? null,
        skillBands: dto.skill_bands ?? null,
        passed: dto.passed,
        status:
            parseEnum(AttemptStatus, dto.status) || AttemptStatus.IN_PROGRESS,
        aiGradingStatus: dto.ai_grading_status ?? 'none',
        aiGradingError: dto.ai_grading_error ?? null,
        aiGradingProgress: dto.ai_grading_progress ?? null,

        gradedBy: dto.graded_by,
        gradedAt: dto.graded_at,

        aiFeedback: dto.ai_feedback,
        teacherFeedback: dto.teacher_feedback,

        details: dto.details.map(mapQuestionResultDetail),
    }
}

/**
 * Map backend test summary to frontend
 */
function mapTestSummary(dto: BackendTestSummary): TestSummary {
    return {
        id: dto.id,
        title: dto.title,
        description: dto.description,
        testType: parseEnum(TestType, dto.test_type),
        status: parseEnum(TestStatus, dto.status) || TestStatus.DRAFT,
        totalQuestions: dto.total_questions,
        totalPoints: dto.total_points,
        timeLimitMinutes: dto.time_limit_minutes,
        totalAttempts: dto.total_attempts,
        completedAttempts: dto.completed_attempts,
        averageScore: dto.average_score,
        passRate: dto.pass_rate,
        createdAt: dto.created_at,
        startTime: dto.start_time,
        endTime: dto.end_time,
    }
}

// ============================================
// API METHODS
// ============================================

export interface ImportedQuestionDraft {
    question_number: number
    question_type: string
    question_text: string
    options?: Array<{ key: string; text: string }> | null
    correct_answer?: string
    points?: number
    difficulty_level?: string
    order_index?: number
    metadata_json?: { explanation?: string } | null
    ai_review_meta?: AiReviewMeta | null
}

export interface ImportedQuestionGroupDraft {
    name: string
    instructions?: string
    question_type: string
    order_index?: number
    group_metadata?: Record<string, unknown> | null
    questions: ImportedQuestionDraft[]
}

export interface ImportedPartDraft {
    name: string
    instructions?: string
    order_index?: number
    passage?: { title?: string; content?: string } | null
    question_groups: ImportedQuestionGroupDraft[]
}

export interface ImportedSectionDraft {
    name: string
    skill_area: string
    order_index?: number
    time_limit_minutes?: number | null
    instructions?: string
    parts: ImportedPartDraft[]
}

export interface ImportedImageAsset {
    id: string
    name: string
    label: string
    mime_type: string
    width: number
    height: number
    source: 'docx_embedded' | 'pdf_embedded' | 'image_crop' | 'uploaded_image'
    page_number?: number | null
    url?: string
    data_url?: string
}

export interface ImportReviewDetail {
    code:
        | 'MISSING_ANSWER'
        | 'MISSING_VISUAL'
        | 'MISSING_OPTIONS'
        | 'TYPE_UNCERTAIN'
        | 'LOW_CONFIDENCE'
        | 'NUMBERING_GAP'
        | 'MISSING_AUDIO'
        | 'MISSING_TRANSCRIPT'
        | 'MISSING_TASK1_VISUAL'
    severity: 'error' | 'warning' | 'info'
    section_index: number
    part_index: number
    group_index: number | null
    question_number: number | null
    location_label: string
    message: string
    evidence?: string | null
}

export interface TranscribeAudioResponse {
    transcript: string
    speakers: string[]
    duration_hint?: string | null
}

export interface GenerateSampleAnswerPayload {
    question_type: string
    question_text: string
    prompt_text?: string | null
    image_url?: string | null
    target_band?: number
}

export interface GenerateSampleAnswerResponse {
    sample_answer: string
    band: number
    outline: string[]
    key_vocabulary: string[]
    word_count: number
}

export interface ImportedTestDraft {
    title: string
    description?: string
    instructions?: string
    time_limit_minutes?: number
    sections: ImportedSectionDraft[]
    extracted_images?: ImportedImageAsset[]
    summary: {
        sections_count: number
        questions_count: number
        missing_answers_count: number
        images_count?: number
        missing_visuals_count?: number
        low_confidence_count?: number
        uncertain_type_count?: number
        needs_review_count?: number
        review_details_count?: number
        ai_suggested_count?: number
        pages_total?: number
    }
    warnings: string[]
    review_details?: ImportReviewDetail[]
}

export interface ImportJobSnapshot {
    job_id: string
    owner_id?: string
    file_name: string
    status: 'queued' | 'running' | 'completed' | 'failed'
    stage:
        | 'queued'
        | 'extracting_media'
        | 'parsing_structure'
        | 'inferring_answers'
        | 'completed'
        | 'failed'
    stage_label: string
    progress_percent: number
    pages_total: number
    pages_processed: number
    images_extracted: number
    questions_detected: number
    error: string | null
    result: ImportedTestDraft | null
}

export interface AiAnswerSuggestion {
    question_id: string
    correct_answer: string
    confidence: number
    evidence_quote: string
    reasoning: string
}

export interface SuggestAnswersPayload {
    passage_title?: string | null
    passage_content?: string | null
    group_instructions?: string | null
    group_options?: { key: string; text: string }[] | null
    questions: {
        question_id: string
        question_type: string
        question_text: string
        options?: { key: string; text: string; is_correct?: boolean }[] | null
    }[]
}

export type GradingQueueSortBy =
    'submitted_at' | 'score' | 'student_name' | 'test_title' | 'status'

export interface GradingQueueItem {
    attempt_id: string
    test_id: string
    test_title: string
    class_id: string | null
    class_name?: string | null
    student_id: string
    student_name: string
    student_email: string
    status: string
    grading_mode?: 'pending' | 'manual' | 'auto'
    score: number | null
    started_at: string | null
    submitted_at: string | null
    graded_at: string | null
}

export interface GradingQueueFilterOptions {
    classes: { id: string; name: string }[]
    tests: { id: string; title: string; class_id?: string | null }[]
}

export interface GradingQueueResponse {
    summary: {
        total: number
        pending_count: number
        graded_count: number
    }
    items: GradingQueueItem[]
    total: number
    page: number
    limit: number
    filter_options?: GradingQueueFilterOptions
}

export const testApi = {
    // ========================================
    // TEST MANAGEMENT (Teacher/Admin)
    // ========================================

    /**
     * List all tests with filters (Teacher/Admin view)
     * Endpoint: GET /tests/
     *
     * ⚠️ Requires: TEACHER, OFFICE_ADMIN, CENTER_ADMIN, or SYSTEM_ADMIN role
     *
     * @param params - Query parameters for filtering
     * @returns Paginated list of tests
     */
    listTests: async (
        params?: ListTestsParams
    ): Promise<{
        total: number
        skip: number
        limit: number
        tests: TestListItem[]
    }> => {
        try {
            const query = new URLSearchParams()
            if (params?.skip !== undefined)
                query.append('skip', String(params.skip))
            if (params?.limit !== undefined)
                query.append('limit', String(params.limit))
            if (params?.class_id) query.append('class_id', params.class_id)
            if (params?.status) query.append('status', params.status)
            if (params?.skill) query.append('skill', params.skill)
            if (params?.difficulty)
                query.append('difficulty', params.difficulty)
            if (params?.search) query.append('search', params.search)
            if (params?.test_type) query.append('test_type', params.test_type)
            if (params?.kind) query.append('kind', params.kind)
            if (params?.scope) query.append('scope', params.scope)
            if (params?.sort_by) query.append('sort_by', params.sort_by)
            if (params?.sort_order)
                query.append('sort_order', params.sort_order)

            const queryString = query.toString()
            const url = queryString
                ? `${BASE_URL}/?${queryString}`
                : `${BASE_URL}/`

            const response = await api<any>(url, { method: 'GET' })

            const tests = Array.isArray(response.data)
                ? response.data
                : response.tests || []
            const meta = response.meta || {}
            return {
                total: meta.total ?? response.total ?? tests.length,
                skip: meta.page
                    ? (meta.page - 1) * (meta.limit || 0)
                    : response.skip || 0,
                limit: meta.limit ?? response.limit ?? tests.length,
                tests: tests.map(mapTestListItem),
            }
        } catch (error) {
            console.error('Error fetching tests:', error)
            throw error
        }
    },

    /**
     * List published tests for students
     * Endpoint: GET /tests/student
     *
     * Only returns PUBLISHED tests that are currently available
     *
     * @param params - Query parameters
     * @returns Paginated list of available tests with attempt info
     */
    listStudentTests: async (
        params?: ListStudentTestsParams
    ): Promise<{
        total: number
        skip: number
        limit: number
        tests: StudentTestListItem[]
    }> => {
        try {
            const query = new URLSearchParams()
            if (params?.skip !== undefined)
                query.append('skip', String(params.skip))
            if (params?.limit !== undefined)
                query.append('limit', String(params.limit))
            if (params?.class_id) query.append('class_id', params.class_id)
            if (params?.skill) query.append('skill', params.skill)
            if (params?.difficulty)
                query.append('difficulty', params.difficulty)

            const queryString = query.toString()
            const url = queryString
                ? `${BASE_URL}/student?${queryString}`
                : `${BASE_URL}/student`

            const response = await api<any>(url, { method: 'GET' })

            if (Array.isArray(response)) {
                return {
                    total: response.length,
                    skip: params?.skip || 0,
                    limit: params?.limit || response.length,
                    tests: response.map(mapStudentTestListItem),
                }
            }

            const tests = Array.isArray(response.data)
                ? response.data
                : response.tests || response.items || []
            const meta = response.meta || {}
            return {
                total: meta.total ?? response.total ?? tests.length,
                skip: meta.page
                    ? (meta.page - 1) * (meta.limit || 0)
                    : params?.skip || 0,
                limit: meta.limit ?? response.limit ?? tests.length,
                tests: tests.map(mapStudentTestListItem),
            }
        } catch (error) {
            console.error('Error fetching student tests:', error)
            throw error
        }
    },

    /**
     * List public tests for guests
     * Endpoint: GET /tests/public
     */
    listPublicTests: async (
        params?: ListStudentTestsParams
    ): Promise<{
        total: number
        skip: number
        limit: number
        tests: StudentTestListItem[]
    }> => {
        try {
            const query = new URLSearchParams()
            if (params?.skip !== undefined)
                query.append('skip', String(params.skip))
            if (params?.limit !== undefined)
                query.append('limit', String(params.limit))
            if (params?.skill) query.append('skill', params.skill)
            if (params?.difficulty)
                query.append('difficulty', params.difficulty)

            const queryString = query.toString()
            const url = queryString
                ? `${BASE_URL}/public?${queryString}`
                : `${BASE_URL}/public`

            const response = await api<any>(url, { method: 'GET' })

            if (Array.isArray(response)) {
                return {
                    total: response.length,
                    skip: params?.skip || 0,
                    limit: params?.limit || response.length,
                    tests: response.map(mapStudentTestListItem),
                }
            }

            const tests = Array.isArray(response.data)
                ? response.data
                : response.tests || response.items || []
            const meta = response.meta || {}
            return {
                total: meta.total ?? response.total ?? tests.length,
                skip: meta.page
                    ? (meta.page - 1) * (meta.limit || 0)
                    : params?.skip || 0,
                limit: meta.limit ?? response.limit ?? tests.length,
                tests: tests.map(mapStudentTestListItem),
            }
        } catch (error) {
            console.error('Error fetching public tests:', error)
            throw error
        }
    },

    /**
     * Get public test detail for unauthenticated guests
     * Endpoint: GET /tests/public/{test_id}
     */
    getPublicTest: async (testId: string): Promise<Test> => {
        const response = await api<BackendTestResponse>(
            `${BASE_URL}/public/${testId}`,
            { method: 'GET' }
        )
        return mapTest(response)
    },

    /**
     * Get test detail (Student view - no correct answers)
     * Endpoint: GET /tests/{test_id}
     *
     * @param testId - ID of the test
     * @returns Test detail for student
     */
    getTest: async (testId: string): Promise<Test> => {
        const response = await api<BackendTestResponse>(
            `${BASE_URL}/${testId}`,
            { method: 'GET' }
        )
        return mapTest(response)
    },

    /**
     * Get test detail (Teacher/Admin view - with correct answers)
     * Endpoint: GET /tests/admin/{test_id}
     *
     * ⚠️ Requires: TEACHER, OFFICE_ADMIN, CENTER_ADMIN, or SYSTEM_ADMIN role
     *
     * @param testId - ID of the test
     * @returns Test detail for teacher with answers
     */
    getTestTeacher: async (testId: string): Promise<TestTeacher> => {
        const response = await api<BackendTestTeacherResponse>(
            `${BASE_URL}/admin/${testId}`,
            { method: 'GET' }
        )
        return mapTestTeacher(response)
    },

    /**
     * Get test summary with statistics (Teacher/Admin)
     * Endpoint: GET /tests/{test_id}/summary
     *
     * @param testId - ID of the test
     * @returns Test summary with attempt statistics
     */
    getTestSummary: async (testId: string): Promise<TestSummary> => {
        const response = await api<BackendTestSummary>(
            `${BASE_URL}/${testId}/summary`,
            { method: 'GET' }
        )
        return mapTestSummary(response)
    },

    createTest: async (
        payload: TestCreatePayload,
        files?: { [key: string]: File }
    ): Promise<{ id: string; title: string }> => {
        const formData = new FormData()

        const cleanedPayload = cleanCreatePayload(payload)
        formData.append('test_data_str', JSON.stringify(cleanedPayload))

        if (files) {
            Object.entries(files).forEach(([key, file]) => {
                const blob = file.slice(0, file.size, file.type)
                const renamedFile = new File([blob], key, { type: file.type })
                formData.append('files', renamedFile)
            })
        }

        return api<{ id: string; title: string }>(`${BASE_URL}/create`, {
            method: 'POST',
            body: formData,
        })
    },

    // ========================================
    // TEST ATTEMPT (Student)
    // ========================================

    /**
     * Start a new test attempt
     * Endpoint: POST /tests/{test_id}/start
     *
     * If user already has an IN_PROGRESS attempt, returns that attempt instead
     *
     * @param testId - ID of the test
     * @returns Test attempt info
     */
    startAttempt: async (testId: string): Promise<TestAttempt> => {
        const response = await api<BackendStartAttemptResponse>(
            `${BASE_URL}/${testId}/start`,
            { method: 'POST' }
        )
        return mapTestAttempt(response)
    },

    /**
     * Start a new test attempt for guest
     * Endpoint: POST /tests/{test_id}/guest-start?guest_session_id={guest_session_id}
     */
    startGuestAttempt: async (
        testId: string,
        guestSessionId: string
    ): Promise<TestAttempt> => {
        const response = await api<BackendStartAttemptResponse>(
            `${BASE_URL}/${testId}/guest-start?guest_session_id=${guestSessionId}`,
            { method: 'POST' }
        )
        return mapTestAttempt(response)
    },

    /**
     * Submit test attempt with all answers (except Speaking)
     * Endpoint: POST /tests/{attempt_id}/submit
     *
     * ⚠️ NOTE: Current route is /tests/{attempt_id}/submit
     * Backend will change to /tests/attempts/{attempt_id}/submit later
     *
     * Speaking questions should be submitted separately via submitSpeaking()
     *
     * @param attemptId - ID of the attempt
     * @param payload - All question responses
     * @returns Submit result with scores
     */
    submitAttempt: async (
        attemptId: string,
        payload: SubmitAttemptRequest
    ): Promise<SubmitResult> => {
        const response = await api<BackendSubmitAttemptResponse>(
            `${BASE_URL}/attempts/${attemptId}/submit`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('streak:updated'))
        }
        return mapSubmitResult(response)
    },

    /**
     * Submit test attempt for guest
     * Endpoint: POST /tests/attempts/guest/{attempt_id}/submit?guest_session_id={guest_session_id}
     */
    submitGuestAttempt: async (
        attemptId: string,
        payload: SubmitAttemptRequest,
        guestSessionId: string
    ): Promise<SubmitResult> => {
        const response = await api<BackendSubmitAttemptResponse>(
            `${BASE_URL}/attempts/guest/${attemptId}/submit?guest_session_id=${guestSessionId}`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
        return mapSubmitResult(response)
    },

    /**
     * Get a guest test attempt summary
     */
    getGuestAttemptSummary: async (
        attemptId: string,
        guestSessionId: string
    ): Promise<SubmitResult> => {
        const response = await api<BackendSubmitAttemptResponse>(
            `${BASE_URL}/attempts/guest/${attemptId}?guest_session_id=${guestSessionId}`,
            { method: 'GET' }
        )
        return mapSubmitResult(response)
    },

    /**
     * Submit speaking answer with audio file
     * Endpoint: POST /tests/attempts/{attempt_id}/speaking
     *
     * @param attemptId - ID of the attempt
     * @param questionId - ID of the speaking question
     * @param audioFile - Audio file (Blob or File)
     * @returns Speaking submission result with AI grading
     */
    submitSpeaking: async (
        attemptId: string,
        questionId: string,
        audioFile: Blob | File
    ): Promise<SpeakingSubmissionResult> => {
        const formData = new FormData()
        formData.append('question_id', questionId)
        formData.append('audio', audioFile, 'recording.mp3')

        const response = await api<BackendSpeakingSubmissionResponse>(
            `${BASE_URL}/attempts/${attemptId}/speaking`,
            {
                method: 'POST',
                body: formData,
            }
        )
        return mapSpeakingSubmission(response)
    },

    /**
     * Get detailed attempt result
     * Endpoint: GET /tests/attempts/{attempt_id}
     *
     * ⚠️ Authorization: Only the student who owns the attempt or Teacher/Admin can view
     *
     * @param attemptId - ID of the attempt
     * @returns Detailed attempt result with all question results
     */
    getAttemptDetail: async (attemptId: string): Promise<AttemptDetail> => {
        const response = await api<BackendAttemptDetailResponse>(
            `${BASE_URL}/attempts/${attemptId}`,
            { method: 'GET' }
        )
        return mapAttemptDetail(response)
    },

    /**
     * Generate or retrieve cached AI detailed explanation & passage evidence for a question
     * Endpoint: POST /tests/attempts/{attempt_id}/questions/{question_id}/explain
     */
    explainAttemptQuestion: async (
        attemptId: string,
        questionId: string,
        forceRefresh = false
    ): Promise<DetailedQuestionExplanation> => {
        const qs = forceRefresh ? '?force_refresh=true' : ''
        return api<DetailedQuestionExplanation>(
            `${BASE_URL}/attempts/${attemptId}/questions/${questionId}/explain${qs}`,
            { method: 'POST' }
        )
    },

    /**
     * Teacher authoring: generate detailed structured explanation + passage evidence before saving test
     * Endpoint: POST /tests/ai/generate-explanation
     */
    generateQuestionExplanation: async (
        payload: TeacherGenerateExplanationPayload
    ): Promise<DetailedQuestionExplanation> => {
        return api<DetailedQuestionExplanation>(
            `${BASE_URL}/ai/generate-explanation`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
    },

    importTestFromFile: async (
        file: File,
        options?: {
            skillHint?: string
            autoExplanations?: boolean
            onUploadProgress?: (percent: number) => void
            signal?: AbortSignal
        }
    ): Promise<ImportedTestDraft> => {
        const formData = new FormData()
        formData.append('file', file)
        if (options?.skillHint) {
            formData.append('skill_hint', options.skillHint)
        }
        formData.append(
            'auto_explanations',
            String(options?.autoExplanations ?? true)
        )

        if (!options?.onUploadProgress && !options?.signal) {
            return api<ImportedTestDraft>(`${BASE_URL}/ai/import-from-file`, {
                method: 'POST',
                body: formData,
            })
        }

        return new Promise<ImportedTestDraft>((resolve, reject) => {
            const xhr = new XMLHttpRequest()
            xhr.open('POST', `${API}${BASE_URL}/ai/import-from-file`, true)
            const token = getAccessToken()
            if (token) {
                xhr.setRequestHeader('Authorization', `Bearer ${token}`)
            }

            if (options?.signal) {
                if (options.signal.aborted) {
                    reject(new Error('Đã hủy phân tích file.'))
                    return
                }
                const onAbort = () => xhr.abort()
                options.signal.addEventListener('abort', onAbort, {
                    once: true,
                })
                xhr.addEventListener('loadend', () => {
                    options.signal?.removeEventListener('abort', onAbort)
                })
            }

            xhr.upload.onprogress = (evt) => {
                if (evt.lengthComputable && options?.onUploadProgress) {
                    const pct = Math.min(
                        100,
                        Math.round((evt.loaded / evt.total) * 100)
                    )
                    options.onUploadProgress(pct)
                }
            }

            xhr.onerror = () =>
                reject(new Error('Lỗi kết nối mạng khi tải file lên máy chủ.'))
            xhr.onabort = () => reject(new Error('Đã hủy phân tích file.'))
            xhr.onload = () => {
                try {
                    const json = JSON.parse(xhr.responseText || '{}')
                    if (xhr.status >= 200 && xhr.status < 300) {
                        const data = json.data ?? json
                        resolve(data as ImportedTestDraft)
                    } else {
                        const msg =
                            json?.error?.message ||
                            json?.message ||
                            json?.detail ||
                            `Tải file thất bại (${xhr.status})`
                        reject(new Error(String(msg)))
                    }
                } catch {
                    reject(
                        new Error(
                            `Không thể đọc phản hồi từ máy chủ (${xhr.status}).`
                        )
                    )
                }
            }

            xhr.send(formData)
        })
    },

    startImportTestJob: async (
        file: File,
        options?: {
            skillHint?: string
            autoExplanations?: boolean
            autoSuggestAnswers?: boolean
            signal?: AbortSignal
        }
    ): Promise<ImportJobSnapshot> => {
        const formData = new FormData()
        formData.append('file', file)
        if (options?.skillHint) {
            formData.append('skill_hint', options.skillHint)
        }
        formData.append(
            'auto_explanations',
            String(options?.autoExplanations ?? true)
        )
        formData.append(
            'auto_suggest_answers',
            String(options?.autoSuggestAnswers ?? true)
        )
        const res = await api<{ data?: ImportJobSnapshot }>(
            `${BASE_URL}/ai/import-jobs`,
            {
                method: 'POST',
                body: formData,
                signal: options?.signal,
            }
        )
        return (res?.data ?? res) as ImportJobSnapshot
    },

    getImportTestJob: async (
        jobId: string,
        signal?: AbortSignal
    ): Promise<ImportJobSnapshot> => {
        const res = await api<{ data?: ImportJobSnapshot }>(
            `${BASE_URL}/ai/import-jobs/${encodeURIComponent(jobId)}`,
            {
                method: 'GET',
                signal,
            }
        )
        return (res?.data ?? res) as ImportJobSnapshot
    },

    transcribeListeningAudio: async (
        input: { file: File } | { audioUrl: string }
    ): Promise<TranscribeAudioResponse> => {
        const formData = new FormData()
        if ('file' in input) {
            formData.append('audio', input.file)
        } else {
            formData.append('audio_url', input.audioUrl)
        }
        return await api<TranscribeAudioResponse>(
            `${BASE_URL}/ai/transcribe-audio`,
            {
                method: 'POST',
                body: formData,
            }
        )
    },

    generateSampleAnswer: async (
        payload: GenerateSampleAnswerPayload
    ): Promise<GenerateSampleAnswerResponse> => {
        return await api<GenerateSampleAnswerResponse>(
            `${BASE_URL}/ai/generate-sample-answer`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
    },

    suggestAnswers: async (
        payload: SuggestAnswersPayload
    ): Promise<AiAnswerSuggestion[]> => {
        const res = await api<{ suggestions: AiAnswerSuggestion[] }>(
            `${BASE_URL}/ai/suggest-answers`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
        return res.suggestions ?? []
    },

    getGradingQueue: async (params?: {
        status?: 'all' | 'submitted' | 'graded'
        class_id?: string
        test_id?: string
        search?: string
        include_auto_graded?: boolean
        sort_by?: GradingQueueSortBy
        sort_order?: 'asc' | 'desc'
        page?: number
        limit?: number
    }): Promise<GradingQueueResponse> => {
        const qp = new URLSearchParams()
        if (params?.status) qp.append('status', params.status)
        if (params?.class_id) qp.append('class_id', params.class_id)
        if (params?.test_id) qp.append('test_id', params.test_id)
        if (params?.search) qp.append('search', params.search)
        if (params?.include_auto_graded) {
            qp.append('include_auto_graded', 'true')
        }
        if (params?.sort_by) qp.append('sort_by', params.sort_by)
        if (params?.sort_order) qp.append('sort_order', params.sort_order)
        if (params?.page) qp.append('page', String(params.page))
        if (params?.limit) qp.append('limit', String(params.limit))
        const queryStr = qp.toString()
        return api<GradingQueueResponse>(
            `${BASE_URL}/grading-queue${queryStr ? `?${queryStr}` : ''}`,
            { method: 'GET' }
        )
    },

    /**
     * Pre-upload speaking audio WITHOUT grading
     * Endpoint: POST /tests/attempts/{attempt_id}/speaking/upload/{question_id}
     *
     * This is STEP 1 of the new two-step speaking workflow:
     * 1. Pre-upload all audio files (this method)
     * 2. Batch submit all responses for grading (batchSubmitSpeaking)
     *
     * @param attemptId - ID of the attempt
     * @param questionId - ID of the speaking question
     * @param audioFile - Audio file (Blob or File)
     * @returns Pre-upload response with file_upload_id
     */
    preUploadSpeakingAudio: async (
        attemptId: string,
        questionId: string,
        audioFile: Blob | File
    ): Promise<PreUploadResponse> => {
        const formData = new FormData()
        formData.append('audio', audioFile, 'recording.mp3')

        const response = await api<any>(
            `${BASE_URL}/attempts/${attemptId}/speaking/upload/${questionId}`,
            {
                method: 'POST',
                body: formData,
            }
        )

        return mapPreUploadResponse(response)
    },

    /**
     * Batch submit speaking responses for AI grading
     * Endpoint: POST /tests/attempts/{attempt_id}/speaking/batch-submit
     *
     * This is STEP 2 of the new two-step speaking workflow:
     * 1. Pre-upload all audio files (preUploadSpeakingAudio)
     * 2. Batch submit all responses for grading (this method)
     *
     * Benefits:
     * - Upload all audio files first (can be done in parallel)
     * - Then submit all at once for AI grading
     * - AI can analyze all responses together for better overall scoring
     *
     * @param attemptId - ID of the attempt
     * @param request - Batch submit request with all speaking responses
     * @returns Batch submit response with AI grading results
     */
    batchSubmitSpeaking: async (
        attemptId: string,
        request: BatchSubmitSpeakingRequest
    ): Promise<BatchSubmitSpeakingResponse> => {
        // Convert camelCase frontend types to snake_case backend format
        const payload = {
            responses: request.responses.map((r) => ({
                question_id: r.questionId,
                file_upload_id: r.fileUploadId,
                duration_seconds: r.durationSeconds,
                flagged_for_review: r.flaggedForReview || false,
            })),
        }

        const response = await api<any>(
            `${BASE_URL}/attempts/${attemptId}/speaking/batch-submit`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('streak:updated'))
        }
        return mapBatchSubmitSpeaking(response)
    },

    /**
     * List attempts for teacher (for grading)
     * Endpoint: GET /tests/{test_id}/attempts
     */
    listTestAttemptsForTeacher: async (
        testId: string
    ): Promise<TestAttemptSummaryResponse[]> => {
        const response = await api<any>(`${BASE_URL}/${testId}/attempts`, {
            method: 'GET',
        })
        return Array.isArray(response) ? response : response?.data || []
    },

    /**
     * List attempts for student (for a specific test)
     * Endpoint: GET /tests/{testId}/my-attempts
     */
    listMyAttempts: async (
        testId: string
    ): Promise<TestAttemptSummaryResponse[]> => {
        const response = await api<TestAttemptSummaryResponse[]>(
            `${BASE_URL}/${testId}/my-attempts`,
            { method: 'GET' }
        )
        return response
    },

    /**
     * List all attempts history for the current student across all tests
     * Endpoint: GET /tests/attempts/my-history
     */
    listMyAttemptsHistory: async (): Promise<TestAttemptHistoryResponse[]> => {
        const response = await api<TestAttemptHistoryResponse[]>(
            `${BASE_URL}/attempts/my-history`,
            { method: 'GET' }
        )
        return response
    },

    cancelAttempt: async (
        attemptId: string
    ): Promise<{ attempt_id: string; status: string }> => {
        return api<{ attempt_id: string; status: string }>(
            `${BASE_URL}/attempts/${attemptId}/cancel`,
            { method: 'POST' }
        )
    },

    getActiveGuestAttempt: async (
        guestSessionId: string
    ): Promise<TestAttemptHistoryResponse | null> => {
        return api<TestAttemptHistoryResponse | null>(
            `${BASE_URL}/attempts/guest/active?guest_session_id=${encodeURIComponent(guestSessionId)}`,
            { method: 'GET' }
        )
    },

    cancelGuestAttempt: async (
        attemptId: string,
        guestSessionId: string
    ): Promise<{ attempt_id: string; status: string }> => {
        return api<{ attempt_id: string; status: string }>(
            `${BASE_URL}/attempts/guest/${attemptId}/cancel?guest_session_id=${encodeURIComponent(guestSessionId)}`,
            { method: 'POST' }
        )
    },

    /**
     * Get my attempts wrapped with pagination info
     */
    getMyAttempts: async (params?: {
        limit?: number
    }): Promise<{ items: any[]; total: number }> => {
        try {
            const history = await testApi.listMyAttemptsHistory()
            const list = Array.isArray(history) ? history : []
            return {
                items: params?.limit ? list.slice(0, params.limit) : list,
                total: list.length,
            }
        } catch {
            return { items: [], total: 0 }
        }
    },

    /**
     * Get attempt detail for teacher (with all answers)
     * Endpoint: GET /tests/attempts/{attempt_id}/teacher
     */
    getAttemptDetailForTeacher: async (attemptId: string): Promise<any> => {
        const response = await api<any>(
            `${BASE_URL}/attempts/${attemptId}/teacher`,
            { method: 'GET' }
        )
        return response
    },

    /**
     * Grade attempt (teacher)
     * Endpoint: POST /tests/attempts/{attempt_id}/grade
     */
    gradeAttempt: async (
        attemptId: string,
        payload: GradeAttemptRequest
    ): Promise<{ status: string; attempt_id: string }> => {
        return api<{ status: string; attempt_id: string }>(
            `${BASE_URL}/attempts/${attemptId}/grade`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
    },

    /**
     * Update existing test
     * Endpoint: PATCH /tests/{test_id}
     *
     * ⚠️ Requires: TEACHER, OFFICE_ADMIN, CENTER_ADMIN, or SYSTEM_ADMIN role
     *
     * @param testId - ID of the test to update
     * @param payload - Updated test data
     * @param files - Optional files (audio, images)
     * @returns Updated test info
     */
    updateTest: async (
        testId: string,
        payload: TestCreatePayload,
        files?: { [key: string]: File }
    ): Promise<{ id: string; title: string }> => {
        const formData = new FormData()

        const cleanedPayload = cleanCreatePayload(payload)
        formData.append('test_data_str', JSON.stringify(cleanedPayload))

        if (files) {
            Object.entries(files).forEach(([key, file]) => {
                const blob = file.slice(0, file.size, file.type)
                const renamedFile = new File([blob], key, { type: file.type })
                formData.append('files', renamedFile)
            })
        }

        return api<{ id: string; title: string }>(`${BASE_URL}/${testId}`, {
            method: 'PATCH',
            body: formData,
        })
    },

    /**
     * Dashboard KPI overview for teacher/admin test management
     * Endpoint: GET /tests/manage/overview
     */
    getManageOverview: async (
        scope: 'mine' | 'all' = 'mine'
    ): Promise<TestManageOverview> => {
        const res = await api<any>(
            `${BASE_URL}/manage/overview?scope=${encodeURIComponent(scope)}`,
            { method: 'GET' }
        )
        return (res?.data ?? res) as TestManageOverview
    },

    /**
     * Soft-delete a test
     * Endpoint: DELETE /tests/{test_id}
     */
    deleteTest: async (testId: string): Promise<boolean> => {
        const res = await api<any>(`${BASE_URL}/${testId}`, {
            method: 'DELETE',
        })
        return Boolean(res?.data ?? res ?? true)
    },

    /**
     * Publish a draft test
     * Endpoint: POST /tests/{test_id}/publish
     *
     * Changes test status from DRAFT to PUBLISHED
     *
     * @param testId - ID of the test
     * @returns Updated test info
     */
    publishTest: async (
        testId: string
    ): Promise<{ id: string; status: string }> => {
        return api<{ id: string; status: string }>(
            `${BASE_URL}/${testId}/publish`,
            {
                method: 'POST',
            }
        )
    },

    updateTestDifficulty: async (
        testId: string,
        payload: TestDifficultyUpdatePayload
    ): Promise<TestDifficultyUpdateResponse> => {
        return api<TestDifficultyUpdateResponse>(
            `${BASE_URL}/${testId}/difficulty`,
            {
                method: 'PATCH',
                body: JSON.stringify(payload),
            }
        )
    },

    getAttemptGradingStatus: async (
        attemptId: string
    ): Promise<AttemptGradingStatusResponse> => {
        const res = await api<{ data?: AttemptGradingStatusResponse }>(
            `${BASE_URL}/attempts/${attemptId}/grading-status`,
            { method: 'GET' }
        )
        return (res?.data ?? res) as AttemptGradingStatusResponse
    },

    retryAttemptAiGrading: async (
        attemptId: string,
        force = false
    ): Promise<AttemptGradingStatusResponse> => {
        const qs = force ? '?force=true' : ''
        const res = await api<{ data?: AttemptGradingStatusResponse }>(
            `${BASE_URL}/attempts/${attemptId}/ai-grade/retry${qs}`,
            { method: 'POST' }
        )
        return (res?.data ?? res) as AttemptGradingStatusResponse
    },

    getAiTeacherCalibration: async (params?: {
        skill?: 'writing' | 'speaking'
        test_id?: string
        class_id?: string
    }): Promise<AiTeacherCalibrationResponse> => {
        const query = new URLSearchParams()
        if (params?.skill) query.append('skill', params.skill)
        if (params?.test_id) query.append('test_id', params.test_id)
        if (params?.class_id) query.append('class_id', params.class_id)
        const qs = query.toString()
        const url = qs
            ? `${BASE_URL}/analytics/ai-teacher-calibration?${qs}`
            : `${BASE_URL}/analytics/ai-teacher-calibration`
        const res = await api<{ data?: AiTeacherCalibrationResponse }>(url, {
            method: 'GET',
        })
        return (res?.data ?? res) as AiTeacherCalibrationResponse
    },
}

// ============================================
// HELPER FUNCTIONS
// ============================================

// Re-export pure formatting and evaluation helpers from dedicated utils
export {
    calculateRemainingTime,
    formatTime,
    isAnswerRequired,
    getQuestionTypeLabel,
    getSkillAreaLabel,
    getDifficultyInfo,
    getAttemptStatusInfo,
    calculatePercentage,
    isTestAvailable,
    getTestAvailabilityMessage,
} from '@/utils/exam.helpers'

/**
 * Remove temporary IDs from create payload before sending to backend
 * Backend will generate proper UUIDs
 */
const UUID_LIKE_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Remove temporary client IDs from payload while keeping genuine UUIDs (so PATCH updates existing QuestionBank rows in-place).
 */
function cleanCreatePayload(payload: TestCreatePayload): TestCreatePayload {
    return {
        ...payload,
        sections: payload.sections.map((section) => {
            const { id: sectionId, ...sectionRest } = section
            return {
                ...sectionRest,
                ...(sectionId && UUID_LIKE_RE.test(sectionId)
                    ? { id: sectionId }
                    : {}),
                parts: section.parts.map((part) => {
                    const { id: partId, ...partRest } = part
                    return {
                        ...partRest,
                        ...(partId && UUID_LIKE_RE.test(partId)
                            ? { id: partId }
                            : {}),
                        question_groups: part.question_groups.map((group) => {
                            const {
                                id: groupId,
                                metadata: groupMetadata,
                                ...groupRest
                            } = group
                            const hasGroupMeta =
                                groupMetadata &&
                                Object.keys(groupMetadata).length > 0
                            const templateStr =
                                typeof groupMetadata?.template === 'string'
                                    ? groupMetadata.template.trim()
                                    : ''

                            return {
                                ...groupRest,
                                ...(groupId && UUID_LIKE_RE.test(groupId)
                                    ? { id: groupId }
                                    : {}),
                                questions: group.questions.map(
                                    (question, qIdx) => {
                                        const {
                                            id: questionId,
                                            extra_metadata,
                                            ...questionRest
                                        } = question

                                        let nextMeta = extra_metadata
                                            ? { ...extra_metadata }
                                            : undefined

                                        if (qIdx === 0 && hasGroupMeta) {
                                            nextMeta = {
                                                ...(nextMeta ?? {}),
                                                group_metadata: {
                                                    ...groupMetadata,
                                                },
                                                ...(templateStr
                                                    ? {
                                                          group_template:
                                                              templateStr,
                                                      }
                                                    : {}),
                                            }
                                            if (!templateStr && nextMeta) {
                                                delete nextMeta.group_template
                                            }
                                        } else if (qIdx > 0 && nextMeta) {
                                            delete nextMeta.group_metadata
                                            delete nextMeta.group_template
                                        }

                                        return {
                                            ...questionRest,
                                            ...(nextMeta
                                                ? { extra_metadata: nextMeta }
                                                : {}),
                                            ...(questionId &&
                                            (question.reuse_bank_question ||
                                                UUID_LIKE_RE.test(questionId))
                                                ? { id: questionId }
                                                : {}),
                                        }
                                    }
                                ),
                            }
                        }),
                    }
                }),
            }
        }),
    }
}
