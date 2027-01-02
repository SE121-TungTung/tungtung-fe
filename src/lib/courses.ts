import { api } from '@/lib/api'

export type CourseLevel =
    | 'beginner'
    | 'elementary'
    | 'intermediate'
    | 'upper_intermediate'
    | 'advanced'
    | 'proficiency'
export type CourseStatus = 'active' | 'inactive' | 'archived'
export type CourseType =
    | 'general_english'
    | 'ielts'
    | 'toeic'
    | 'toefl'
    | 'business'
    | 'conversation'
    | 'grammar'
    | 'writing'

export type TeacherQuotaRange = {
    min: number
    max: number
}

export type TeacherQuotaConfig = {
    native?: TeacherQuotaRange
    local?: TeacherQuotaRange
}

export type BackendCourse = {
    id: string
    name: string
    description?: string | null
    fee_amount: number
    duration_hours: number
    session_duration_minutes?: number
    required_room_type?: string | null
    required_equipment?: string[] | null
    teacher_quota?: TeacherQuotaConfig | null
    level: CourseLevel
    status: CourseStatus
    course_type: CourseType
    max_students: number
    min_students: number
    currency: string
    syllabus?: any | null
    learning_objectives?: string[] | null
    prerequisites?: string[] | null
    created_at: string
    updated_at: string
}

export type Course = {
    id: string
    name: string
    description?: string | null
    feeAmount: number
    durationHours: number
    sessionDurationMinutes: number
    requiredRoomType: string | null
    requiredEquipment: string[]
    teacherQuota: TeacherQuotaConfig
    level: CourseLevel
    status: CourseStatus
    courseType: CourseType
    maxStudents: number
    minStudents: number
    currency: string
    syllabus?: any | null
    learningObjectives?: string[] | null
    prerequisites?: string[] | null
    createdAt: string
    updatedAt: string
}

const mapCourse = (c: BackendCourse): Course => ({
    id: c.id,
    name: c.name,
    description: c.description ?? null,
    feeAmount: c.fee_amount,
    durationHours: c.duration_hours,
    sessionDurationMinutes: c.session_duration_minutes ?? 120,
    requiredRoomType: c.required_room_type ?? null,
    requiredEquipment: c.required_equipment ?? [],
    teacherQuota: c.teacher_quota ?? {},
    level: c.level,
    status: c.status,
    courseType: c.course_type,
    maxStudents: c.max_students,
    minStudents: c.min_students,
    currency: c.currency,
    syllabus: c.syllabus ?? null,
    learningObjectives: c.learning_objectives ?? [],
    prerequisites: c.prerequisites ?? [],
    createdAt: c.created_at,
    updatedAt: c.updated_at,
})

const COURSES_API_URL = '/api/v1/courses/'

export interface ListCoursesParams {
    page?: number
    limit?: number
    search?: string
    level?: CourseLevel | ''
    status?: CourseStatus | ''
    sortBy?: 'name' | 'fee_amount' | 'created_at' | 'duration_hours'
    sortOrder?: 'asc' | 'desc'
    includeDeleted?: boolean
}

type PaginatedResponse<T> = {
    items: T[]
    total: number
    page: number
    size: number
    pages: number
}

export const listCourses = async (
    p: ListCoursesParams = {}
): Promise<PaginatedResponse<Course>> => {
    const {
        search = '',
        page = 1,
        limit = 10,
        sortBy,
        sortOrder = 'desc',
        level,
        status,
    } = p

    const qs = new URLSearchParams()
    qs.set('skip', '0')
    qs.set('limit', '1000')
    if (search) qs.set('search', search)

    const url = `${COURSES_API_URL}${qs.toString() ? `?${qs.toString()}` : ''}`
    const res = await api<any>(url, { method: 'GET' })

    const raw = res.data ?? res.items ?? (Array.isArray(res) ? res : [])
    let items = raw.map(mapCourse)

    if (level) {
        items = items.filter((c: Course) => c.level === level)
    }
    if (status) {
        items = items.filter((c: Course) => c.status === status)
    }

    if (sortBy) {
        const field =
            sortBy === 'created_at'
                ? 'createdAt'
                : sortBy === 'fee_amount'
                  ? 'feeAmount'
                  : sortBy === 'duration_hours'
                    ? 'durationHours'
                    : sortBy
        const dir = sortOrder === 'asc' ? 1 : -1
        items.sort((a: any, b: any) => {
            const valA = a[field]
            const valB = b[field]
            if (
                field === 'feeAmount' ||
                field === 'durationHours' ||
                (typeof valA === 'number' && typeof valB === 'number')
            ) {
                return (Number(valA ?? 0) - Number(valB ?? 0)) * dir
            }
            return (
                String(valA ?? '').localeCompare(String(valB ?? ''), 'vi') * dir
            )
        })
    }

    const total = items.length
    const startIndex = (page - 1) * limit
    const paginatedItems = items.slice(startIndex, startIndex + limit)

    return {
        items: paginatedItems,
        total,
        page,
        size: limit,
        pages: Math.ceil(total / limit),
    }
}

export type CreateCourseDto = {
    name: string
    description?: string | null
    fee_amount: number
    duration_hours: number
    session_duration_minutes?: number
    required_room_type?: string | null
    required_equipment?: string[]
    teacher_quota?: TeacherQuotaConfig
    level: CourseLevel
    status: CourseStatus
    course_type: CourseType
    max_students: number
    min_students: number
    currency: string
    syllabus?: any | null
    learning_objectives?: string[] | null
    prerequisites?: string[] | null
}

export async function createCourse(body: CreateCourseDto): Promise<Course> {
    const res = await api<BackendCourse>(COURSES_API_URL, {
        method: 'POST',
        body: JSON.stringify(body),
    })
    return mapCourse(res)
}

export type UpdateCourseDto = Partial<CreateCourseDto>

export async function updateCourse(
    id: string,
    body: UpdateCourseDto
): Promise<Course> {
    const res = await api<BackendCourse>(`${COURSES_API_URL}${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    })
    return mapCourse(res)
}

export async function deleteCourse(id: string): Promise<void> {
    await api(`${COURSES_API_URL}${id}`, {
        method: 'DELETE',
    })
}
