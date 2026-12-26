import { useState } from 'react'
import {
    QuestionType,
    type BackendQuestionOption,
    type QuestionCreatePayload,
} from '@/types/test.types'
import {
    buildCueCardMarkdown,
    nextOptionKey,
    parseAcceptedAnswers,
    parseCueCardMarkdown,
    serializeAcceptedAnswers,
    type KeyTextOption,
} from '../builderSerializers'
import {
    IconArrowDown,
    IconArrowUp,
    IconPlus,
    IconTrash,
} from '../BuilderIcons'
import s from './BuilderEditors.module.css'

interface QuestionAnswerEditorProps {
    question: QuestionCreatePayload
    onUpdate: (patch: Partial<QuestionCreatePayload>) => void
    groupOptions?: KeyTextOption[]
    allowMultiple?: boolean
    diagramWordBank?: boolean
    usedAnswers?: string[]
}

const TFNG_OPTIONS = ['TRUE', 'FALSE', 'NOT GIVEN'] as const
const YNNG_OPTIONS = ['YES', 'NO', 'NOT GIVEN'] as const
const WORD_LIMITS = [
    '',
    'ONE WORD ONLY',
    'NO MORE THAN TWO WORDS',
    'NO MORE THAN THREE WORDS',
    'ONE WORD AND/OR A NUMBER',
]

const WRITING_T1_TYPES = [
    'Line graph',
    'Bar chart',
    'Pie chart',
    'Table',
    'Map',
    'Process / Diagram',
    'Mixed charts',
]

const WRITING_T2_TYPES = [
    'Opinion (Agree / Disagree)',
    'Discussion (Both views)',
    'Advantages / Disadvantages',
    'Problem / Solution',
    'Two-part question',
]

export default function QuestionAnswerEditor({
    question,
    onUpdate,
    groupOptions = [],
    allowMultiple = false,
    diagramWordBank = false,
    usedAnswers = [],
}: QuestionAnswerEditorProps) {
    const [draftVariant, setDraftVariant] = useState('')
    const type = question.question_type

    // 1. TRUE / FALSE / NOT GIVEN & YES / NO / NOT GIVEN
    if (
        type === QuestionType.TRUE_FALSE_NOT_GIVEN ||
        type === QuestionType.YES_NO_NOT_GIVEN
    ) {
        const list =
            type === QuestionType.TRUE_FALSE_NOT_GIVEN
                ? TFNG_OPTIONS
                : YNNG_OPTIONS
        const current = (question.correct_answer || '').trim().toUpperCase()
        return (
            <div className={s.editorPanel}>
                <span className={s.fieldLabel}>Đáp án đúng</span>
                <div className={s.segmentedGroup} role="radiogroup">
                    {list.map((opt) => {
                        const active = current === opt
                        return (
                            <button
                                key={opt}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                className={`${s.segBtn} ${active ? s.segBtnActive : ''}`}
                                onClick={() =>
                                    onUpdate({ correct_answer: opt })
                                }
                            >
                                {opt}
                            </button>
                        )
                    })}
                </div>
            </div>
        )
    }

    // 2. MULTIPLE CHOICE (single & multi-select Choose TWO)
    if (type === QuestionType.MULTIPLE_CHOICE) {
        const options: BackendQuestionOption[] =
            question.options && question.options.length > 0
                ? question.options
                : [
                      { key: 'A', text: '', is_correct: false },
                      { key: 'B', text: '', is_correct: false },
                      { key: 'C', text: '', is_correct: false },
                      { key: 'D', text: '', is_correct: false },
                  ]

        const syncMcq = (nextOpts: BackendQuestionOption[]) => {
            const correctKeys = nextOpts
                .filter((o) => o.is_correct)
                .map((o) => o.key)
            onUpdate({
                options: nextOpts,
                correct_answer: correctKeys.join(', '),
            })
        }

        const toggleCorrect = (idx: number) => {
            const nextOpts = options.map((opt, i) => {
                if (allowMultiple) {
                    return i === idx
                        ? { ...opt, is_correct: !opt.is_correct }
                        : opt
                }
                return { ...opt, is_correct: i === idx }
            })
            syncMcq(nextOpts)
        }

        const moveOpt = (idx: number, dir: -1 | 1) => {
            const target = idx + dir
            if (target < 0 || target >= options.length) return
            const copy = [...options]
            ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
            syncMcq(copy.map((o, i) => ({ ...o, key: nextOptionKey(i) })))
        }

        return (
            <div className={s.editorPanel}>
                <div className={s.panelHeader}>
                    <span className={s.fieldLabel}>
                        Danh sách lựa chọn (
                        {allowMultiple
                            ? 'Tick các đáp án đúng'
                            : 'Chọn 1 đáp án đúng'}
                        )
                    </span>
                    <button
                        type="button"
                        className={s.chipActionBtn}
                        onClick={() =>
                            syncMcq([
                                ...options,
                                {
                                    key: nextOptionKey(options.length),
                                    text: '',
                                    is_correct: false,
                                },
                            ])
                        }
                    >
                        <IconPlus size={13} />
                        <span>Thêm lựa chọn</span>
                    </button>
                </div>

                <div className={s.mcqList}>
                    {options.map((opt, idx) => (
                        <div
                            key={`${opt.key}-${idx}`}
                            className={`${s.mcqRow} ${opt.is_correct ? s.mcqRowCorrect : ''}`}
                        >
                            <input
                                type={allowMultiple ? 'checkbox' : 'radio'}
                                className={s.mcqCheck}
                                checked={Boolean(opt.is_correct)}
                                onChange={() => toggleCorrect(idx)}
                                aria-label={`Đánh dấu đáp án ${opt.key} là đúng`}
                            />
                            <span className={s.optionKeyBadge}>{opt.key}</span>
                            <input
                                className={s.inlineInput}
                                value={opt.text}
                                placeholder={`Nội dung phương án ${opt.key}`}
                                onChange={(e) =>
                                    syncMcq(
                                        options.map((o, i) =>
                                            i === idx
                                                ? { ...o, text: e.target.value }
                                                : o
                                        )
                                    )
                                }
                            />
                            <div className={s.rowActions}>
                                <button
                                    type="button"
                                    className={s.miniIconBtn}
                                    disabled={idx === 0}
                                    onClick={() => moveOpt(idx, -1)}
                                    aria-label="Di chuyển lựa chọn lên"
                                >
                                    <IconArrowUp size={13} />
                                </button>
                                <button
                                    type="button"
                                    className={s.miniIconBtn}
                                    disabled={idx === options.length - 1}
                                    onClick={() => moveOpt(idx, 1)}
                                    aria-label="Di chuyển lựa chọn xuống"
                                >
                                    <IconArrowDown size={13} />
                                </button>
                                <button
                                    type="button"
                                    className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                    disabled={options.length <= 2}
                                    onClick={() =>
                                        syncMcq(
                                            options
                                                .filter((_, i) => i !== idx)
                                                .map((o, i) => ({
                                                    ...o,
                                                    key: nextOptionKey(i),
                                                }))
                                        )
                                    }
                                    aria-label={`Xóa lựa chọn ${opt.key}`}
                                >
                                    <IconTrash size={13} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        )
    }

    // 3. MATCHING HEADINGS / INFORMATION / FEATURES (and Diagram when word bank enabled)
    if (
        type === QuestionType.MATCHING_HEADINGS ||
        type === QuestionType.MATCHING_INFORMATION ||
        type === QuestionType.MATCHING_FEATURES ||
        (type === QuestionType.DIAGRAM_LABELING && diagramWordBank)
    ) {
        const current = (question.correct_answer || '').trim()
        const isDuplicateHeading =
            type === QuestionType.MATCHING_HEADINGS &&
            Boolean(current) &&
            usedAnswers.filter((a) => a === current).length > 1

        return (
            <div className={s.editorPanel}>
                <span className={s.fieldLabel}>Đáp án ghép nối</span>
                {groupOptions.length === 0 ? (
                    <p className={s.panelHint}>
                        Hãy thêm danh sách lựa chọn dùng chung ở bảng phía trên
                        của nhóm câu hỏi trước.
                    </p>
                ) : groupOptions.length <= 8 ? (
                    <div className={s.matchPills}>
                        {groupOptions.map((opt) => {
                            const active = current === opt.key
                            return (
                                <button
                                    key={opt.key}
                                    type="button"
                                    className={`${s.matchPill} ${active ? s.matchPillActive : ''}`}
                                    onClick={() =>
                                        onUpdate({ correct_answer: opt.key })
                                    }
                                    title={opt.text}
                                >
                                    <strong>{opt.key}</strong>
                                    {opt.text && opt.text !== opt.key
                                        ? ` · ${opt.text.slice(0, 24)}`
                                        : ''}
                                </button>
                            )
                        })}
                    </div>
                ) : (
                    <select
                        className={s.smallSelect}
                        value={current}
                        onChange={(e) =>
                            onUpdate({ correct_answer: e.target.value })
                        }
                    >
                        <option value="">-- Chọn đáp án --</option>
                        {groupOptions.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                                {opt.key} — {opt.text}
                            </option>
                        ))}
                    </select>
                )}
                {isDuplicateHeading && (
                    <span className={s.duplicateWarning}>
                        Cảnh báo: Heading &ldquo;{current}&rdquo; đang được gán
                        trùng cho nhiều câu hỏi trong nhóm.
                    </span>
                )}
            </div>
        )
    }

    // 4. WRITING TASK 1 & 2 (no correct_answer)
    if (
        type === QuestionType.WRITING_TASK_1 ||
        type === QuestionType.WRITING_TASK_2
    ) {
        const isTask1 = type === QuestionType.WRITING_TASK_1
        const promptTypes = isTask1 ? WRITING_T1_TYPES : WRITING_T2_TYPES
        const defaultMinWords = isTask1 ? 150 : 250
        return (
            <div className={s.editorPanel}>
                <div className={s.metaRow}>
                    <div className={s.metaField}>
                        <span className={s.fieldLabel}>Dạng đề Writing</span>
                        <select
                            className={s.smallSelect}
                            value={
                                question.extra_metadata?.writing_prompt_type ||
                                ''
                            }
                            onChange={(e) =>
                                onUpdate({
                                    extra_metadata: {
                                        ...(question.extra_metadata ?? {}),
                                        writing_prompt_type:
                                            e.target.value || undefined,
                                    },
                                })
                            }
                        >
                            <option value="">-- Chọn dạng bài --</option>
                            {promptTypes.map((pt) => (
                                <option key={pt} value={pt}>
                                    {pt}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className={s.metaField} style={{ maxWidth: 140 }}>
                        <span className={s.fieldLabel}>Số từ tối thiểu</span>
                        <input
                            type="number"
                            className={s.inlineInput}
                            value={
                                question.extra_metadata?.min_words ??
                                defaultMinWords
                            }
                            onChange={(e) =>
                                onUpdate({
                                    extra_metadata: {
                                        ...(question.extra_metadata ?? {}),
                                        min_words:
                                            parseInt(e.target.value, 10) ||
                                            defaultMinWords,
                                    },
                                })
                            }
                        />
                    </div>
                </div>
                <div className={s.metaField} style={{ width: '100%' }}>
                    <span className={s.fieldLabel}>
                        Bài mẫu / Gợi ý chấm (dành cho GV &amp; AI, học sinh chỉ
                        thấy sau khi nộp)
                    </span>
                    <textarea
                        className={s.noteTextarea}
                        value={
                            typeof question.extra_metadata?.sample_answer ===
                            'string'
                                ? question.extra_metadata.sample_answer
                                : question.extra_metadata?.sample_answer
                                      ?.text || ''
                        }
                        placeholder="Nhập dàn ý, bài mẫu Band 7.5+ hoặc tiêu chí lưu ý riêng cho đề này..."
                        onChange={(e) => {
                            const prev = question.extra_metadata?.sample_answer
                            const nextVal = e.target.value
                            onUpdate({
                                extra_metadata: {
                                    ...(question.extra_metadata ?? {}),
                                    sample_answer:
                                        prev && typeof prev === 'object'
                                            ? {
                                                  ...prev,
                                                  text: nextVal,
                                              }
                                            : nextVal || undefined,
                                },
                            })
                        }}
                    />
                </div>
            </div>
        )
    }

    // 5. SPEAKING PART 2 — Interactive Cue Card Builder
    if (type === QuestionType.SPEAKING_PART_2) {
        const parsed = parseCueCardMarkdown(question.question_text)
        const topic = question.extra_metadata?.cue_topic ?? parsed.topic ?? ''
        const bullets = question.extra_metadata?.cue_bullets ??
            parsed.bullets ?? ['']
        const closing =
            question.extra_metadata?.cue_closing ?? parsed.closing ?? ''

        const commitCueCard = (
            nextTopic: string,
            nextBullets: string[],
            nextClosing: string
        ) => {
            onUpdate({
                question_text: buildCueCardMarkdown(
                    nextTopic,
                    nextBullets,
                    nextClosing
                ),
                extra_metadata: {
                    ...(question.extra_metadata ?? {}),
                    cue_topic: nextTopic,
                    cue_bullets: nextBullets,
                    cue_closing: nextClosing,
                },
            })
        }

        return (
            <div className={s.editorPanel}>
                <span className={s.panelTitle}>Cue Card Builder (Part 2)</span>
                <div className={s.metaField} style={{ width: '100%' }}>
                    <span className={s.fieldLabel}>Chủ đề chính</span>
                    <input
                        className={s.inlineInput}
                        value={topic}
                        placeholder="VD: Describe a place you visited that left a strong impression on you."
                        onChange={(e) =>
                            commitCueCard(e.target.value, bullets, closing)
                        }
                    />
                </div>

                <div className={s.metaField} style={{ width: '100%' }}>
                    <span className={s.fieldLabel}>
                        Gạch đầu dòng gợi ý (&ldquo;You should say:&rdquo;)
                    </span>
                    <div className={s.mcqList}>
                        {bullets.map((b, idx) => (
                            <div key={idx} className={s.wordBankRow}>
                                <span className={s.optionKeyBadge}>
                                    {idx + 1}
                                </span>
                                <input
                                    className={s.inlineInput}
                                    value={b}
                                    placeholder="VD: where it was"
                                    onChange={(e) =>
                                        commitCueCard(
                                            topic,
                                            bullets.map((item, i) =>
                                                i === idx
                                                    ? e.target.value
                                                    : item
                                            ),
                                            closing
                                        )
                                    }
                                />
                                <button
                                    type="button"
                                    className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                    disabled={bullets.length <= 1}
                                    onClick={() =>
                                        commitCueCard(
                                            topic,
                                            bullets.filter((_, i) => i !== idx),
                                            closing
                                        )
                                    }
                                    aria-label="Xóa dòng gợi ý"
                                >
                                    <IconTrash size={13} />
                                </button>
                            </div>
                        ))}
                    </div>
                    <div>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() =>
                                commitCueCard(topic, [...bullets, ''], closing)
                            }
                        >
                            <IconPlus size={13} />
                            <span>Thêm ý gợi ý</span>
                        </button>
                    </div>
                </div>

                <div className={s.metaField} style={{ width: '100%' }}>
                    <span className={s.fieldLabel}>
                        Câu kết (&ldquo;and explain...&rdquo;)
                    </span>
                    <input
                        className={s.inlineInput}
                        value={closing}
                        placeholder="VD: and explain why you remember it so clearly."
                        onChange={(e) =>
                            commitCueCard(topic, bullets, e.target.value)
                        }
                    />
                </div>

                <div className={s.metaRow}>
                    <div className={s.metaField} style={{ maxWidth: 160 }}>
                        <span className={s.fieldLabel}>Chuẩn bị (giây)</span>
                        <input
                            type="number"
                            className={s.inlineInput}
                            value={question.extra_metadata?.prep_seconds ?? 60}
                            onChange={(e) =>
                                onUpdate({
                                    extra_metadata: {
                                        ...(question.extra_metadata ?? {}),
                                        prep_seconds:
                                            parseInt(e.target.value, 10) || 60,
                                    },
                                })
                            }
                        />
                    </div>
                    <div className={s.metaField} style={{ maxWidth: 160 }}>
                        <span className={s.fieldLabel}>
                            Thời gian nói (giây)
                        </span>
                        <input
                            type="number"
                            className={s.inlineInput}
                            value={
                                question.extra_metadata?.speak_seconds ?? 120
                            }
                            onChange={(e) =>
                                onUpdate({
                                    extra_metadata: {
                                        ...(question.extra_metadata ?? {}),
                                        speak_seconds:
                                            parseInt(e.target.value, 10) || 120,
                                    },
                                })
                            }
                        />
                    </div>
                </div>
            </div>
        )
    }

    // 6. SPEAKING PART 1 & 3 (no correct_answer)
    if (
        type === QuestionType.SPEAKING_PART_1 ||
        type === QuestionType.SPEAKING_PART_3
    ) {
        return (
            <div className={s.editorPanel}>
                <span className={s.fieldLabel}>
                    Gợi ý ý tưởng / Từ vựng tham khảo (không bắt buộc)
                </span>
                <textarea
                    className={s.noteTextarea}
                    value={question.extra_metadata?.sample_notes || ''}
                    placeholder="Ghi chú ý tưởng trả lời hay, cụm từ nâng band cho giáo viên / AI..."
                    onChange={(e) =>
                        onUpdate({
                            extra_metadata: {
                                ...(question.extra_metadata ?? {}),
                                sample_notes: e.target.value || undefined,
                            },
                        })
                    }
                />
            </div>
        )
    }

    // 7. COMPLETION / SHORT ANSWER / DIAGRAM (default chips editor)
    const variants = parseAcceptedAnswers(question.correct_answer)
    const addVariant = () => {
        const val = draftVariant.trim()
        if (!val) return
        if (!variants.includes(val)) {
            onUpdate({
                correct_answer: serializeAcceptedAnswers([...variants, val]),
            })
        }
        setDraftVariant('')
    }

    return (
        <div className={s.editorPanel}>
            <div className={s.metaRow}>
                <div className={s.metaField} style={{ flex: 1 }}>
                    <span className={s.fieldLabel}>
                        Đáp án chấp nhận (gõ Enter để thêm biến thể, VD: colour
                        / color)
                    </span>
                    <div className={s.chipList}>
                        {variants.map((ans, idx) => (
                            <span
                                key={`${ans}-${idx}`}
                                className={s.answerChip}
                            >
                                {ans}
                                <button
                                    type="button"
                                    className={s.chipRemoveBtn}
                                    onClick={() =>
                                        onUpdate({
                                            correct_answer:
                                                serializeAcceptedAnswers(
                                                    variants.filter(
                                                        (_, i) => i !== idx
                                                    )
                                                ),
                                        })
                                    }
                                    aria-label={`Xóa đáp án ${ans}`}
                                >
                                    ×
                                </button>
                            </span>
                        ))}
                    </div>
                    <div className={s.chipInputRow}>
                        <input
                            className={s.inlineInput}
                            style={{ maxWidth: 260 }}
                            value={draftVariant}
                            placeholder="Nhập đáp án và nhấn Enter..."
                            onChange={(e) => setDraftVariant(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault()
                                    addVariant()
                                }
                            }}
                            onBlur={addVariant}
                        />
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={addVariant}
                        >
                            <IconPlus size={12} />
                            <span>Thêm</span>
                        </button>
                    </div>
                </div>

                <div className={s.metaField} style={{ maxWidth: 220 }}>
                    <span className={s.fieldLabel}>Giới hạn từ</span>
                    <select
                        className={s.smallSelect}
                        value={question.extra_metadata?.word_limit || ''}
                        onChange={(e) =>
                            onUpdate({
                                extra_metadata: {
                                    ...(question.extra_metadata ?? {}),
                                    word_limit: e.target.value || undefined,
                                },
                            })
                        }
                    >
                        {WORD_LIMITS.map((wl) => (
                            <option key={wl || 'none'} value={wl}>
                                {wl || 'Không giới hạn'}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    )
}
