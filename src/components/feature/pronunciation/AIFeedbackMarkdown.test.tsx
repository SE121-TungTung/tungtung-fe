import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AIFeedbackMarkdown } from './AIFeedbackMarkdown'

describe('AIFeedbackMarkdown', () => {
    it('renders concise new feedback format with component card, passed chips, and tips', () => {
        const content = [
            '**Âm vị** [57/100]: Lỗi âm vị: /f/ thay vì /θ/; /n/ thay vì /ŋ/.',
            '**Đạt chuẩn**: Trọng âm từ, Từ rút gọn.',
            '**Mẹo khẩu hình**:',
            '- /θ/ (bạn đọc /f/): đặt đầu lưỡi giữa hai hàm răng, thổi hơi nhẹ.',
            '- /ŋ/ (bạn đọc /n/): nâng cuống lưỡi chạm vòm mềm, để hơi thoát qua mũi.',
        ].join('\n')

        const { container } = render(<AIFeedbackMarkdown content={content} />)

        expect(screen.getAllByTestId('feedback-component-card')).toHaveLength(1)
        expect(screen.getAllByTestId('feedback-passed-chip')).toHaveLength(2)
        expect(screen.getAllByRole('listitem')).toHaveLength(2)
        expect(container.textContent).not.toContain('Phát hiện')
        expect(container.textContent).not.toContain('**')
    })

    it('parses legacy verbose feedback format cleanly without raw markdown or intro noise', () => {
        const legacy = [
            '**Âm vị** [57/100]: Lỗi âm vị: /f/ thay vì /θ/; /n/ thay vì /ŋ/.',
            '**Trọng âm từ** [Đạt]: Từ đơn 1 âm tiết — không cần kiểm tra trọng âm.',
            '**Từ rút gọn** [Đạt]: Không có từ rút gọn cần kiểm tra.',
            '**Hướng dẫn khẩu hình chi tiết**:',
            'Phát hiện 2 lỗi phát âm. Một số điểm cần cải thiện:',
            '• Bạn đọc /f/ thay vì /θ/: Cần đưa nhẹ đầu lưỡi ra kẹp giữa hai hàm răng.',
            '• Bạn đọc lệch sang /n/ thay vì /ŋ/. Hãy quan sát khẩu hình mẫu.',
            'Hãy luyện tập chậm từng âm một trước khi nói liên tục.',
        ].join('\n')

        const { container } = render(<AIFeedbackMarkdown content={legacy} />)

        expect(screen.getAllByTestId('feedback-component-card')).toHaveLength(1)
        expect(screen.getAllByTestId('feedback-passed-chip')).toHaveLength(2)
        expect(screen.getAllByRole('listitem')).toHaveLength(2)
        expect(container.textContent).not.toContain('Phát hiện')
        expect(container.textContent).not.toContain('Hãy luyện tập chậm')
        expect(container.textContent).not.toContain('**')
    })
})
