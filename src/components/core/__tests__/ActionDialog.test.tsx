import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ActionDialog } from '../ActionDialog'

describe('ActionDialog', () => {
    it('renders confirm alertdialog and calls onConfirm on button click', () => {
        const onConfirm = vi.fn()
        const onCancel = vi.fn()

        render(
            <ActionDialog
                open={true}
                type="confirm"
                title="Xác nhận xóa"
                message="Bạn có chắc chắn muốn tiếp tục?"
                onConfirm={onConfirm}
                onCancel={onCancel}
            />
        )

        const dialog = screen.getByRole('alertdialog')
        expect(dialog).toBeInTheDocument()
        expect(screen.getByText('Xác nhận xóa')).toBeInTheDocument()
        expect(
            screen.getByText('Bạn có chắc chắn muốn tiếp tục?')
        ).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
        expect(onConfirm).toHaveBeenCalledTimes(1)
        expect(onCancel).not.toHaveBeenCalled()
    })

    it('calls onCancel when Escape key is pressed', () => {
        const onConfirm = vi.fn()
        const onCancel = vi.fn()

        render(
            <ActionDialog
                open={true}
                type="danger"
                title="Xóa đề thi"
                message="Hành động này không thể hoàn tác."
                confirmText="Xóa"
                cancelText="Hủy"
                onConfirm={onConfirm}
                onCancel={onCancel}
            />
        )

        fireEvent.keyDown(document, { key: 'Escape' })
        expect(onCancel).toHaveBeenCalledTimes(1)
        expect(onConfirm).not.toHaveBeenCalled()
    })

    it('hides cancel button for info type', () => {
        render(
            <ActionDialog
                open={true}
                type="info"
                title="Thông báo"
                message="Đã lưu thành công."
                confirmText="Đóng"
                showCancel={false}
                onConfirm={vi.fn()}
                onCancel={vi.fn()}
            />
        )

        expect(
            screen.queryByRole('button', { name: 'Hủy' })
        ).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Đóng' })).toBeInTheDocument()
    })
})
