import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TableActionButton, TableActions } from './TableActionButton'

describe('TableActionButton', () => {
    it('renders icon-only button with accessible aria-label and triggers onClick', () => {
        const onClick = vi.fn()
        render(
            <TableActions>
                <TableActionButton
                    icon="edit"
                    title="Chỉnh sửa"
                    onClick={onClick}
                />
            </TableActions>
        )

        const btn = screen.getByRole('button', { name: 'Chỉnh sửa' })
        expect(btn).toBeInTheDocument()
        expect(btn.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
        fireEvent.click(btn)
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('renders compact labeled pill button with icon and respects disabled', () => {
        const onClick = vi.fn()
        render(
            <TableActionButton
                icon="receipt"
                label="Biên lai"
                tone="primary"
                disabled
                onClick={onClick}
            />
        )

        const btn = screen.getByRole('button', { name: 'Biên lai' })
        expect(btn).toBeDisabled()
        fireEvent.click(btn)
        expect(onClick).not.toHaveBeenCalled()
    })
})
