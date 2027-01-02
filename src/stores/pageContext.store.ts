import { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { create } from 'zustand'

export interface PageContextPayload {
    route: string
    page_name: string
    entity_type?: string
    entity_id?: string
    active_tab?: string
    summary?: string
    metrics?: Record<string, string>
    highlights?: string[]
}

export type RegisterablePageContext = Omit<PageContextPayload, 'route'>

interface PageContextStoreState {
    registered: PageContextPayload | null
    setPageContext: (ctx: PageContextPayload) => void
    clearPageContext: (route?: string) => void
}

const BLOCKED_EXAM_ROUTE_MARKERS = [
    '/take/',
    '/adaptive-quiz/',
    '/placement-test/take',
] as const

export function isBlockedExamRoute(pathname: string): boolean {
    const low = (pathname || '').toLowerCase()
    return BLOCKED_EXAM_ROUTE_MARKERS.some((marker) => low.includes(marker))
}

export const usePageContextStore = create<PageContextStoreState>((set) => ({
    registered: null,
    setPageContext: (ctx) =>
        set(() => ({
            registered: isBlockedExamRoute(ctx.route) ? null : ctx,
        })),
    clearPageContext: (route) =>
        set((state) => {
            if (!route) return { registered: null }
            if (state.registered?.route === route) return { registered: null }
            return state
        }),
}))

function matchRouteFallback(
    pathname: string
): Omit<PageContextPayload, 'route'> | null {
    const p = (pathname || '/').split('?')[0]

    // Student routes
    if (p.startsWith('/student/results/')) {
        const attemptId = p.split('/')[3]
        return {
            page_name: 'Kết quả bài thi',
            entity_type: 'attempt',
            ...(attemptId ? { entity_id: attemptId } : {}),
        }
    }
    if (p === '/student/roadmap') {
        return { page_name: 'Lộ trình học AI', entity_type: 'roadmap' }
    }
    if (p === '/student/pronunciation/assessment') {
        return {
            page_name: 'Đánh giá trình độ phát âm AI',
            entity_type: 'pronunciation_assessment',
        }
    }
    if (p.startsWith('/student/pronunciation')) {
        return {
            page_name: 'Luyện phát âm AI',
            entity_type: 'pronunciation_practice',
        }
    }
    if (p.startsWith('/student/flashcards/')) {
        return {
            page_name: 'Luyện tập Flashcards FSRS',
            entity_type: 'flashcard_deck',
        }
    }
    if (p === '/student/flashcards') {
        return { page_name: 'Kho Flashcards FSRS', entity_type: 'flashcards' }
    }
    if (p === '/student/dashboard' || p === '/dashboard') {
        return {
            page_name: 'Bảng điều khiển học viên',
            entity_type: 'dashboard',
        }
    }
    if (p === '/student/tests' || p === '/student/assessments') {
        return { page_name: 'Kho đề luyện thi IELTS', entity_type: 'tests' }
    }
    if (p.startsWith('/student/class')) {
        return { page_name: 'Lớp học của tôi', entity_type: 'class' }
    }
    if (p.startsWith('/student/schedule')) {
        return { page_name: 'Lịch học', entity_type: 'schedule' }
    }
    if (p === '/student/adaptive-quiz') {
        return {
            page_name: 'Đánh giá năng lực CAT',
            entity_type: 'adaptive_quiz',
        }
    }
    if (p === '/student/placement-test') {
        return { page_name: 'Kiểm tra đầu vào', entity_type: 'placement_test' }
    }
    if (p === '/profile') {
        return { page_name: 'Hồ sơ cá nhân', entity_type: 'profile' }
    }

    // Teacher routes
    if (p === '/teacher/dashboard') {
        return {
            page_name: 'Bảng điều khiển giáo viên',
            entity_type: 'dashboard',
        }
    }
    if (p.startsWith('/teacher/schedule')) {
        return {
            page_name: 'Lịch giảng dạy & dạy thế',
            entity_type: 'teacher_schedule',
        }
    }
    if (p.startsWith('/teacher/classes')) {
        return { page_name: 'Quản lý lớp học', entity_type: 'teacher_classes' }
    }
    if (p.startsWith('/teacher/tests')) {
        return {
            page_name: 'Quản lý đề thi & chấm bài',
            entity_type: 'teacher_tests',
        }
    }

    // Admin routes
    if (p === '/admin/dashboard') {
        return {
            page_name: 'Bảng điều khiển quản trị',
            entity_type: 'dashboard',
        }
    }
    if (p.startsWith('/admin/flashcards/')) {
        return {
            page_name: 'Chi tiết bộ thẻ Flashcards',
            entity_type: 'flashcard_deck',
        }
    }
    if (p === '/admin/flashcards') {
        return { page_name: 'Quản lý Flashcards', entity_type: 'flashcards' }
    }
    if (p.startsWith('/admin/tests')) {
        return {
            page_name: 'Quản lý đề thi',
            entity_type: 'admin_tests',
        }
    }
    if (p.startsWith('/admin/grading')) {
        return {
            page_name: 'Hàng đợi chấm bài',
            entity_type: 'admin_grading',
        }
    }
    if (p.startsWith('/admin/operations')) {
        return {
            page_name: 'Trung tâm vận hành ERP',
            entity_type: 'admin_operations',
        }
    }
    if (p.startsWith('/admin/schedule')) {
        return {
            page_name: 'Điều phối lịch học',
            entity_type: 'admin_schedule',
        }
    }
    if (p.startsWith('/admin/kpi')) {
        return { page_name: 'Quản lý KPI & Lương', entity_type: 'admin_kpi' }
    }
    if (p.startsWith('/admin/leads')) {
        return {
            page_name: 'Quản lý tư vấn tuyển sinh',
            entity_type: 'admin_leads',
        }
    }
    if (p.startsWith('/admin/courses')) {
        return { page_name: 'Quản lý khóa học', entity_type: 'admin_courses' }
    }
    if (p.startsWith('/admin/classes')) {
        return { page_name: 'Quản lý lớp học', entity_type: 'admin_classes' }
    }
    if (p.startsWith('/admin/users')) {
        return { page_name: 'Quản lý tài khoản', entity_type: 'admin_users' }
    }

    // Public routes
    if (p === '/') {
        return { page_name: 'Trang chủ TungTung', entity_type: 'landing' }
    }
    if (p.startsWith('/courses')) {
        return { page_name: 'Khóa học IELTS', entity_type: 'courses' }
    }

    return null
}

export function resolveRouteFallbackContext(
    pathname: string
): PageContextPayload | null {
    if (!pathname || isBlockedExamRoute(pathname)) return null
    const cleanRoute = pathname.split('?')[0].slice(0, 160)
    const meta = matchRouteFallback(cleanRoute)
    if (!meta) return null
    return {
        route: cleanRoute,
        ...meta,
    }
}

export function getEffectivePageContext(
    pathname: string
): PageContextPayload | null {
    const cleanRoute = (pathname || '').split('?')[0].slice(0, 160)
    if (!cleanRoute || isBlockedExamRoute(cleanRoute)) return null

    const fallback = resolveRouteFallbackContext(cleanRoute)
    const registered = usePageContextStore.getState().registered

    if (registered && registered.route === cleanRoute) {
        return {
            ...fallback,
            ...registered,
            route: cleanRoute,
        }
    }

    return fallback
}

export function useRegisterPageContext(
    payload: RegisterablePageContext | null
): void {
    const { pathname } = useLocation()
    const cleanRoute = pathname.split('?')[0].slice(0, 160)
    const blocked = isBlockedExamRoute(cleanRoute)

    const serialized = useMemo(() => {
        if (blocked || !payload || !payload.page_name) return ''
        try {
            return JSON.stringify(payload)
        } catch {
            return ''
        }
    }, [blocked, payload])

    useEffect(() => {
        const store = usePageContextStore.getState()
        if (blocked || !serialized) {
            store.clearPageContext(cleanRoute)
            return
        }
        try {
            const parsed = JSON.parse(serialized) as RegisterablePageContext
            store.setPageContext({
                route: cleanRoute,
                ...parsed,
            })
        } catch {
            store.clearPageContext(cleanRoute)
        }
        return () => {
            usePageContextStore.getState().clearPageContext(cleanRoute)
        }
    }, [blocked, cleanRoute, serialized])
}

const DEFAULT_STUDENT_PROMPTS: ReadonlyArray<string> = [
    'Lịch học tuần này của mình',
    'Bài tập nào chưa nộp?',
    'Mở trang Flashcard FSRS',
]

const DEFAULT_GENERAL_PROMPTS: ReadonlyArray<string> = [
    'Lộ trình khóa IELTS Intensive',
    'Chính sách bảo lưu & học phí',
    'Chiến thuật IELTS Reading',
]

export function getContextualQuickPrompts(
    pathname: string,
    userRole?: string
): ReadonlyArray<string> {
    const p = (pathname || '').split('?')[0].toLowerCase()

    if (p.startsWith('/student/results/')) {
        return [
            'Phân tích điểm yếu trong bài thi này',
            'Lên kế hoạch cải thiện 2 tuần tới',
            'Mẹo tránh sai dạng câu hay mất điểm',
        ]
    }
    if (p === '/student/roadmap') {
        return [
            'Tóm tắt mục tiêu hôm nay của mình',
            'Nên ưu tiên kỹ năng nào trước?',
            'Cách điều chỉnh band mục tiêu',
        ]
    }
    if (p.startsWith('/student/pronunciation')) {
        return [
            'Cách phát âm chuẩn âm đang luyện',
            'Mẹo phân biệt giọng US và UK',
            'Bài tập cải thiện âm yếu hiệu quả',
        ]
    }
    if (p.startsWith('/student/flashcards')) {
        return [
            'Thuật toán FSRS lên lịch ôn thế nào?',
            'Mẹo đặt câu với từ vựng đang học',
            'Cách ôn tập đạt ghi nhớ lâu hơn',
        ]
    }
    if (p === '/teacher/dashboard') {
        return [
            'Lịch giảng dạy sắp tới của tôi',
            'Có bao nhiêu bài đang chờ chấm?',
            'Quy định dạy thay của giáo viên',
        ]
    }
    if (p.startsWith('/teacher/schedule')) {
        return [
            'Lịch dạy tuần này của tôi',
            'Quy định điểm danh bằng mã QR',
            'Quy trình gửi yêu cầu dạy thay',
        ]
    }
    if (p === '/admin/dashboard') {
        return [
            'Tóm tắt vận hành trung tâm hiện tại',
            'Số lớp đang mở tuyển sinh',
            'Kiểm tra chính sách học phí hiện hành',
        ]
    }
    if (p.startsWith('/admin/operations')) {
        return [
            'Tóm tắt số liệu vận hành trung tâm',
            'Quy định xử lý đơn nghỉ phép và dạy thay',
            'Quy chế đánh giá KPI giảng viên',
        ]
    }

    return userRole === 'student'
        ? DEFAULT_STUDENT_PROMPTS
        : DEFAULT_GENERAL_PROMPTS
}
