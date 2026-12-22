import CollapsibleCard from '@/components/common/card/CollapsibleCard'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { useDialog } from '@/hooks/useDialog'
import { SkillArea, type TestSectionCreatePayload } from '@/types/test.types'
import type { TestBuilderActions } from './types'
import {
    IconArrowDown,
    IconArrowUp,
    IconDuplicate,
    IconPlus,
    IconTrash,
} from './BuilderIcons'
import TestPartCard from './TestPartCard'
import s from '../CreateTestPage.module.css'

interface TestSectionCardProps {
    sIndex: number
    totalSections: number
    section: TestSectionCreatePayload
    uploadedFiles: Record<string, File>
    actions: TestBuilderActions
    mode?: 'light' | 'dark'
    isOpen: boolean
    onToggle: () => void
    openMap: Record<string, boolean>
    onToggleKey: (key: string) => void
    errorTargetIds?: Set<string>
}

export default function TestSectionCard({
    sIndex,
    totalSections,
    section,
    uploadedFiles,
    actions,
    mode = 'light',
    isOpen,
    onToggle,
    openMap,
    onToggleKey,
    errorTargetIds,
}: TestSectionCardProps) {
    const { confirm } = useDialog()
    const sectionId = `section-${sIndex}`
    const totalQuestions = section.parts.reduce(
        (sum, p) =>
            sum +
            p.question_groups.reduce((gSum, g) => gSum + g.questions.length, 0),
        0
    )

    const hasError = Boolean(
        errorTargetIds &&
        Array.from(errorTargetIds).some(
            (id) => id === sectionId || id.startsWith(`${sectionId}-`)
        )
    )

    const handleDelete = async () => {
        if (totalSections <= 1) return
        const ok = await confirm(
            `Bạn có chắc muốn xóa "${section.name || `Section ${sIndex + 1}`}" cùng toàn bộ part và câu hỏi bên trong?`
        )
        if (ok) actions.handleRemoveSection(sIndex)
    }

    return (
        <CollapsibleCard
            id={sectionId}
            level="section"
            title={`Phần ${sIndex + 1}: ${section.name || 'Chưa đặt tên'}`}
            badge={
                <span className={s.countBadge}>
                    {section.parts.length} part · {totalQuestions} câu
                </span>
            }
            isOpen={isOpen}
            onToggle={onToggle}
            hasError={hasError}
            actions={
                <div className={s.cardActionGroup}>
                    {actions.handleMoveSection && (
                        <>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={sIndex === 0}
                                onClick={() =>
                                    actions.handleMoveSection?.(sIndex, 'up')
                                }
                                title="Di chuyển lên"
                                aria-label="Di chuyển phần thi lên"
                            >
                                <IconArrowUp size={15} />
                            </button>
                            <button
                                type="button"
                                className={s.iconActionBtn}
                                disabled={sIndex === totalSections - 1}
                                onClick={() =>
                                    actions.handleMoveSection?.(sIndex, 'down')
                                }
                                title="Di chuyển xuống"
                                aria-label="Di chuyển phần thi xuống"
                            >
                                <IconArrowDown size={15} />
                            </button>
                        </>
                    )}
                    {actions.handleDuplicateSection && (
                        <button
                            type="button"
                            className={s.iconActionBtn}
                            onClick={() =>
                                actions.handleDuplicateSection?.(sIndex)
                            }
                            title="Nhân bản phần thi"
                            aria-label="Nhân bản phần thi"
                        >
                            <IconDuplicate size={14} />
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={totalSections <= 1}
                        onClick={() => void handleDelete()}
                        className={s.deleteBtn}
                        title="Xóa phần thi"
                        aria-label="Xóa phần thi"
                    >
                        <IconTrash size={15} />
                    </button>
                </div>
            }
        >
            <div className={s.formGrid}>
                <InputField
                    label="Tên phần thi"
                    type="text"
                    mode={mode}
                    value={section.name}
                    onChange={(e) =>
                        actions.updateSection(sIndex, {
                            name: e.target.value,
                        })
                    }
                    placeholder="VD: Reading Section"
                />

                <SelectField
                    label="Kỹ năng"
                    mode={mode}
                    value={section.skill_area}
                    onChange={(e) =>
                        actions.updateSection(sIndex, {
                            skill_area: e.target.value as SkillArea,
                        })
                    }
                    options={Object.values(SkillArea).map((area) => ({
                        label: area.charAt(0).toUpperCase() + area.slice(1),
                        value: area,
                    }))}
                />

                <InputField
                    label="Thời gian giới hạn (phút, tùy chọn)"
                    type="number"
                    mode={mode}
                    value={section.time_limit_minutes || ''}
                    onChange={(e) =>
                        actions.updateSection(sIndex, {
                            time_limit_minutes: e.target.value
                                ? parseInt(e.target.value)
                                : undefined,
                        })
                    }
                    placeholder="Để trống nếu không giới hạn"
                />

                <InputField
                    label="Hướng dẫn phần thi (tùy chọn)"
                    enableMarkdown={true}
                    mode={mode}
                    className={s.fullWidth}
                    multiline={true}
                    value={section.instructions || ''}
                    onChange={(e) =>
                        actions.updateSection(sIndex, {
                            instructions: e.target.value,
                        })
                    }
                />
            </div>

            {/* Parts list */}
            {section.parts.map((part, pIndex) => {
                const partKey = `s-${sIndex}-p-${pIndex}`
                return (
                    <TestPartCard
                        key={part.id ?? pIndex}
                        sIndex={sIndex}
                        pIndex={pIndex}
                        totalParts={section.parts.length}
                        part={part}
                        skillArea={section.skill_area}
                        uploadedFiles={uploadedFiles}
                        actions={actions}
                        mode={mode}
                        isOpen={Boolean(openMap[partKey])}
                        onToggle={() => onToggleKey(partKey)}
                        openMap={openMap}
                        onToggleKey={onToggleKey}
                        errorTargetIds={errorTargetIds}
                    />
                )
            })}

            <ButtonGhost
                size="sm"
                className={s.addBlockBtn}
                leftIcon={<IconPlus size={14} />}
                onClick={() => actions.handleAddPart(sIndex)}
            >
                Thêm Part mới
            </ButtonGhost>
        </CollapsibleCard>
    )
}
