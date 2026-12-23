import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import RichMarkdownEditor from './RichMarkdownEditor'

beforeAll(() => {
    if (!Range.prototype.getClientRects) {
        Range.prototype.getClientRects = () =>
            ({
                length: 0,
                item: () => null,
                [Symbol.iterator]: function* () {},
            }) as unknown as DOMRectList
    }
    if (!Range.prototype.getBoundingClientRect) {
        Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0)
    }
})

describe('RichMarkdownEditor', () => {
    it('renders markdown content visually without raw syntax markers', async () => {
        render(
            <RichMarkdownEditor
                id="editor-test"
                value="**hello** world"
                onChange={vi.fn()}
            />
        )

        const textbox = screen.getByRole('textbox')
        await waitFor(() => {
            expect(textbox.querySelector('strong')?.textContent).toBe('hello')
        })
        expect(textbox.textContent).not.toContain('**')
        expect(textbox.textContent).toContain('hello world')
    })

    it('emits markdown when applying heading via the toolbar button', async () => {
        const handleChange = vi.fn()
        render(
            <RichMarkdownEditor
                id="editor-heading"
                value="hello"
                onChange={handleChange}
            />
        )

        const textbox = screen.getByRole('textbox')
        await waitFor(() => {
            expect(textbox.textContent).toContain('hello')
        })

        const h2Btn = screen.getByRole('button', { name: 'Tiêu đề lớn' })
        fireEvent.click(h2Btn)

        await waitFor(() => {
            const h2 = textbox.querySelector('h2')
            expect(h2?.textContent).toBe('hello')
        })

        expect(textbox.textContent).not.toContain('##')
        expect(h2Btn).toHaveAttribute('aria-pressed', 'true')
        expect(handleChange).toHaveBeenCalled()
        const lastEmitted = handleChange.mock.calls.at(-1)?.[0] as string
        expect(lastEmitted).toContain('## hello')
    })
})
