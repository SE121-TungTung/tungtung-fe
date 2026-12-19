import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { OpenClassesSection } from './OpenClassesSection'
import type { PublicClass } from '@/lib/public'

const sampleClasses: PublicClass[] = [
    {
        id: 'cls-1',
        name: 'IELTS-F01',
        course_id: 'c-1',
        course_name: 'IELTS Foundation',
        course_level: 'elementary',
        start_date: '2026-06-01',
        end_date: '2026-08-30',
        sessions_per_week: 3,
        is_online: true,
        fee_amount: 4500000,
        max_students: 20,
        current_students: 18,
        available_spots: 2,
    },
    {
        id: 'cls-2',
        name: 'IELTS-B02',
        course_id: 'c-2',
        course_name: 'IELTS Breakthrough',
        course_level: 'intermediate',
        start_date: '2026-06-15',
        end_date: '2026-09-15',
        sessions_per_week: 2,
        is_online: false,
        fee_amount: 6200000,
        max_students: 15,
        current_students: 15,
        available_spots: 0,
    },
]

const formatLevel = (level: string) => {
    const map: Record<string, string> = {
        elementary: 'Sơ cấp (3.5 - 4.5)',
        intermediate: 'Trung cấp (5.0 - 6.5)',
    }
    return map[level] || level
}

describe('OpenClassesSection', () => {
    it('renders open classes with VND tuition, seat badges, and triggers onSelectClass', () => {
        const onSelectClass = vi.fn()
        render(
            <OpenClassesSection
                classes={sampleClasses}
                formatLevel={formatLevel}
                onSelectClass={onSelectClass}
            />
        )

        expect(screen.getByText('Lớp đang mở tuyển sinh')).toBeInTheDocument()
        expect(screen.getByText('IELTS-F01')).toBeInTheDocument()
        expect(screen.getByText('IELTS Foundation')).toBeInTheDocument()
        expect(screen.getByText('3 buổi / tuần')).toBeInTheDocument()
        expect(screen.getByText('Còn 2/20 chỗ')).toBeInTheDocument()
        expect(screen.getByText('Sắp hết chỗ')).toBeInTheDocument()
        expect(screen.getByText(/4\.500\.000/)).toBeInTheDocument()

        expect(screen.getByText('IELTS-B02')).toBeInTheDocument()
        expect(screen.getByText('Đã đủ sĩ số')).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Đăng ký danh sách chờ' })
        ).toBeInTheDocument()

        const selectBtn = screen.getByRole('button', {
            name: 'Đăng ký tư vấn lớp này',
        })
        fireEvent.click(selectBtn)
        expect(onSelectClass).toHaveBeenCalledWith(sampleClasses[0])
    })

    it('filters by Online/Offline mode and course level', () => {
        render(
            <OpenClassesSection
                classes={sampleClasses}
                formatLevel={formatLevel}
                onSelectClass={vi.fn()}
            />
        )

        fireEvent.click(screen.getByRole('button', { name: 'Online' }))
        expect(screen.getByText('IELTS-F01')).toBeInTheDocument()
        expect(screen.queryByText('IELTS-B02')).not.toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Offline' }))
        expect(screen.queryByText('IELTS-F01')).not.toBeInTheDocument()
        expect(screen.getByText('IELTS-B02')).toBeInTheDocument()

        const levelSelect = screen.getByLabelText('Lọc theo trình độ')
        fireEvent.change(levelSelect, { target: { value: 'elementary' } })
        expect(
            screen.getByText(
                'Không tìm thấy lớp học phù hợp với bộ lọc hiện tại.'
            )
        ).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
        expect(screen.getByText('IELTS-F01')).toBeInTheDocument()
        expect(screen.getByText('IELTS-B02')).toBeInTheDocument()
    })

    it('renders empty state when there are no open classes', () => {
        render(
            <OpenClassesSection
                classes={[]}
                isLoading={false}
                formatLevel={formatLevel}
                onSelectClass={vi.fn()}
            />
        )

        expect(
            screen.getByText(
                'Hiện chưa có lớp mở tuyển sinh mới. Vui lòng để lại thông tin tư vấn để được thông báo sớm nhất.'
            )
        ).toBeInTheDocument()
    })
})
