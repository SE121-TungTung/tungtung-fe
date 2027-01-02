import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Pagination, { getPaginationTokens } from './Pagination'

describe('getPaginationTokens', () => {
    it('returns all pages when totalPages <= 7', () => {
        expect(getPaginationTokens(0, 5)).toEqual([0, 1, 2, 3, 4])
        expect(getPaginationTokens(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6])
    })

    it('returns fixed 7-slot windows for 98 pages', () => {
        expect(getPaginationTokens(0, 98)).toEqual([
            0,
            1,
            2,
            3,
            4,
            'ellipsis',
            97,
        ])
        expect(getPaginationTokens(49, 98)).toEqual([
            0,
            'ellipsis',
            48,
            49,
            50,
            'ellipsis',
            97,
        ])
        expect(getPaginationTokens(97, 98)).toEqual([
            0,
            'ellipsis',
            93,
            94,
            95,
            96,
            97,
        ])
    })
})

describe('Pagination component', () => {
    it('renders nothing when totalPages <= 1', () => {
        const { container } = render(
            <Pagination currentPage={0} totalPages={1} onPageChange={vi.fn()} />
        )
        expect(container.firstChild).toBeNull()
    })

    it('renders clickable page numbers without ellipsis or quick jumper for 5 pages', () => {
        const onPageChange = vi.fn()
        render(
            <Pagination
                currentPage={0}
                totalPages={5}
                onPageChange={onPageChange}
            />
        )

        expect(screen.queryByText('…')).not.toBeInTheDocument()
        expect(
            screen.queryByLabelText('Nhập số trang muốn chuyển tới')
        ).not.toBeInTheDocument()

        const page4Btn = screen.getByRole('button', { name: 'Trang 4' })
        fireEvent.click(page4Btn)
        expect(onPageChange).toHaveBeenCalledWith(3)
    })

    it('jumps to last page and handles quick-jumper clamping for 98 pages', () => {
        const onPageChange = vi.fn()
        render(
            <Pagination
                currentPage={0}
                totalPages={98}
                onPageChange={onPageChange}
            />
        )

        fireEvent.click(screen.getByRole('button', { name: 'Trang 98' }))
        expect(onPageChange).toHaveBeenCalledWith(97)

        const input = screen.getByLabelText('Nhập số trang muốn chuyển tới')
        const submitBtn = screen.getByRole('button', { name: 'Đi' })

        fireEvent.change(input, { target: { value: '54' } })
        fireEvent.click(submitBtn)
        expect(onPageChange).toHaveBeenLastCalledWith(53)

        fireEvent.change(input, { target: { value: '999' } })
        fireEvent.click(submitBtn)
        expect(onPageChange).toHaveBeenLastCalledWith(97)

        fireEvent.change(input, { target: { value: '0' } })
        fireEvent.click(submitBtn)
        expect(onPageChange).toHaveBeenLastCalledWith(0)
    })
})
