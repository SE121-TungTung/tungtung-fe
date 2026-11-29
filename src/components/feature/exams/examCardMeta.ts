import type { SkillAccent } from '@/components/common/card/SkillIllustrations'
import { getSkillAreaLabel } from '@/lib/test'
import {
    AttemptStatus,
    DifficultyLevel,
    SkillArea,
    TestType,
    type StudentTestListItem,
    type TestListItem,
} from '@/types/test.types'

export type ExamUserRole =
    | 'student'
    | 'teacher'
    | 'admin'
    | 'office_admin'
    | 'center_admin'
    | 'system_admin'

export type DifficultyTone = 'easy' | 'medium' | 'hard' | 'neutral'

export type AttemptStateTone =
    'inProgress' | 'graded' | 'submitted' | 'exhausted' | 'fresh'

export interface DifficultyBadgeMeta {
    label: string
    tone: DifficultyTone
}

export interface StudentExamState {
    canAttempt: boolean
    attemptsLabel: string
    statusLabel: string | null
    statusTone: AttemptStateTone
    ctaLabel: string
}

export function resolveSkillAccent(skill?: string | null): SkillAccent {
    const normalized = skill?.toLowerCase()
    if (
        normalized === SkillArea.LISTENING ||
        normalized === SkillArea.READING ||
        normalized === SkillArea.WRITING ||
        normalized === SkillArea.SPEAKING
    ) {
        return normalized
    }
    return 'reading'
}

export function getSkillPillLabel(skill?: SkillArea | string | null): string {
    const normalized = skill?.toLowerCase()
    if (normalized === SkillArea.LISTENING) return 'Listening'
    if (normalized === SkillArea.READING) return 'Reading'
    if (normalized === SkillArea.WRITING) return 'Writing'
    if (normalized === SkillArea.SPEAKING) return 'Speaking'
    if (skill) {
        return getSkillAreaLabel(skill as SkillArea)
    }
    return 'IELTS'
}

export function getDifficultyBadgeMeta(
    difficulty?: DifficultyLevel | string | null
): DifficultyBadgeMeta {
    switch (difficulty) {
        case DifficultyLevel.VERY_EASY:
        case DifficultyLevel.EASY:
            return { label: 'Cơ bản', tone: 'easy' }
        case DifficultyLevel.MEDIUM:
            return { label: 'Trung bình', tone: 'medium' }
        case DifficultyLevel.HARD:
            return { label: 'Nâng cao', tone: 'hard' }
        case DifficultyLevel.VERY_HARD:
            return { label: 'Chuyên sâu', tone: 'hard' }
        default:
            return { label: 'Chuẩn IELTS', tone: 'neutral' }
    }
}

export function getTestTypeBadgeLabel(
    testType?: TestType | string | null
): string | null {
    switch (testType) {
        case TestType.PLACEMENT:
            return 'Đầu vào'
        case TestType.FINAL:
            return 'Full Test'
        case TestType.ASSESSMENT:
            return 'Đánh giá'
        case TestType.MIDTERM:
            return 'Giữa kỳ'
        case TestType.QUIZ:
            return 'Luyện nhanh'
        case TestType.HOMEWORK:
            return 'Bài tập'
        default:
            return null
    }
}

export function getExamDurationMinutes(
    exam: TestListItem | StudentTestListItem
): number {
    if (
        'timeLimitMinutes' in exam &&
        typeof exam.timeLimitMinutes === 'number'
    ) {
        if (exam.timeLimitMinutes > 0) return exam.timeLimitMinutes
    }
    if ('durationMinutes' in exam && typeof exam.durationMinutes === 'number') {
        if (exam.durationMinutes > 0) return exam.durationMinutes
    }
    return 0
}

export function getStudentExamState(
    exam: StudentTestListItem,
    isStudentRole: boolean
): StudentExamState {
    const canAttempt = exam.canAttempt ?? true
    const attemptsLabel = `${exam.attemptsCount}/${exam.maxAttempts} lượt`
    const normalizedStatus = exam.latestAttemptStatus?.toLowerCase()

    if (!canAttempt) {
        return {
            canAttempt: false,
            attemptsLabel,
            statusLabel: 'Hết lượt làm',
            statusTone: 'exhausted',
            ctaLabel: 'Đã hết lượt',
        }
    }

    if (normalizedStatus === AttemptStatus.IN_PROGRESS) {
        return {
            canAttempt: true,
            attemptsLabel,
            statusLabel: 'Đang làm dở',
            statusTone: 'inProgress',
            ctaLabel: 'Tiếp tục làm',
        }
    }

    if (normalizedStatus === AttemptStatus.GRADED) {
        return {
            canAttempt: true,
            attemptsLabel,
            statusLabel: 'Đã chấm điểm',
            statusTone: 'graded',
            ctaLabel: exam.attemptsCount > 0 ? 'Làm lại đề' : 'Làm bài ngay',
        }
    }

    if (normalizedStatus === AttemptStatus.SUBMITTED) {
        return {
            canAttempt: true,
            attemptsLabel,
            statusLabel: 'Chờ chấm điểm',
            statusTone: 'submitted',
            ctaLabel: 'Làm lại đề',
        }
    }

    return {
        canAttempt: true,
        attemptsLabel,
        statusLabel: exam.attemptsCount > 0 ? 'Đã luyện tập' : null,
        statusTone: 'fresh',
        ctaLabel: isStudentRole
            ? exam.attemptsCount > 0
                ? 'Làm lại đề'
                : 'Bắt đầu làm bài'
            : 'Xem chi tiết',
    }
}
