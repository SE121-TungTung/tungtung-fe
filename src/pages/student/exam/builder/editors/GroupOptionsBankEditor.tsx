import {
    QuestionType,
    type QuestionGroupCreatePayload,
} from '@/types/test.types'
import {
    extractParagraphLabelsFromPassage,
    generateLetterRangeOptions,
    nextOptionKey,
    romanNumeral,
    type KeyTextOption,
} from '../builderSerializers'
import { IconPlus, IconSparkles, IconTrash } from '../BuilderIcons'
import s from './BuilderEditors.module.css'

interface GroupOptionsBankEditorProps {
    group: QuestionGroupCreatePayload
    passageContent: string
    partImageUrl?: string | null
    onUpdateGroup: (patch: Partial<QuestionGroupCreatePayload>) => void
}

export default function GroupOptionsBankEditor({
    group,
    passageContent,
    partImageUrl,
    onUpdateGroup,
}: GroupOptionsBankEditorProps) {
    const type = group.question_type
    const isHeadings = type === QuestionType.MATCHING_HEADINGS
    const isInfo = type === QuestionType.MATCHING_INFORMATION
    const isFeatures = type === QuestionType.MATCHING_FEATURES
    const isDiagram = type === QuestionType.DIAGRAM_LABELING

    if (!isHeadings && !isInfo && !isFeatures && !isDiagram) {
        return null
    }

    const metaKey = isHeadings ? 'headings' : 'options'
    const currentItems: KeyTextOption[] = (() => {
        const raw = group.metadata?.[metaKey]
        return Array.isArray(raw) ? raw : []
    })()

    const saveItems = (items: KeyTextOption[]) => {
        onUpdateGroup({
            metadata: {
                ...(group.metadata ?? {}),
                [metaKey]: items,
            },
        })
    }

    const handleAddItem = () => {
        const nextKey = isHeadings
            ? romanNumeral(currentItems.length + 1)
            : nextOptionKey(currentItems.length)
        saveItems([
            ...currentItems,
            {
                key: nextKey,
                text: isInfo ? `Paragraph ${nextKey}` : '',
            },
        ])
    }

    const handleUpdateItem = (idx: number, text: string) => {
        saveItems(
            currentItems.map((item, i) =>
                i === idx ? { ...item, text } : item
            )
        )
    }

    const handleRemoveItem = (idx: number) => {
        saveItems(
            currentItems
                .filter((_, i) => i !== idx)
                .map((item, i) => ({
                    ...item,
                    key: isHeadings ? romanNumeral(i + 1) : nextOptionKey(i),
                }))
        )
    }

    const handleScanParagraphs = () => {
        const detected = extractParagraphLabelsFromPassage(passageContent)
        if (detected.length > 0) {
            saveItems(detected)
        } else {
            saveItems(generateLetterRangeOptions('A', 'F', 'Paragraph '))
        }
    }

    const diagramWordBankEnabled = Boolean(group.metadata?.diagram_word_bank)
    const effectiveDiagramUrl =
        (group.image_url && !group.image_url.startsWith('file:')
            ? group.image_url
            : '') ||
        (partImageUrl && !partImageUrl.startsWith('file:') ? partImageUrl : '')

    return (
        <div className={s.editorPanel}>
            <div className={s.panelHeader}>
                <div>
                    <h4 className={s.panelTitle}>
                        {isHeadings
                            ? 'Danh sách Tiêu đề dùng chung (List of Headings)'
                            : isInfo
                              ? 'Danh sách Đoạn văn dùng để ghép (A, B, C...)'
                              : isFeatures
                                ? 'Danh sách Đối tượng / Đặc điểm dùng chung'
                                : 'Ảnh sơ đồ & Ngân hàng nhãn (Diagram Labeling)'}
                    </h4>
                    <p className={s.panelHint}>
                        {isHeadings
                            ? 'Các câu hỏi bên dưới sẽ chọn trực tiếp từ danh sách tiêu đề i, ii, iii này.'
                            : isInfo
                              ? 'Tự động quét nhãn đoạn từ bài đọc phía trên hoặc chọn dải nhanh.'
                              : isFeatures
                                ? 'Khai báo danh sách người / năm / đối tượng A, B, C... dùng chung cho toàn nhóm.'
                                : 'Đính kèm ảnh sơ đồ riêng cho nhóm (hoặc dùng lại ảnh của Part) và bật Word Bank nếu cần.'}
                    </p>
                </div>
            </div>

            {isDiagram && (
                <>
                    <input
                        className={s.inlineInput}
                        value={group.image_url || ''}
                        placeholder="Dán URL ảnh sơ đồ riêng cho nhóm (để trống nếu dùng ảnh của Part)"
                        onChange={(e) =>
                            onUpdateGroup({ image_url: e.target.value })
                        }
                    />
                    {effectiveDiagramUrl && (
                        <img
                            src={effectiveDiagramUrl}
                            alt="Xem trước sơ đồ"
                            className={s.diagramPreview}
                        />
                    )}
                    <label className={s.inlineToggle}>
                        <input
                            type="checkbox"
                            checked={diagramWordBankEnabled}
                            onChange={(e) =>
                                onUpdateGroup({
                                    metadata: {
                                        ...(group.metadata ?? {}),
                                        diagram_word_bank: e.target.checked,
                                    },
                                })
                            }
                        />
                        <span>
                            Dùng Word Bank chữ cái (A, B, C...) cho nhãn
                        </span>
                    </label>
                </>
            )}

            {isInfo && (
                <div className={s.toolRow}>
                    <button
                        type="button"
                        className={s.chipActionBtn}
                        onClick={handleScanParagraphs}
                    >
                        <IconSparkles size={13} />
                        <span>Quét nhãn đoạn từ bài đọc</span>
                    </button>
                    {(['E', 'F', 'G', 'H'] as const).map((end) => (
                        <button
                            key={end}
                            type="button"
                            className={s.chipActionBtn}
                            onClick={() =>
                                saveItems(
                                    generateLetterRangeOptions(
                                        'A',
                                        end,
                                        'Paragraph '
                                    )
                                )
                            }
                        >
                            Dải A–{end}
                        </button>
                    ))}
                </div>
            )}

            {(!isDiagram || diagramWordBankEnabled) && (
                <div className={s.wordBankGrid}>
                    {currentItems.map((item, idx) => (
                        <div
                            key={`${item.key}-${idx}`}
                            className={s.wordBankRow}
                        >
                            <span className={s.optionKeyBadge}>{item.key}</span>
                            <input
                                className={s.inlineInput}
                                value={item.text}
                                placeholder={
                                    isHeadings
                                        ? `Nội dung heading ${item.key}`
                                        : isInfo
                                          ? `Mô tả đoạn ${item.key}`
                                          : `Tên đối tượng ${item.key}`
                                }
                                onChange={(e) =>
                                    handleUpdateItem(idx, e.target.value)
                                }
                            />
                            <button
                                type="button"
                                className={`${s.miniIconBtn} ${s.miniDangerBtn}`}
                                onClick={() => handleRemoveItem(idx)}
                                aria-label={`Xóa mục ${item.key}`}
                            >
                                <IconTrash size={13} />
                            </button>
                        </div>
                    ))}
                    <div>
                        <button
                            type="button"
                            className={s.chipActionBtn}
                            onClick={handleAddItem}
                        >
                            <IconPlus size={13} />
                            <span>
                                {isHeadings
                                    ? `Thêm heading (${romanNumeral(currentItems.length + 1)})`
                                    : `Thêm mục (${nextOptionKey(currentItems.length)})`}
                            </span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
