import React, { useEffect, useMemo, useState } from 'react'
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ReferenceLine,
} from 'recharts'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import { buildIccIifSeries, thetaToBand } from '@/utils/irt'
import { CAT_QUESTION_TYPE_LABELS } from '@/utils/catBank'
import type {
    AdaptiveSkillArea,
    QuestionIRT,
    QuestionOption,
} from '@/types/adaptive-quiz'
import { useDialog } from '@/hooks/useDialog'
import { Modal } from '@/components/core/Modal'

interface CatQuestionEditorModalProps {
    question: QuestionIRT | null
    isOpen: boolean
    onClose: () => void
    onSaved: () => void
}

const SUPPORTED_SKILLS: AdaptiveSkillArea[] = [
    'reading',
    'listening',
    'grammar',
    'vocabulary',
]

const DEFAULT_OPTIONS: QuestionOption[] = [
    { id: 'A', text: '' },
    { id: 'B', text: '' },
    { id: 'C', text: '' },
    { id: 'D', text: '' },
]

const TTS_VOICES = [
    { value: 'en-GB-SoniaNeural', label: 'British Female (Sonia)' },
    { value: 'en-GB-RyanNeural', label: 'British Male (Ryan)' },
    { value: 'en-AU-NatashaNeural', label: 'Australian Female (Natasha)' },
    { value: 'en-AU-WilliamNeural', label: 'Australian Male (William)' },
    { value: 'en-US-JennyNeural', label: 'US Female (Jenny)' },
    { value: 'en-US-GuyNeural', label: 'US Male (Guy)' },
]

function normalizeOptionsForEditor(
    raw: QuestionIRT['options']
): QuestionOption[] {
    if (!raw) return DEFAULT_OPTIONS.map((o) => ({ ...o }))
    if (typeof raw === 'object' && !Array.isArray(raw)) {
        const entries = Object.entries(raw as Record<string, unknown>)
        if (entries.length === 0) {
            return DEFAULT_OPTIONS.map((o) => ({ ...o }))
        }
        return entries.map(([key, val]) => {
            if (typeof val === 'string') {
                return { id: String(key), text: val }
            }
            const obj = (val ?? {}) as Record<string, unknown>
            return {
                id: String(obj.id ?? obj.key ?? obj.value ?? key),
                text: String(obj.text ?? obj.label ?? obj.content ?? ''),
            }
        })
    }
    if (!Array.isArray(raw) || raw.length === 0) {
        return DEFAULT_OPTIONS.map((o) => ({ ...o }))
    }
    return raw.map((opt, idx) => {
        if (typeof opt === 'string') {
            return { id: String.fromCharCode(65 + idx), text: opt }
        }
        const obj = opt as Record<string, unknown>
        return {
            id: String(
                obj.id ?? obj.key ?? obj.value ?? String.fromCharCode(65 + idx)
            ),
            text: String(obj.text ?? obj.label ?? obj.content ?? ''),
        }
    })
}

const labelStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontSize: '0.8rem',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
}

const hintStyle: React.CSSProperties = {
    fontSize: '0.73rem',
    fontWeight: 400,
    lineHeight: 1.4,
    color: 'var(--color-text-muted)',
}

const inputStyle: React.CSSProperties = {
    padding: '0.5rem 0.65rem',
    borderRadius: 8,
    border: '1px solid var(--color-border-medium)',
    fontSize: '0.875rem',
    fontFamily: 'inherit',
    background: 'var(--glass-subcard-bg)',
    color: 'var(--color-text-primary)',
}

export const CatQuestionEditorModal: React.FC<CatQuestionEditorModalProps> = ({
    question,
    isOpen,
    onClose,
    onSaved,
}) => {
    const { alert, confirm } = useDialog()
    const isEdit = Boolean(question)
    const meta = (question?.extra_metadata ?? {}) as Record<string, unknown>

    const [title, setTitle] = useState(question?.title ?? '')
    const [skillArea, setSkillArea] = useState<AdaptiveSkillArea>(
        (question?.skill_area ?? 'reading') as AdaptiveSkillArea
    )
    const [questionType, setQuestionType] = useState(
        question?.question_type ?? 'multiple_choice'
    )
    const [difficultyLevel, setDifficultyLevel] = useState(
        question?.difficulty_level ?? 'medium'
    )
    const [passageTitle, setPassageTitle] = useState(
        question?.passage_title ?? String(meta.passage_title ?? '')
    )
    const [passageText, setPassageText] = useState(
        question?.passage_text ??
            String(meta.passage_text ?? meta.transcript ?? '')
    )
    const [questionText, setQuestionText] = useState(
        question?.question_text ?? ''
    )
    const [options, setOptions] = useState<QuestionOption[]>(
        question
            ? normalizeOptionsForEditor(question.options)
            : DEFAULT_OPTIONS.map((o) => ({ ...o }))
    )
    const [correctAnswer, setCorrectAnswer] = useState(
        question ? (question.correct_answer ?? '') : 'A'
    )
    const [explanation, setExplanation] = useState(question?.explanation ?? '')
    const [audioUrl, setAudioUrl] = useState(question?.audio_url ?? '')
    const [ttsVoice, setTtsVoice] = useState(
        String(meta.tts_voice ?? 'en-GB-SoniaNeural')
    )

    const [irtAStr, setIrtAStr] = useState(
        String(question?.irt_discrimination ?? 1.25)
    )
    const [irtBStr, setIrtBStr] = useState(
        String(question?.irt_difficulty ?? 0.0)
    )
    const [irtCStr, setIrtCStr] = useState(
        String(question?.irt_guessing ?? 0.25)
    )
    const [eligible, setEligible] = useState(question?.is_cat_eligible ?? true)
    const [calibrated, setCalibrated] = useState(
        question?.irt_calibrated ?? false
    )

    const [isSaving, setIsSaving] = useState(false)
    const [isUploadingAudio, setIsUploadingAudio] = useState(false)
    const [isGeneratingAudio, setIsGeneratingAudio] = useState(false)

    // Keep editor state synchronized when switching question or reopening modal
    useEffect(() => {
        if (!isOpen) return
        const nextMeta = (question?.extra_metadata ?? {}) as Record<
            string,
            unknown
        >
        setTitle(question?.title ?? '')
        setSkillArea((question?.skill_area ?? 'reading') as AdaptiveSkillArea)
        setQuestionType(question?.question_type ?? 'multiple_choice')
        setDifficultyLevel(question?.difficulty_level ?? 'medium')
        setPassageTitle(
            question?.passage_title ?? String(nextMeta.passage_title ?? '')
        )
        setPassageText(
            question?.passage_text ??
                String(nextMeta.passage_text ?? nextMeta.transcript ?? '')
        )
        setQuestionText(question?.question_text ?? '')
        setOptions(
            question
                ? normalizeOptionsForEditor(question.options)
                : DEFAULT_OPTIONS.map((o) => ({ ...o }))
        )
        setCorrectAnswer(question ? (question.correct_answer ?? '') : 'A')
        setExplanation(question?.explanation ?? '')
        setAudioUrl(question?.audio_url ?? '')
        setTtsVoice(String(nextMeta.tts_voice ?? 'en-GB-SoniaNeural'))
        setIrtAStr(String(question?.irt_discrimination ?? 1.25))
        setIrtBStr(String(question?.irt_difficulty ?? 0.0))
        setIrtCStr(String(question?.irt_guessing ?? 0.25))
        setEligible(question?.is_cat_eligible ?? true)
        setCalibrated(question?.irt_calibrated ?? false)
    }, [question, isOpen])

    const parsedA = Number(irtAStr)
    const parsedB = Number(irtBStr)
    const parsedC = Number(irtCStr)

    const irtA =
        irtAStr.trim() !== '' && Number.isFinite(parsedA)
            ? Math.min(4.0, Math.max(0.1, parsedA))
            : 1.25
    const irtB =
        irtBStr.trim() !== '' && Number.isFinite(parsedB)
            ? Math.min(4.0, Math.max(-4.0, parsedB))
            : 0.0
    const irtC =
        irtCStr.trim() !== '' && Number.isFinite(parsedC)
            ? Math.min(0.5, Math.max(0.0, parsedC))
            : 0.25

    const isUnsupportedSkill = !SUPPORTED_SKILLS.includes(skillArea)
    const isUnsupportedType = !(questionType in CAT_QUESTION_TYPE_LABELS)

    const liveCurveData = useMemo(
        () => buildIccIifSeries(irtA, irtB, irtC),
        [irtA, irtB, irtC]
    )

    const needsOptions = [
        'multiple_choice',
        'matching_headings',
        'matching_information',
        'matching_features',
    ].includes(questionType)

    const handleOptionChange = (
        idx: number,
        field: 'id' | 'text',
        value: string
    ) => {
        setOptions((prev) =>
            prev.map((opt, i) => (i === idx ? { ...opt, [field]: value } : opt))
        )
    }

    const handleAddOption = () => {
        const nextId = String.fromCharCode(65 + options.length)
        setOptions((prev) => [...prev, { id: nextId, text: '' }])
    }

    const handleRemoveOption = (idx: number) => {
        setOptions((prev) => prev.filter((_, i) => i !== idx))
    }

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault()

        if (isUnsupportedSkill || isUnsupportedType) {
            await alert(
                'Câu hỏi này có kỹ năng hoặc dạng câu hỏi chưa hỗ trợ CAT. Vui lòng chọn lại kỹ năng/dạng hợp lệ trước khi lưu.'
            )
            return
        }

        if (
            irtAStr.trim() === '' ||
            !Number.isFinite(parsedA) ||
            parsedA < 0.1 ||
            parsedA > 4.0
        ) {
            await alert('Độ phân biệt (a) phải nằm trong khoảng 0.1 đến 4.0.')
            return
        }
        if (
            irtBStr.trim() === '' ||
            !Number.isFinite(parsedB) ||
            parsedB < -4.0 ||
            parsedB > 4.0
        ) {
            await alert('Độ khó (b) phải nằm trong khoảng -4.0 đến +4.0.')
            return
        }
        if (
            irtCStr.trim() === '' ||
            !Number.isFinite(parsedC) ||
            parsedC < 0.0 ||
            parsedC > 0.5
        ) {
            await alert(
                'Xác suất đoán mò (c) phải nằm trong khoảng 0.0 đến 0.5.'
            )
            return
        }

        setIsSaving(true)
        try {
            const payload = {
                title: title.trim(),
                skill_area: skillArea,
                question_type: questionType,
                difficulty_level: difficultyLevel,
                question_text: questionText.trim(),
                options: needsOptions
                    ? options.filter((o) => o.text.trim())
                    : questionType === 'true_false_not_given'
                      ? [
                            { id: 'TRUE', text: 'True' },
                            { id: 'FALSE', text: 'False' },
                            { id: 'NOT GIVEN', text: 'Not Given' },
                        ]
                      : questionType === 'yes_no_not_given'
                        ? [
                              { id: 'YES', text: 'Yes' },
                              { id: 'NO', text: 'No' },
                              { id: 'NOT GIVEN', text: 'Not Given' },
                          ]
                        : [],
                correct_answer: correctAnswer.trim(),
                explanation: explanation.trim() || null,
                passage_title: passageTitle.trim() || null,
                passage_text:
                    skillArea === 'listening'
                        ? null
                        : passageText.trim() || null,
                transcript:
                    skillArea === 'listening'
                        ? passageText.trim() || null
                        : null,
                audio_url: audioUrl.trim() || null,
                irt_discrimination: parsedA,
                irt_difficulty: parsedB,
                irt_guessing: parsedC,
                is_cat_eligible: eligible,
                irt_calibrated: calibrated,
            }

            if (question) {
                await adaptiveQuizApi.updateQuestion(question.id, payload)
            } else {
                await adaptiveQuizApi.createQuestion(payload)
            }
            onSaved()
            onClose()
        } catch (err: unknown) {
            await alert(
                err instanceof Error ? err.message : 'Không thể lưu câu hỏi CAT'
            )
        } finally {
            setIsSaving(false)
        }
    }

    const handleDelete = async () => {
        if (!question) return
        const ok = await confirm({
            title: 'Xóa câu hỏi CAT',
            message: `Bạn có chắc muốn xóa mềm câu hỏi "${question.title}" khỏi ngân hàng CAT?`,
            confirmText: 'Xóa',
            cancelText: 'Hủy',
            type: 'danger',
        })
        if (!ok) return
        setIsSaving(true)
        try {
            await adaptiveQuizApi.deleteQuestion(question.id)
            onSaved()
            onClose()
        } catch (err: unknown) {
            await alert(
                err instanceof Error ? err.message : 'Không thể xóa câu hỏi'
            )
        } finally {
            setIsSaving(false)
        }
    }

    const handleAudioFileUpload = async (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = e.target.files?.[0]
        if (!file || !question) return
        setIsUploadingAudio(true)
        try {
            const updated = await adaptiveQuizApi.uploadQuestionAudio(
                question.id,
                file
            )
            setAudioUrl(updated.audio_url ?? '')
            onSaved()
            await alert('Đã tải audio lên Cloudinary thành công!')
        } catch (err: unknown) {
            await alert(
                err instanceof Error ? err.message : 'Lỗi tải file audio'
            )
        } finally {
            setIsUploadingAudio(false)
            e.target.value = ''
        }
    }

    const handleGenerateTts = async () => {
        if (!question) return
        setIsGeneratingAudio(true)
        try {
            const updated = await adaptiveQuizApi.generateQuestionAudio(
                question.id,
                { transcript: passageText.trim(), voice: ttsVoice }
            )
            setAudioUrl(updated.audio_url ?? '')
            onSaved()
            await alert('Đã sinh audio TTS và tải lên Cloudinary!')
        } catch (err: unknown) {
            await alert(
                err instanceof Error ? err.message : 'Không thể sinh audio TTS'
            )
        } finally {
            setIsGeneratingAudio(false)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={
                isEdit
                    ? 'Chỉnh sửa câu hỏi CAT & tham số IRT'
                    : 'Thêm câu hỏi CAT mới'
            }
            size="lg"
        >
            <form
                onSubmit={handleSave}
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)',
                    gap: '1.25rem',
                }}
            >
                {/* Left Column: Question Content */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                    }}
                >
                    {(isUnsupportedSkill || isUnsupportedType) && (
                        <div
                            role="alert"
                            style={{
                                padding: '0.65rem 0.85rem',
                                borderRadius: 10,
                                border: '1px solid rgba(214, 40, 57, 0.35)',
                                background: 'rgba(214, 40, 57, 0.08)',
                                color: 'var(--color-text-primary)',
                                fontSize: '0.78rem',
                                lineHeight: 1.45,
                            }}
                        >
                            Câu hỏi này hiện có kỹ năng hoặc dạng câu hỏi chưa
                            hỗ trợ chấm tự động cho CAT. Vui lòng chọn lại kỹ
                            năng (Reading / Listening / Grammar / Vocabulary) và
                            dạng câu hỏi hợp lệ trước khi lưu.
                        </div>
                    )}

                    <label style={labelStyle}>
                        <span>Tiêu đề câu hỏi</span>
                        <input
                            type="text"
                            required
                            minLength={2}
                            style={inputStyle}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="VD: CAT Reading - Renewable Grids"
                        />
                    </label>

                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr 1fr',
                            gap: '0.6rem',
                        }}
                    >
                        <label style={labelStyle}>
                            <span>Kỹ năng</span>
                            <select
                                style={inputStyle}
                                value={skillArea}
                                onChange={(e) =>
                                    setSkillArea(
                                        e.target.value as AdaptiveSkillArea
                                    )
                                }
                            >
                                {isUnsupportedSkill && (
                                    <option value={skillArea}>
                                        {skillArea} (Không hỗ trợ CAT)
                                    </option>
                                )}
                                <option value="reading">Reading</option>
                                <option value="listening">Listening</option>
                                <option value="grammar">Grammar</option>
                                <option value="vocabulary">Vocabulary</option>
                            </select>
                        </label>
                        <label style={labelStyle}>
                            <span>Dạng câu hỏi</span>
                            <select
                                style={inputStyle}
                                value={questionType}
                                onChange={(e) =>
                                    setQuestionType(e.target.value)
                                }
                            >
                                {isUnsupportedType && (
                                    <option value={questionType}>
                                        {questionType} (Không hỗ trợ CAT)
                                    </option>
                                )}
                                {Object.entries(CAT_QUESTION_TYPE_LABELS).map(
                                    ([val, lbl]) => (
                                        <option key={val} value={val}>
                                            {lbl}
                                        </option>
                                    )
                                )}
                            </select>
                        </label>
                        <label style={labelStyle}>
                            <span>Mức độ</span>
                            <select
                                style={inputStyle}
                                value={difficultyLevel}
                                onChange={(e) =>
                                    setDifficultyLevel(e.target.value)
                                }
                            >
                                <option value="very_easy">Very Easy</option>
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                                <option value="very_hard">Very Hard</option>
                            </select>
                        </label>
                    </div>

                    {(skillArea === 'reading' || skillArea === 'listening') && (
                        <>
                            {skillArea === 'reading' && (
                                <label style={labelStyle}>
                                    <span>Tiêu đề đoạn văn</span>
                                    <input
                                        type="text"
                                        style={inputStyle}
                                        value={passageTitle}
                                        onChange={(e) =>
                                            setPassageTitle(e.target.value)
                                        }
                                    />
                                </label>
                            )}
                            <label style={labelStyle}>
                                <span>
                                    {skillArea === 'listening'
                                        ? 'Transcript (dùng để sinh TTS Cloudinary, ẩn khi thi)'
                                        : 'Nội dung đoạn văn (Passage)'}
                                </span>
                                <textarea
                                    rows={3}
                                    style={inputStyle}
                                    value={passageText}
                                    onChange={(e) =>
                                        setPassageText(e.target.value)
                                    }
                                />
                            </label>
                        </>
                    )}

                    <label style={labelStyle}>
                        <span>Nội dung câu hỏi</span>
                        <textarea
                            rows={2}
                            required
                            style={inputStyle}
                            value={questionText}
                            onChange={(e) => setQuestionText(e.target.value)}
                        />
                    </label>

                    {needsOptions && (
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: '0.8rem',
                                        fontWeight: 500,
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    Các phương án lựa chọn
                                </span>
                                <button
                                    type="button"
                                    onClick={handleAddOption}
                                    style={{
                                        fontSize: '0.75rem',
                                        border: '1px solid var(--color-border-medium)',
                                        background: 'var(--glass-subcard-bg)',
                                        color: 'var(--color-text-primary)',
                                        borderRadius: 6,
                                        padding: '2px 8px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    + Thêm lựa chọn
                                </button>
                            </div>
                            {options.map((opt, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: '56px 1fr 32px',
                                        gap: 6,
                                    }}
                                >
                                    <input
                                        type="text"
                                        style={inputStyle}
                                        value={opt.id}
                                        onChange={(e) =>
                                            handleOptionChange(
                                                idx,
                                                'id',
                                                e.target.value
                                            )
                                        }
                                    />
                                    <input
                                        type="text"
                                        style={inputStyle}
                                        placeholder={`Nội dung đáp án ${opt.id}`}
                                        value={opt.text}
                                        onChange={(e) =>
                                            handleOptionChange(
                                                idx,
                                                'text',
                                                e.target.value
                                            )
                                        }
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveOption(idx)}
                                        aria-label="Xóa lựa chọn"
                                        style={{
                                            border: '1px solid var(--color-border-soft)',
                                            background:
                                                'var(--glass-subcard-bg)',
                                            borderRadius: 6,
                                            cursor: 'pointer',
                                            color: 'var(--color-brand-secondary)',
                                        }}
                                    >
                                        ×
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 2fr',
                            gap: '0.6rem',
                        }}
                    >
                        <label style={labelStyle}>
                            <span>Đáp án đúng</span>
                            <input
                                type="text"
                                required
                                style={inputStyle}
                                value={correctAnswer}
                                onChange={(e) =>
                                    setCorrectAnswer(e.target.value)
                                }
                            />
                        </label>
                        <label style={labelStyle}>
                            <span>Giải thích</span>
                            <input
                                type="text"
                                style={inputStyle}
                                value={explanation}
                                onChange={(e) => setExplanation(e.target.value)}
                            />
                        </label>
                    </div>

                    {skillArea === 'listening' && (
                        <div
                            style={{
                                padding: '0.75rem',
                                borderRadius: 10,
                                border: '1px solid var(--color-border-medium)',
                                background: 'var(--glass-subcard-bg)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.5rem',
                            }}
                        >
                            <label style={labelStyle}>
                                <span>Audio URL (Cloudinary)</span>
                                <input
                                    type="url"
                                    style={inputStyle}
                                    value={audioUrl}
                                    onChange={(e) =>
                                        setAudioUrl(e.target.value)
                                    }
                                    placeholder="https://res.cloudinary.com/..."
                                />
                            </label>
                            {audioUrl && (
                                <audio
                                    controls
                                    src={audioUrl}
                                    style={{ width: '100%', height: 34 }}
                                />
                            )}
                            {question && (
                                <div
                                    style={{
                                        display: 'flex',
                                        gap: 6,
                                        flexWrap: 'wrap',
                                        alignItems: 'center',
                                    }}
                                >
                                    <label
                                        style={{
                                            padding: '0.35rem 0.65rem',
                                            borderRadius: 8,
                                            border: '1px solid var(--color-border-medium)',
                                            background: 'var(--glass-panel-bg)',
                                            color: 'var(--color-text-primary)',
                                            fontSize: '0.75rem',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {isUploadingAudio
                                            ? 'Đang tải...'
                                            : 'Tải MP3 lên'}
                                        <input
                                            type="file"
                                            accept=".mp3,.wav,.m4a,.ogg"
                                            hidden
                                            disabled={isUploadingAudio}
                                            onChange={handleAudioFileUpload}
                                        />
                                    </label>
                                    <select
                                        style={{
                                            ...inputStyle,
                                            padding: '0.32rem 0.5rem',
                                            fontSize: '0.75rem',
                                        }}
                                        value={ttsVoice}
                                        onChange={(e) =>
                                            setTtsVoice(e.target.value)
                                        }
                                    >
                                        {TTS_VOICES.map((v) => (
                                            <option
                                                key={v.value}
                                                value={v.value}
                                            >
                                                {v.label}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        disabled={isGeneratingAudio}
                                        onClick={handleGenerateTts}
                                        style={{
                                            padding: '0.35rem 0.65rem',
                                            borderRadius: 8,
                                            border: 'none',
                                            background:
                                                'var(--color-brand-primary)',
                                            color: 'var(--color-text-on-primary)',
                                            fontSize: '0.75rem',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {isGeneratingAudio
                                            ? 'Đang tạo TTS...'
                                            : 'Tạo Audio TTS (Cloudinary)'}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Right Column: IRT Params & Live ICC/IIF */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                    }}
                >
                    <label style={labelStyle}>
                        <span>Độ phân biệt a [0.1 – 4.0]</span>
                        <input
                            type="number"
                            step="0.05"
                            min="0.1"
                            max="4.0"
                            style={inputStyle}
                            value={irtAStr}
                            onChange={(e) => setIrtAStr(e.target.value)}
                        />
                        <span style={hintStyle}>
                            Độ dốc phân loại học viên giỏi/yếu. Mức chuẩn: 0.8 –
                            2.5 (càng cao càng phân biệt rõ).
                        </span>
                    </label>
                    <label style={labelStyle}>
                        <span>Độ khó b [-4.0 – 4.0]</span>
                        <input
                            type="number"
                            step="0.05"
                            min="-4.0"
                            max="4.0"
                            style={inputStyle}
                            value={irtBStr}
                            onChange={(e) => setIrtBStr(e.target.value)}
                        />
                        <span style={hintStyle}>
                            Năng lực θ có xác suất đúng ở mức giữa (≈ IELTS Band{' '}
                            {thetaToBand(irtB).toFixed(1)}). Âm = dễ, 0 = TB,
                            Dương = khó.
                        </span>
                    </label>
                    <label style={labelStyle}>
                        <span>Xác suất đoán mò c [0.0 – 0.5]</span>
                        <input
                            type="number"
                            step="0.01"
                            min="0.0"
                            max="0.5"
                            style={inputStyle}
                            value={irtCStr}
                            onChange={(e) => setIrtCStr(e.target.value)}
                        />
                        <span style={hintStyle}>
                            Tỷ lệ chọn đúng ngẫu nhiên. Trắc nghiệm 4 chọn:
                            ~0.25; TFNG/YNNG: ~0.33; Điền từ: 0.00.
                        </span>
                    </label>

                    <label
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: '0.82rem',
                            color: 'var(--color-text-primary)',
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={eligible}
                            onChange={(e) => setEligible(e.target.checked)}
                        />
                        Đưa vào CAT Pool (is_cat_eligible)
                    </label>
                    <label
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: '0.82rem',
                            color: 'var(--color-text-primary)',
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={calibrated}
                            onChange={(e) => setCalibrated(e.target.checked)}
                        />
                        Đã hiệu chuẩn (irt_calibrated)
                    </label>

                    <div
                        style={{
                            padding: '0.75rem',
                            borderRadius: 10,
                            border: '1px solid var(--color-border-soft)',
                            background: 'var(--glass-subcard-bg)',
                        }}
                    >
                        <div
                            style={{
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                marginBottom: 6,
                                color: 'var(--color-text-primary)',
                            }}
                        >
                            Xem trước trực tiếp ICC P(θ) &amp; Fisher Info I(θ)
                        </div>
                        <div style={{ width: '100%', height: 210 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={liveCurveData}>
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="var(--color-border-soft)"
                                    />
                                    <XAxis
                                        dataKey="theta"
                                        type="number"
                                        domain={[-4, 4]}
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--color-text-secondary)',
                                        }}
                                    />
                                    <YAxis
                                        yAxisId="p"
                                        domain={[0, 1]}
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--color-text-secondary)',
                                        }}
                                        tickFormatter={(v) =>
                                            `${Math.round(Number(v) * 100)}%`
                                        }
                                    />
                                    <YAxis
                                        yAxisId="i"
                                        orientation="right"
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--color-text-secondary)',
                                        }}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: 8,
                                            fontSize: 12,
                                            background:
                                                'var(--color-surface-card)',
                                            border: '1px solid var(--color-border-soft)',
                                            color: 'var(--color-text-primary)',
                                        }}
                                    />
                                    <ReferenceLine
                                        yAxisId="p"
                                        x={Number(irtB.toFixed(2))}
                                        stroke="var(--color-text-muted)"
                                        strokeDasharray="3 3"
                                    />
                                    <Line
                                        yAxisId="p"
                                        type="monotone"
                                        dataKey="probability"
                                        name="Xác suất đúng P(θ)"
                                        stroke="var(--color-brand-primary)"
                                        strokeWidth={2}
                                        dot={false}
                                        isAnimationActive={false}
                                    />
                                    <Line
                                        yAxisId="i"
                                        type="monotone"
                                        dataKey="info"
                                        name="Thông tin Fisher I(θ)"
                                        stroke="var(--color-brand-secondary)"
                                        strokeWidth={2}
                                        dot={false}
                                        isAnimationActive={false}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <div
                            style={{
                                marginTop: 8,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 3,
                                fontSize: '0.72rem',
                                lineHeight: 1.4,
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            <span>
                                <strong
                                    style={{
                                        color: 'var(--color-brand-primary)',
                                        fontWeight: 600,
                                    }}
                                >
                                    Đường xanh P(θ):
                                </strong>{' '}
                                xác suất học viên có năng lực θ trả lời đúng câu
                                hỏi này.
                            </span>
                            <span>
                                <strong
                                    style={{
                                        color: 'var(--color-brand-secondary)',
                                        fontWeight: 600,
                                    }}
                                >
                                    Đường đỏ I(θ):
                                </strong>{' '}
                                lượng thông tin Fisher (đạt đỉnh quanh θ ≈ b —
                                vùng năng lực câu hỏi đo chính xác nhất).
                            </span>
                        </div>
                    </div>

                    <div
                        style={{
                            marginTop: 'auto',
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            paddingTop: '0.5rem',
                        }}
                    >
                        {isEdit ? (
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={handleDelete}
                                style={{
                                    padding: '0.5rem 0.9rem',
                                    borderRadius: 8,
                                    border: '1px solid rgba(214,40,57,0.4)',
                                    background: 'var(--glass-subcard-bg)',
                                    color: 'var(--color-brand-secondary)',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                Xóa mềm
                            </button>
                        ) : (
                            <span />
                        )}
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={onClose}
                                style={{
                                    padding: '0.5rem 0.9rem',
                                    borderRadius: 8,
                                    border: '1px solid var(--color-border-medium)',
                                    background: 'var(--glass-subcard-bg)',
                                    color: 'var(--color-text-primary)',
                                    cursor: 'pointer',
                                }}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving}
                                style={{
                                    padding: '0.5rem 1.1rem',
                                    borderRadius: 8,
                                    border: 'none',
                                    background: 'var(--color-brand-primary)',
                                    color: 'var(--color-text-on-primary)',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                {isSaving
                                    ? 'Đang lưu...'
                                    : isEdit
                                      ? 'Lưu thay đổi'
                                      : 'Tạo câu hỏi'}
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </Modal>
    )
}

export default CatQuestionEditorModal
