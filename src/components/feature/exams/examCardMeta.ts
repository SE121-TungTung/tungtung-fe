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

export type DifficultyTone = 'easy' | 'medium' | 'hard' | 'expert' | 'neutral'

export type AttemptStateTone =
    'inProgress' | 'graded' | 'submitted' | 'exhausted' | 'fresh'

export interface DifficultyBadgeMeta {
    label: string
    bandRange: string | null
    fullLabel: string
    tone: DifficultyTone
}

export function formatTargetBandRange(
    min?: number | null,
    max?: number | null
): string | null {
    const hasMin = typeof min === 'number' && Number.isFinite(min)
    const hasMax = typeof max === 'number' && Number.isFinite(max)
    if (!hasMin && !hasMax) return null

    const fmt = (val: number) =>
        Number.isInteger(val) ? val.toFixed(1) : val.toFixed(1)

    if (hasMin && hasMax) {
        if (min >= 7.5 && max >= 8.5) return `${fmt(min)}+`
        if (Math.abs(min - max) < 0.01) return fmt(min)
        return `${fmt(min)}–${fmt(max)}`
    }
    if (hasMin) return `${fmt(min)}+`
    return `≤${fmt(max as number)}`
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
    difficulty?: DifficultyLevel | string | null,
    targetBandMin?: number | null,
    targetBandMax?: number | null
): DifficultyBadgeMeta {
    const bandRange = formatTargetBandRange(targetBandMin, targetBandMax)
    let label = 'Chuẩn IELTS'
    let tone: DifficultyTone = 'neutral'

    switch (difficulty) {
        case DifficultyLevel.VERY_EASY:
        case DifficultyLevel.EASY:
            label = 'Cơ bản'
            tone = 'easy'
            break
        case DifficultyLevel.MEDIUM:
            label = 'Trung bình'
            tone = 'medium'
            break
        case DifficultyLevel.HARD:
            label = 'Nâng cao'
            tone = 'hard'
            break
        case DifficultyLevel.VERY_HARD:
            label = 'Chuyên sâu'
            tone = 'expert'
            break
        default:
            label = 'Chuẩn IELTS'
            tone = 'neutral'
    }

    return {
        label,
        bandRange,
        fullLabel: bandRange ? `${label} · ${bandRange}` : label,
        tone,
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
