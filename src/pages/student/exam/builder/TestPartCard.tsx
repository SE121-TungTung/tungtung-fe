import { useEffect, useState, type SyntheticEvent } from 'react'
import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'
import { testApi } from '@/lib/test'
import {
    SkillArea,
    DifficultyLevel,
    type TestSectionPartCreatePayload,
} from '@/types/test.types'
import { DIFFICULTY_LEVEL_OPTIONS, getPartCopy } from './builderPresets'
import {
    resolvePassageSelectionSnippet,
    resolvePassageSnippetFromText,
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
    const [transcribing, setTranscribing] = useState(false)
    const [suggestingTranscript, setSuggestingTranscript] = useState(false)
    const [listeningNotice, setListeningNotice] = useState<string | null>(null)

    const isObjectiveSkill =
        skillArea === SkillArea.READING || skillArea === SkillArea.LISTENING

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
    const partCopy = getPartCopy(skillArea)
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

    const handleTranscribeAudio = async () => {
        const audioUrl = (part.passage?.audio_url || '').trim()
        if (!audioFile && !audioUrl.startsWith('http')) {
            setListeningNotice(
                'Vui lòng chọn file audio hoặc nhập URL âm thanh http(s) trước.'
            )
            return
        }
        setListeningNotice(null)
        setTranscribing(true)
        try {
            const res = audioFile
                ? await testApi.transcribeListeningAudio({ file: audioFile })
                : await testApi.transcribeListeningAudio({ audioUrl })
            actions.updatePartPassage(sIndex, pIndex, {
                text_content: res.transcript,
            })
            setListeningNotice('Đã tạo transcript từ audio thành công.')
        } catch (err) {
            setListeningNotice(
                err instanceof Error
                    ? err.message
                    : 'Không thể tạo transcript từ audio.'
            )
        } finally {
            setTranscribing(false)
        }
    }

    const handleSuggestFromTranscript = async () => {
        const transcript = (part.passage?.text_content || '').trim()
        if (!transcript) {
            setListeningNotice(
                'Vui lòng nhập hoặc tạo transcript trước khi gợi ý đáp án.'
            )
            return
        }
        setListeningNotice(null)
        setSuggestingTranscript(true)
        try {
            let appliedCount = 0
            for (let gIdx = 0; gIdx < part.question_groups.length; gIdx += 1) {
                const group = part.question_groups[gIdx]
                const missingQs = group.questions
                    .map((q, qIdx) => ({ q, qIdx }))
                    .filter(({ q }) => !(q.correct_answer || '').trim())
                if (missingQs.length === 0) continue

                const suggestions = await testApi.suggestAnswers({
                    questions: missingQs.map(({ q, qIdx }) => ({
                        question_id: q.id || String(qIdx),
                        question_type: q.question_type,
                        question_text: q.question_text,
                        options: q.options ?? [],
                    })),
                    passage_title: passageTitle,
                    passage_content: transcript,
                    group_instructions: group.instructions,
                })
                const byId = new Map(
                    suggestions.map((sg) => [String(sg.question_id), sg])
                )
                missingQs.forEach(({ q, qIdx }) => {
                    const sg = byId.get(q.id || String(qIdx))
                    if (!sg?.correct_answer) return
                    appliedCount += 1
                    actions.updateQuestion(sIndex, pIndex, gIdx, qIdx, {
                        extra_metadata: {
                            ...(q.extra_metadata ?? {}),
                            ai_review_meta: {
                                ...(q.extra_metadata?.ai_review_meta ?? {}),
                                suggested_answer: sg.correct_answer,
                                confidence: sg.confidence,
                                evidence_quote: sg.evidence_quote || null,
                                reasoning: sg.reasoning || null,
                                answer_source: 'ai_inferred',
                            },
                        },
                    })
                })
            }
            setListeningNotice(
                appliedCount > 0
                    ? `Đã gắn gợi ý đáp án từ transcript cho ${appliedCount} câu hỏi.`
                    : 'Không tìm thấy câu nào thiếu đáp án hoặc AI chưa đủ dẫn chứng.'
            )
        } catch (err) {
            setListeningNotice(
                err instanceof Error
                    ? err.message
                    : 'Không thể gợi ý đáp án từ transcript.'
            )
        } finally {
            setSuggestingTranscript(false)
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
                    placeholder={partCopy.namePlaceholder}
                    onChange={(e) =>
                        actions.updatePart(sIndex, pIndex, {
                            name: e.target.value,
                        })
                    }
                />

                <InputField
                    label={partCopy.titleLabel}
                    type="text"
                    mode={mode}
                    value={part.passage?.title || ''}
                    onChange={(e) =>
                        actions.updatePartPassage(sIndex, pIndex, {
                            title: e.target.value,
                        })
                    }
                    placeholder={partCopy.titlePlaceholder}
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
                    placeholder={partCopy.topicPlaceholder}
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
                    options={DIFFICULTY_LEVEL_OPTIONS}
                />

                <InputField
                    className={s.fullWidth}
                    mode={mode}
                    label={partCopy.contentLabel}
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
                    onTextSelect={(text) => {
                        const snippet = resolvePassageSnippetFromText(
                            passageContent,
                            text
                        )
                        if (snippet) {
                            setSelectedSnippet(snippet)
                        }
                    }}
                    multiline={true}
                    rows={6}
                    placeholder={partCopy.contentPlaceholder}
                />

                {isObjectiveSkill && selectedSnippet && (
                    <div
                        className={`${s.fullWidth} ${s.selectionSnippetBanner}`}
                    >
                        <div className={s.snippetMetaRow}>
                            <span className={s.snippetBadge}>
                                {selectedSnippet.location || 'Đoạn vừa chọn'}
                            </span>
                            <span className={s.snippetHintText}>
                                Đoạn trích đã chọn từ bài đọc. Ở câu hỏi tương
                                ứng bên dưới, bấm “Gắn đoạn trích làm dẫn chứng”
                                để dùng làm dẫn chứng trong lời giải.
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

                        <div
                            style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: 8,
                                marginTop: 8,
                            }}
                        >
                            <ButtonGhost
                                size="xs"
                                loading={transcribing}
                                disabled={
                                    !audioFile &&
                                    !(part.passage?.audio_url || '')
                                        .trim()
                                        .startsWith('http')
                                }
                                onClick={() => void handleTranscribeAudio()}
                            >
                                Tạo transcript từ audio
                            </ButtonGhost>
                            <ButtonPrimary
                                size="xs"
                                loading={suggestingTranscript}
                                disabled={
                                    !(part.passage?.text_content || '').trim()
                                }
                                onClick={() =>
                                    void handleSuggestFromTranscript()
                                }
                            >
                                Gợi ý đáp án từ transcript
                            </ButtonPrimary>
                        </div>

                        {listeningNotice && (
                            <p
                                style={{
                                    margin: '6px 0 0',
                                    fontSize: 12.5,
                                    color: 'var(--color-text-secondary)',
                                }}
                            >
                                {listeningNotice}
                            </p>
                        )}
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
                                        : partCopy.imageUploadLabel}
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
                    placeholder={partCopy.instructionsPlaceholder}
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
