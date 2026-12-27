import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SalaryBreakdownPanel } from './SalaryBreakdownPanel'
import type { Salary } from '@/types/kpi.types'

const baseSalary: Salary = {
    id: 'sal-1',
    teacher_id: 't-1',
    teacher_name: 'Nguyen Thi An',
    period: '2026-12',
    contract_type: 'FULL_TIME',
    lesson_count: 20,
    base_salary_calc: 10000000,
    kpi_bonus_calc: 2000000,
    fixed_allowance: 500000,
    total_adjustments: 400000,
    net_salary: 12900000,
    status: 'DRAFT',
    adjustments: [
        {
            id: 'adj-1',
            salary_id: 'sal-1',
            adjustment_type: 'ALLOWANCE',
            amount: 600000,
            reason: 'Dạy thế: 2 buổi',
            created_at: '2026-12-26T00:00:00Z',
        },
        {
            id: 'adj-2',
            salary_id: 'sal-1',
            adjustment_type: 'DEDUCTION',
            amount: 200000,
            reason: 'Khấu trừ trễ báo cáo',
            created_at: '2026-12-26T00:00:00Z',
        },
    ],
}

describe('SalaryBreakdownPanel', () => {
    it('renders itemized adjustments with allowance and deduction reasons', () => {
        render(
            <SalaryBreakdownPanel
                data={baseSalary}
                readOnly={false}
                onApprove={vi.fn()}
                onPay={vi.fn()}
            />
        )

        expect(screen.getByText('Chi tiết điều chỉnh (2)')).toBeInTheDocument()
        expect(screen.getByText('Dạy thế: 2 buổi')).toBeInTheDocument()
        expect(screen.getByText('Khấu trừ trễ báo cáo')).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Duyệt phiếu lương này' })
        ).toBeInTheDocument()
        expect(
            screen.queryByRole('button', { name: 'Thanh toán lương này' })
        ).not.toBeInTheDocument()
    })

    it('shows pay button only when APPROVED and not readOnly', () => {
        render(
            <SalaryBreakdownPanel
                data={{ ...baseSalary, status: 'APPROVED' }}
                readOnly={false}
                onApprove={vi.fn()}
                onPay={vi.fn()}
            />
        )

        expect(
            screen.queryByRole('button', { name: 'Duyệt phiếu lương này' })
        ).not.toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Thanh toán lương này' })
        ).toBeInTheDocument()
    })

    it('shows teacher confirm and dispute buttons when canTeacherAction is true and APPROVED', () => {
        render(
            <SalaryBreakdownPanel
                data={{ ...baseSalary, status: 'APPROVED' }}
                readOnly={true}
                canTeacherAction={true}
            />
        )

        expect(
            screen.getByRole('button', { name: 'Xác nhận phiếu lương' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Khiếu nại phiếu lương' })
        ).toBeInTheDocument()
    })

    it('shows confirmed badge when teacher_confirmed_at is set', () => {
        render(
            <SalaryBreakdownPanel
                data={{
                    ...baseSalary,
                    status: 'PAID',
                    teacher_confirmed_at: '2026-12-27T08:00:00Z',
                }}
                readOnly={true}
                canTeacherAction={true}
            />
        )

        expect(screen.getByText(/Đã xác nhận phiếu lương/i)).toBeInTheDocument()
        expect(
            screen.queryByRole('button', { name: 'Xác nhận phiếu lương' })
        ).not.toBeInTheDocument()
    })
})
