import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SectionDotNav } from './SectionDotNav'

const MOCK_SECTIONS = [
    { id: 'hero', label: 'Giới thiệu' },
    { id: 'features', label: 'Tại sao chọn TungTung' },
    { id: 'open-classes', label: 'Lớp đang mở tuyển sinh' },
]

describe('SectionDotNav', () => {
    it('renders dot buttons with accessible labels and reveals tooltip on hover', () => {
        render(<SectionDotNav sections={MOCK_SECTIONS} />)

        const featuresBtn = screen.getByRole('button', {
            name: 'Tại sao chọn TungTung',
        })
        expect(featuresBtn).toBeInTheDocument()

        const statusNodes = screen.getAllByText('Tại sao chọn TungTung')
        const tooltipNode = statusNodes[0]
        expect(tooltipNode).toHaveAttribute('aria-hidden', 'true')

        fireEvent.mouseEnter(featuresBtn)
        expect(tooltipNode).toHaveAttribute('aria-hidden', 'false')

        fireEvent.mouseLeave(featuresBtn)
        expect(tooltipNode).toHaveAttribute('aria-hidden', 'true')
    })

    it('scrolls to target section when a dot is clicked', () => {
        const scrollIntoViewMock = vi.fn()
        const target = document.createElement('div')
        target.id = 'open-classes'
        target.scrollIntoView = scrollIntoViewMock
        document.body.appendChild(target)

        try {
            render(<SectionDotNav sections={MOCK_SECTIONS} />)
            fireEvent.click(
                screen.getByRole('button', { name: 'Lớp đang mở tuyển sinh' })
            )
            expect(scrollIntoViewMock).toHaveBeenCalledWith({
                behavior: 'smooth',
                block: 'start',
            })
        } finally {
            document.body.removeChild(target)
        }
    })
})
