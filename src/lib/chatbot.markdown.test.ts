import { describe, expect, it } from 'vitest'
import {
    applyChatbotStreamPacket,
    formatCitationSnippet,
    normalizeChatbotMarkdown,
    type ChatbotStreamMessageState,
} from './chatbot'

describe('normalizeChatbotMarkdown', () => {
    it('converts LaTeX grammar formulas into clean inline code spans without breaking Markdown', () => {
        const input = [
            'a. Thì Hiện tại đơn: Cấu trúc: $S + V(s/es)$ hoặc $S + am/is/are$',
            'b. Quá khứ đơn: $S + V_{ed}$',
            'c. Hiện tại hoàn thành: Cấu trúc: $S + have/has + V_{3/ed}$',
            '*Ví dụ:* ($To + V$), ($V-ing$)',
        ].join('\n')

        const out = normalizeChatbotMarkdown(input)

        expect(out).toContain('`S + V(s/es)` hoặc `S + am/is/are`')
        expect(out).toContain('`S + V-ed`')
        expect(out).toContain('`S + have/has + V3/ed`')
        expect(out).toContain('*Ví dụ:* (`To + V`), (`V-ing`)')
    })

    it('preserves currency amounts and existing code spans untouched', () => {
        const input =
            'Lệ phí $200 đến $250, khóa `FGT-04`, giữ nguyên ```const x = $a + b$```.'
        const out = normalizeChatbotMarkdown(input)

        expect(out).toBe(input)
    })
})

describe('formatCitationSnippet', () => {
    it('strips markdown headings, bold/italic markers, table pipes, and truncated emphasis', () => {
        const raw =
            '## 1. Biểu phí **Khóa IELTS Fighter** | Khóa | Học phí | |---|---| | FGT-04 | 6.500.000đ | Công thức $S + have/has + V_{3/ed}$ và *đoạn cắt dở...'

        const cleaned = formatCitationSnippet(raw)

        expect(cleaned).not.toContain('##')
        expect(cleaned).not.toContain('**')
        expect(cleaned).not.toContain('---')
        expect(cleaned).not.toContain('$')
        expect(cleaned).toContain('1. Biểu phí Khóa IELTS Fighter')
        expect(cleaned).toContain('FGT-04 · 6.500.000đ')
        expect(cleaned).toContain('S + have/has + V3/ed')
        expect(cleaned).toContain('đoạn cắt dở...')
    })
})

describe('applyChatbotStreamPacket immutability', () => {
    it('does not mutate source state when called twice (StrictMode safe)', () => {
        const initial: ChatbotStreamMessageState = {
            text: 'Chào bạn! ',
            sources: [],
            toolCalls: [],
            uiActions: [],
        }

        const first = applyChatbotStreamPacket(initial, { text: 'Mình là AI.' })
        const second = applyChatbotStreamPacket(initial, {
            text: 'Mình là AI.',
        })

        expect(initial.text).toBe('Chào bạn! ')
        expect(first.text).toBe('Chào bạn! Mình là AI.')
        expect(second.text).toBe('Chào bạn! Mình là AI.')
    })
})
