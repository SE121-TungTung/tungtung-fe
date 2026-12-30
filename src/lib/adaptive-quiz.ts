/**
 * API client for Adaptive Quiz (CAT & IRT).
 * Communicates with backend endpoints at /api/v1/adaptive-quiz.
 */

import { api } from '@/lib/api'
import type {
    AdaptiveSession,
    AdaptiveSessionPurpose,
    AdaptiveSkillArea,
    AssessmentAssignment,
    AssignPlacementResult,
    AssignmentReport,
    CalibrationStats,
    CatImportConfirmResult,
    CatImportJobSnapshot,
    CatImportPreviewItem,
    CreateAssignmentPayload,
    CreateCATQuestionPayload,
    FinishSessionResult,
    MyAssignmentItem,
    NextQuestion,
    PaginatedResult,
    QuestionIRT,
    SessionResponseDetail,
    SubmitResponsePayload,
    SubmitResponseResult,
    UpdateCATQuestionPayload,
    UpdateQuestionIRTPayload,
} from '@/types/adaptive-quiz'

const BASE_URL = '/api/v1/adaptive-quiz'

export const adaptiveQuizApi = {
    /**
     * Start or resume an adaptive test session
     */
    startSession(
        skillArea: AdaptiveSkillArea,
        maxItems: number = 20,
        purpose: AdaptiveSessionPurpose = 'practice'
    ): Promise<AdaptiveSession> {
        return api<AdaptiveSession>(`${BASE_URL}/sessions`, {
            method: 'POST',
            body: JSON.stringify({
                skill_area: skillArea,
                max_items: maxItems,
                purpose,
            }),
        })
    },

    /**
     * List previous adaptive quiz sessions for the current user
     */
    listSessions(
        skillArea?: string,
        page: number = 1,
        pageSize: number = 20
    ): Promise<PaginatedResult<AdaptiveSession>> {
        const params = new URLSearchParams()
        if (skillArea) params.append('skill_area', skillArea)
        params.append('page', String(page))
        params.append('page_size', String(pageSize))

        return api<PaginatedResult<AdaptiveSession>>(
            `${BASE_URL}/sessions?${params.toString()}`
        )
    },

    /**
     * Get detailed information for a specific session, including theta history
     */
    getSession(sessionId: string): Promise<AdaptiveSession> {
        return api<AdaptiveSession>(`${BASE_URL}/sessions/${sessionId}`)
    },

    /**
     * Retrieve the next optimally selected adaptive question
     */
    getNextQuestion(sessionId: string): Promise<NextQuestion> {
        return api<NextQuestion>(
            `${BASE_URL}/sessions/${sessionId}/next-question`
        )
    },

    /**
     * Submit an answer to the current question and update theta
     */
    async submitResponse(
        sessionId: string,
        payload: SubmitResponsePayload
    ): Promise<SubmitResponseResult> {
        const res = await api<SubmitResponseResult>(
            `${BASE_URL}/sessions/${sessionId}/responses`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
        if (typeof window !== 'undefined' && res.is_finished) {
            window.dispatchEvent(new Event('streak:updated'))
        }
        return res
    },

    /**
     * Finalize an adaptive session manually or when terminating early
     */
    async finishSession(sessionId: string): Promise<FinishSessionResult> {
        const res = await api<FinishSessionResult>(
            `${BASE_URL}/sessions/${sessionId}/finish`,
            {
                method: 'POST',
                body: JSON.stringify({}),
            }
        )
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('streak:updated'))
        }
        return res
    },

    /**
     * Get detailed administered responses with IRT parameters
     */
    getSessionResponses(sessionId: string): Promise<SessionResponseDetail[]> {
        return api<SessionResponseDetail[]>(
            `${BASE_URL}/sessions/${sessionId}/responses`
        )
    },

    // -----------------------------------------------------------------------
    // Teacher-Assigned CAT Assessments
    // -----------------------------------------------------------------------
    createAssignment(
        payload: CreateAssignmentPayload
    ): Promise<AssessmentAssignment> {
        return api<AssessmentAssignment>(`${BASE_URL}/assignments`, {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },

    listClassAssignments(classId: string): Promise<AssessmentAssignment[]> {
        const params = new URLSearchParams({ class_id: classId })
        return api<AssessmentAssignment[]>(
            `${BASE_URL}/assignments?${params.toString()}`
        )
    },

    listMyAssignments(): Promise<MyAssignmentItem[]> {
        return api<MyAssignmentItem[]>(`${BASE_URL}/assignments/my`)
    },

    startAssignment(assignmentId: string): Promise<AdaptiveSession> {
        return api<AdaptiveSession>(
            `${BASE_URL}/assignments/${assignmentId}/start`,
            { method: 'POST' }
        )
    },

    getAssignmentReport(assignmentId: string): Promise<AssignmentReport> {
        return api<AssignmentReport>(
            `${BASE_URL}/assignments/${assignmentId}/report`
        )
    },

    closeAssignment(assignmentId: string): Promise<AssessmentAssignment> {
        return api<AssessmentAssignment>(
            `${BASE_URL}/assignments/${assignmentId}/close`,
            { method: 'POST' }
        )
    },

    // -----------------------------------------------------------------------
    // Calibration Dashboard
    // -----------------------------------------------------------------------
    listQuestions(params?: {
        skillArea?: string
        questionType?: string
        calibrated?: boolean
        isCatEligible?: boolean
        hasAudio?: boolean
        bMin?: number
        bMax?: number
        search?: string
        sortBy?: string
        sortDir?: 'asc' | 'desc'
        page?: number
        pageSize?: number
    }): Promise<PaginatedResult<QuestionIRT>> {
        const searchParams = new URLSearchParams()
        if (params?.skillArea)
            searchParams.append('skill_area', params.skillArea)
        if (params?.questionType)
            searchParams.append('question_type', params.questionType)
        if (params?.calibrated !== undefined)
            searchParams.append('calibrated', String(params.calibrated))
        if (params?.isCatEligible !== undefined)
            searchParams.append('is_cat_eligible', String(params.isCatEligible))
        if (params?.hasAudio !== undefined)
            searchParams.append('has_audio', String(params.hasAudio))
        if (params?.bMin !== undefined)
            searchParams.append('b_min', String(params.bMin))
        if (params?.bMax !== undefined)
            searchParams.append('b_max', String(params.bMax))
        if (params?.search) searchParams.append('search', params.search)
        if (params?.sortBy) searchParams.append('sort_by', params.sortBy)
        if (params?.sortDir) searchParams.append('sort_dir', params.sortDir)
        searchParams.append('page', String(params?.page || 1))
        searchParams.append('page_size', String(params?.pageSize || 20))

        return api<PaginatedResult<QuestionIRT>>(
            `${BASE_URL}/questions?${searchParams.toString()}`
        )
    },

    createQuestion(payload: CreateCATQuestionPayload): Promise<QuestionIRT> {
        return api<QuestionIRT>(`${BASE_URL}/questions`, {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },

    updateQuestion(
        questionId: string,
        payload: UpdateCATQuestionPayload
    ): Promise<QuestionIRT> {
        return api<QuestionIRT>(`${BASE_URL}/questions/${questionId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        })
    },

    deleteQuestion(
        questionId: string
    ): Promise<{ id: string; deleted: boolean }> {
        return api<{ id: string; deleted: boolean }>(
            `${BASE_URL}/questions/${questionId}`,
            { method: 'DELETE' }
        )
    },

    uploadQuestionAudio(questionId: string, file: File): Promise<QuestionIRT> {
        const fd = new FormData()
        fd.append('file', file)
        return api<QuestionIRT>(`${BASE_URL}/questions/${questionId}/audio`, {
            method: 'POST',
            body: fd,
        })
    },

    generateQuestionAudio(
        questionId: string,
        payload: { transcript?: string; voice?: string } = {}
    ): Promise<QuestionIRT> {
        return api<QuestionIRT>(
            `${BASE_URL}/questions/${questionId}/generate-audio`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            }
        )
    },

    createImportJob(
        file: File,
        skillHint?: string
    ): Promise<CatImportJobSnapshot> {
        const fd = new FormData()
        fd.append('file', file)
        if (skillHint) fd.append('skill_hint', skillHint)
        return api<CatImportJobSnapshot>(`${BASE_URL}/questions/import-jobs`, {
            method: 'POST',
            body: fd,
        })
    },

    pollImportJob(jobId: string): Promise<CatImportJobSnapshot> {
        return api<CatImportJobSnapshot>(
            `${BASE_URL}/questions/import-jobs/${jobId}`
        )
    },

    confirmImport(
        items: CatImportPreviewItem[]
    ): Promise<CatImportConfirmResult> {
        return api<CatImportConfirmResult>(
            `${BASE_URL}/questions/import-confirm`,
            {
                method: 'POST',
                body: JSON.stringify({ items }),
            }
        )
    },

    updateQuestionIRT(
        questionId: string,
        payload: UpdateQuestionIRTPayload
    ): Promise<QuestionIRT> {
        return api<QuestionIRT>(`${BASE_URL}/questions/${questionId}/irt`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        })
    },

    getCalibrationStats(): Promise<CalibrationStats> {
        return api<CalibrationStats>(`${BASE_URL}/calibration-stats`)
    },

    triggerBatchCalibration(minResponses: number = 50): Promise<{
        calibrated_items_count: number
        message: string
        timestamp: string
    }> {
        return api<{
            calibrated_items_count: number
            message: string
            timestamp: string
        }>(`${BASE_URL}/calibrate`, {
            method: 'POST',
            body: JSON.stringify({ min_responses: minResponses }),
        })
    },

    assignPlacementTest(
        studentId: string,
        assigned: boolean = true,
        note?: string
    ): Promise<AssignPlacementResult> {
        return api<AssignPlacementResult>(
            `${BASE_URL}/admin/students/${studentId}/assign-placement`,
            {
                method: 'POST',
                body: JSON.stringify({ assigned, note }),
            }
        )
    },
}
