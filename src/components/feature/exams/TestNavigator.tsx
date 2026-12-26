import type { TestSectionCreatePayload } from '@/types/test.types'
import {
    IconCollapseAll,
    IconExpandAll,
} from '@/pages/student/exam/builder/BuilderIcons'
import s from './TestNavigator.module.css'

interface TestNavigatorProps {
    sections: TestSectionCreatePayload[]
    activeTarget?: string
    errorTargetIds?: Set<string>
    warningTargetIds?: Set<string>
    allExpanded?: boolean
    onToggleAll?: (expand: boolean) => void
    onNavigate: (
        sectionIndex: number,
        partIndex?: number,
        groupIndex?: number
    ) => void
}

export default function TestNavigator({
    sections,
    activeTarget,
    errorTargetIds,
    warningTargetIds,
    allExpanded = false,
    onToggleAll,
    onNavigate,
}: TestNavigatorProps) {
    const countSectionQuestions = (sec: TestSectionCreatePayload) =>
        sec.parts.reduce(
            (sum, p) =>
                sum +
                p.question_groups.reduce(
                    (gSum, g) => gSum + g.questions.length,
                    0
                ),
            0
        )

    const countPartQuestions = (
        part: TestSectionCreatePayload['parts'][number]
    ) => part.question_groups.reduce((sum, g) => sum + g.questions.length, 0)

    const sectionHasError = (sIndex: number) => {
        if (!errorTargetIds || errorTargetIds.size === 0) return false
        const prefix = `section-${sIndex}`
        for (const id of errorTargetIds) {
            if (id === prefix || id.startsWith(`${prefix}-`)) return true
        }
        return false
    }

    const partHasError = (sIndex: number, pIndex: number) => {
        if (!errorTargetIds || errorTargetIds.size === 0) return false
        const prefix = `section-${sIndex}-part-${pIndex}`
        for (const id of errorTargetIds) {
            if (id === prefix || id.startsWith(`${prefix}-`)) return true
        }
        return false
    }

    const sectionHasWarning = (sIndex: number) => {
        if (!warningTargetIds || warningTargetIds.size === 0) return false
        const prefix = `section-${sIndex}`
        for (const id of warningTargetIds) {
            if (id === prefix || id.startsWith(`${prefix}-`)) return true
        }
        return false
    }

    const partHasWarning = (sIndex: number, pIndex: number) => {
        if (!warningTargetIds || warningTargetIds.size === 0) return false
        const prefix = `section-${sIndex}-part-${pIndex}`
        for (const id of warningTargetIds) {
            if (id === prefix || id.startsWith(`${prefix}-`)) return true
        }
        return false
    }

    return (
        <aside className={s.navigator} aria-label="Cấu trúc bài thi">
            <div className={s.sticky}>
                <div className={s.headerRow}>
                    <h3 className={s.title}>Nội dung bài thi</h3>
                    {onToggleAll && sections.length > 0 && (
                        <button
                            type="button"
                            className={s.toggleAllBtn}
                            onClick={() => onToggleAll(!allExpanded)}
                            title={
                                allExpanded
                                    ? 'Thu gọn tất cả'
                                    : 'Mở rộng tất cả'
                            }
                        >
                            {allExpanded ? (
                                <IconCollapseAll size={13} />
                            ) : (
                                <IconExpandAll size={13} />
                            )}
                            <span>{allExpanded ? 'Thu gọn' : 'Mở hết'}</span>
                        </button>
                    )}
                </div>

                <div className={s.list}>
                    {sections.length === 0 ? (
                        <p className={s.emptyHint}>Chưa có phần thi nào.</p>
                    ) : (
                        sections.map((section, sIndex) => {
                            const sId = `section-${sIndex}`
                            const isSecActive = activeTarget === sId
                            const sHasErr = sectionHasError(sIndex)
                            const sHasWarn =
                                !sHasErr && sectionHasWarning(sIndex)
                            const sCount = countSectionQuestions(section)

                            return (
                                <div
                                    key={section.id ?? sIndex}
                                    className={s.sectionItem}
                                >
                                    <button
                                        type="button"
                                        className={`${s.sectionBtn} ${isSecActive ? s.active : ''}`}
                                        onClick={() => onNavigate(sIndex)}
                                    >
                                        <span className={s.badge}>
                                            {sIndex + 1}
                                        </span>
                                        <span className={s.itemText}>
                                            {section.name ||
                                                `Section ${sIndex + 1}`}
                                        </span>
                                        {sHasErr && (
                                            <span
                                                className={s.errorDot}
                                                title="Có lỗi cần sửa"
                                            />
                                        )}
                                        {sHasWarn && (
                                            <span
                                                className={s.warningDot}
                                                title="Có mục cần rà soát"
                                            />
                                        )}
                                        <span className={s.countPill}>
                                            {sCount}
                                        </span>
                                    </button>

                                    {section.parts.length > 0 && (
                                        <div className={s.parts}>
                                            {section.parts.map(
                                                (part, pIndex) => {
                                                    const pId = `section-${sIndex}-part-${pIndex}`
                                                    const isPartActive =
                                                        activeTarget === pId
                                                    const pHasErr =
                                                        partHasError(
                                                            sIndex,
                                                            pIndex
                                                        )
                                                    const pHasWarn =
                                                        !pHasErr &&
                                                        partHasWarning(
                                                            sIndex,
                                                            pIndex
                                                        )
                                                    const pCount =
                                                        countPartQuestions(part)
                                                    return (
                                                        <button
                                                            key={
                                                                part.id ??
                                                                pIndex
                                                            }
                                                            type="button"
                                                            className={`${s.partBtn} ${isPartActive ? s.partActive : ''} ${pHasErr ? s.partError : ''}`}
                                                            onClick={() =>
                                                                onNavigate(
                                                                    sIndex,
                                                                    pIndex
                                                                )
                                                            }
                                                        >
                                                            <span
                                                                className={
                                                                    s.partDot
                                                                }
                                                                aria-hidden="true"
                                                            />
                                                            <span
                                                                className={
                                                                    s.itemText
                                                                }
                                                            >
                                                                {part.name ||
                                                                    `Part ${pIndex + 1}`}
                                                            </span>
                                                            {pHasErr && (
                                                                <span
                                                                    className={
                                                                        s.errorDot
                                                                    }
                                                                    title="Có lỗi cần sửa"
                                                                />
                                                            )}
                                                            {pHasWarn && (
                                                                <span
                                                                    className={
                                                                        s.warningDot
                                                                    }
                                                                    title="Có mục cần rà soát"
                                                                />
                                                            )}
                                                            <span
                                                                className={
                                                                    s.countPill
                                                                }
                                                            >
                                                                {pCount}
                                                            </span>
                                                        </button>
                                                    )
                                                }
                                            )}
                                        </div>
                                    )}
                                </div>
                            )
                        })
                    )}
                </div>
            </div>
        </aside>
    )
}
