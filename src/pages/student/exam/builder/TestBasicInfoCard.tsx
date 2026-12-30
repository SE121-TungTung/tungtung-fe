import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { DifficultyLevel, TestType } from '@/types/test.types'
import { DIFFICULTY_FILTER_OPTIONS } from '@/components/feature/exams/bank/bankLabels'
import { getBasicInfoPlaceholders, TEST_TYPE_OPTIONS } from './builderPresets'
import type { TestBasicInfo } from './types'
import s from '../CreateTestPage.module.css'

interface TestBasicInfoCardProps {
    basicInfo: TestBasicInfo
    onChange: (data: Partial<TestBasicInfo>) => void
    mode?: 'light' | 'dark'
    hasError?: boolean
}

export default function TestBasicInfoCard({
    basicInfo,
    onChange,
    mode = 'light',
    hasError = false,
}: TestBasicInfoCardProps) {
    const placeholders = getBasicInfoPlaceholders(basicInfo.testType)

    return (
        <div id="basic-info" style={{ scrollMarginTop: 96 }}>
            <Card
                title="Thông tin cơ bản"
                variant="glass"
                mode={mode}
                className={s.glassCard}
                style={
                    hasError
                        ? {
                              borderColor: 'var(--color-brand-secondary)',
                              boxShadow: '0 0 0 2px rgba(214, 40, 57, 0.14)',
                          }
                        : undefined
                }
            >
                <div className={s.basicInfoGrid}>
                    <InputField
                        className={s.colSpan8}
                        label="Tiêu đề bài thi"
                        required={true}
                        type="text"
                        mode={mode}
                        value={basicInfo.title}
                        onChange={(e) => onChange({ title: e.target.value })}
                        placeholder={placeholders.title}
                    />

                    <SelectField
                        className={s.colSpan4}
                        label="Loại bài thi"
                        mode={mode}
                        value={basicInfo.testType || ''}
                        onChange={(e) =>
                            onChange({
                                testType: (e.target.value as TestType) || null,
                            })
                        }
                        options={TEST_TYPE_OPTIONS}
                    />

                    <InputField
                        className={s.colSpan4}
                        label="Thời gian làm bài (phút)"
                        type="number"
                        mode={mode}
                        value={basicInfo.timeLimitMinutes}
                        onChange={(e) =>
                            onChange({
                                timeLimitMinutes: parseInt(e.target.value) || 0,
                            })
                        }
                        min="1"
                    />

                    <InputField
                        className={s.colSpan4}
                        label="Điểm đạt (%)"
                        type="number"
                        mode={mode}
                        value={basicInfo.passingScore}
                        onChange={(e) =>
                            onChange({
                                passingScore: parseInt(e.target.value) || 0,
                            })
                        }
                        min="0"
                        max="100"
                    />

                    <InputField
                        className={s.colSpan4}
                        label="Số lần làm tối đa"
                        type="number"
                        mode={mode}
                        value={basicInfo.maxAttempts}
                        onChange={(e) =>
                            onChange({
                                maxAttempts: parseInt(e.target.value) || 1,
                            })
                        }
                        min="1"
                    />

                    <InputField
                        className={s.colSpan6}
                        label="Thời gian mở đề"
                        type="datetime-local"
                        mode={mode}
                        value={basicInfo.startTime}
                        onChange={(e) =>
                            onChange({ startTime: e.target.value })
                        }
                    />

                    <InputField
                        className={s.colSpan6}
                        label="Thời gian đóng đề"
                        type="datetime-local"
                        mode={mode}
                        value={basicInfo.endTime}
                        onChange={(e) => onChange({ endTime: e.target.value })}
                    />

                    <InputField
                        className={s.colSpan12}
                        label="Mô tả ngắn"
                        multiline={true}
                        rows={2}
                        mode={mode}
                        value={basicInfo.description}
                        onChange={(e) =>
                            onChange({ description: e.target.value })
                        }
                        placeholder={placeholders.description}
                    />

                    <InputField
                        label="Hướng dẫn làm bài"
                        multiline={true}
                        enableMarkdown={true}
                        mode={mode}
                        className={s.colSpan12}
                        value={basicInfo.instructions}
                        onChange={(e) =>
                            onChange({ instructions: e.target.value })
                        }
                        placeholder={placeholders.instructions}
                    />

                    <div className={`${s.colSpan12} ${s.checkboxGroup}`}>
                        <label className={s.checkboxLabel}>
                            <input
                                type="checkbox"
                                checked={basicInfo.randomizeQuestions}
                                onChange={(e) =>
                                    onChange({
                                        randomizeQuestions: e.target.checked,
                                    })
                                }
                            />
                            <span>Xáo trộn thứ tự câu hỏi</span>
                        </label>

                        <label className={s.checkboxLabel}>
                            <input
                                type="checkbox"
                                checked={basicInfo.showResultsImmediately}
                                onChange={(e) =>
                                    onChange({
                                        showResultsImmediately:
                                            e.target.checked,
                                    })
                                }
                            />
                            <span>Hiển thị kết quả ngay sau khi nộp</span>
                        </label>

                        <label className={s.checkboxLabel}>
                            <input
                                type="checkbox"
                                checked={basicInfo.aiGradingEnabled}
                                onChange={(e) =>
                                    onChange({
                                        aiGradingEnabled: e.target.checked,
                                    })
                                }
                            />
                            <span>Bật chấm điểm AI (Writing / Speaking)</span>
                        </label>

                        <label className={s.checkboxLabel}>
                            <input
                                type="checkbox"
                                checked={Boolean(basicInfo.difficultyOverride)}
                                onChange={(e) =>
                                    onChange({
                                        difficultyOverride: e.target.checked,
                                        difficultyLevel: e.target.checked
                                            ? (basicInfo.difficultyLevel ??
                                              DifficultyLevel.MEDIUM)
                                            : null,
                                    })
                                }
                            />
                            <span>
                                Tự thiết lập độ khó / Target Band (ghi đè hiệu
                                chuẩn tự động)
                            </span>
                        </label>
                    </div>

                    {basicInfo.difficultyOverride && (
                        <>
                            <SelectField
                                className={s.colSpan4}
                                label="Mức độ khó"
                                mode={mode}
                                value={
                                    basicInfo.difficultyLevel ??
                                    DifficultyLevel.MEDIUM
                                }
                                onChange={(e) =>
                                    onChange({
                                        difficultyLevel: e.target
                                            .value as DifficultyLevel,
                                    })
                                }
                                options={DIFFICULTY_FILTER_OPTIONS.map(
                                    (opt) => ({
                                        value: opt.value,
                                        label: `${opt.label} (${opt.band})`,
                                    })
                                )}
                            />
                            <InputField
                                className={s.colSpan4}
                                label="Band tối thiểu"
                                type="number"
                                mode={mode}
                                min="0"
                                max="9"
                                step="0.5"
                                value={basicInfo.targetBandMin ?? ''}
                                onChange={(e) =>
                                    onChange({
                                        targetBandMin:
                                            e.target.value === ''
                                                ? null
                                                : Number(e.target.value),
                                    })
                                }
                                placeholder="5.5"
                            />
                            <InputField
                                className={s.colSpan4}
                                label="Band tối đa"
                                type="number"
                                mode={mode}
                                min="0"
                                max="9"
                                step="0.5"
                                value={basicInfo.targetBandMax ?? ''}
                                onChange={(e) =>
                                    onChange({
                                        targetBandMax:
                                            e.target.value === ''
                                                ? null
                                                : Number(e.target.value),
                                    })
                                }
                                placeholder="6.5"
                            />
                        </>
                    )}
                </div>
            </Card>
        </div>
    )
}
