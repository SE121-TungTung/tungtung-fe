import { useEffect, useId, useRef, useState } from 'react'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import { DifficultyLevel, SkillArea } from '@/types/test.types'
import type { BankFacetsResponse } from '@/types/contentBank.types'
import {
    DIFFICULTY_FILTER_OPTIONS,
    formatFacetLabel,
    formatQuestionTypeChip,
    SKILL_FILTER_OPTIONS,
} from './bankLabels'
import s from './ExamFilterBar.module.css'

export type HubMode = 'full' | 'section'
export type FullTestSort = 'newest' | 'difficulty_asc' | 'difficulty_desc'

export interface ExamFilterState {
    mode: HubMode
    skill: SkillArea | null
    part: number | null // Reading 1-3, Listening 1-4, Writing 1-2, Speaking 1=Topics 2=CueCards
    difficulty: DifficultyLevel | null
    search: string
    questionTypes: string[]
    source: string | null
    status: 'all' | 'unseen' | 'attempted'
    chartType: string | null
    essayType: string | null
    category: string | null
    hasSampleEssay: boolean
    sort: FullTestSort
}

interface ExamFilterBarProps {
    state: ExamFilterState
    facets: BankFacetsResponse | null
    displayMode: 'grid' | 'list'
    uiMode: 'light' | 'dark'
    activeFilterCount: number
    showViewToggle: boolean
    onChange: (patch: Partial<ExamFilterState>) => void
    onDisplayModeChange: (mode: 'grid' | 'list') => void
    onClearAll: () => void
    onOpenRandomModal: () => void
}

const HUB_MODE_ITEMS: SegItem[] = [
    { label: 'Full Test', value: 'full' },
    { label: 'Luyện Bài lẻ', value: 'section' },
]

const DISPLAY_MODE_ITEMS: SegItem[] = [
    {
        label: (
            <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
        ),
        value: 'grid',
    },
    {
        label: (
            <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
        ),
        value: 'list',
    },
]

function getPartPills(
    skill: SkillArea | null
): Array<{ value: number | null; label: string }> {
    if (skill === SkillArea.READING) {
        return [
            { value: null, label: 'Tất cả Passage' },
            { value: 1, label: 'Passage 1' },
            { value: 2, label: 'Passage 2' },
            { value: 3, label: 'Passage 3' },
        ]
    }
    if (skill === SkillArea.LISTENING) {
        return [
            { value: null, label: 'Tất cả Part' },
            { value: 1, label: 'Part 1' },
            { value: 2, label: 'Part 2' },
            { value: 3, label: 'Part 3' },
            { value: 4, label: 'Part 4' },
        ]
    }
    if (skill === SkillArea.WRITING) {
        return [
            { value: null, label: 'Tất cả Task' },
            { value: 1, label: 'Task 1' },
            { value: 2, label: 'Task 2' },
        ]
    }
    if (skill === SkillArea.SPEAKING) {
        return [
            { value: 1, label: 'Part 1 (Topics)' },
            { value: 2, label: 'Part 2 & 3 (Cue Cards)' },
        ]
    }
    return []
}

export default function ExamFilterBar({
    state,
    facets,
    displayMode,
    uiMode,
    activeFilterCount,
    showViewToggle,
    onChange,
    onDisplayModeChange,
    onClearAll,
    onOpenRandomModal,
}: ExamFilterBarProps) {
    const [filtersExpanded, setFiltersExpanded] = useState(false)
    const triggerRef = useRef<HTMLButtonElement | null>(null)
    const panelId = useId()

    useEffect(() => {
        if (!filtersExpanded) return
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setFiltersExpanded(false)
                triggerRef.current?.focus()
            }
        }
        document.addEventListener('keydown', handleKey)
        return () => document.removeEventListener('keydown', handleKey)
    }, [filtersExpanded])

    const toggleQuestionType = (qt: string) => {
        const next = state.questionTypes.includes(qt)
            ? state.questionTypes.filter((x) => x !== qt)
            : [...state.questionTypes, qt]
        onChange({ questionTypes: next })
    }

    const partPills = state.mode === 'section' ? getPartPills(state.skill) : []
    const showSecondaryRow =
        state.mode === 'section' ||
        state.skill !== null ||
        activeFilterCount > 0

    const showWritingSubtypes =
        state.mode === 'section' &&
        state.skill === SkillArea.WRITING &&
        Boolean(
            facets &&
            (facets.chart_types.length > 0 || facets.essay_types.length > 0)
        )

    const writingChartOptions =
        state.part === 2 ? [] : (facets?.chart_types ?? [])
    const writingEssayOptions =
        state.part === 1 ? [] : (facets?.essay_types ?? [])

    return (
        <div className={s.wrapper} data-testid="exam-filter-bar">
            <div
                className={s.rowPrimary}
                role="toolbar"
                aria-label="Thanh điều khiển kho đề IELTS"
            >
                <div className={s.leftCluster}>
                    <SegmentedControl
                        items={HUB_MODE_ITEMS}
                        value={state.mode}
                        onChange={(val) => {
                            const nextMode = val as HubMode
                            onChange({
                                mode: nextMode,
                                skill:
                                    nextMode === 'section' && !state.skill
                                        ? SkillArea.READING
                                        : state.skill,
                                part:
                                    nextMode === 'section' &&
                                    state.skill === SkillArea.SPEAKING
                                        ? 1
                                        : null,
                                questionTypes: [],
                                chartType: null,
                                essayType: null,
                                category: null,
                                source: null,
                                status: 'all',
                                hasSampleEssay: false,
                            })
                        }}
                        variant="glass"
                        mode={uiMode}
                        size="md"
                        aria-label="Chế độ luyện đề"
                    />

                    <button
                        type="button"
                        className={s.randomBtn}
                        onClick={onOpenRandomModal}
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <polyline points="16 3 21 3 21 8" />
                            <line x1="4" y1="20" x2="21" y2="3" />
                            <polyline points="21 16 21 21 16 21" />
                            <line x1="15" y1="15" x2="21" y2="21" />
                            <line x1="4" y1="4" x2="9" y2="9" />
                        </svg>
                        <span>Tạo đề Random</span>
                    </button>
                </div>

                <div className={s.rightCluster}>
                    <div className={s.searchBox} role="search">
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={s.searchIcon}
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            type="search"
                            className={s.searchInput}
                            placeholder={
                                state.mode === 'section'
                                    ? 'Tìm passage, chủ đề, đề viết...'
                                    : 'Tìm tên đề thi, chủ đề...'
                            }
                            value={state.search}
                            onChange={(e) =>
                                onChange({ search: e.target.value })
                            }
                            aria-label="Tìm kiếm trong kho đề"
                        />
                        {state.search.trim().length > 0 && (
                            <button
                                type="button"
                                className={s.clearIconBtn}
                                onClick={() => onChange({ search: '' })}
                                aria-label="Xóa từ khóa tìm kiếm"
                            >
                                <svg
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        )}
                    </div>

                    {state.mode === 'full' && (
                        <select
                            className={s.sortSelect}
                            value={state.sort}
                            onChange={(e) =>
                                onChange({
                                    sort: e.target.value as FullTestSort,
                                })
                            }
                            aria-label="Sắp xếp đề thi"
                        >
                            <option value="newest">Mới nhất</option>
                            <option value="difficulty_asc">
                                Độ khó tăng dần
                            </option>
                            <option value="difficulty_desc">
                                Độ khó giảm dần
                            </option>
                        </select>
                    )}

                    {showViewToggle && (
                        <SegmentedControl
                            items={DISPLAY_MODE_ITEMS}
                            value={displayMode}
                            onChange={(val) =>
                                onDisplayModeChange(val as 'grid' | 'list')
                            }
                            variant="glass"
                            mode={uiMode}
                            size="sm"
                            aria-label="Chế độ hiển thị"
                        />
                    )}
                </div>
            </div>

            {showSecondaryRow && (
                <div className={s.rowSecondary}>
                    <div
                        className={s.pillStrip}
                        role="group"
                        aria-label="Lọc nhanh kỹ năng và phần thi"
                    >
                        {state.mode === 'full' && (
                            <button
                                type="button"
                                className={s.pill}
                                aria-pressed={state.skill === null}
                                onClick={() => onChange({ skill: null })}
                            >
                                Tất cả
                            </button>
                        )}

                        {SKILL_FILTER_OPTIONS.map((sk) => (
                            <button
                                key={sk.value}
                                type="button"
                                className={s.pill}
                                aria-pressed={state.skill === sk.value}
                                onClick={() =>
                                    onChange({
                                        skill: sk.value,
                                        part:
                                            state.mode === 'section' &&
                                            sk.value === SkillArea.SPEAKING
                                                ? 1
                                                : null,
                                        questionTypes: [],
                                        chartType: null,
                                        essayType: null,
                                        category: null,
                                        source: null,
                                        status: 'all',
                                        hasSampleEssay: false,
                                    })
                                }
                            >
                                {sk.label}
                            </button>
                        ))}

                        {partPills.length > 0 && (
                            <>
                                <span
                                    className={s.divider}
                                    role="separator"
                                    aria-orientation="vertical"
                                />
                                {partPills.map((p) => (
                                    <button
                                        key={String(p.value)}
                                        type="button"
                                        className={`${s.pill} ${s.partPill}`}
                                        aria-pressed={state.part === p.value}
                                        onClick={() =>
                                            onChange({
                                                part: p.value,
                                                chartType:
                                                    p.value === 2
                                                        ? null
                                                        : state.chartType,
                                                essayType:
                                                    p.value === 1
                                                        ? null
                                                        : state.essayType,
                                            })
                                        }
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </>
                        )}
                    </div>

                    <div className={s.filterActions}>
                        {activeFilterCount > 0 && (
                            <button
                                type="button"
                                className={s.resetBtn}
                                onClick={onClearAll}
                            >
                                Xóa bộ lọc
                            </button>
                        )}

                        <button
                            ref={triggerRef}
                            type="button"
                            className={`${s.expandTrigger} ${
                                activeFilterCount > 0
                                    ? s.expandTriggerActive
                                    : ''
                            }`}
                            aria-expanded={filtersExpanded}
                            aria-controls={panelId}
                            onClick={() => setFiltersExpanded((prev) => !prev)}
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                            </svg>
                            <span>Bộ lọc</span>
                            {activeFilterCount > 0 && (
                                <span className={s.countBadge}>
                                    {activeFilterCount}
                                </span>
                            )}
                            <svg
                                width="13"
                                height="13"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={`${s.chevron} ${filtersExpanded ? s.chevronOpen : ''}`}
                                aria-hidden="true"
                            >
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* Direct Writing subtype pills (Bar Chart, Line Graph, Process, Map, Opinion, ...) */}
            {showWritingSubtypes && (
                <div
                    className={s.subtypeRow}
                    role="group"
                    aria-label="Lọc theo dạng bài Writing"
                >
                    <span className={s.subtypeLabel}>Dạng bài:</span>
                    <button
                        type="button"
                        className={s.subtypeChip}
                        aria-pressed={!state.chartType && !state.essayType}
                        onClick={() =>
                            onChange({ chartType: null, essayType: null })
                        }
                    >
                        Tất cả dạng
                    </button>

                    {writingChartOptions.map((opt) => {
                        const active = state.chartType === opt.value
                        return (
                            <button
                                key={`ct-${opt.value}`}
                                type="button"
                                className={s.subtypeChip}
                                aria-pressed={active}
                                onClick={() =>
                                    onChange({
                                        part: 1,
                                        chartType: active ? null : opt.value,
                                        essayType: null,
                                    })
                                }
                            >
                                <span>{formatFacetLabel(opt.value)}</span>
                                <span className={s.subtypeCount}>
                                    ({opt.count})
                                </span>
                            </button>
                        )
                    })}

                    {writingEssayOptions.map((opt) => {
                        const active = state.essayType === opt.value
                        return (
                            <button
                                key={`et-${opt.value}`}
                                type="button"
                                className={s.subtypeChip}
                                aria-pressed={active}
                                onClick={() =>
                                    onChange({
                                        part: 2,
                                        essayType: active ? null : opt.value,
                                        chartType: null,
                                    })
                                }
                            >
                                <span>{formatFacetLabel(opt.value)}</span>
                                <span className={s.subtypeCount}>
                                    ({opt.count})
                                </span>
                            </button>
                        )
                    })}
                </div>
            )}

            {/* Inline Expand / Collapse Advanced Filter Panel */}
            {filtersExpanded && (
                <div
                    id={panelId}
                    className={s.expandPanel}
                    data-testid="exam-filter-expanded"
                    role="region"
                    aria-label="Bộ lọc nâng cao"
                >
                    {!(
                        state.mode === 'section' &&
                        state.skill === SkillArea.SPEAKING
                    ) && (
                        <div className={s.filterRow}>
                            <span className={s.filterRowLabel}>
                                Độ khó / Band
                            </span>
                            <div className={s.optionGrid}>
                                <button
                                    type="button"
                                    className={s.optionChip}
                                    aria-pressed={state.difficulty === null}
                                    onClick={() =>
                                        onChange({ difficulty: null })
                                    }
                                >
                                    Tất cả
                                </button>
                                {DIFFICULTY_FILTER_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        className={s.optionChip}
                                        aria-pressed={
                                            state.difficulty === opt.value
                                        }
                                        onClick={() =>
                                            onChange({
                                                difficulty:
                                                    state.difficulty ===
                                                    opt.value
                                                        ? null
                                                        : opt.value,
                                            })
                                        }
                                    >
                                        {opt.label} ({opt.band})
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {state.mode === 'section' &&
                        (state.skill === SkillArea.READING ||
                            state.skill === SkillArea.LISTENING) &&
                        facets &&
                        facets.question_types.length > 0 && (
                            <div className={s.filterRow}>
                                <span className={s.filterRowLabel}>
                                    Dạng câu hỏi
                                </span>
                                <div className={s.optionGrid}>
                                    {facets.question_types.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            className={s.optionChip}
                                            aria-pressed={state.questionTypes.includes(
                                                opt.value
                                            )}
                                            onClick={() =>
                                                toggleQuestionType(opt.value)
                                            }
                                        >
                                            {formatQuestionTypeChip(opt.value)}{' '}
                                            ({opt.count})
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                    {state.mode === 'section' &&
                        state.skill === SkillArea.SPEAKING &&
                        facets &&
                        facets.categories.length > 0 && (
                            <div className={s.filterRow}>
                                <span className={s.filterRowLabel}>
                                    Nhóm Cue Card
                                </span>
                                <div className={s.optionGrid}>
                                    {facets.categories.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            className={s.optionChip}
                                            aria-pressed={
                                                state.category === opt.value
                                            }
                                            onClick={() =>
                                                onChange({
                                                    category:
                                                        state.category ===
                                                        opt.value
                                                            ? null
                                                            : opt.value,
                                                })
                                            }
                                        >
                                            {formatFacetLabel(opt.value)} (
                                            {opt.count})
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                    {state.mode === 'section' &&
                        facets &&
                        facets.sources.length > 0 && (
                            <div className={s.filterRow}>
                                <span className={s.filterRowLabel}>
                                    Nguồn đề
                                </span>
                                <div className={s.optionGrid}>
                                    {facets.sources.slice(0, 12).map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            className={s.optionChip}
                                            aria-pressed={
                                                state.source === opt.value
                                            }
                                            onClick={() =>
                                                onChange({
                                                    source:
                                                        state.source ===
                                                        opt.value
                                                            ? null
                                                            : opt.value,
                                                })
                                            }
                                        >
                                            {opt.value} ({opt.count})
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                    {state.mode === 'section' &&
                        (state.skill === SkillArea.READING ||
                            state.skill === SkillArea.LISTENING) && (
                            <div className={s.filterRow}>
                                <span className={s.filterRowLabel}>
                                    Trạng thái
                                </span>
                                <div className={s.optionGrid}>
                                    {(
                                        [
                                            { value: 'all', label: 'Tất cả' },
                                            {
                                                value: 'unseen',
                                                label: 'Chưa làm',
                                            },
                                            {
                                                value: 'attempted',
                                                label: 'Đã làm',
                                            },
                                        ] as const
                                    ).map((st) => (
                                        <button
                                            key={st.value}
                                            type="button"
                                            className={s.optionChip}
                                            aria-pressed={
                                                state.status === st.value
                                            }
                                            onClick={() =>
                                                onChange({ status: st.value })
                                            }
                                        >
                                            {st.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                    {state.mode === 'section' &&
                        state.skill === SkillArea.WRITING && (
                            <div className={s.filterRow}>
                                <span className={s.filterRowLabel}>
                                    Tài liệu kèm
                                </span>
                                <div className={s.optionGrid}>
                                    <button
                                        type="button"
                                        className={s.optionChip}
                                        aria-pressed={state.hasSampleEssay}
                                        onClick={() =>
                                            onChange({
                                                hasSampleEssay:
                                                    !state.hasSampleEssay,
                                            })
                                        }
                                    >
                                        Chỉ đề có bài mẫu Band 8.0+
                                    </button>
                                </div>
                            </div>
                        )}

                    <div className={s.panelFooter}>
                        <button
                            type="button"
                            className={s.resetBtn}
                            onClick={onClearAll}
                        >
                            Đặt lại tất cả
                        </button>
                        <button
                            type="button"
                            className={s.collapseBtn}
                            onClick={() => setFiltersExpanded(false)}
                        >
                            <span>Thu gọn</span>
                            <svg
                                width="13"
                                height="13"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <polyline points="18 15 12 9 6 15" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
