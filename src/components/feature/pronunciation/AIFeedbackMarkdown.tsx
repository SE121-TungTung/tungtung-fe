import React, { useMemo, useState } from 'react'
import {
    CheckCircleIcon,
    AlertTriangleIcon,
    SparklesIcon,
    MicIcon,
    TargetIcon,
    ZapIcon,
    BookOpenIcon,
    FlameIcon,
} from './PronunciationIcons'
import s from './AIFeedbackMarkdown.module.css'

interface AIFeedbackMarkdownProps {
    content: string
}

interface ParsedComponentItem {
    id: string
    title: string
    scoreText: string
    feedback: string
}

interface ParsedFeedback {
    components: ParsedComponentItem[]
    passed: string[]
    tips: string[]
    summary: string | null
}

function renderInline(text: string): React.ReactNode[] {
    const out: React.ReactNode[] = []
    const boldRegex = /\*\*(.+?)\*\*/g
    let last = 0
    let m: RegExpExecArray | null

    const pushWithIpa = (segment: string, keyPrefix: string) => {
        const ipaRegex = /\/[^\s/][^/]{0,20}\//g
        let idx = 0
        let im: RegExpExecArray | null
        while ((im = ipaRegex.exec(segment)) !== null) {
            if (im.index > idx) {
                out.push(segment.slice(idx, im.index))
            }
            out.push(
                <code key={`${keyPrefix}-ipa-${im.index}`} className={s.ipa}>
                    {im[0]}
                </code>
            )
            idx = im.index + im[0].length
        }
        if (idx < segment.length) {
            out.push(segment.slice(idx))
        }
    }

    while ((m = boldRegex.exec(text)) !== null) {
        if (m.index > last) {
            pushWithIpa(text.slice(last, m.index), `t-${last}`)
        }
        out.push(<strong key={`b-${m.index}`}>{m[1]}</strong>)
        last = m.index + m[0].length
    }
    if (last < text.length) {
        pushWithIpa(text.slice(last), `t-${last}`)
    }
    return out
}

function parseFeedback(content: string): ParsedFeedback {
    const components: ParsedComponentItem[] = []
    const passed: string[] = []
    const tips: string[] = []
    let summary: string | null = null

    if (!content) {
        return { components, passed, tips, summary }
    }

    const cleaned = content.replace(/✅/g, '[Đạt]').replace(/❌/g, '[Chưa đạt]')

    const lines = cleaned
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)

    let mode: 'tips' | null = null

    for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx]

        // 1. Heading for articulatory tips (old & new formats)
        if (
            /^\*\*(Hướng dẫn khẩu hình chi tiết|Mẹo khẩu hình)\*\*\s*:?\s*$/i.test(
                line
            )
        ) {
            mode = 'tips'
            continue
        }

        // 2. Aggregated passed components line
        const passedMatch = line.match(/^\*\*Đạt chuẩn\*\*\s*:\s*(.+)$/i)
        if (passedMatch) {
            passedMatch[1]
                .replace(/\.\s*$/, '')
                .split(',')
                .map((p) => p.trim())
                .filter(Boolean)
                .forEach((label) => {
                    if (!passed.includes(label)) passed.push(label)
                })
            mode = null
            continue
        }

        // 3. Component score line: **Title** [57/100]: ... or **Title** [Đạt]: ...
        const compMatch = line.match(
            /^\*\*(.+?)\*\*\s*\[(\d+\/100|Đạt|Chưa đạt)\]\s*:\s*(.*)$/
        )
        if (compMatch) {
            const label = compMatch[1].replace(/\*/g, '').trim()
            const tag = compMatch[2].trim()
            const body = compMatch[3].trim()
            if (tag === 'Đạt' || tag === '100/100') {
                if (label && !passed.includes(label)) passed.push(label)
            } else {
                components.push({
                    id: `comp_${idx}`,
                    title: label || 'Đánh giá chung',
                    scoreText: `[${tag}]`,
                    feedback: body,
                })
            }
            mode = null
            continue
        }

        // 4. Ignore noisy intro/outro lines from legacy format
        if (/^(Phát hiện \d+ lỗi phát âm|Hãy luyện tập chậm)/i.test(line)) {
            continue
        }

        // 5. Bullet tips
        const bulletMatch = line.match(/^[•\-*]\s+(.+)$/)
        if (bulletMatch) {
            tips.push(bulletMatch[1].trim())
            continue
        }

        // 6. Fallback lines
        if (mode === 'tips') {
            tips.push(line.replace(/\*\*/g, ''))
        } else if (!summary) {
            summary = line.replace(/\*\*/g, '')
        }
    }

    return { components, passed, tips, summary }
}

const getComponentIcon = (title: string) => {
    const lower = title.toLowerCase()
    if (lower.includes('âm vị') || lower.includes('âm')) {
        return <MicIcon size={16} />
    }
    if (lower.includes('trọng âm')) {
        return <TargetIcon size={16} />
    }
    if (lower.includes('nối âm') || lower.includes('liên kết')) {
        return <ZapIcon size={16} />
    }
    if (lower.includes('từ rút gọn') || lower.includes('rút gọn')) {
        return <BookOpenIcon size={16} />
    }
    if (lower.includes('ngữ điệu') || lower.includes('chia đoạn')) {
        return <FlameIcon size={16} />
    }
    return <SparklesIcon size={16} />
}

export const AIFeedbackMarkdown: React.FC<AIFeedbackMarkdownProps> = ({
    content,
}) => {
    const [showAllTips, setShowAllTips] = useState(false)
    const parsed = useMemo(() => parseFeedback(content), [content])

    const isEmpty =
        parsed.components.length === 0 &&
        parsed.passed.length === 0 &&
        parsed.tips.length === 0 &&
        !parsed.summary

    if (!content || isEmpty) {
        return null
    }

    const visibleTips = showAllTips ? parsed.tips : parsed.tips.slice(0, 3)
    const hiddenCount = parsed.tips.length - visibleTips.length

    return (
        <div className={s.aiFeedbackCard}>
            <div className={s.cardHeader}>
                <div className={s.headerTitleGroup}>
                    <span className={s.coachBadge}>
                        <SparklesIcon size={14} />
                        <span>AI IELTS Speech Coach</span>
                    </span>
                    <h3 className={s.cardTitle}>
                        Nhận xét & Lời khuyên cải thiện
                    </h3>
                </div>
            </div>

            {parsed.summary && (
                <p className={s.summaryText}>{renderInline(parsed.summary)}</p>
            )}

            {parsed.components.length > 0 && (
                <div className={s.feedbackList}>
                    {parsed.components.map((item) => (
                        <div
                            key={item.id}
                            className={`${s.feedbackItem} ${s.statusWarning}`}
                            data-testid="feedback-component-card"
                        >
                            <div className={s.itemHeader}>
                                <div className={s.titleWithIcon}>
                                    <span className={s.componentIcon}>
                                        {getComponentIcon(item.title)}
                                    </span>
                                    <strong className={s.itemTitle}>
                                        {item.title}
                                    </strong>
                                </div>

                                <span
                                    className={`${s.statusBadge} ${s.badgeWarning}`}
                                >
                                    <AlertTriangleIcon size={13} />
                                    <span>{item.scoreText}</span>
                                </span>
                            </div>

                            {item.feedback && (
                                <div className={s.itemBody}>
                                    <p className={s.feedbackText}>
                                        {renderInline(item.feedback)}
                                    </p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {parsed.tips.length > 0 && (
                <div className={`${s.feedbackItem} ${s.statusInfo}`}>
                    <div className={s.itemHeader}>
                        <div className={s.titleWithIcon}>
                            <span className={s.componentIcon}>
                                <SparklesIcon size={16} />
                            </span>
                            <strong className={s.itemTitle}>
                                Mẹo khẩu hình
                            </strong>
                        </div>
                    </div>

                    <ul className={s.tipsList}>
                        {visibleTips.map((tip, idx) => (
                            <li key={idx} className={s.tipItem}>
                                {renderInline(tip)}
                            </li>
                        ))}
                    </ul>

                    {parsed.tips.length > 3 && (
                        <button
                            type="button"
                            className={s.toggleTipsBtn}
                            onClick={() => setShowAllTips((prev) => !prev)}
                        >
                            {showAllTips
                                ? 'Thu gọn'
                                : `Xem thêm (${hiddenCount})`}
                        </button>
                    )}
                </div>
            )}

            {parsed.passed.length > 0 && (
                <div className={s.passedRow}>
                    <span className={s.passedLabel}>Đạt chuẩn:</span>
                    <div className={s.passedChips}>
                        {parsed.passed.map((label) => (
                            <span
                                key={label}
                                className={`${s.statusBadge} ${s.badgePass}`}
                                data-testid="feedback-passed-chip"
                            >
                                <CheckCircleIcon size={13} />
                                <span>{label}</span>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {parsed.tips.length === 0 && (
                <div className={s.coachTipFooter}>
                    <SparklesIcon size={15} className={s.tipFooterIcon} />
                    <span>
                        <strong>Mẹo cải thiện:</strong> Hãy nghe lại phát âm mẫu
                        bản xứ ở trên và tập nói theo từng âm trước khi ghi âm
                        lại.
                    </span>
                </div>
            )}
        </div>
    )
}
