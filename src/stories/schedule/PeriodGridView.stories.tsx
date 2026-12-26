import type { Meta, StoryObj } from '@storybook/react-vite'
import { addDays, format } from 'date-fns'
import PeriodGridView, {
    type PeriodGridSessionItem,
    type UnavailableOverlayRule,
} from '@/components/feature/schedule/views/PeriodGridView'
import { MOCK_WEEK_START } from './mockScheduleFetch'

function dayIso(offset: number): string {
    return format(addDays(MOCK_WEEK_START, offset), 'yyyy-MM-dd')
}

const BASE_SESSIONS: PeriodGridSessionItem[] = [
    // Monday Ca 1: 3 concurrent classes (packed as 3 non-overlapping lanes)
    {
        id: 'pg-1a',
        class_name: 'IELTS 6.5 Intensive (IEL-65A)',
        teacher_name: 'Nguyễn Minh Anh',
        room_name: 'A101 - Tầng 1',
        session_date: dayIso(0),
        start_time: '08:00:00',
        end_time: '09:30:00',
        time_slots: [1],
        status: 'scheduled',
    },
    {
        id: 'pg-1b',
        class_name: 'TOEIC 750 Target (TOE-75B)',
        teacher_name: 'Trần Thu Hà',
        room_name: 'Lab-201 - Tầng 2',
        session_date: dayIso(0),
        start_time: '08:00:00',
        end_time: '09:30:00',
        time_slots: [1],
        status: 'scheduled',
    },
    {
        id: 'pg-1c',
        class_name: 'Business English Pro (BIZ-01)',
        teacher_name: 'David Thompson',
        room_name: 'A102 - Tầng 1',
        session_date: dayIso(0),
        start_time: '08:00:00',
        end_time: '09:30:00',
        time_slots: [1],
        status: 'scheduled',
    },
    {
        id: 'pg-2',
        class_name: 'Business English Pro (BIZ-01)',
        teacher_name: 'David Thompson',
        room_name: 'A102 - Tầng 1',
        session_date: dayIso(0),
        start_time: '13:00:00',
        end_time: '14:30:00',
        time_slots: [3],
        status: 'scheduled',
    },
    {
        id: 'pg-3',
        class_name: 'General English B1 (GEN-B1)',
        teacher_name: 'Sarah Jenkins',
        room_name: 'A101 - Tầng 1',
        session_date: dayIso(0),
        start_time: '18:00:00',
        end_time: '19:30:00',
        time_slots: [5],
        status: 'scheduled',
    },
    {
        id: 'pg-4',
        class_name: 'TOEIC 750 Target (TOE-75B)',
        teacher_name: 'Trần Thu Hà',
        room_name: 'Lab-201 - Tầng 2',
        session_date: dayIso(1),
        start_time: '13:00:00',
        end_time: '16:15:00',
        time_slots: [3, 4],
        status: 'scheduled',
    },
    // Wednesday Ca 5: 2 concurrent classes
    {
        id: 'pg-5a',
        class_name: 'General English B1 (GEN-B1)',
        teacher_name: 'Sarah Jenkins',
        room_name: 'A101 - Tầng 1',
        session_date: dayIso(2),
        start_time: '18:00:00',
        end_time: '19:30:00',
        time_slots: [5],
        status: 'scheduled',
    },
    {
        id: 'pg-5b',
        class_name: 'TOEIC 750 Target (TOE-75B)',
        teacher_name: 'Trần Thu Hà',
        room_name: 'A102 - Tầng 1',
        session_date: dayIso(2),
        start_time: '18:00:00',
        end_time: '19:30:00',
        time_slots: [5],
        status: 'scheduled',
    },
    // Thursday Ca 2-3: ONE single card spanning Ca 2 and Ca 3
    {
        id: 'pg-cross',
        class_name: 'IELTS 6.5 Intensive (IEL-65A)',
        teacher_name: 'Nguyễn Minh Anh',
        room_name: 'Lab-201 - Tầng 2',
        session_date: dayIso(3),
        start_time: '09:45:00',
        end_time: '14:30:00',
        time_slots: [2, 3],
        status: 'scheduled',
    },
    {
        id: 'pg-7',
        class_name: 'TOEIC 750 Target (TOE-75B)',
        teacher_name: 'Trần Thu Hà',
        room_name: 'Lab-201 - Tầng 2',
        session_date: dayIso(4),
        start_time: '08:00:00',
        end_time: '11:15:00',
        time_slots: [1, 2],
        status: 'scheduled',
    },
]

const OVERFLOW_EXTRA_MON: PeriodGridSessionItem[] = [
    {
        id: 'pg-1d',
        class_name: 'General English A2 (GEN-A2)',
        teacher_name: 'Sarah Jenkins',
        room_name: 'A203 - Tầng 2',
        session_date: dayIso(0),
        start_time: '08:00:00',
        end_time: '09:30:00',
        time_slots: [1],
        status: 'scheduled',
    },
    {
        id: 'pg-1e',
        class_name: 'Kids Phonics Starter (KID-01)',
        teacher_name: 'Trần Thu Hà',
        room_name: 'A204 - Tầng 2',
        session_date: dayIso(0),
        start_time: '08:00:00',
        end_time: '09:30:00',
        time_slots: [1],
        status: 'scheduled',
    },
]

const UNAVAILABLE_RULES: UnavailableOverlayRule[] = [
    {
        dayOfWeek: 1,
        slots: [5, 6],
        label: 'Họp chuyên môn GV',
    },
    {
        dayOfWeek: 3,
        slots: [5, 6],
        label: 'David Thompson nghỉ tối T5',
    },
]

const meta = {
    title: 'Schedule Studio/PeriodGridView',
    component: PeriodGridView,
    decorators: [
        (Story) => (
            <div style={{ padding: 24, maxWidth: 1280, margin: '0 auto' }}>
                <Story />
            </div>
        ),
    ],
    args: {
        startDate: MOCK_WEEK_START,
        sessions: BASE_SESSIONS,
        perspective: 'class',
        unavailableOverlay: [],
    },
} satisfies Meta<typeof PeriodGridView>

export default meta
type Story = StoryObj<typeof meta>

export const LanesAndMultiSlot: Story = {
    args: {
        unavailableOverlay: UNAVAILABLE_RULES,
        sessions: BASE_SESSIONS.map((item) =>
            item.id === 'pg-4' ? { ...item, is_conflict: true } : item
        ),
    },
}

export const TeacherPerspective: Story = {
    args: {
        perspective: 'teacher',
        unavailableOverlay: UNAVAILABLE_RULES,
    },
}

export const RoomPerspective: Story = {
    args: {
        perspective: 'room',
    },
}

export const CollapsedOverflow: Story = {
    args: {
        maxLanes: 2,
        unavailableOverlay: UNAVAILABLE_RULES,
        sessions: [...BASE_SESSIONS, ...OVERFLOW_EXTRA_MON],
    },
}
