import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
    AttemptStatus,
    DifficultyLevel,
    SkillArea,
    TestStatus,
    TestType,
    type StudentTestListItem,
    type TestListItem,
} from '@/types/test.types'
import ExamSectionHeader from '../ExamSectionHeader'
import ExamGrid from '../ExamGrid'
import ExamListCard from '@/pages/student/exam/ExamListCard'
import Pagination from '@/components/common/menu/Pagination'

function buildStudentExam(
    overrides: Partial<StudentTestListItem> = {}
): StudentTestListItem {
    return {
        id: 'exam-listening-1',
        title: 'IELTS Official Practice - Listening Vol 1',
        description: 'Full 4 parts Cambridge Listening test with transcript.',
        testType: TestType.FINAL,
        timeLimitMinutes: 40,
        totalQuestions: 40,
        totalPoints: 40,
        passingScore: 24,
        startTime: null,
        endTime: null,
        attemptsCount: 1,
        maxAttempts: 3,
        canAttempt: true,
        latestAttemptStatus: AttemptStatus.IN_PROGRESS,
        latestAttemptScore: 7.5,
        status: TestStatus.PUBLISHED,
        skill: SkillArea.LISTENING,
        difficulty: DifficultyLevel.MEDIUM,
        durationMinutes: 40,
        createdAt: '2026-11-01T00:00:00Z',
        ...overrides,
    }
}

function buildTeacherExam(overrides: Partial<TestListItem> = {}): TestListItem {
    return {
        id: 'exam-writing-1',
        title: 'IELTS Academic Writing Practice 02',
        description: 'Task 1 chart comparison and Task 2 opinion essay.',
        skill: SkillArea.WRITING,
        difficulty: DifficultyLevel.HARD,
        testType: TestType.ASSESSMENT,
        durationMinutes: 60,
        totalQuestions: 2,
        createdAt: '2026-11-02T00:00:00Z',
        status: TestStatus.PUBLISHED,
        pendingAttemptsCount: 4,
        totalAttemptsCount: 12,
        ...overrides,
    }
}

describe('ExamSectionHeader, ExamGrid, ExamCard & ExamListCard', () => {
    it('renders ExamSectionHeader without uppercase eyebrow tag, shows count pill, and triggers onBackClick', () => {
        const onBack = vi.fn()
        render(
            <ExamSectionHeader
                title="Bài thi kỹ năng: Listening"
                subtitle="Luyện nghe 4 Part chuẩn Cambridge"
                accent="listening"
                count={4}
                onBackClick={onBack}
            />
        )

        expect(
            screen.getByRole('heading', { name: 'Bài thi kỹ năng: Listening' })
        ).toBeInTheDocument()
        expect(screen.queryByText('IELTS LISTENING')).toBeNull()
        expect(screen.getByText('4 đề thi')).toBeInTheDocument()

        const backButton = screen.getByRole('button', {
            name: /Quay lại danh mục kỹ năng/i,
        })
        fireEvent.click(backButton)
        expect(onBack).toHaveBeenCalledTimes(1)
    })

    it('renders Pagination controls and invokes onPageChange', () => {
        const onPageChange = vi.fn()
        render(
            <Pagination
                currentPage={0}
                totalPages={3}
                onPageChange={onPageChange}
            />
        )

        expect(screen.getByText('Trang 1 / 3')).toBeInTheDocument()
        const prevBtn = screen.getByRole('button', { name: 'Previous Page' })
        const nextBtn = screen.getByRole('button', { name: 'Next Page' })
        expect(prevBtn).toBeDisabled()
        expect(nextBtn).toBeEnabled()

        fireEvent.click(nextBtn)
        expect(onPageChange).toHaveBeenCalledWith(1)
    })

    it('renders student ExamCard with metadata, triggers primary and history independently, and avoids nested interactive elements', () => {
        const onExamClick = vi.fn()
        const onHistoryClick = vi.fn()
        const exam = buildStudentExam()

        const { container } = render(
            <ExamGrid
                exams={[exam]}
                onExamClick={onExamClick}
                onHistoryClick={onHistoryClick}
                userRole="student"
            />
        )

        expect(
            screen.getByText('IELTS Official Practice - Listening Vol 1')
        ).toBeInTheDocument()
        expect(screen.getByText('40 phút')).toBeInTheDocument()
        expect(screen.getByText('40 câu hỏi')).toBeInTheDocument()
        expect(screen.getByText('1/3 lượt')).toBeInTheDocument()
        expect(screen.getByText('Đang làm dở')).toBeInTheDocument()
        expect(screen.getByText('7.5')).toBeInTheDocument()

        const historyBtn = screen.getByRole('button', {
            name: /Xem lịch sử làm bài/i,
        })
        fireEvent.click(historyBtn)
        expect(onHistoryClick).toHaveBeenCalledWith('exam-listening-1')
        expect(onExamClick).not.toHaveBeenCalled()

        const primaryBtn = screen.getByRole('button', {
            name: /Tiếp tục làm: IELTS Official Practice - Listening Vol 1/i,
        })
        fireEvent.click(primaryBtn)
        expect(onExamClick).toHaveBeenCalledWith('exam-listening-1')

        expect(container.querySelector('[role="button"]')).toBeNull()
        expect(
            /\p{Extended_Pictographic}/u.test(container.textContent ?? '')
        ).toBe(false)
    })

    it('renders empty search state with reset filter action in ExamGrid', () => {
        const onClearSearch = vi.fn()

        render(
            <ExamGrid
                exams={[]}
                onExamClick={vi.fn()}
                userRole="student"
                searchQuery="cambridge 99"
                onClearSearch={onClearSearch}
            />
        )

        expect(
            screen.getByText('Không tìm thấy đề thi phù hợp')
        ).toBeInTheDocument()
        fireEvent.click(
            screen.getByRole('button', { name: 'Xóa bộ lọc tìm kiếm' })
        )
        expect(onClearSearch).toHaveBeenCalledTimes(1)
    })

    it('renders ExamListCard without header or emojis and supports teacher actions', () => {
        const onExamClick = vi.fn()
        const onGradingClick = vi.fn()
        const teacherExam = buildTeacherExam()

        const { container } = render(
            <ExamListCard
                hideHeader
                title="Tất cả bài thi"
                exams={[teacherExam]}
                onExamClick={onExamClick}
                onGradingClick={onGradingClick}
                userRole="teacher"
            />
        )

        expect(
            screen.getByText('IELTS Academic Writing Practice 02')
        ).toBeInTheDocument()
        expect(screen.getByText('4 bài chờ chấm')).toBeInTheDocument()
        expect(
            /\p{Extended_Pictographic}/u.test(container.textContent ?? '')
        ).toBe(false)

        fireEvent.click(screen.getByRole('button', { name: /Chấm điểm/i }))
        expect(onGradingClick).toHaveBeenCalledWith('exam-writing-1')
        expect(onExamClick).not.toHaveBeenCalled()
    })
})
