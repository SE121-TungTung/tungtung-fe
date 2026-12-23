import { useMemo, useRef, useState } from 'react'
import {
    DifficultyLevel,
    QuestionType,
    SkillArea,
    type QuestionCreatePayload,
    type QuestionGroupCreatePayload,
} from '@/types/test.types'
import { parseNoteTemplateLines } from '@/components/feature/exams/noteTemplateParser'
import {
    buildTableMarkdown,
    extractBlankNumbersFromTemplate,
    hasPartialBlankToken,
    insertBlankIntoTemplate,
    nextOptionKey,
    parseAcceptedAnswers,
    parseTableFromInstructions,
    renumberBlankTokensInText,
    serializeAcceptedAnswers,
    syncBlanksWithQuestions,
    type KeyTextOption,
} from '../builderSerializers'
import { IconPlus, IconTrash } from '../BuilderIcons'
import s from './BuilderEditors.module.css'

interface CompletionTemplateEditorProps {
    group: QuestionGroupCreatePayload
    skillArea: SkillArea
    onUpdateGroup: (patch: Partial<QuestionGroupCreatePayload>) => void
}

const WORD_LIMIT_PRESETS = [
    '',
    'ONE WORD ONLY',
    'NO MORE THAN TWO WORDS',
    'NO MORE THAN THREE WORDS',
    'ONE WORD AND/OR A NUMBER',
]

export default function CompletionTemplateEditor({
    group,
    skillArea,
    onUpdateGroup,
}: CompletionTemplateEditorProps) {
    const textareaRef = useRef<HTMLTextAreaElement | null>(null)
    const [activeRowIdx, setActiveRowIdx] = useState<number | null>(null)
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
    const [focusedCell, setFocusedCell] = useState<{
        kind: 'header' | 'body'
        row: number
        col: number
    } | null>(null)
    const [draftAnswers, setDraftAnswers] = useState<Record<number, string>>({})

    const isNoteType = group.question_type === QuestionType.NOTE_COMPLETION
    const isSummaryType =
        group.question_type === QuestionType.SUMMARY_COMPLETION

    const layout: 'note' | 'table' =
        isNoteType && group.metadata?.completion_layout === 'table'
            ? 'table'
            : 'note'

    const template =
        typeof group.metadata?.template === 'string'
            ? group.metadata.template
            : ''

    const wordBank: KeyTextOption[] = useMemo(() => {
        const opts = group.metadata?.options
        return Array.isArray(opts) ? opts : []
    }, [group.metadata?.options])

    const [useWordBank, setUseWordBank] = useState(wordBank.length > 0)

    const parsedPreview = useMemo(
        () => parseNoteTemplateLines(template),
        [template]
    )

    const tableData = useMemo(() => {
        const existing = parseTableFromInstructions(group.instructions)
        if (existing) return existing
        return {
            prose: group.instructions || '',
            headers: ['Tiêu đề cột 1', 'Tiêu đề cột 2', 'Tiêu đề cột 3'],
            rows: [
                ['', '', ''],
                ['', '', ''],
            ],
        }
    }, [group.instructions])

    const updateMetadata = (patch: Record<string, unknown>) => {
        onUpdateGroup({
            metadata: {
                ...(group.metadata ?? {}),
                ...patch,
            },
        })
    }

    const createBlankQuestion = (
        blankNum: number,
        initialAnswer = ''
    ): QuestionCreatePayload => ({
        id: `gap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: `Câu ${blankNum}`,
        question_text: `Điền vào ô trống số ${blankNum}`,
        question_type: group.question_type,
        skill_area: skillArea,
        difficulty_level: DifficultyLevel.MEDIUM,
        correct_answer: initialAnswer,
        points: 1,
        extra_metadata: group.metadata?.word_limit
            ? { word_limit: String(group.metadata.word_limit) }
            : undefined,
    })

    const handleInsertBlank = () => {
        const el = textareaRef.current
        const start = el?.selectionStart ?? template.length
        const end = el?.selectionEnd ?? template.length
        const nextNum = group.questions.length + 1
        const { nextTemplate, selectedText, cursorPos } =
            insertBlankIntoTemplate(template, start, end, nextNum)

        const nextQuestions = [
            ...group.questions,
            createBlankQuestion(nextNum, selectedText),
        ]

        onUpdateGroup({
            metadata: {
                ...(group.metadata ?? {}),
                template: nextTemplate,
            },
            questions: nextQuestions,
        })

        setActiveRowIdx(nextNum - 1)
        requestAnimationFrame(() => {
            if (textareaRef.current) {
                textareaRef.current.focus()
                textareaRef.current.setSelectionRange(cursorPos, cursorPos)
            }
        })
    }

    const handleInsertLinePrefix = (prefix: string) => {
        const el = textareaRef.current
        const pos = el?.selectionStart ?? template.length
        const needsNewline = pos > 0 && template[pos - 1] !== '\n'
        const insert = `${needsNewline ? '\n' : ''}${prefix}`
        const nextTemplate =
            template.slice(0, pos) + insert + template.slice(pos)
        updateMetadata({ template: nextTemplate })
        const nextPos = pos + insert.length
        requestAnimationFrame(() => {
            textareaRef.current?.focus()
            textareaRef.current?.setSelectionRange(nextPos, nextPos)
        })
    }

    const handleUpdateQuestionRow = (
        qIdx: number,
        patch: Partial<QuestionCreatePayload>
    ) => {
        const nextQuestions = group.questions.map((q, idx) =>
            idx === qIdx ? { ...q, ...patch } : q
        )
        onUpdateGroup({ questions: nextQuestions })
    }

    const reindexDefaultQuestionLabels = (
        questions: QuestionCreatePayload[]
    ): QuestionCreatePayload[] =>
        questions.map((q, idx) => {
            const num = idx + 1
            return {
                ...q,
                title:
                    q.title && /^Câu \d+$/.test(q.title.trim())
                        ? `Câu ${num}`
                        : q.title,
                question_text: /^Điền vào ô trống số \d+$/.test(
                    q.question_text.trim()
                )
                    ? `Điền vào ô trống số ${num}`
                    : q.question_text,
            }
        })

    const handleTemplateChange = (nextTemplate: string, forceSync = false) => {
        if (!forceSync && hasPartialBlankToken(nextTemplate)) {
            updateMetadata({ template: nextTemplate })
            return
        }

        const presentNums = extractBlankNumbersFromTemplate(nextTemplate)
        const { nextQuestions, renumberMap, changed } = syncBlanksWithQuestions(
            presentNums,
            group.questions,
            createBlankQuestion
        )
        const renumberedTemplate = renumberBlankTokensInText(
            nextTemplate,
            renumberMap
        )

        if (!changed && renumberedTemplate === nextTemplate) {
            updateMetadata({ template: nextTemplate })
            return
        }

        if (nextQuestions.length !== group.questions.length) {
            setDraftAnswers({})
            setActiveRowIdx((prev) =>
                prev !== null && prev < nextQuestions.length ? prev : null
            )
        }

        onUpdateGroup({
            metadata: {
                ...(group.metadata ?? {}),
                template: renumberedTemplate,
            },
            questions: nextQuestions,
        })
    }

    const handleRemoveBlankRow = (qIdx: number) => {
        const targetNum = qIdx + 1
        const nextQuestions = reindexDefaultQuestionLabels(
            group.questions.filter((_, idx) => idx !== qIdx)
        )
        setDraftAnswers({})
        setActiveRowIdx(null)

        const stripAndShift = (text: string): string => {
            const stripped = text.replace(
                new RegExp(`\\{\\{\\s*${targetNum}\\s*\\}\\}`, 'g'),
                ''
            )
            return stripped.replace(/\{\{\s*(\d+)\s*\}\}/g, (m, n) => {
                const parsed = Number.parseInt(n, 10)
                if (parsed > targetNum) return `{{${parsed - 1}}}`
                return m
            })
        }

        if (layout === 'table') {
            const nextRows = tableData.rows.map((r) =>
                r.map((cell) => stripAndShift(cell))
            )
            commitTable(
                tableData.prose,
                tableData.headers,
                nextRows,
                nextQuestions,
                false
            )
            return
        }

        const nextTemplate = stripAndShift(template)
        onUpdateGroup({
            metadata: {
                ...(group.metadata ?? {}),
                template: nextTemplate,
            },
            questions: nextQuestions,
        })
    }

    const handleSyncFromTemplate = () => {
        if (layout === 'table') {
            commitTable(
                tableData.prose,
                tableData.headers,
                tableData.rows,
                undefined,
                true
            )
            return
        }
        handleTemplateChange(template, true)
    }

    const handleAddAnswerVariant = (qIdx: number) => {
        const raw = (draftAnswers[qIdx] ?? '').trim()
        if (!raw) return
        const existing = parseAcceptedAnswers(
            group.questions[qIdx]?.correct_answer
        )
        if (!existing.includes(raw)) {
            handleUpdateQuestionRow(qIdx, {
                correct_answer: serializeAcceptedAnswers([...existing, raw]),
            })
        }
        setDraftAnswers((prev) => ({ ...prev, [qIdx]: '' }))
    }

    const handleRemoveAnswerVariant = (qIdx: number, variantIdx: number) => {
        const existing = parseAcceptedAnswers(
            group.questions[qIdx]?.correct_answer
        )
        handleUpdateQuestionRow(qIdx, {
            correct_answer: serializeAcceptedAnswers(
                existing.filter((_, i) => i !== variantIdx)
            ),
        })
    }

    // Table Completion Handlers
    const commitTable = (
        prose: string,
        headers: string[],
        rows: string[][],
        nextQuestions?: QuestionCreatePayload[],
        syncQuestions = true
    ) => {
        let resolvedRows = rows
        let resolvedQuestions = nextQuestions

        if (syncQuestions && !nextQuestions) {
            const combined = rows.flat().join('\n')
            if (!hasPartialBlankToken(combined)) {
                const presentNums = extractBlankNumbersFromTemplate(combined)
                const synced = syncBlanksWithQuestions(
                    presentNums,
                    group.questions,
                    createBlankQuestion
                )
                if (synced.changed) {
                    resolvedRows = rows.map((r) =>
                        r.map((cell) =>
                            renumberBlankTokensInText(cell, synced.renumberMap)
                        )
                    )
                    resolvedQuestions = synced.nextQuestions
                    if (
                        synced.nextQuestions.length !== group.questions.length
                    ) {
                        setDraftAnswers({})
                        setActiveRowIdx((prev) =>
                            prev !== null && prev < synced.nextQuestions.length
                                ? prev
                                : null
                        )
                    }
                }
            }
        }

        const md = buildTableMarkdown(headers, resolvedRows)
        const instructions = prose.trim() ? `${prose.trim()}\n\n${md}` : md
        onUpdateGroup({
            instructions,
            metadata: {
                ...(group.metadata ?? {}),
                completion_layout: 'table',
            },
            ...(resolvedQuestions ? { questions: resolvedQuestions } : {}),
        })
    }

    const handleInsertTableBlank = () => {
        if (!focusedCell || focusedCell.kind !== 'body') return
        const nextNum = group.questions.length + 1
        const nextRows = tableData.rows.map((r, rIdx) =>
            rIdx === focusedCell.row
                ? r.map((c, cIdx) =>
                      cIdx === focusedCell.col
                          ? `${c}${c ? ' ' : ''}{{${nextNum}}}`
                          : c
                  )
                : r
        )
        const nextQuestions = [...group.questions, createBlankQuestion(nextNum)]
        commitTable(
            tableData.prose,
            tableData.headers,
            nextRows,
            nextQuestions,
            false
        )
    }

    // Word Bank Handlers
    const handleAddWordBankItem = () => {
        const next = [
            ...wordBank,
            { key: nextOptionKey(wordBank.length), text: '' },
        ]
        updateMetadata({ options: next })
    }

    const handleUpdateWordBankItem = (idx: number, text: string) => {
        const next = wordBank.map((item, i) =>
            i === idx ? { ...item, text } : item
        )
        updateMetadata({ options: next })
    }

    const handleRemoveWordBankItem = (idx: number) => {
        const next = wordBank
            .filter((_, i) => i !== idx)
            .map((item, i) => ({ ...item, key: nextOptionKey(i) }))
        updateMetadata({ options: next })
    }

    return (
        <div className={s.editorPanel}>
            <div className={s.panelHeader}>
                <div>
                    <h4 className={s.panelTitle}>
                        {isNoteType
                            ? 'Trình soạn mẫu Ghi chú / Bảng có ô trống'
                            : 'Trình soạn đoạn Tóm tắt có ô trống'}
                    </h4>
                    <p className={s.panelHint}>
                        Bôi đen chữ trong mẫu rồi bấm &ldquo;Chèn ô trống&rdquo;
                        để tự tạo ô điền và lấy chữ đó làm đáp án đúng.
                    </p>
                </div>

                {isNoteType && (
                    <div className={s.modeSwitch} role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={layout === 'note'}
                            className={`${s.modeBtn} ${layout === 'note' ? s.modeBtnActive : ''}`}
                            onClick={() =>
                                updateMetadata({ completion_layout: 'note' })
                            }
                        >
                            Mẫu Ghi chú
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={layout === 'table'}
                            className={`${s.modeBtn} ${layout === 'table' ? s.modeBtnActive : ''}`}
                            onClick={() =>
                                commitTable(
                                    tableData.prose,
                                    tableData.headers,
                                    tableData.rows
                                )
                            }
                        >
                            Mẫu Bảng
                        </button>
                    </div>
                )}
            </div>

            {layout === 'note' ? (
                <>
                    <div className={s.toolRow}>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={handleInsertBlank}
                        >
                            <IconPlus size={13} />
                            <span>
                                Chèn ô trống {'{{'}
                                {group.questions.length + 1}
                                {'}}'}
                            </span>
                        </button>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() => handleInsertLinePrefix('# ')}
                        >
                            # Tiêu đề
                        </button>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() => handleInsertLinePrefix('## ')}
                        >
                            ## Mục con
                        </button>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() => handleInsertLinePrefix('- ')}
                        >
                            • Gạch đầu dòng
                        </button>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={handleSyncFromTemplate}
                            title="Quét {{N}} trong mẫu và tạo đủ dòng câu hỏi tương ứng"
                        >
                            Đồng bộ ô trống
                        </button>
                    </div>

                    <textarea
                        ref={textareaRef}
                        className={s.templateTextarea}
                        value={template}
                        onChange={(e) => handleTemplateChange(e.target.value)}
                        onBlur={() => handleTemplateChange(template, true)}
                        placeholder={
                            '# The History of Coffee\n## Early origins\n- Originally grown in {{1}}\n- Introduced to Europe in the {{2}} century'
                        }
                    />

                    {parsedPreview.length > 0 && (
                        <div className={s.previewBox}>
                            {parsedPreview.map((line, idx) => {
                                if (line.kind === 'title') {
                                    return (
                                        <div
                                            key={idx}
                                            className={s.previewTitle}
                                        >
                                            {line.text}
                                        </div>
                                    )
                                }
                                if (line.kind === 'heading') {
                                    return (
                                        <div
                                            key={idx}
                                            className={s.previewHeading}
                                        >
                                            {line.text}
                                        </div>
                                    )
                                }
                                return (
                                    <div key={idx} className={s.previewLine}>
                                        {line.kind === 'bullet' ? '• ' : ''}
                                        {line.segments.map((seg, sIdx) => {
                                            if (seg.kind === 'text') {
                                                return (
                                                    <span key={sIdx}>
                                                        {seg.value}
                                                    </span>
                                                )
                                            }
                                            const q =
                                                group.questions[seg.number - 1]
                                            const missingAns =
                                                !q?.correct_answer?.trim()
                                            return (
                                                <button
                                                    key={sIdx}
                                                    type="button"
                                                    className={`${s.blankChip} ${missingAns ? s.blankChipMissing : ''}`}
                                                    onClick={() =>
                                                        setActiveRowIdx(
                                                            seg.number - 1
                                                        )
                                                    }
                                                >
                                                    <span>{seg.number}</span>
                                                    <span>
                                                        {q?.correct_answer?.trim() ||
                                                            '______'}
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </>
            ) : (
                /* Interactive Table Completion Grid */
                <>
                    <div className={s.toolRow}>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() =>
                                commitTable(
                                    tableData.prose,
                                    [
                                        ...tableData.headers,
                                        `Cột ${tableData.headers.length + 1}`,
                                    ],
                                    tableData.rows.map((r) => [...r, ''])
                                )
                            }
                        >
                            <IconPlus size={13} />
                            <span>Thêm cột</span>
                        </button>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() =>
                                commitTable(
                                    tableData.prose,
                                    tableData.headers,
                                    [
                                        ...tableData.rows,
                                        tableData.headers.map(() => ''),
                                    ]
                                )
                            }
                        >
                            <IconPlus size={13} />
                            <span>Thêm hàng</span>
                        </button>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            disabled={focusedCell?.kind !== 'body'}
                            onClick={handleInsertTableBlank}
                            title="Chọn một ô nội dung trong bảng rồi bấm để chèn ô trống"
                        >
                            <IconPlus size={13} />
                            <span>
                                Chèn ô trống {'{{'}
                                {group.questions.length + 1}
                                {'}}'} vào ô đang chọn
                            </span>
                        </button>
                    </div>

                    <div className={s.syncTableWrap}>
                        <table className={s.syncTable}>
                            <thead>
                                <tr>
                                    {tableData.headers.map((hdr, cIdx) => (
                                        <th key={cIdx}>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: 4,
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <input
                                                    className={s.inlineInput}
                                                    value={hdr}
                                                    onFocus={() =>
                                                        setFocusedCell({
                                                            kind: 'header',
                                                            row: -1,
                                                            col: cIdx,
                                                        })
                                                    }
                                                    onChange={(e) => {
                                                        const nextH =
                                                            tableData.headers.map(
                                                                (h, i) =>
                                                                    i === cIdx
                                                                        ? e
                                                                              .target
                                                                              .value
                                                                        : h
                                                            )
                                                        commitTable(
                                                            tableData.prose,
                                                            nextH,
                                                            tableData.rows
                                                        )
                                                    }}
                                                />
                                                {tableData.headers.length >
                                                    1 && (
                                                    <button
                                                        type="button"
                                                        className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                                        onClick={() =>
                                                            commitTable(
                                                                tableData.prose,
                                                                tableData.headers.filter(
                                                                    (_, i) =>
                                                                        i !==
                                                                        cIdx
                                                                ),
                                                                tableData.rows.map(
                                                                    (r) =>
                                                                        r.filter(
                                                                            (
                                                                                _,
                                                                                i
                                                                            ) =>
                                                                                i !==
                                                                                cIdx
                                                                        )
                                                                )
                                                            )
                                                        }
                                                        aria-label="Xóa cột"
                                                    >
                                                        <IconTrash size={12} />
                                                    </button>
                                                )}
                                            </div>
                                        </th>
                                    ))}
                                    <th style={{ width: 42 }} />
                                </tr>
                            </thead>
                            <tbody>
                                {tableData.rows.map((row, rIdx) => (
                                    <tr key={rIdx}>
                                        {row.map((cell, cIdx) => (
                                            <td key={cIdx}>
                                                <input
                                                    className={s.inlineInput}
                                                    value={cell}
                                                    placeholder="Văn bản hoặc {{N}}"
                                                    onFocus={() =>
                                                        setFocusedCell({
                                                            kind: 'body',
                                                            row: rIdx,
                                                            col: cIdx,
                                                        })
                                                    }
                                                    onChange={(e) => {
                                                        const nextR =
                                                            tableData.rows.map(
                                                                (r, ri) =>
                                                                    ri === rIdx
                                                                        ? r.map(
                                                                              (
                                                                                  c,
                                                                                  ci
                                                                              ) =>
                                                                                  ci ===
                                                                                  cIdx
                                                                                      ? e
                                                                                            .target
                                                                                            .value
                                                                                      : c
                                                                          )
                                                                        : r
                                                            )
                                                        commitTable(
                                                            tableData.prose,
                                                            tableData.headers,
                                                            nextR
                                                        )
                                                    }}
                                                />
                                            </td>
                                        ))}
                                        <td>
                                            {tableData.rows.length > 1 && (
                                                <button
                                                    type="button"
                                                    className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                                    onClick={() =>
                                                        commitTable(
                                                            tableData.prose,
                                                            tableData.headers,
                                                            tableData.rows.filter(
                                                                (_, i) =>
                                                                    i !== rIdx
                                                            )
                                                        )
                                                    }
                                                    aria-label="Xóa hàng"
                                                >
                                                    <IconTrash size={13} />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* Word Bank (Summary Completion) */}
            {isSummaryType && (
                <div className={s.wordBankGrid}>
                    <label className={s.inlineToggle}>
                        <input
                            type="checkbox"
                            checked={useWordBank}
                            onChange={(e) => {
                                const checked = e.target.checked
                                setUseWordBank(checked)
                                if (!checked) {
                                    updateMetadata({ options: [] })
                                }
                            }}
                        />
                        <span>
                            Sử dụng Ngân hàng từ (Word Bank — kéo thả hoặc chọn
                            vào bảng đáp án)
                        </span>
                    </label>

                    {useWordBank && (
                        <>
                            {wordBank.length > 0 && (
                                <div
                                    className={s.draggableChipBar}
                                    aria-label="Các từ gợi ý có thể kéo thả"
                                >
                                    {wordBank.map((opt) => (
                                        <span
                                            key={opt.key}
                                            className={s.draggableChip}
                                            draggable
                                            onDragStart={(e) =>
                                                e.dataTransfer.setData(
                                                    'text/plain',
                                                    opt.key
                                                )
                                            }
                                            title="Kéo thả vào hàng đáp án bên dưới hoặc chọn từ dropdown"
                                        >
                                            <strong>{opt.key}</strong>
                                            <span>{opt.text || '...'}</span>
                                        </span>
                                    ))}
                                </div>
                            )}

                            {wordBank.map((opt, idx) => (
                                <div key={opt.key} className={s.wordBankRow}>
                                    <span className={s.optionKeyBadge}>
                                        {opt.key}
                                    </span>
                                    <input
                                        className={s.inlineInput}
                                        value={opt.text}
                                        placeholder={`Từ/cụm từ gợi ý ${opt.key}`}
                                        onChange={(e) =>
                                            handleUpdateWordBankItem(
                                                idx,
                                                e.target.value
                                            )
                                        }
                                    />
                                    <button
                                        type="button"
                                        className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                        onClick={() =>
                                            handleRemoveWordBankItem(idx)
                                        }
                                        aria-label={`Xóa từ ${opt.key}`}
                                    >
                                        <IconTrash size={13} />
                                    </button>
                                </div>
                            ))}

                            <div>
                                <button
                                    type="button"
                                    className={s.chipActionBtn}
                                    onClick={handleAddWordBankItem}
                                >
                                    <IconPlus size={13} />
                                    <span>Thêm từ vào ngân hàng</span>
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Synchronized Blank Answers Table */}
            {group.questions.length > 0 && (
                <div className={s.syncTableWrap}>
                    <table className={s.syncTable}>
                        <thead>
                            <tr>
                                <th style={{ width: 52 }}>Ô</th>
                                <th>Đáp án chấp nhận (kéo thả hoặc nhập)</th>
                                <th style={{ width: 170 }}>Giới hạn từ</th>
                                <th style={{ width: 72 }}>Điểm</th>
                                <th style={{ width: 42 }} />
                            </tr>
                        </thead>
                        <tbody>
                            {group.questions.map((q, idx) => {
                                const variants = parseAcceptedAnswers(
                                    q.correct_answer
                                )
                                return (
                                    <tr
                                        key={q.id ?? idx}
                                        className={`${activeRowIdx === idx ? s.highlightedRow : ''} ${dragOverIdx === idx ? s.dropActive : ''}`}
                                        onDragOver={(e) => {
                                            if (useWordBank) {
                                                e.preventDefault()
                                                setDragOverIdx(idx)
                                            }
                                        }}
                                        onDragLeave={() => setDragOverIdx(null)}
                                        onDrop={(e) => {
                                            if (!useWordBank) return
                                            e.preventDefault()
                                            setDragOverIdx(null)
                                            const droppedKey =
                                                e.dataTransfer.getData(
                                                    'text/plain'
                                                )
                                            if (droppedKey) {
                                                handleUpdateQuestionRow(idx, {
                                                    correct_answer: droppedKey,
                                                })
                                            }
                                        }}
                                    >
                                        <td>
                                            <span className={s.optionKeyBadge}>
                                                {idx + 1}
                                            </span>
                                        </td>
                                        <td>
                                            {useWordBank &&
                                            wordBank.length > 0 ? (
                                                <select
                                                    className={s.smallSelect}
                                                    value={
                                                        q.correct_answer || ''
                                                    }
                                                    onChange={(e) =>
                                                        handleUpdateQuestionRow(
                                                            idx,
                                                            {
                                                                correct_answer:
                                                                    e.target
                                                                        .value,
                                                            }
                                                        )
                                                    }
                                                    aria-label={`Chọn đáp án cho ô ${idx + 1}`}
                                                >
                                                    <option value="">
                                                        -- Chọn từ hoặc kéo thả
                                                        --
                                                    </option>
                                                    {wordBank.map((opt) => (
                                                        <option
                                                            key={opt.key}
                                                            value={opt.key}
                                                        >
                                                            {opt.key} —{' '}
                                                            {opt.text}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <div className={s.chipList}>
                                                    {variants.map(
                                                        (ans, vIdx) => (
                                                            <span
                                                                key={`${ans}-${vIdx}`}
                                                                className={
                                                                    s.answerChip
                                                                }
                                                            >
                                                                {ans}
                                                                <button
                                                                    type="button"
                                                                    className={
                                                                        s.chipRemoveBtn
                                                                    }
                                                                    onClick={() =>
                                                                        handleRemoveAnswerVariant(
                                                                            idx,
                                                                            vIdx
                                                                        )
                                                                    }
                                                                    aria-label={`Xóa đáp án ${ans}`}
                                                                >
                                                                    ×
                                                                </button>
                                                            </span>
                                                        )
                                                    )}
                                                    <input
                                                        className={
                                                            s.inlineInput
                                                        }
                                                        style={{
                                                            maxWidth: 180,
                                                        }}
                                                        value={
                                                            draftAnswers[idx] ??
                                                            ''
                                                        }
                                                        placeholder="Nhập & Enter..."
                                                        onChange={(e) =>
                                                            setDraftAnswers(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    [idx]: e
                                                                        .target
                                                                        .value,
                                                                })
                                                            )
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.preventDefault()
                                                                handleAddAnswerVariant(
                                                                    idx
                                                                )
                                                            }
                                                        }}
                                                        onBlur={() =>
                                                            handleAddAnswerVariant(
                                                                idx
                                                            )
                                                        }
                                                    />
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            <select
                                                className={s.smallSelect}
                                                style={{ width: '100%' }}
                                                value={
                                                    q.extra_metadata
                                                        ?.word_limit || ''
                                                }
                                                onChange={(e) =>
                                                    handleUpdateQuestionRow(
                                                        idx,
                                                        {
                                                            extra_metadata: {
                                                                ...(q.extra_metadata ??
                                                                    {}),
                                                                word_limit:
                                                                    e.target
                                                                        .value ||
                                                                    undefined,
                                                            },
                                                        }
                                                    )
                                                }
                                            >
                                                {WORD_LIMIT_PRESETS.map(
                                                    (wl) => (
                                                        <option
                                                            key={wl || 'none'}
                                                            value={wl}
                                                        >
                                                            {wl ||
                                                                'Không giới hạn'}
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </td>
                                        <td>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.5"
                                                className={s.inlineInput}
                                                value={q.points ?? 1}
                                                onChange={(e) =>
                                                    handleUpdateQuestionRow(
                                                        idx,
                                                        {
                                                            points:
                                                                parseFloat(
                                                                    e.target
                                                                        .value
                                                                ) || 0,
                                                        }
                                                    )
                                                }
                                            />
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                                onClick={() =>
                                                    handleRemoveBlankRow(idx)
                                                }
                                                title="Xóa ô trống"
                                                aria-label={`Xóa ô trống ${idx + 1}`}
                                            >
                                                <IconTrash size={13} />
                                            </button>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}
