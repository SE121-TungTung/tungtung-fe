import { useEffect, useState, type SyntheticEvent } from 'react'
import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'
import {
    SkillArea,
    DifficultyLevel,
    type TestSectionPartCreatePayload,
} from '@/types/test.types'
import {
    resolvePassageSelectionSnippet,
    type SelectedPassageSnippet,
    type TestBuilderActions,
} from './types'
import {
    IconArrowDown,
    IconArrowUp,
    IconClose,
    IconDuplicate,
    IconFileAudio,
    IconImage,
    IconPlus,
    IconTrash,
} from './BuilderIcons'
import TestQuestionGroupCard from './TestQuestionGroupCard'
import s from '../CreateTestPage.module.css'

interface TestPartCardProps {
    sIndex: number
    pIndex: number
    totalParts: number
    part: TestSectionPartCreatePayload
    skillArea: SkillArea
    uploadedFiles: Record<string, File>
    actions: TestBuilderActions
    mode?: 'light' | 'dark'
    isOpen: boolean
    onToggle: () => void
    openMap: Record<string, boolean>
    onToggleKey: (key: string) => void
    errorTargetIds?: Set<string>
}

export default function TestPartCard({
    sIndex,
    pIndex,
    totalParts,
    part,
    skillArea,
    uploadedFiles,
    actions,
    mode = 'light',
    isOpen,
    onToggle,
    openMap,
    onToggleKey,
    errorTargetIds,
}: TestPartCardProps) {
    const { confirm } = useDialog()
    const [selectedSnippet, setSelectedSnippet] =
        useState<SelectedPassageSnippet | null>(null)
    const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null)
    const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)

    const partId = `section-${sIndex}-part-${pIndex}`
    const audioKey = actions.getFileKey(part.id ?? '', 'audio')
    const imageKey = actions.getFileKey(part.id ?? '', 'image')
    const audioFile = uploadedFiles[audioKey]
    const imageFile = uploadedFiles[imageKey]

    useEffect(() => {
        if (!audioFile) {
            setAudioPreviewUrl(null)
            return
        }
        const url = URL.createObjectURL(audioFile)
        setAudioPreviewUrl(url)
        return () => {
            URL.revokeObjectURL(url)
        }
    }, [audioFile])

    useEffect(() => {
        if (!imageFile) {
            setImagePreviewUrl(null)
            return
        }
        const url = URL.createObjectURL(imageFile)
        setImagePreviewUrl(url)
        return () => {
            URL.revokeObjectURL(url)
        }
    }, [imageFile])

    const passageContent = part.passage?.text_content || ''
    const passageTitle = part.passage?.title || part.name
    const questionCount = part.question_groups.reduce(
        (sum, g) => sum + g.questions.length,
        0
    )

    const hasError = Boolean(
        errorTargetIds &&
        Array.from(errorTargetIds).some(
            (id) => id === partId || id.startsWith(`${partId}-`)
        )
    )

    const handlePassageSelection = (
        e: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const target = e.currentTarget
        if (
            typeof target.selectionStart !== 'number' ||
            typeof target.selectionEnd !== 'number'
        ) {
            return
        }
        const snippet = resolvePassageSelectionSnippet(
            passageContent,
            target.selectionStart,
            target.selectionEnd
        )
        if (snippet) {
            setSelectedSnippet(snippet)
        }
    }

    const handleDelete = async () => {
        const ok = await confirm(
            `Bạn có chắc muốn xóa "${part.name || `Part ${pIndex + 1}`}" cùng toàn bộ nhóm câu hỏi bên trong?`
        )
        if (ok) actions.handleRemovePart(sIndex, pIndex)
    }

    return (
        <CollapsibleCard
            id={partId}
            level="part"
            title={`Part ${pIndex + 1}: ${part.name || 'Chưa đặt tên'}`}
            badge={<span className={s.countBadge}>{questionCount} câu</span>}
            isOpen={isOpen}
            onToggle={onToggle}
            hasError={hasError}
            actions={
                <div className={s.cardActionGroup}>
                    {actions.handleMovePart && (
                        <>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={pIndex === 0}
                                onClick={() =>
                                    actions.handleMovePart?.(
                                        sIndex,
                                        pIndex,
                                        'up'
                                    )
                                }
                                title="Di chuyển lên"
                                aria-label="Di chuyển part lên"
                            >
                                <IconArrowUp size={14} />
                            </button>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={pIndex === totalParts - 1}
                                onClick={() =>
                                    actions.handleMovePart?.(
                                        sIndex,
                                        pIndex,
                                        'down'
                                    )
                                }
                                title="Di chuyển xuống"
                                aria-label="Di chuyển part xuống"
                            >
                                <IconArrowDown size={14} />
                            </button>
                        </>
                    )}
                    {actions.handleDuplicatePart && (
                        <button
                            type="button"
                            className={s.iconActionBtn}
                            onClick={() =>
                                actions.handleDuplicatePart?.(sIndex, pIndex)
                            }
                            title="Nhân bản part"
                            aria-label="Nhân bản part"
                        >
                            <IconDuplicate size={14} />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => void handleDelete()}
                        className={s.deleteBtn}
                        title="Xóa part"
                        aria-label="Xóa part"
                    >
                        <IconTrash size={14} />
                    </button>
                </div>
            }
        >
            <div className={s.formGrid}>
                <InputField
                    label="Tên part"
                    type="text"
                    mode={mode}
                    value={part.name}
                    onChange={(e) =>
                        actions.updatePart(sIndex, pIndex, {
                            name: e.target.value,
                        })
                    }
                />

                <InputField
                    label="Tiêu đề bài đọc / đoạn nghe"
                    type="text"
                    mode={mode}
                    value={part.passage?.title || ''}
                    onChange={(e) =>
                        actions.updatePartPassage(sIndex, pIndex, {
                            title: e.target.value,
                        })
                    }
                    placeholder="VD: The History of Coffee"
                />

                <InputField
                    label="Chủ đề"
                    type="text"
                    mode={mode}
                    value={part.passage?.topic || ''}
                    onChange={(e) =>
                        actions.updatePartPassage(sIndex, pIndex, {
                            topic: e.target.value,
                        })
                    }
                    placeholder="VD: Môi trường, Công nghệ"
                />

                <SelectField
                    label="Mức độ khó"
                    mode={mode}
                    value={
                        part.passage?.difficulty_level || DifficultyLevel.MEDIUM
                    }
                    onChange={(e) =>
                        actions.updatePartPassage(sIndex, pIndex, {
                            difficulty_level: e.target.value as DifficultyLevel,
                        })
                    }
                    options={Object.values(DifficultyLevel).map((level) => ({
                        label:
                            level.charAt(0).toUpperCase() +
                            level.slice(1).replace(/_/g, ' '),
                        value: level,
                    }))}
                />

                <InputField
                    className={s.fullWidth}
                    mode={mode}
                    label={
                        skillArea === SkillArea.LISTENING
                            ? 'Bản chép lời (Audio Script)'
                            : skillArea === SkillArea.SPEAKING
                              ? 'Nội dung gợi ý nói (Cue Card)'
                              : skillArea === SkillArea.WRITING
                                ? 'Đề bài viết (Writing Prompt)'
                                : 'Đoạn văn đọc (Reading Passage)'
                    }
                    enableMarkdown={true}
                    required={true}
                    value={part.passage?.text_content || ''}
                    onChange={(e) => {
                        setSelectedSnippet(null)
                        actions.updatePartPassage(sIndex, pIndex, {
                            text_content: e.target.value,
                        })
                    }}
                    onSelect={handlePassageSelection}
                    onMouseUp={handlePassageSelection}
                    onKeyUp={handlePassageSelection}
                    multiline={true}
                    rows={6}
                    placeholder={
                        skillArea === SkillArea.LISTENING
                            ? 'Nhập nội dung audio script...'
                            : skillArea === SkillArea.SPEAKING
                              ? 'Nhập nội dung cue card...'
                              : 'Nhập đoạn văn reading...'
                    }
                />

                {selectedSnippet && (
                    <div
                        className={`${s.fullWidth} ${s.selectionSnippetBanner}`}
                    >
                        <div className={s.snippetMetaRow}>
                            <span className={s.snippetBadge}>
                                {selectedSnippet.location || 'Đoạn vừa chọn'}
                            </span>
                            <span className={s.snippetHintText}>
                                Đã ghim từ bài đọc — bấm “Lấy đoạn bôi đen” ở
                                câu hỏi bên dưới để gắn làm dẫn chứng
                            </span>
                            <button
                                type="button"
                                className={s.snippetClearBtn}
                                onClick={() => setSelectedSnippet(null)}
                            >
                                Bỏ ghim
                            </button>
                        </div>
                        <p className={s.snippetQuotePreview}>
                            “{selectedSnippet.quote}”
                        </p>
                    </div>
                )}

                {/* Audio Upload for Listening */}
                {skillArea === SkillArea.LISTENING && (
                    <div className={`${s.formField} ${s.fullWidth}`}>
                        <div className={s.importControls}>
                            <label className={s.filePickerLabel}>
                                <IconFileAudio size={15} />
                                <span className={s.filePickerText}>
                                    {audioFile
                                        ? audioFile.name
                                        : 'Chọn file âm thanh (MP3/WAV)'}
                                </span>
                                <input
                                    type="file"
                                    accept="audio/*"
                                    className={s.hiddenFileInput}
                                    onChange={(e) => {
                                        const file = e.target.files?.[0] || null
                                        actions.handleFileUpload(
                                            sIndex,
                                            pIndex,
                                            'audio',
                                            file
                                        )
                                    }}
                                />
                            </label>

                            {audioFile && (
                                <button
                                    type="button"
                                    className={s.deleteBtn}
                                    onClick={() =>
                                        actions.handleRemoveFile(
                                            sIndex,
                                            pIndex,
                                            'audio'
                                        )
                                    }
                                    title="Gỡ file âm thanh"
                                    aria-label="Gỡ file âm thanh"
                                >
                                    <IconClose size={15} />
                                </button>
                            )}
                        </div>

                        {audioPreviewUrl && (
                            <div className={s.mediaPreviewBox}>
                                <p className={s.mediaPreviewLabel}>
                                    Xem trước âm thanh: {audioFile?.name}
                                </p>
                                <audio
                                    controls
                                    src={audioPreviewUrl}
                                    style={{ width: '100%', height: 34 }}
                                />
                            </div>
                        )}

                        <InputField
                            label="Hoặc dán URL âm thanh (bắt buộc khi xuất bản)"
                            type="text"
                            uiSize="sm"
                            mode={mode}
                            placeholder="https://example.com/audio.mp3"
                            value={part.passage?.audio_url || ''}
                            disabled={Boolean(audioFile)}
                            onChange={(e) =>
                                actions.updatePartPassage(sIndex, pIndex, {
                                    audio_url: e.target.value,
                                })
                            }
                        />
                    </div>
                )}

                {/* Image Upload for other skill areas */}
                {skillArea !== SkillArea.LISTENING && (
                    <div className={`${s.formField} ${s.fullWidth}`}>
                        <div className={s.importControls}>
                            <label className={s.filePickerLabel}>
                                <IconImage size={15} />
                                <span className={s.filePickerText}>
                                    {imageFile
                                        ? imageFile.name
                                        : 'Tải ảnh minh họa (Biểu đồ / Sơ đồ)'}
                                </span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className={s.hiddenFileInput}
                                    onChange={(e) => {
                                        const file = e.target.files?.[0] || null
                                        actions.handleFileUpload(
                                            sIndex,
                                            pIndex,
                                            'image',
                                            file
                                        )
                                    }}
                                />
                            </label>

                            {imageFile && (
                                <button
                                    type="button"
                                    className={s.deleteBtn}
                                    onClick={() =>
                                        actions.handleRemoveFile(
                                            sIndex,
                                            pIndex,
                                            'image'
                                        )
                                    }
                                    title="Gỡ hình ảnh"
                                    aria-label="Gỡ hình ảnh"
                                >
                                    <IconClose size={15} />
                                </button>
                            )}
                        </div>

                        {(imagePreviewUrl ||
                            (part.passage?.image_url &&
                                !part.passage.image_url.startsWith(
                                    'file:'
                                ))) && (
                            <div className={s.mediaPreviewBox}>
                                <img
                                    src={
                                        imagePreviewUrl ||
                                        part.passage?.image_url ||
                                        ''
                                    }
                                    alt="Xem trước hình ảnh part"
                                    className={s.mediaPreviewImage}
                                />
                                {imageFile && (
                                    <p className={s.mediaPreviewLabel}>
                                        {imageFile.name}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                )}

                <InputField
                    label="Hướng dẫn part (tùy chọn)"
                    enableMarkdown={true}
                    mode={mode}
                    value={part.instructions || ''}
                    multiline={true}
                    onChange={(e) =>
                        actions.updatePart(sIndex, pIndex, {
                            instructions: e.target.value,
                        })
                    }
                    className={s.fullWidth}
                />
            </div>

            {/* Question groups */}
            {part.question_groups.map((group, gIndex) => {
                const groupKey = `s-${sIndex}-p-${pIndex}-g-${gIndex}`
                return (
                    <TestQuestionGroupCard
                        key={group.id ?? gIndex}
                        sIndex={sIndex}
                        pIndex={pIndex}
                        gIndex={gIndex}
                        totalGroups={part.question_groups.length}
                        group={group}
                        actions={actions}
                        skillArea={skillArea}
                        passageTitle={passageTitle}
                        passageContent={passageContent}
                        partImageUrl={
                            imagePreviewUrl || part.passage?.image_url || null
                        }
                        selectedPassageSnippet={selectedSnippet}
                        mode={mode}
                        isOpen={Boolean(openMap[groupKey])}
                        onToggle={() => onToggleKey(groupKey)}
                        hasError={Boolean(
                            errorTargetIds?.has(
                                `section-${sIndex}-part-${pIndex}-group-${gIndex}`
                            )
                        )}
                    />
                )
            })}

            <ButtonGhost
                size="sm"
                className={s.addBlockBtn}
                leftIcon={<IconPlus size={14} />}
                onClick={() => actions.handleAddQuestionGroup(sIndex, pIndex)}
            >
                Thêm nhóm câu hỏi
            </ButtonGhost>
        </CollapsibleCard>
    )
}
