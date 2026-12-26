import {
    createElement,
    Fragment,
    useEffect,
    useRef,
    type ReactNode,
} from 'react'
import { addDays, format, startOfWeek } from 'date-fns'
import type { Decorator } from '@storybook/react-vite'
import type { BackendClass } from '@/lib/classes'
import type { BackendRoom } from '@/lib/rooms'
import type { SubstitutionRequest } from '@/lib/substitutions'
import type { BackendUser } from '@/types/user.types'
import type { CalendarSession, WeeklySession } from '@/types/schedule.types'
import type {
    AIAnalyzeResponse,
    GAPaginationResponse,
    GARunDetailResponse,
    GARunResponse,
    GASessionProposal,
    ProposalPatchRequest,
    ProposalPatchResponse,
    SchedulePreflightResponse,
    TeacherUnavailabilityCreate,
    TeacherUnavailabilityResponse,
} from '@/types/ga-schedule.types'

const NOW_ISO = new Date().toISOString()
const WEEK_START = startOfWeek(new Date(), { weekStartsOn: 1 })
const DAY_NAMES = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
] as const

function weekDate(offset: number): string {
    return format(addDays(WEEK_START, offset), 'yyyy-MM-dd')
}

export const MOCK_WEEK_START = WEEK_START
export const MOCK_WEEK_START_ISO = weekDate(0)
export const MOCK_WEEK_END_ISO = weekDate(6)

export const MOCK_TEACHERS: BackendUser[] = [
    {
        id: 't-minh-anh',
        email: 'minh.anh@tungtung.edu.vn',
        first_name: 'Nguyễn',
        last_name: 'Minh Anh',
        role: 'teacher',
        status: 'active',
        phone: '0901234561',
        created_at: '2025-01-10T08:00:00Z',
        updated_at: NOW_ISO,
        teacher_type: 'local',
        contract_type: 'full_time',
        scheduling_profile: {
            max_daily_minutes: 270,
            max_weekly_minutes: 1080,
            min_weekly_minutes: 360,
            preferred_time_period: 'morning',
            qualified_course_types: ['IELTS', 'TOEIC'],
        },
    },
    {
        id: 't-david',
        email: 'david.thompson@tungtung.edu.vn',
        first_name: 'David',
        last_name: 'Thompson',
        role: 'teacher',
        status: 'active',
        phone: '0901234562',
        created_at: '2025-01-12T08:00:00Z',
        updated_at: NOW_ISO,
        teacher_type: 'native',
        contract_type: 'full_time',
        scheduling_profile: {
            max_daily_minutes: 270,
            max_weekly_minutes: 900,
            min_weekly_minutes: 270,
            preferred_time_period: 'afternoon',
            qualified_course_types: ['IELTS', 'Business English'],
        },
    },
    {
        id: 't-thu-ha',
        email: 'thu.ha@tungtung.edu.vn',
        first_name: 'Trần',
        last_name: 'Thu Hà',
        role: 'teacher',
        status: 'active',
        phone: '0901234563',
        created_at: '2025-02-01T08:00:00Z',
        updated_at: NOW_ISO,
        teacher_type: 'local',
        contract_type: 'part_time',
        scheduling_profile: {
            max_daily_minutes: 180,
            max_weekly_minutes: 720,
            preferred_time_period: 'evening',
            qualified_course_types: ['General English', 'TOEIC'],
        },
    },
    {
        id: 't-sarah',
        email: 'sarah.jenkins@tungtung.edu.vn',
        first_name: 'Sarah',
        last_name: 'Jenkins',
        role: 'teacher',
        status: 'active',
        phone: '0901234564',
        created_at: '2025-02-15T08:00:00Z',
        updated_at: NOW_ISO,
        teacher_type: 'native',
        contract_type: 'part_time',
        scheduling_profile: {
            max_daily_minutes: 180,
            max_weekly_minutes: 540,
            preferred_time_period: 'evening',
            qualified_course_types: ['Business English', 'General English'],
        },
    },
]

export const MOCK_ROOMS: BackendRoom[] = [
    {
        id: 'r-a101',
        name: 'A101 - Tầng 1',
        capacity: 24,
        location: 'Cơ sở Chính · Tầng 1',
        equipment: { projector: true, ac: true, whiteboard: true },
        room_type: 'classroom',
        status: 'available',
        changeover_buffer_minutes: 15,
        unavailable_slots: [],
        notes: 'Phòng tiêu chuẩn IELTS / TOEIC',
        created_at: '2025-01-01T08:00:00Z',
        updated_at: NOW_ISO,
    },
    {
        id: 'r-a102',
        name: 'A102 - Tầng 1',
        capacity: 20,
        location: 'Cơ sở Chính · Tầng 1',
        equipment: { smart_tv: true, ac: true },
        room_type: 'classroom',
        status: 'available',
        changeover_buffer_minutes: 15,
        unavailable_slots: [],
        notes: 'Phòng hội thoại nhóm nhỏ',
        created_at: '2025-01-01T08:00:00Z',
        updated_at: NOW_ISO,
    },
    {
        id: 'r-lab201',
        name: 'Lab-201 - Tầng 2',
        capacity: 16,
        location: 'Cơ sở Chính · Tầng 2',
        equipment: { computers: 16, headsets: 16, projector: true },
        room_type: 'computer_lab',
        status: 'available',
        changeover_buffer_minutes: 15,
        unavailable_slots: [
            {
                day: 'wednesday',
                slots: [3, 4],
                reason: 'Bảo trì hệ thống máy tính',
            },
        ],
        notes: 'Phòng thi thử IELTS/TOEIC trên máy',
        created_at: '2025-01-01T08:00:00Z',
        updated_at: NOW_ISO,
    },
]

export const MOCK_CLASSES: BackendClass[] = [
    {
        id: 'cls-ielts-65',
        name: 'IELTS 6.5 Intensive (IEL-65A)',
        course_id: 'course-ielts-65',
        course_name: 'IELTS 6.5 Intensive',
        teacher_id: 't-minh-anh',
        teacher_name: 'Nguyễn Minh Anh',
        room_id: 'r-a101',
        room_name: 'A101 - Tầng 1',
        status: 'active',
        start_date: weekDate(0),
        end_date: weekDate(27),
        preferred_slots: { period: 'morning' },
        unavailable_slots: [],
        max_students: 20,
        current_students: 18,
        sessions_per_week: 3,
        weekly_pattern: '2-4-6',
        enforce_same_start_time: true,
        eligible_teacher_ids: ['t-minh-anh', 't-david'],
        shared_student_group_id: 'cohort-ielts-2026',
        created_at: '2025-02-01T08:00:00Z',
        updated_at: NOW_ISO,
    },
    {
        id: 'cls-toeic-75',
        name: 'TOEIC 750 Target (TOE-75B)',
        course_id: 'course-toeic-75',
        course_name: 'TOEIC 750 Target',
        teacher_id: 't-thu-ha',
        teacher_name: 'Trần Thu Hà',
        room_id: 'r-lab201',
        room_name: 'Lab-201 - Tầng 2',
        status: 'active',
        start_date: weekDate(0),
        end_date: weekDate(27),
        preferred_slots: { period: 'afternoon' },
        unavailable_slots: [],
        max_students: 16,
        current_students: 14,
        sessions_per_week: 3,
        weekly_pattern: '3-5-7',
        enforce_same_start_time: false,
        eligible_teacher_ids: ['t-thu-ha', 't-minh-anh'],
        created_at: '2025-02-02T08:00:00Z',
        updated_at: NOW_ISO,
    },
    {
        id: 'cls-biz-01',
        name: 'Business English Pro (BIZ-01)',
        course_id: 'course-biz-01',
        course_name: 'Business English Pro',
        teacher_id: 't-david',
        teacher_name: 'David Thompson',
        room_id: 'r-a102',
        room_name: 'A102 - Tầng 1',
        status: 'scheduled',
        start_date: weekDate(0),
        end_date: weekDate(27),
        preferred_slots: { period: 'afternoon' },
        unavailable_slots: [],
        max_students: 14,
        current_students: 11,
        sessions_per_week: 3,
        weekly_pattern: '2-4-6',
        enforce_same_start_time: true,
        eligible_teacher_ids: ['t-david', 't-sarah'],
        created_at: '2025-02-05T08:00:00Z',
        updated_at: NOW_ISO,
    },
    {
        id: 'cls-gen-b1',
        name: 'General English B1 (GEN-B1)',
        course_id: 'course-gen-b1',
        course_name: 'General English B1',
        teacher_id: 't-sarah',
        teacher_name: 'Sarah Jenkins',
        room_id: 'r-a101',
        room_name: 'A101 - Tầng 1',
        status: 'open',
        start_date: weekDate(0),
        end_date: weekDate(27),
        preferred_slots: { period: 'evening' },
        unavailable_slots: [],
        max_students: 18,
        current_students: 15,
        sessions_per_week: 3,
        weekly_pattern: '2-4-6',
        enforce_same_start_time: false,
        eligible_teacher_ids: ['t-sarah', 't-thu-ha'],
        created_at: '2025-02-08T08:00:00Z',
        updated_at: NOW_ISO,
    },
]

interface SessionSeed {
    id: string
    dayOffset: number
    classId: string
    className: string
    teacherId: string
    teacherName: string
    roomId: string
    roomName: string
    slots: number[]
    start: string
    end: string
    topic: string
    isConflict?: boolean
}

const SESSION_SEEDS: SessionSeed[] = [
    // Monday Ca 1: 3 concurrent classes in parallel rooms ("1 ca nhiều lớp")
    {
        id: 'sess-01',
        dayOffset: 0,
        classId: 'cls-ielts-65',
        className: 'IELTS 6.5 Intensive (IEL-65A)',
        teacherId: 't-minh-anh',
        teacherName: 'Nguyễn Minh Anh',
        roomId: 'r-a101',
        roomName: 'A101 - Tầng 1',
        slots: [1],
        start: '08:00:00',
        end: '09:30:00',
        topic: 'Reading: True/False/Not Given',
    },
    {
        id: 'sess-01b',
        dayOffset: 0,
        classId: 'cls-toeic-75',
        className: 'TOEIC 750 Target (TOE-75B)',
        teacherId: 't-thu-ha',
        teacherName: 'Trần Thu Hà',
        roomId: 'r-lab201',
        roomName: 'Lab-201 - Tầng 2',
        slots: [1],
        start: '08:00:00',
        end: '09:30:00',
        topic: 'CBT Listening Warmup',
    },
    {
        id: 'sess-01c',
        dayOffset: 0,
        classId: 'cls-biz-01',
        className: 'Business English Pro (BIZ-01)',
        teacherId: 't-david',
        teacherName: 'David Thompson',
        roomId: 'r-a102',
        roomName: 'A102 - Tầng 1',
        slots: [1],
        start: '08:00:00',
        end: '09:30:00',
        topic: 'Pitching & Elevator Speech',
    },
    {
        id: 'sess-02',
        dayOffset: 0,
        classId: 'cls-biz-01',
        className: 'Business English Pro (BIZ-01)',
        teacherId: 't-david',
        teacherName: 'David Thompson',
        roomId: 'r-a102',
        roomName: 'A102 - Tầng 1',
        slots: [3],
        start: '13:00:00',
        end: '14:30:00',
        topic: 'Executive Presentations',
    },
    {
        id: 'sess-03',
        dayOffset: 0,
        classId: 'cls-gen-b1',
        className: 'General English B1 (GEN-B1)',
        teacherId: 't-sarah',
        teacherName: 'Sarah Jenkins',
        roomId: 'r-a101',
        roomName: 'A101 - Tầng 1',
        slots: [5],
        start: '18:00:00',
        end: '19:30:00',
        topic: 'Daily Conversations & Fluency',
    },
    {
        id: 'sess-04',
        dayOffset: 1,
        classId: 'cls-toeic-75',
        className: 'TOEIC 750 Target (TOE-75B)',
        teacherId: 't-thu-ha',
        teacherName: 'Trần Thu Hà',
        roomId: 'r-lab201',
        roomName: 'Lab-201 - Tầng 2',
        slots: [3, 4],
        start: '13:00:00',
        end: '16:15:00',
        topic: 'Listening Part 3 & 4 Mock Test',
        isConflict: true,
    },
    {
        id: 'sess-05',
        dayOffset: 1,
        classId: 'cls-ielts-65',
        className: 'IELTS 6.5 Intensive (IEL-65A)',
        teacherId: 't-david',
        teacherName: 'David Thompson',
        roomId: 'r-a102',
        roomName: 'A102 - Tầng 1',
        slots: [2],
        start: '09:45:00',
        end: '11:15:00',
        topic: 'Speaking Part 2 Cue Cards',
    },
    {
        id: 'sess-06',
        dayOffset: 2,
        classId: 'cls-ielts-65',
        className: 'IELTS 6.5 Intensive (IEL-65A)',
        teacherId: 't-minh-anh',
        teacherName: 'Nguyễn Minh Anh',
        roomId: 'r-a101',
        roomName: 'A101 - Tầng 1',
        slots: [1],
        start: '08:00:00',
        end: '09:30:00',
        topic: 'Writing Task 1: Line Graphs',
    },
    {
        id: 'sess-07',
        dayOffset: 2,
        classId: 'cls-biz-01',
        className: 'Business English Pro (BIZ-01)',
        teacherId: 't-david',
        teacherName: 'David Thompson',
        roomId: 'r-a102',
        roomName: 'A102 - Tầng 1',
        slots: [3],
        start: '13:00:00',
        end: '14:30:00',
        topic: 'Negotiation Strategies',
    },
    // Wednesday Ca 5: 2 concurrent classes
    {
        id: 'sess-08',
        dayOffset: 2,
        classId: 'cls-gen-b1',
        className: 'General English B1 (GEN-B1)',
        teacherId: 't-sarah',
        teacherName: 'Sarah Jenkins',
        roomId: 'r-a101',
        roomName: 'A101 - Tầng 1',
        slots: [5],
        start: '18:00:00',
        end: '19:30:00',
        topic: 'Past Perfect & Storytelling',
    },
    {
        id: 'sess-08b',
        dayOffset: 2,
        classId: 'cls-toeic-75',
        className: 'TOEIC 750 Target (TOE-75B)',
        teacherId: 't-thu-ha',
        teacherName: 'Trần Thu Hà',
        roomId: 'r-a102',
        roomName: 'A102 - Tầng 1',
        slots: [5],
        start: '18:00:00',
        end: '19:30:00',
        topic: 'Vocabulary Workshop',
    },
    // Thursday Ca 2-3 cross-period exam session!
    {
        id: 'sess-09-cross',
        dayOffset: 3,
        classId: 'cls-ielts-65',
        className: 'IELTS 6.5 Intensive (IEL-65A)',
        teacherId: 't-minh-anh',
        teacherName: 'Nguyễn Minh Anh',
        roomId: 'r-lab201',
        roomName: 'Lab-201 - Tầng 2',
        slots: [2, 3],
        start: '09:45:00',
        end: '14:30:00',
        topic: 'Thi thử IELTS Full 4 Kỹ năng',
    },
    {
        id: 'sess-09',
        dayOffset: 3,
        classId: 'cls-toeic-75',
        className: 'TOEIC 750 Target (TOE-75B)',
        teacherId: 't-thu-ha',
        teacherName: 'Trần Thu Hà',
        roomId: 'r-lab201',
        roomName: 'Lab-201 - Tầng 2',
        slots: [5],
        start: '18:00:00',
        end: '19:30:00',
        topic: 'Reading Part 5 Grammar Drills',
    },
    {
        id: 'sess-10',
        dayOffset: 4,
        classId: 'cls-ielts-65',
        className: 'IELTS 6.5 Intensive (IEL-65A)',
        teacherId: 't-minh-anh',
        teacherName: 'Nguyễn Minh Anh',
        roomId: 'r-a101',
        roomName: 'A101 - Tầng 1',
        slots: [1],
        start: '08:00:00',
        end: '09:30:00',
        topic: 'Writing Task 2: Opinion Essay',
    },
    {
        id: 'sess-11',
        dayOffset: 4,
        classId: 'cls-biz-01',
        className: 'Business English Pro (BIZ-01)',
        teacherId: 't-david',
        teacherName: 'David Thompson',
        roomId: 'r-a102',
        roomName: 'A102 - Tầng 1',
        slots: [3],
        start: '13:00:00',
        end: '14:30:00',
        topic: 'Cross-cultural Meetings',
    },
    {
        id: 'sess-12',
        dayOffset: 5,
        classId: 'cls-toeic-75',
        className: 'TOEIC 750 Target (TOE-75B)',
        teacherId: 't-thu-ha',
        teacherName: 'Trần Thu Hà',
        roomId: 'r-lab201',
        roomName: 'Lab-201 - Tầng 2',
        slots: [1, 2],
        start: '08:00:00',
        end: '11:15:00',
        topic: 'Full CBT Mock Exam Review',
    },
]

export const MOCK_WEEKLY_SESSIONS: WeeklySession[] = SESSION_SEEDS.map(
    (seed) => ({
        session_id: seed.id,
        class_name: seed.className,
        teacher_name: seed.teacherName,
        room_name: seed.roomName,
        session_date: weekDate(seed.dayOffset),
        day_of_week: DAY_NAMES[seed.dayOffset],
        start_time: seed.start,
        end_time: seed.end,
        topic: seed.topic,
        is_conflict: seed.isConflict,
    })
)

export const MOCK_CALENDAR_SESSIONS: CalendarSession[] = SESSION_SEEDS.map(
    (seed) => ({
        session_id: seed.id,
        session_date: weekDate(seed.dayOffset),
        start_time: seed.start,
        end_time: seed.end,
        time_slots: seed.slots,
        class_id: seed.classId,
        class_name: seed.className,
        teacher_id: seed.teacherId,
        teacher_name: seed.teacherName,
        room_id: seed.roomId,
        room_name: seed.roomName,
        topic: seed.topic,
        status: 'scheduled',
        is_conflict: seed.isConflict,
    })
)

export const MOCK_TEACHER_UNAVAILABILITY: TeacherUnavailabilityResponse[] = [
    {
        id: 'unavail-01',
        teacher_id: 't-minh-anh',
        unavailable_date: null,
        time_slots: [5, 6],
        reason: 'Lịch họp chuyên môn bộ môn IELTS',
        is_recurring: true,
        day_of_week: 1,
        created_at: '2025-02-10T09:00:00Z',
    },
    {
        id: 'unavail-02',
        teacher_id: 't-david',
        unavailable_date: null,
        time_slots: null,
        reason: 'Nghỉ định kỳ Thứ 5 hàng tuần',
        is_recurring: true,
        day_of_week: 3,
        created_at: '2025-02-12T09:00:00Z',
    },
]

export const MOCK_SUBSTITUTIONS: SubstitutionRequest[] = [
    {
        id: 'sub-01',
        class_session_id: 'sess-06',
        requesting_teacher_id: 't-minh-anh',
        target_substitute_id: 't-david',
        reason: 'Đi công tác hội thảo IELTS khu vực phía Nam',
        status: 'PENDING',
        admin_approval_required: true,
        resolved_at: null,
        resolved_by: null,
        admin_note: null,
        created_at: NOW_ISO,
        updated_at: null,
        class_session: {
            id: 'sess-06',
            session_date: weekDate(2),
            start_time: '08:00:00',
            end_time: '09:30:00',
            topic: 'Writing Task 1: Line Graphs',
            class_id: 'cls-ielts-65',
            class_name: 'IELTS 6.5 Intensive (IEL-65A)',
        },
        requesting_teacher_name: 'Nguyễn Minh Anh',
        target_substitute_name: 'David Thompson',
    },
    {
        id: 'sub-02',
        class_session_id: 'sess-09',
        requesting_teacher_id: 't-thu-ha',
        target_substitute_id: 't-sarah',
        reason: 'Có việc gia đình đột xuất',
        status: 'APPROVED',
        admin_approval_required: true,
        resolved_at: NOW_ISO,
        resolved_by: 'admin-01',
        admin_note: 'Đã xác nhận với lớp và giáo viên dạy thay.',
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
        class_session: {
            id: 'sess-09',
            session_date: weekDate(3),
            start_time: '18:00:00',
            end_time: '19:30:00',
            topic: 'Reading Part 5 Grammar Drills',
            class_id: 'cls-toeic-75',
            class_name: 'TOEIC 750 Target (TOE-75B)',
        },
        requesting_teacher_name: 'Trần Thu Hà',
        target_substitute_name: 'Sarah Jenkins',
    },
]

function buildProposals(withConflict: boolean): GASessionProposal[] {
    return SESSION_SEEDS.map((seed, index) => {
        const conflict = withConflict && index === 3
        return {
            id: `prop-${String(index + 1).padStart(2, '0')}`,
            class_id: seed.classId,
            class_name: seed.className,
            teacher_id: seed.teacherId,
            teacher_name: seed.teacherName,
            room_id: seed.roomId,
            room_name: seed.roomName,
            session_date: weekDate(seed.dayOffset),
            time_slots: [...seed.slots],
            start_time: seed.start,
            end_time: seed.end,
            lesson_topic: seed.topic,
            is_conflict: conflict,
            conflict_details: conflict
                ? {
                      rule: 'SOFT_CAP',
                      message:
                          'Phòng Lab-201 sát ngưỡng sức chứa tối ưu (14/16 học viên).',
                  }
                : null,
        }
    })
}

export const MOCK_RUN_CPSAT: GARunDetailResponse = {
    run_id: 'run-cpsat-001',
    status: 'completed',
    review_status: 'pending_review',
    algorithm_type: 'CP_SAT',
    runtime: 2.84,
    runtime_ga: null,
    runtime_cpsat: 2.84,
    time_to_first_feasible: 0.42,
    solver_status: 'OPTIMAL',
    optimality_gap: 0,
    cpsat_call_count: 1,
    best_fitness: 0.942,
    hard_violations: 0,
    soft_score: 14.5,
    total_sessions: 12,
    conflict_count: 0,
    generations_run: null,
    start_date: weekDate(0),
    end_date: weekDate(6),
    started_at: NOW_ISO,
    completed_at: NOW_ISO,
    created_at: NOW_ISO,
    penalty_breakdown: {
        p_consec: 0,
        p_gap: 2.0,
        p_spread: 1.5,
        p_compact: 3.0,
        p_pref: 1.0,
        p_cap: 4.0,
        p_stab: 1.5,
        p_load: 1.5,
        z_core: 11.5,
        z_total: 14.5,
    },
    room_metrics: {
        a_room: 7560,
        u_room: 0.784,
        f_room: 0.062,
    },
    convergence_trace: [
        { t: 0.42, z: 38.5, hard: 0, source: 'CP_SAT' },
        { t: 0.78, z: 29.0, hard: 0, source: 'CP_SAT' },
        { t: 1.15, z: 22.5, hard: 0, source: 'CP_SAT' },
        { t: 1.54, z: 18.0, hard: 0, source: 'CP_SAT' },
        { t: 1.98, z: 16.0, hard: 0, source: 'CP_SAT' },
        { t: 2.35, z: 14.5, hard: 0, source: 'CP_SAT' },
        { t: 2.84, z: 14.5, hard: 0, source: 'CP_SAT' },
    ],
    solver_telemetry: {
        ga_stop_reason: null,
        hint_used: false,
        unused_time_s: 27.16,
        rho_free_mean: 0.68,
        rho_free_min: 0.52,
        rho_free_max: 0.84,
        model_build_s: 0.19,
        n_bool_vars: 432,
        n_intervals: 12,
        z_ga_init: null,
        z_cpsat: 14.5,
        ortools_version: '9.11.4210',
        num_search_workers: 4,
    },
    sessions: buildProposals(false),
    conflicts: [],
    statistics: {
        success_rate: 100,
        room_utilization: 78.4,
    },
    config: {
        algorithm_type: 'CP_SAT',
        scheduling_mode: 'fixed_slot',
        time_limit_seconds: 30,
        solver_seed: 42,
        num_search_workers: 4,
    },
}

export const MOCK_RUN_HYBRID: GARunDetailResponse = {
    run_id: 'run-hybrid-002',
    status: 'completed',
    review_status: 'pending_review',
    algorithm_type: 'HYBRID_SEL',
    runtime: 7.62,
    runtime_ga: 3.15,
    runtime_cpsat: 4.47,
    time_to_first_feasible: 1.18,
    solver_status: 'FEASIBLE',
    optimality_gap: 0.034,
    cpsat_call_count: 3,
    best_fitness: 0.896,
    hard_violations: 0,
    soft_score: 21.0,
    total_sessions: 12,
    conflict_count: 1,
    generations_run: 140,
    start_date: weekDate(0),
    end_date: weekDate(6),
    started_at: NOW_ISO,
    completed_at: NOW_ISO,
    created_at: NOW_ISO,
    penalty_breakdown: {
        p_consec: 2.5,
        p_gap: 3.0,
        p_spread: 2.5,
        p_compact: 3.5,
        p_pref: 2.0,
        p_cap: 3.5,
        p_stab: 2.0,
        p_load: 2.0,
        z_core: 17.0,
        z_total: 21.0,
    },
    room_metrics: {
        a_room: 7560,
        u_room: 0.712,
        f_room: 0.118,
    },
    convergence_trace: [
        { t: 0.5, z: 62.0, hard: 2, source: 'GA' },
        { t: 1.18, z: 48.0, hard: 0, source: 'GA' },
        { t: 1.9, z: 39.5, hard: 0, source: 'GA' },
        { t: 2.6, z: 35.0, hard: 0, source: 'GA' },
        { t: 3.15, z: 33.5, hard: 0, source: 'GA' },
        { t: 4.2, z: 27.0, hard: 0, source: 'CP_SAT_LNS_1' },
        { t: 5.5, z: 24.5, hard: 0, source: 'CP_SAT_LNS_2' },
        { t: 6.8, z: 22.0, hard: 0, source: 'CP_SAT_LNS_3' },
        { t: 7.62, z: 21.0, hard: 0, source: 'CP_SAT_LNS_3' },
    ],
    solver_telemetry: {
        ga_stop_reason: 'stagnation_limit',
        hint_used: true,
        unused_time_s: 22.38,
        rho_free_mean: 0.61,
        rho_free_min: 0.48,
        rho_free_max: 0.79,
        model_build_s: 0.24,
        n_bool_vars: 432,
        n_intervals: 12,
        z_ga_init: 33.5,
        z_cpsat: 21.0,
        ortools_version: '9.11.4210',
        num_search_workers: 4,
    },
    sessions: buildProposals(true),
    conflicts: [
        {
            conflict_type: 'soft_capacity_warning',
            entity_id: 'r-lab201',
            entity_name: 'Lab-201 - Tầng 2',
            session_date: weekDate(1),
            time_slots: [3, 4],
            reason: 'Lớp TOEIC 750 dùng phòng máy sát ngưỡng sức chứa (14/16).',
        },
    ],
    statistics: {
        success_rate: 91.7,
        room_utilization: 71.2,
    },
    config: {
        algorithm_type: 'HYBRID_SEL',
        scheduling_mode: 'fixed_slot',
        time_limit_seconds: 30,
        solver_seed: 42,
        num_search_workers: 4,
    },
}

export const MOCK_RUN_HISTORY: GAPaginationResponse<GARunResponse> = {
    data: [
        { ...MOCK_RUN_HYBRID },
        { ...MOCK_RUN_CPSAT },
        {
            ...MOCK_RUN_CPSAT,
            run_id: 'run-hybrid-seq-003',
            algorithm_type: 'HYBRID_SEQ',
            runtime: 5.12,
            runtime_ga: 2.04,
            runtime_cpsat: 3.08,
            solver_status: 'OPTIMAL',
            review_status: 'applied',
            status: 'applied',
            soft_score: 16.0,
            penalty_breakdown: {
                ...MOCK_RUN_CPSAT.penalty_breakdown,
                z_core: 13.0,
                z_total: 16.0,
            },
            room_metrics: { a_room: 7560, u_room: 0.758, f_room: 0.081 },
            created_at: new Date(Date.now() - 86_400_000).toISOString(),
        },
        {
            ...MOCK_RUN_HYBRID,
            run_id: 'run-ga-004',
            algorithm_type: 'GA',
            runtime: 4.3,
            runtime_ga: 4.3,
            runtime_cpsat: null,
            solver_status: 'FEASIBLE',
            hard_violations: 0,
            soft_score: 28.5,
            penalty_breakdown: {
                ...MOCK_RUN_HYBRID.penalty_breakdown,
                z_core: 24.5,
                z_total: 28.5,
            },
            room_metrics: { a_room: 7560, u_room: 0.665, f_room: 0.145 },
            created_at: new Date(Date.now() - 172_800_000).toISOString(),
        },
    ],
    meta: { page: 1, limit: 20, total: 4, total_pages: 1 },
}

export const MOCK_PREFLIGHT_VALID: SchedulePreflightResponse = {
    valid: true,
    hc9_errors: [],
    weak_quota_class_ids: [],
    class_count: 4,
    room_count: 3,
    teacher_count: 4,
    total_sessions: 12,
    model_size: {
        n_bool_vars: 432,
        n_intervals: 12,
        est_memory_mb: 18.4,
    },
    warnings: ['Phòng Lab-201 có 1 khung giờ bảo trì chiều Thứ 4.'],
}

export const MOCK_PREFLIGHT_BLOCKED: SchedulePreflightResponse = {
    valid: false,
    hc9_errors: [
        'Lớp IELTS 6.5 Intensive (IEL-65A): cửa sổ ngày học khả dụng (3 ngày) nhỏ hơn định mức yêu cầu (4 buổi/tuần).',
    ],
    weak_quota_class_ids: ['cls-ielts-65'],
    class_count: 4,
    room_count: 3,
    teacher_count: 4,
    total_sessions: 13,
    model_size: {
        n_bool_vars: 468,
        n_intervals: 13,
        est_memory_mb: 20.1,
    },
    warnings: [
        'Cần nới rộng cửa sổ ngày hoặc gỡ bớt lịch bận của lớp trước khi chạy CP-SAT.',
    ],
}

export interface MockFetchOptions {
    preflightBlocked?: boolean
    staleOnApply?: boolean
    emptyRuns?: boolean
}

const SLOT_START: Record<number, string> = {
    1: '08:00:00',
    2: '09:45:00',
    3: '13:00:00',
    4: '14:45:00',
    5: '18:00:00',
    6: '19:45:00',
}

const SLOT_END: Record<number, string> = {
    1: '09:30:00',
    2: '11:15:00',
    3: '14:30:00',
    4: '16:15:00',
    5: '19:30:00',
    6: '21:15:00',
}

function jsonResponse(payload: unknown, status = 200): Response {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

const BASE_FETCH: typeof window.fetch | null =
    typeof window !== 'undefined' ? window.fetch.bind(window) : null

function cloneRun(run: GARunDetailResponse): GARunDetailResponse {
    return {
        ...run,
        sessions: run.sessions.map((s) => ({
            ...s,
            time_slots: [...s.time_slots],
        })),
        conflicts: run.conflicts.map((c) => ({
            ...c,
            time_slots: [...c.time_slots],
        })),
        penalty_breakdown: run.penalty_breakdown
            ? { ...run.penalty_breakdown }
            : null,
        room_metrics: run.room_metrics ? { ...run.room_metrics } : null,
        convergence_trace: run.convergence_trace
            ? run.convergence_trace.map((p) => ({ ...p }))
            : null,
        solver_telemetry: run.solver_telemetry
            ? { ...run.solver_telemetry }
            : null,
    }
}

function createMockFetchHandler(options: MockFetchOptions) {
    const runsStore = new Map<string, GARunDetailResponse>([
        [MOCK_RUN_HYBRID.run_id, cloneRun(MOCK_RUN_HYBRID)],
        [MOCK_RUN_CPSAT.run_id, cloneRun(MOCK_RUN_CPSAT)],
    ])
    let runCounter = 5
    const pollCounts = new Map<string, number>()
    let unavailStore = MOCK_TEACHER_UNAVAILABILITY.map((u) => ({ ...u }))
    let subStore = MOCK_SUBSTITUTIONS.map((s) => ({ ...s }))

    return async (
        input: RequestInfo | URL,
        init?: RequestInit
    ): Promise<Response> => {
        const rawUrl =
            typeof input === 'string'
                ? input
                : input instanceof URL
                  ? input.toString()
                  : input.url
        const method = (init?.method || 'GET').toUpperCase()
        let pathname = rawUrl
        let searchParams = new URLSearchParams()
        try {
            const parsedUrl = new URL(rawUrl, window.location.origin)
            pathname = parsedUrl.pathname
            searchParams = parsedUrl.searchParams
        } catch {
            pathname = rawUrl
        }

        if (!pathname.startsWith('/api/v1/')) {
            if (BASE_FETCH) {
                return BASE_FETCH(input, init)
            }
            return jsonResponse({ error: 'No base fetch available' }, 500)
        }

        const normPath =
            pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

        // Classes
        if (normPath === '/api/v1/classes' && method === 'GET') {
            return jsonResponse({
                success: true,
                data: MOCK_CLASSES,
                meta: {
                    page: 1,
                    limit: 100,
                    total: MOCK_CLASSES.length,
                    total_pages: 1,
                },
            })
        }

        // Users (Teachers)
        if (normPath === '/api/v1/users' && method === 'GET') {
            return jsonResponse({
                success: true,
                data: MOCK_TEACHERS,
                meta: {
                    page: 1,
                    limit: 100,
                    total: MOCK_TEACHERS.length,
                    total_pages: 1,
                },
            })
        }

        // Rooms
        if (normPath === '/api/v1/rooms' && method === 'GET') {
            return jsonResponse({
                success: true,
                data: MOCK_ROOMS,
                meta: {
                    page: 1,
                    limit: 100,
                    total: MOCK_ROOMS.length,
                    total_pages: 1,
                },
            })
        }

        // Weekly & Calendar schedule
        if (normPath === '/api/v1/schedule/weekly' && method === 'GET') {
            let weekly = MOCK_WEEKLY_SESSIONS
            const classId = searchParams.get('class_id')
            const userId = searchParams.get('user_id')
            if (classId) {
                const cls = MOCK_CLASSES.find((c) => c.id === classId)
                if (cls)
                    weekly = weekly.filter((w) => w.class_name === cls.name)
            }
            if (userId) {
                const tch = MOCK_TEACHERS.find((t) => t.id === userId)
                if (tch) {
                    const name = `${tch.first_name} ${tch.last_name}`.trim()
                    weekly = weekly.filter((w) => w.teacher_name === name)
                }
            }
            return jsonResponse({
                success: true,
                data: { schedule: weekly },
            })
        }

        if (normPath === '/api/v1/schedule/calendar' && method === 'GET') {
            let items = MOCK_CALENDAR_SESSIONS
            const classId = searchParams.get('class_id')
            const teacherId = searchParams.get('teacher_id')
            const roomId = searchParams.get('room_id')
            if (classId) items = items.filter((s) => s.class_id === classId)
            if (teacherId)
                items = items.filter((s) => s.teacher_id === teacherId)
            if (roomId) items = items.filter((s) => s.room_id === roomId)
            return jsonResponse({
                success: true,
                data: {
                    sessions: items,
                    total: items.length,
                },
            })
        }

        // Substitutions
        if (normPath === '/api/v1/substitutions' && method === 'GET') {
            return jsonResponse({ success: true, data: subStore })
        }

        const subApproveMatch = normPath.match(
            /^\/api\/v1\/substitutions\/([^/]+)\/(approve|reject)$/
        )
        if (subApproveMatch && method === 'POST') {
            const [, subId, action] = subApproveMatch
            const nextStatus = action === 'approve' ? 'APPROVED' : 'REJECTED'
            subStore = subStore.map((item) =>
                item.id === subId
                    ? { ...item, status: nextStatus, resolved_at: NOW_ISO }
                    : item
            )
            return jsonResponse({
                success: true,
                data: subStore.find((item) => item.id === subId) ?? null,
            })
        }

        // Teacher unavailability
        if (
            normPath === '/api/v1/schedule/ga/teacher-unavailability' &&
            method === 'GET'
        ) {
            const teacherFilter = searchParams.get('teacher_id')
            const filtered = teacherFilter
                ? unavailStore.filter((u) => u.teacher_id === teacherFilter)
                : unavailStore
            return jsonResponse({
                success: true,
                data: filtered,
                meta: {
                    page: 1,
                    limit: 50,
                    total: filtered.length,
                    total_pages: 1,
                },
            })
        }

        if (
            normPath === '/api/v1/schedule/ga/teacher-unavailability' &&
            method === 'POST'
        ) {
            const body = JSON.parse(
                String(init?.body || '{}')
            ) as TeacherUnavailabilityCreate
            const created: TeacherUnavailabilityResponse = {
                id: `unavail-${Date.now()}`,
                teacher_id: body.teacher_id,
                unavailable_date: body.unavailable_date ?? null,
                time_slots: body.time_slots ?? null,
                reason: body.reason ?? null,
                is_recurring: Boolean(body.is_recurring),
                day_of_week: body.day_of_week ?? null,
                created_at: new Date().toISOString(),
            }
            unavailStore = [created, ...unavailStore]
            return jsonResponse({ success: true, data: created }, 201)
        }

        const delUnavailMatch = normPath.match(
            /^\/api\/v1\/schedule\/ga\/teacher-unavailability\/([^/]+)$/
        )
        if (delUnavailMatch && method === 'DELETE') {
            const targetId = delUnavailMatch[1]
            unavailStore = unavailStore.filter((item) => item.id !== targetId)
            return jsonResponse({
                success: true,
                data: { success: true, message: 'Đã xóa lịch bận giáo viên.' },
            })
        }

        // AI Analyze constraints
        if (
            normPath === '/api/v1/schedule/ga/analyze-constraints' &&
            method === 'POST'
        ) {
            const aiResp: AIAnalyzeResponse = {
                scheduling_mode: 'fixed_slot',
                w_stab: 2.5,
                w_load: 2.0,
                class_preferences: [
                    {
                        class_id: 'cls-ielts-65',
                        preferred_time_period: 'morning',
                    },
                    {
                        class_id: 'cls-gen-b1',
                        preferred_time_period: 'evening',
                    },
                ],
                class_unavailabilities: [
                    {
                        class_id: 'cls-toeic-75',
                        day: 'wednesday',
                        slots: [3, 4],
                    },
                ],
                ai_explanation:
                    'Đã nhận diện yêu cầu ưu tiên buổi sáng cho lớp IELTS 6.5, buổi tối cho General English B1, và tránh chiều Thứ 4 cho TOEIC 750 do bảo trì phòng Lab-201. Trọng số cân bằng tải (w_load) và ổn định lịch (w_stab) được tăng nhẹ.',
                warnings: [
                    'Vui lòng kiểm tra lại khung giờ bảo trì phòng Lab-201 trước khi khởi chạy bộ giải.',
                ],
            }
            return jsonResponse({ success: true, data: aiResp })
        }

        // Pre-flight check
        if (
            normPath === '/api/v1/schedule/runs/preflight' &&
            method === 'POST'
        ) {
            return jsonResponse({
                success: true,
                data: options.preflightBlocked
                    ? MOCK_PREFLIGHT_BLOCKED
                    : MOCK_PREFLIGHT_VALID,
            })
        }

        // Schedule runs list (reflects newly queued runs live!)
        if (normPath === '/api/v1/schedule/runs' && method === 'GET') {
            for (const r of runsStore.values()) {
                if (r.status === 'running') {
                    const count = (pollCounts.get(r.run_id) ?? 0) + 1
                    pollCounts.set(r.run_id, count)
                    if (count >= 2) {
                        r.status = 'completed'
                    }
                }
            }
            const baseHistory = options.emptyRuns ? [] : MOCK_RUN_HISTORY.data
            const extra = Array.from(runsStore.values()).filter(
                (r) => !MOCK_RUN_HISTORY.data.some((h) => h.run_id === r.run_id)
            )
            const merged = [...extra.reverse(), ...baseHistory]
            return jsonResponse({
                success: true,
                data: merged,
                meta: {
                    page: 1,
                    limit: 20,
                    total: merged.length,
                    total_pages: 1,
                },
            })
        }

        // Create schedule run
        if (normPath === '/api/v1/schedule/runs' && method === 'POST') {
            const payload = JSON.parse(String(init?.body || '{}')) as {
                algorithm_type?: string
                start_date?: string
                end_date?: string
            }
            const newId = `run-queued-${String(runCounter++).padStart(3, '0')}`
            const newRun = cloneRun(MOCK_RUN_HYBRID)
            newRun.run_id = newId
            newRun.algorithm_type = payload.algorithm_type || 'HYBRID_SEL'
            newRun.start_date = payload.start_date || newRun.start_date
            newRun.end_date = payload.end_date || newRun.end_date
            newRun.status = 'running'
            newRun.review_status = 'pending_review'
            newRun.created_at = new Date().toISOString()
            runsStore.set(newId, newRun)
            pollCounts.set(newId, 0)
            return jsonResponse({ success: true, data: newRun }, 202)
        }

        // Patch proposal
        const patchMatch = normPath.match(
            /^\/api\/v1\/schedule\/runs\/([^/]+)\/proposals\/([^/]+)$/
        )
        if (patchMatch && method === 'PATCH') {
            const [, runId, proposalId] = patchMatch
            const run = runsStore.get(runId)
            const body = JSON.parse(
                String(init?.body || '{}')
            ) as ProposalPatchRequest
            if (!run) {
                return jsonResponse({ detail: 'Không tìm thấy run.' }, 404)
            }
            const target = run.sessions.find((s) => s.id === proposalId)
            if (!target) {
                return jsonResponse(
                    { detail: 'Không tìm thấy buổi học đề xuất.' },
                    404
                )
            }
            if (body.session_date) target.session_date = body.session_date
            if (body.time_slots && body.time_slots.length > 0) {
                const sorted = [...body.time_slots].sort((a, b) => a - b)
                target.time_slots = sorted
                target.start_time = SLOT_START[sorted[0]] ?? target.start_time
                target.end_time =
                    SLOT_END[sorted[sorted.length - 1]] ?? target.end_time
            }
            if (body.room_id) {
                const room = MOCK_ROOMS.find((r) => r.id === body.room_id)
                target.room_id = body.room_id
                target.room_name = room?.name ?? target.room_name
            }
            if (body.teacher_id) {
                const teacher = MOCK_TEACHERS.find(
                    (t) => t.id === body.teacher_id
                )
                target.teacher_id = body.teacher_id
                target.teacher_name = teacher
                    ? `${teacher.last_name} ${teacher.first_name}`.trim()
                    : target.teacher_name
            }
            target.is_conflict = false
            target.conflict_details = null

            const patchResp: ProposalPatchResponse = {
                proposal: { ...target, time_slots: [...target.time_slots] },
                hard_violations: 0,
                soft_score: run.soft_score,
                penalty_breakdown: run.penalty_breakdown ?? null,
                room_metrics: run.room_metrics ?? null,
                conflict_count: run.sessions.filter((s) => s.is_conflict)
                    .length,
            }
            return jsonResponse({ success: true, data: patchResp })
        }

        // Apply run
        const applyMatch = normPath.match(
            /^\/api\/v1\/schedule\/runs\/([^/]+)\/apply$/
        )
        if (applyMatch && method === 'POST') {
            const runId = applyMatch[1]
            if (options.staleOnApply) {
                return jsonResponse(
                    {
                        detail: {
                            code: 'STALE_INPUT',
                            message:
                                'Dữ liệu lớp học, phòng học hoặc lịch bận giáo viên đã thay đổi kể từ lúc chạy bộ giải. Vui lòng rà soát lại trước khi áp dụng.',
                            diff: {
                                changed_classes: [
                                    'IELTS 6.5 Intensive (IEL-65A)',
                                ],
                                changed_rooms: ['Lab-201 - Tầng 2'],
                                teacher_unavailability_changed: true,
                            },
                        },
                    },
                    409
                )
            }
            const run = runsStore.get(runId)
            if (run) {
                run.status = 'applied'
                run.review_status = 'applied'
            }
            return jsonResponse({
                success: true,
                data: {
                    success: true,
                    created_count: 12,
                    skipped_count: 0,
                    message: 'Đã áp dụng 12 buổi học vào lịch chính thức.',
                    applied_run_id: runId,
                },
            })
        }

        // Run detail
        const detailMatch = normPath.match(
            /^\/api\/v1\/schedule\/runs\/([^/]+)$/
        )
        if (detailMatch && method === 'GET') {
            const runId = detailMatch[1]
            const run =
                runsStore.get(runId) ?? runsStore.get(MOCK_RUN_CPSAT.run_id)
            if (run && run.status === 'running') {
                const count = (pollCounts.get(runId) ?? 0) + 1
                pollCounts.set(runId, count)
                if (count >= 1) {
                    run.status = 'completed'
                }
            }
            return jsonResponse({
                success: true,
                data: run ? cloneRun(run) : cloneRun(MOCK_RUN_CPSAT),
            })
        }

        return jsonResponse({ success: true, data: null })
    }
}

interface MockFetchBoundaryProps {
    options: MockFetchOptions
    children: ReactNode
}

function MockFetchBoundary({ options, children }: MockFetchBoundaryProps) {
    const handlerRef = useRef<typeof window.fetch | null>(null)
    if (!handlerRef.current) {
        handlerRef.current = createMockFetchHandler(options)
    }

    // Patch synchronously before children mount & run useQuery effects
    if (typeof window !== 'undefined' && window.fetch !== handlerRef.current) {
        window.fetch = handlerRef.current
    }

    useEffect(() => {
        const currentHandler = handlerRef.current
        if (typeof window !== 'undefined' && currentHandler) {
            window.fetch = currentHandler
        }
        return () => {
            if (typeof window !== 'undefined' && BASE_FETCH) {
                window.fetch = BASE_FETCH
            }
        }
    }, [])

    return createElement(Fragment, null, children)
}

export function createMockFetchDecorator(
    options: MockFetchOptions = {}
): Decorator {
    return (Story) =>
        createElement(MockFetchBoundary, {
            options,
            children: createElement(Story),
        })
}
