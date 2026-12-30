import React, { useEffect, useState } from 'react'
import {
    BookOpenIcon,
    SendIcon,
    LoaderIcon,
    CheckCircleIcon,
} from './AdaptiveIcons'
import type { NextQuestion, QuestionOption } from '@/types/adaptive-quiz'
import styles from './AdaptiveQuestionCard.module.css'

interface AdaptiveQuestionCardProps {
    question: NextQuestion
    onSubmit: (answer: string) => Promise<void>
    isSubmitting: boolean
}

export interface SplitInstructionResult {
    instruction: string | null
    stem: string
}

const INLINE_INSTRUCTION_RE =
    /^(Complete|Choose|Select|Identify|Fill|Write|Use|Give|Rewrite|Change)\b[^:]{6,120}:\s+([\s\S]+)$/i

function splitInlineInstruction(
    rawText: string,
    explicitInstructions?: string | null
): SplitInstructionResult {
    const trimmedText = (rawText || '').trim()
    const explicit = (explicitInstructions || '').trim()
    if (explicit) {
        return { instruction: explicit, stem: trimmedText }
    }

    const match = trimmedText.match(INLINE_INSTRUCTION_RE)
    if (!match) {
        return { instruction: null, stem: trimmedText }
    }

    const rawInstr = `${match[0].slice(0, match[0].indexOf(':')).trim()}:`
    let rest = match[2].trim()
    if (
        (rest.startsWith("'") && rest.endsWith("'")) ||
        (rest.startsWith('"') && rest.endsWith('"'))
    ) {
        rest = rest.slice(1, -1).trim()
    }
    return { instruction: rawInstr.replace(/:$/, ''), stem: rest }
}

const STEM_TOKEN_RE =
    /((?<![_\w])_{3,}(?![_\w])|__[^_\n]+?__|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\([A-Za-z][A-Za-z\s/'-]{0,36}\)\s*$)/g

export const AdaptiveQuestionCard: React.FC<AdaptiveQuestionCardProps> = ({
    question,
    onSubmit,
    isSubmitting,
}) => {
    const [selectedOption, setSelectedOption] = useState<string>('')
    const [isPassageExpanded, setIsPassageExpanded] = useState<boolean>(true)

    useEffect(() => {
        setSelectedOption('')
        setIsPassageExpanded(true)
    }, [question.question_id])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const trimmed = selectedOption.trim()
        if (!trimmed || isSubmitting) return
        await onSubmit(trimmed)
        setSelectedOption('')
    }

    // Normalize options across all possible DB formats ({id, text}, {key, text}, string[])
    const parsedOptions: QuestionOption[] = React.useMemo(() => {
        if (
            !question.options ||
            (Array.isArray(question.options) && question.options.length === 0)
        ) {
            if (question.question_type === 'true_false_not_given') {
                return [
                    { id: 'TRUE', text: 'True' },
                    { id: 'FALSE', text: 'False' },
                    { id: 'NOT GIVEN', text: 'Not Given' },
                ]
            }
            if (question.question_type === 'yes_no_not_given') {
                return [
                    { id: 'YES', text: 'Yes' },
                    { id: 'NO', text: 'No' },
                    { id: 'NOT GIVEN', text: 'Not Given' },
                ]
            }
            return []
        }

        const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

        if (Array.isArray(question.options)) {
            return question.options.map((opt, idx) => {
                const fallbackId = letters[idx] || String(idx + 1)

                if (typeof opt === 'string') {
                    const trimmed = opt.trim()
                    const match = trimmed.match(/^([A-Za-z])[.)]\s+(.*)$/)
                    if (match) {
                        return {
                            id: match[1].toUpperCase(),
                            text: match[2].trim(),
                        }
                    }
                    return { id: fallbackId, text: trimmed }
                }

                if (opt && typeof opt === 'object') {
                    const record = opt as Record<string, unknown>
                    const rawId = String(
                        record.id ?? record.key ?? record.value ?? fallbackId
                    ).trim()
                    let rawText = String(
                        record.text ?? record.label ?? record.content ?? rawId
                    ).trim()

                    const prefixDot = `${rawId}. `
                    const prefixParen = `${rawId}) `
                    if (rawText.startsWith(prefixDot)) {
                        rawText = rawText.slice(prefixDot.length).trim()
                    } else if (rawText.startsWith(prefixParen)) {
                        rawText = rawText.slice(prefixParen.length).trim()
                    }

                    return {
                        id: rawId || fallbackId,
                        text: rawText,
                    }
                }

                return { id: fallbackId, text: String(opt) }
            })
        }

        return []
    }, [question.options, question.question_type])

    const paragraphs = React.useMemo(() => {
        if (!question.passage_text) return []
        return question.passage_text
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean)
    }, [question.passage_text])

    const isFreeTextQuestion = parsedOptions.length === 0

    const { instruction: extractedInstruction, stem: formattedStemText } =
        React.useMemo(
            () =>
                splitInlineInstruction(
                    question.question_text,
                    question.instructions
                ),
            [question.question_text, question.instructions]
        )

    const hasTrailingHint = React.useMemo(
        () => /\([A-Za-z][A-Za-z\s/'-]{0,36}\)\s*$/.test(formattedStemText),
        [formattedStemText]
    )

    const effectiveInstruction = React.useMemo(() => {
        if (extractedInstruction) return extractedInstruction
        if (isFreeTextQuestion) {
            return hasTrailingHint
                ? 'Điền dạng đúng của từ trong ngoặc vào chỗ trống.'
                : 'Điền từ hoặc cụm từ thích hợp vào chỗ trống.'
        }
        return null
    }, [extractedInstruction, isFreeTextQuestion, hasTrailingHint])

    const renderedStemNodes = React.useMemo(() => {
        const nodes: React.ReactNode[] = []
        let lastIdx = 0
        STEM_TOKEN_RE.lastIndex = 0
        let match: RegExpExecArray | null =
            STEM_TOKEN_RE.exec(formattedStemText)
        let keyIdx = 0
        while (match !== null) {
            if (match.index > lastIdx) {
                nodes.push(formattedStemText.slice(lastIdx, match.index))
            }
            const token = match[0]
            if (/^_{3,}$/.test(token)) {
                nodes.push(
                    <span
                        key={`blank-${keyIdx++}`}
                        className={styles.inlineBlankSlot}
                        aria-label="chỗ trống"
                    />
                )
            } else if (
                (token.startsWith('__') &&
                    token.endsWith('__') &&
                    token.length > 4) ||
                (token.startsWith('**') &&
                    token.endsWith('**') &&
                    token.length > 4) ||
                (token.startsWith('*') &&
                    token.endsWith('*') &&
                    token.length > 2)
            ) {
                const inner =
                    token.startsWith('__') || token.startsWith('**')
                        ? token.slice(2, -2)
                        : token.slice(1, -1)
                nodes.push(
                    <mark
                        key={`tw-${keyIdx++}`}
                        className={styles.targetWordHighlight}
                    >
                        {inner}
                    </mark>
                )
            } else {
                nodes.push(
                    <span
                        key={`hint-${keyIdx++}`}
                        className={styles.hintWordChip}
                    >
                        {token.trim()}
                    </span>
                )
            }
            lastIdx = match.index + token.length
            match = STEM_TOKEN_RE.exec(formattedStemText)
        }
        if (lastIdx < formattedStemText.length) {
            nodes.push(formattedStemText.slice(lastIdx))
        }
        return nodes
    }, [formattedStemText])

    const formatSkillLabel = (skill?: string | null) => {
        const key = (skill || '').toLowerCase()
        const labels: Record<string, string> = {
            reading: 'Reading',
            listening: 'Listening',
            grammar: 'Grammar',
            vocabulary: 'Vocabulary',
            writing: 'Writing',
            speaking: 'Speaking',
        }
        if (labels[key]) return labels[key]
        return key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Khác'
    }

    const formatQuestionType = (typeStr: string) => {
        switch (typeStr) {
            case 'multiple_choice':
                return 'Trắc nghiệm lựa chọn'
            case 'true_false_not_given':
                return 'True / False / Not Given'
            case 'yes_no_not_given':
                return 'Yes / No / Not Given'
            case 'sentence_completion':
                return 'Hoàn thành câu'
            case 'note_completion':
                return 'Hoàn thành ghi chú'
            case 'summary_completion':
                return 'Hoàn thành tóm tắt'
            case 'short_answer':
                return 'Trả lời ngắn'
            case 'matching_features':
                return 'Nối đặc điểm'
            case 'matching_headings':
                return 'Nối tiêu đề'
            case 'matching_information':
                return 'Nối thông tin'
            case 'diagram_labeling':
                return 'Gán nhãn sơ đồ'
            default:
                return typeStr.replace(/_/g, ' ')
        }
    }

    return (
        <form className={styles.card} onSubmit={handleSubmit}>
            <div className={styles.cardHeader}>
                <div className={styles.tags}>
                    <span className={styles.skillPill}>
                        {formatSkillLabel(question.skill_area)}
                    </span>
                    <span className={styles.typePill}>
                        {formatQuestionType(question.question_type)}
                    </span>
                </div>
                <h3 className={styles.questionTitle}>{question.title}</h3>
            </div>

            {/* Audio or Image attachments */}
            {(question.audio_url || question.image_url) && (
                <div className={styles.mediaSection}>
                    {question.audio_url && (
                        <div className={styles.audioWrapper}>
                            <span className={styles.mediaLabel}>
                                Nghe đoạn ghi âm để trả lời câu hỏi:
                            </span>
                            <audio
                                controls
                                src={question.audio_url}
                                className={styles.audioPlayer}
                            />
                        </div>
                    )}
                    {question.image_url && (
                        <img
                            src={question.image_url}
                            alt="Question illustration"
                            className={styles.questionImage}
                        />
                    )}
                </div>
            )}

            {/* Reading Passage / Context Section */}
            {paragraphs.length > 0 && (
                <div className={styles.passageSection}>
                    <div className={styles.passageHeader}>
                        <div className={styles.passageHeaderTitle}>
                            <BookOpenIcon size={16} />
                            <span>
                                {question.passage_title ||
                                    (question.skill_area === 'reading'
                                        ? 'Nội dung bài đọc (Reading Passage)'
                                        : 'Ngữ cảnh bài nghe')}
                            </span>
                        </div>
                        <button
                            type="button"
                            className={styles.passageToggleBtn}
                            onClick={() =>
                                setIsPassageExpanded((prev) => !prev)
                            }
                        >
                            {isPassageExpanded ? 'Thu gọn' : 'Mở rộng'}
                        </button>
                    </div>
                    {isPassageExpanded && (
                        <div className={styles.passageBody}>
                            {paragraphs.map((para, index) => (
                                <p key={index} className={styles.passagePara}>
                                    {para}
                                </p>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Instructions if available */}
            {effectiveInstruction && (
                <div className={styles.instructionsBox}>
                    <strong>Hướng dẫn:</strong> {effectiveInstruction}
                </div>
            )}

            {/* Question Stem */}
            <div className={styles.questionStemBox}>
                <span className={styles.questionNumberBadge}>
                    Câu hỏi #{question.item_position}
                </span>
                <div className={styles.questionText}>{renderedStemNodes}</div>
            </div>

            {/* Options list or Free-text input */}
            {isFreeTextQuestion ? (
                <div className={styles.textAnswerBox}>
                    <label
                        htmlFor={`adaptive-answer-${question.question_id}`}
                        className={styles.textAnswerLabel}
                    >
                        Đáp án của bạn
                    </label>
                    <input
                        id={`adaptive-answer-${question.question_id}`}
                        type="text"
                        className={styles.textAnswerInput}
                        value={selectedOption}
                        onChange={(e) => setSelectedOption(e.target.value)}
                        placeholder="Nhập câu trả lời của bạn..."
                        aria-label="Nhập câu trả lời"
                        autoComplete="off"
                        spellCheck={false}
                        disabled={isSubmitting}
                    />
                </div>
            ) : (
                <div className={styles.optionsList}>
                    {parsedOptions.map((opt) => {
                        const isSelected =
                            Boolean(selectedOption) && selectedOption === opt.id
                        return (
                            <button
                                type="button"
                                key={opt.id}
                                aria-pressed={isSelected}
                                className={`${styles.optionItem} ${
                                    isSelected ? styles.optionSelected : ''
                                }`}
                                onClick={() => setSelectedOption(opt.id)}
                                disabled={isSubmitting}
                            >
                                <span className={styles.optionKey}>
                                    {opt.id}
                                </span>
                                <span className={styles.optionText}>
                                    {opt.text}
                                </span>
                                {isSelected && (
                                    <span className={styles.selectedIndicator}>
                                        <CheckCircleIcon size={18} />
                                    </span>
                                )}
                            </button>
                        )
                    })}
                </div>
            )}

            <div className={styles.footer}>
                <span className={styles.hintText}>
                    {isFreeTextQuestion
                        ? 'Nhập câu trả lời vào ô trống và bấm Xác nhận (hoặc nhấn Enter) để tiếp tục.'
                        : 'Chọn một đáp án và bấm Xác nhận để tiếp tục câu hỏi tiếp theo.'}
                </span>
                <button
                    type="submit"
                    className={styles.submitBtn}
                    disabled={!selectedOption.trim() || isSubmitting}
                >
                    {isSubmitting ? (
                        <>
                            <LoaderIcon size={16} />
                            Đang xử lý...
                        </>
                    ) : (
                        <>
                            <SendIcon size={16} />
                            Xác nhận câu trả lời
                        </>
                    )}
                </button>
            </div>
        </form>
    )
}
