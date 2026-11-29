import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextSelectionLookupPopover } from './TextSelectionLookupPopover'

const mockLookupDictionary = vi.fn()

vi.mock('@/lib/api/dictionary.api', () => ({
    lookupDictionary: (...args: unknown[]) => mockLookupDictionary(...args),
}))

vi.mock('@/stores/session.store', () => ({
    useSession: () => ({ user: { id: 'u1', role: 'student' } }),
}))

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

const mockRect = () =>
    ({
        top: 200,
        bottom: 220,
        left: 120,
        right: 260,
        width: 140,
        height: 20,
        x: 120,
        y: 200,
        toJSON: () => ({}),
    }) as DOMRect

function selectTextInNode(node: Node, start = 0, end?: number) {
    Range.prototype.getBoundingClientRect = mockRect
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, end ?? (node.textContent?.length || 0))

    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
}

describe('TextSelectionLookupPopover scopeSelector', () => {
    const origGetRect = Range.prototype.getBoundingClientRect

    afterEach(() => {
        Range.prototype.getBoundingClientRect = origGetRect
        vi.useRealTimers()
        vi.clearAllMocks()
        window.getSelection()?.removeAllRanges()
    })

    it('does not trigger lookup when selection is outside scopeSelector', async () => {
        vi.useFakeTimers()

        render(
            <TextSelectionLookupPopover scopeSelector='[data-lookup-scope="true"]'>
                <div>
                    <p data-testid="outside-stem">
                        Commercial freight shipment details
                    </p>
                    <div data-lookup-scope="true">
                        <p data-testid="inside-passage">
                            Greek sponge divers sheltered near Antikythera.
                        </p>
                    </div>
                </div>
            </TextSelectionLookupPopover>
        )

        const outsideText = screen.getByTestId('outside-stem').firstChild!
        selectTextInNode(outsideText)

        await act(async () => {
            screen
                .getByTestId('outside-stem')
                .dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
            vi.advanceTimersByTime(60)
        })

        expect(mockLookupDictionary).not.toHaveBeenCalled()
    })

    it('triggers phrase lookup and strips trailing punctuation when selection is inside scopeSelector', async () => {
        vi.useFakeTimers()
        mockLookupDictionary.mockResolvedValue({
            word: 'sponge divers',
            ipa: '',
            ipa_us: null,
            ipa_uk: null,
            word_type: 'phrase',
            definition_vi: 'thợ lặn bắt hải miên',
            definition_en: '',
            example_sentence: '',
            audio_url: null,
        })

        render(
            <TextSelectionLookupPopover scopeSelector='[data-lookup-scope="true"]'>
                <div>
                    <p data-testid="outside-stem">Question stem area</p>
                    <div data-lookup-scope="true">
                        <p data-testid="inside-passage">sponge divers.</p>
                    </div>
                </div>
            </TextSelectionLookupPopover>
        )

        const insideText = screen.getByTestId('inside-passage').firstChild!
        selectTextInNode(insideText)

        await act(async () => {
            screen
                .getByTestId('inside-passage')
                .dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
            vi.advanceTimersByTime(60)
        })

        expect(mockLookupDictionary).toHaveBeenCalledTimes(1)
        expect(mockLookupDictionary).toHaveBeenCalledWith(
            'sponge divers',
            'sponge divers.'
        )
    })
})
