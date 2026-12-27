import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KpiBreakdownCard } from './KpiBreakdownCard'
import type { KPIRecordDetail } from '@/types/kpi.types'

const sampleRecord: KPIRecordDetail = {
    id: 'rec-1',
    staff_id: 't-1',
    staff_name: 'Nguyen Van A',
    staff_contract: 'FULL_TIME',
    period: {
        id: 'p-1',
        name: 'Kỳ 12/2026',
        period_type: 'MONTHLY',
        start_date: '2026-12-01',
        end_date: '2026-12-31',
        is_active: true,
    },
    template: {
        id: 'tpl-1',
        name: 'KPI GV',
        contract_type: 'FULL_TIME',
        max_bonus_amount: 10000000,
        bonus_type: 'FIXED_PER_PERIOD',
        version: 2,
        is_active: true,
    },
    total_score: 0.85,
    bonus_amount: 8500000,
    teaching_hours: 18,
    approval_status: 'DRAFT',
    metrics: [
        {
            id: 'm-auto',
            metric_code: 'C2',
            metric_name: 'Chuyên cần trung bình lớp',
            is_group_header: false,
            unit: '%',
            target_min: 0.75,
            target_max: 0.95,
            weight: 0.5,
            auto_source: 'ATTENDANCE_RATE',
            actual_value: 0.9,
            converted_score: 0.375,
            data_source: 'AUTO_SYNC',
            evidence: { detail: 'Chuyên cần: 90/100 lượt (90.0%)' },
        },
        {
            id: 'm-manual',
            metric_code: 'B2',
            metric_name: 'Tác phong sư phạm',
            is_group_header: false,
            unit: '%',
            target_min: 0.5,
            target_max: 1.0,
            weight: 0.5,
            auto_source: null,
            actual_value: 0.95,
            converted_score: 0.45,
            data_source: 'MANUAL',
        },
    ],
}

describe('KpiBreakdownCard', () => {
    it('shows source badges and evidence detail', () => {
        render(<KpiBreakdownCard data={sampleRecord} readOnly={true} />)
        expect(screen.getByText('Tự động')).toBeInTheDocument()
        expect(screen.getByText('Nhập tay')).toBeInTheDocument()
        expect(
            screen.getByText('Chuyên cần: 90/100 lượt (90.0%)')
        ).toBeInTheDocument()
    })

    it('requires override reason when admin overrides an auto-metric', async () => {
        const onSave = vi.fn()
        render(
            <KpiBreakdownCard
                data={sampleRecord}
                readOnly={false}
                onSaveMetrics={onSave}
            />
        )

        // Manual metric input is immediately editable; auto metric shows "Ghi đè" button
        expect(screen.getByLabelText('Giá trị B2')).toBeInTheDocument()
        await userEvent.click(screen.getByRole('button', { name: 'Ghi đè' }))

        const valInput = screen.getByLabelText('Giá trị C2')
        await userEvent.clear(valInput)
        await userEvent.type(valInput, '0.95')

        const saveBtn = screen.getByRole('button', {
            name: 'Lưu lại các thay đổi',
        })
        expect(saveBtn).toBeDisabled()

        await userEvent.type(
            screen.getByLabelText('Lý do ghi đè C2'),
            'Bù lỗi hệ thống'
        )
        expect(saveBtn).not.toBeDisabled()
        await userEvent.click(saveBtn)

        expect(onSave).toHaveBeenCalledWith([
            {
                metric_code: 'C2',
                actual_value: 0.95,
                override_reason: 'Bù lỗi hệ thống',
            },
        ])
    })
})
