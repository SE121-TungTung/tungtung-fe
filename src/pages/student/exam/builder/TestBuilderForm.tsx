import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react'
import type { TestSectionCreatePayload } from '@/types/test.types'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import Skeleton from '@/components/effect/Skeleton'
import TestNavigator from '@/components/feature/exams/TestNavigator'
import { useUIStore } from '@/stores/ui.store'
import type { TestBasicInfo, TestBuilderActions } from './types'
import {
    collectTestReviewWarnings,
    type ValidationIssue,
} from './validateTestForm'
import {
    IconAlertCircle,
    IconClose,
    IconEye,
    IconPlus,
    IconRotateCcw,
    IconSave,
    IconSend,
    IconUpload,
} from './BuilderIcons'
import TestBasicInfoCard from './TestBasicInfoCard'
import TestSectionCard from './TestSectionCard'
import s from '../CreateTestPage.module.css'

export interface TestBuilderFormProps {
    mode: 'create' | 'edit'
    pageTitle: string
    basicInfo: TestBasicInfo
    onBasicInfoChange: (data: Partial<TestBasicInfo>) => void
    sections: TestSectionCreatePayload[]
    uploadedFiles: Record<string, File>
    actions: TestBuilderActions
    submittingStatus: 'idle' | 'draft' | 'published' | 'saving' | 'publishing'
    savingLabel?: string | null
    onSubmitPublish?: () => void
    onSubmitDraft?: () => void
    onSubmitSave?: () => void
    onResetAll?: () => void
    onOpenBankPicker?: () => void
    onOpenImportModal?: () => void
    onOpenPreview?: () => void
    onCancel: () => void
    validationIssues?: ValidationIssue[]
    onClearValidationIssues?: () => void
    topSlot?: ReactNode
    isDraft?: boolean
    loading?: boolean
    loadError?: string | null
}

export default function TestBuilderForm({
    mode,
    pageTitle,
    basicInfo,
    onBasicInfoChange,
    sections,
    uploadedFiles,
    actions,
    submittingStatus,
    savingLabel = null,
    onSubmitPublish,
    onSubmitDraft,
    onSubmitSave,
    onResetAll,
    onOpenBankPicker,
    onOpenImportModal,
    onOpenPreview,
    onCancel,
    validationIssues = [],
    onClearValidationIssues,
    topSlot,
    isDraft = false,
    loading = false,
    loadError = null,
}: TestBuilderFormProps) {
    const theme = useUIStore((state) => state.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [activeTarget, setActiveTarget] = useState<string>('section-0')
    const [openMap, setOpenMap] = useState<Record<string, boolean>>({
        's-0': true,
        's-0-p-0': true,
        's-0-p-0-g-0': true,
    })

    // Ensure at least the first section/part/group opens when sections first load or are imported
    useEffect(() => {
        if (sections.length === 0) return
        setOpenMap((prev) => {
            if (Object.keys(prev).length > 0) return prev
            return {
                's-0': true,
                's-0-p-0': true,
                's-0-p-0-g-0': true,
            }
        })
    }, [sections.length])

    const totalQuestions = useMemo(
        () =>
            sections.reduce(
                (sSum, sec) =>
                    sSum +
                    sec.parts.reduce(
                        (pSum, p) =>
                            pSum +
                            p.question_groups.reduce(
                                (gSum, g) => gSum + g.questions.length,
                                0
                            ),
                        0
                    ),
                0
            ),
        [sections]
    )

    const allKeys = useMemo(() => {
        const keys: string[] = []
        sections.forEach((sec, sIdx) => {
            keys.push(`s-${sIdx}`)
            sec.parts.forEach((part, pIdx) => {
                keys.push(`s-${sIdx}-p-${pIdx}`)
                part.question_groups.forEach((_, gIdx) => {
                    keys.push(`s-${sIdx}-p-${pIdx}-g-${gIdx}`)
                })
            })
        })
        return keys
    }, [sections])

    const allExpanded = useMemo(
        () => allKeys.length > 0 && allKeys.every((k) => Boolean(openMap[k])),
        [allKeys, openMap]
    )

    const handleToggleAll = useCallback(
        (expand: boolean) => {
            const next: Record<string, boolean> = {}
            allKeys.forEach((k) => {
                next[k] = expand
            })
            setOpenMap(next)
        },
        [allKeys]
    )

    const handleToggleKey = useCallback((key: string) => {
        setOpenMap((prev) => ({ ...prev, [key]: !prev[key] }))
    }, [])

    const handleNavigate = useCallback(
        (sectionIndex: number, partIndex?: number, groupIndex?: number) => {
            setOpenMap((prev) => {
                const next: Record<string, boolean> = {
                    ...prev,
                    [`s-${sectionIndex}`]: true,
                }
                if (partIndex !== undefined) {
                    next[`s-${sectionIndex}-p-${partIndex}`] = true
                }
                if (partIndex !== undefined && groupIndex !== undefined) {
                    next[`s-${sectionIndex}-p-${partIndex}-g-${groupIndex}`] =
                        true
                }
                return next
            })

            const targetId =
                partIndex !== undefined && groupIndex !== undefined
                    ? `section-${sectionIndex}-part-${partIndex}-group-${groupIndex}`
                    : partIndex !== undefined
                      ? `section-${sectionIndex}-part-${partIndex}`
                      : `section-${sectionIndex}`
            setActiveTarget(targetId)

            requestAnimationFrame(() => {
                const element = document.getElementById(targetId)
                if (element) {
                    element.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                    })
                }
            })
        },
        []
    )

    const handleJumpToIssue = useCallback(
        (issue: ValidationIssue) => {
            if (issue.sectionIndex !== undefined) {
                handleNavigate(
                    issue.sectionIndex,
                    issue.partIndex,
                    issue.groupIndex
                )
                return
            }
            setActiveTarget(issue.targetId)
            requestAnimationFrame(() => {
                document.getElementById(issue.targetId)?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                })
            })
        },
        [handleNavigate]
    )

    const errorTargetIds = useMemo(
        () => new Set(validationIssues.map((i) => i.targetId)),
        [validationIssues]
    )

    const reviewWarnings = useMemo(
        () => collectTestReviewWarnings(sections),
        [sections]
    )
    const warningTargetIds = useMemo(
        () => new Set(reviewWarnings.map((w) => w.targetId)),
        [reviewWarnings]
    )
    const reviewCounts = useMemo(() => {
        let missingAnswer = 0
        let missingVisual = 0
        let missingOptions = 0
        let aiUncertain = 0
        reviewWarnings.forEach((w) => {
            if (w.category === 'missing_answer') missingAnswer += 1
            else if (w.category === 'missing_visual') missingVisual += 1
            else if (w.category === 'missing_options') missingOptions += 1
            else aiUncertain += 1
        })
        return { missingAnswer, missingVisual, missingOptions, aiUncertain }
    }, [reviewWarnings])

    const [auditCursor, setAuditCursor] = useState(0)
    const [auditExpanded, setAuditExpanded] = useState(false)
    const handleJumpNextWarning = useCallback(() => {
        if (reviewWarnings.length === 0) return
        const idx = auditCursor % reviewWarnings.length
        const target = reviewWarnings[idx]
        handleJumpToIssue(target)
        setAuditCursor((idx + 1) % reviewWarnings.length)
    }, [auditCursor, reviewWarnings, handleJumpToIssue])

    const isBusy = submittingStatus !== 'idle'

    if (loading) {
        return (
            <div className={s.pageShell}>
                <div className={s.container}>
                    <div className={s.layout}>
                        <Skeleton height={300} variant="rect" />
                        <div className={s.content}>
                            <Skeleton width={280} height={36} />
                            <Card
                                title="Thông tin cơ bản"
                                variant="glass"
                                mode={cardMode}
                                className={s.glassCard}
                            >
                                <div className={s.formGrid}>
                                    {[1, 2, 3, 4, 5, 6].map((i) => (
                                        <div key={i} className={s.formField}>
                                            <Skeleton
                                                variant="text"
                                                width={100}
                                            />
                                            <Skeleton height={40} />
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    if (loadError) {
        return (
            <div className={s.pageShell}>
                <div className={s.container}>
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.glassCard}
                    >
                        <div className={s.errorBox}>
                            <p className={s.errorMessage}>
                                <IconAlertCircle size={18} />
                                <span>{loadError}</span>
                            </p>
                            <ButtonGhost onClick={onCancel}>
                                Quay lại danh sách
                            </ButtonGhost>
                        </div>
                    </Card>
                </div>
            </div>
        )
    }

    return (
        <div className={s.pageShell}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
            </div>

            {/* Sticky Top Action Bar */}
            <header className={s.stickyTopBar}>
                <div className={s.stickyTopInner}>
                    <div className={s.topBarLeft}>
                        <h1 className={s.pageTitle}>{pageTitle}</h1>
                        <span
                            className={`${s.statusBadge} ${
                                mode === 'create' || isDraft
                                    ? s.statusDraft
                                    : s.statusPublished
                            }`}
                        >
                            {mode === 'create' || isDraft
                                ? 'Bản nháp'
                                : 'Đã xuất bản'}
                        </span>
                        <span className={s.metaCounter}>
                            {sections.length} phần · {totalQuestions} câu hỏi
                        </span>
                    </div>

                    <div className={s.topBarActions}>
                        {onOpenBankPicker && (
                            <ButtonGhost
                                size="sm"
                                leftIcon={<IconPlus size={14} />}
                                disabled={isBusy}
                                onClick={onOpenBankPicker}
                            >
                                Chọn từ Kho đề
                            </ButtonGhost>
                        )}
                        {onOpenImportModal && (
                            <ButtonGhost
                                size="sm"
                                leftIcon={<IconUpload size={14} />}
                                disabled={isBusy}
                                onClick={onOpenImportModal}
                            >
                                Nhập từ file (AI)
                            </ButtonGhost>
                        )}
                        {onOpenPreview && (
                            <ButtonGhost
                                size="sm"
                                leftIcon={<IconEye size={14} />}
                                disabled={isBusy}
                                onClick={onOpenPreview}
                            >
                                Xem trước
                            </ButtonGhost>
                        )}
                        {onResetAll && (
                            <ButtonGhost
                                size="sm"
                                leftIcon={<IconRotateCcw size={14} />}
                                disabled={isBusy}
                                onClick={onResetAll}
                            >
                                Xóa tất cả
                            </ButtonGhost>
                        )}
                        <ButtonGhost
                            size="sm"
                            disabled={isBusy}
                            onClick={onCancel}
                        >
                            Hủy
                        </ButtonGhost>

                        {mode === 'create' && (
                            <>
                                <ButtonPrimary
                                    size="sm"
                                    variant="outline"
                                    leftIcon={<IconSave size={14} />}
                                    loading={submittingStatus === 'draft'}
                                    loadingText={
                                        savingLabel || 'Đang lưu nháp...'
                                    }
                                    disabled={isBusy}
                                    onClick={onSubmitDraft}
                                >
                                    Lưu nháp
                                </ButtonPrimary>
                                <ButtonPrimary
                                    size="sm"
                                    leftIcon={<IconSend size={14} />}
                                    loading={submittingStatus === 'published'}
                                    loadingText={
                                        savingLabel || 'Đang xuất bản...'
                                    }
                                    disabled={isBusy}
                                    onClick={onSubmitPublish}
                                >
                                    Tạo &amp; Xuất bản
                                </ButtonPrimary>
                            </>
                        )}

                        {mode === 'edit' && (
                            <>
                                <ButtonPrimary
                                    size="sm"
                                    leftIcon={<IconSave size={14} />}
                                    loading={submittingStatus === 'saving'}
                                    loadingText={savingLabel || 'Đang lưu...'}
                                    disabled={isBusy}
                                    onClick={onSubmitSave}
                                >
                                    Lưu thay đổi
                                </ButtonPrimary>

                                {isDraft && onSubmitPublish && (
                                    <ButtonPrimary
                                        size="sm"
                                        variant="gradient"
                                        leftIcon={<IconSend size={14} />}
                                        loading={
                                            submittingStatus === 'publishing'
                                        }
                                        loadingText={
                                            savingLabel || 'Đang xuất bản...'
                                        }
                                        disabled={isBusy}
                                        onClick={onSubmitPublish}
                                    >
                                        Xuất bản
                                    </ButtonPrimary>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </header>

            {topSlot}

            <div className={s.container}>
                <div className={s.layout}>
                    <TestNavigator
                        sections={sections}
                        activeTarget={activeTarget}
                        errorTargetIds={errorTargetIds}
                        warningTargetIds={warningTargetIds}
                        allExpanded={allExpanded}
                        onToggleAll={handleToggleAll}
                        onNavigate={handleNavigate}
                    />
                    <div className={s.content}>
                        {reviewWarnings.length > 0 && (
                            <div
                                className={s.batchNoticeBanner}
                                style={{
                                    position: 'sticky',
                                    top: 76,
                                    zIndex: 18,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                    marginBottom: 14,
                                    background:
                                        'var(--color-surface-primary, #ffffff)',
                                    border: '1px solid var(--color-border-primary, #cbd5e1)',
                                    boxShadow:
                                        '0 6px 20px rgba(15, 23, 42, 0.08)',
                                }}
                                role="status"
                                aria-live="polite"
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 12,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 10,
                                            flexWrap: 'wrap',
                                            fontSize: 13,
                                        }}
                                    >
                                        <strong>
                                            Cần rà soát ({reviewWarnings.length}
                                            ):
                                        </strong>
                                        {reviewCounts.missingAnswer > 0 && (
                                            <span>
                                                Thiếu đáp án:{' '}
                                                {reviewCounts.missingAnswer}
                                            </span>
                                        )}
                                        {reviewCounts.missingVisual > 0 && (
                                            <span>
                                                Thiếu ảnh:{' '}
                                                {reviewCounts.missingVisual}
                                            </span>
                                        )}
                                        {reviewCounts.missingOptions > 0 && (
                                            <span>
                                                Thiếu lựa chọn:{' '}
                                                {reviewCounts.missingOptions}
                                            </span>
                                        )}
                                        {reviewCounts.aiUncertain > 0 && (
                                            <span>
                                                AI chưa chắc:{' '}
                                                {reviewCounts.aiUncertain}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <ButtonGhost
                                            size="xs"
                                            onClick={() =>
                                                setAuditExpanded(
                                                    (prev) => !prev
                                                )
                                            }
                                        >
                                            {auditExpanded
                                                ? 'Thu gọn danh sách'
                                                : 'Xem danh sách'}
                                        </ButtonGhost>
                                        <ButtonGhost
                                            size="xs"
                                            onClick={handleJumpNextWarning}
                                        >
                                            Mục cần sửa tiếp theo
                                        </ButtonGhost>
                                    </div>
                                </div>
                                {auditExpanded && (
                                    <div
                                        style={{
                                            maxHeight: 200,
                                            overflowY: 'auto',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 4,
                                            borderTop:
                                                '1px solid var(--color-border-primary, #e2e8f0)',
                                            paddingTop: 8,
                                        }}
                                    >
                                        {reviewWarnings.map((w, idx) => (
                                            <button
                                                key={`${w.targetId}-${idx}`}
                                                type="button"
                                                onClick={() =>
                                                    handleJumpToIssue(w)
                                                }
                                                style={{
                                                    textAlign: 'left',
                                                    border: '1px solid var(--color-border-primary, #e2e8f0)',
                                                    background:
                                                        'var(--color-surface-secondary, #f8fafc)',
                                                    color: 'var(--color-text-primary)',
                                                    borderRadius: 6,
                                                    padding: '6px 10px',
                                                    fontSize: 12,
                                                    cursor: 'pointer',
                                                    fontFamily: 'inherit',
                                                }}
                                            >
                                                {w.message}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        {validationIssues.length > 0 && (
                            <div
                                className={s.validationBanner}
                                role="alert"
                                aria-live="polite"
                            >
                                <div className={s.validationHeader}>
                                    <span className={s.validationTitle}>
                                        <IconAlertCircle size={16} />
                                        <span>
                                            Còn {validationIssues.length} mục
                                            cần hoàn thiện trước khi xuất bản
                                        </span>
                                    </span>
                                    {onClearValidationIssues && (
                                        <button
                                            type="button"
                                            className={s.iconActionBtn}
                                            onClick={onClearValidationIssues}
                                            aria-label="Đóng danh sách lỗi"
                                        >
                                            <IconClose size={14} />
                                        </button>
                                    )}
                                </div>
                                <ul className={s.validationList}>
                                    {validationIssues.map((issue) => (
                                        <li key={issue.id}>
                                            <button
                                                type="button"
                                                className={s.validationLink}
                                                onClick={() =>
                                                    handleJumpToIssue(issue)
                                                }
                                            >
                                                {issue.message}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Basic Info Card */}
                        <TestBasicInfoCard
                            basicInfo={basicInfo}
                            onChange={onBasicInfoChange}
                            mode={cardMode}
                            hasError={errorTargetIds.has('basic-info')}
                        />

                        {/* Sections List */}
                        <div id="sections-root">
                            {sections.map((section, sIndex) => {
                                const secKey = `s-${sIndex}`
                                return (
                                    <div
                                        key={section.id ?? sIndex}
                                        style={{ marginBottom: 16 }}
                                    >
                                        <TestSectionCard
                                            sIndex={sIndex}
                                            totalSections={sections.length}
                                            section={section}
                                            testType={basicInfo.testType}
                                            uploadedFiles={uploadedFiles}
                                            actions={actions}
                                            mode={cardMode}
                                            isOpen={Boolean(openMap[secKey])}
                                            onToggle={() =>
                                                handleToggleKey(secKey)
                                            }
                                            openMap={openMap}
                                            onToggleKey={handleToggleKey}
                                            errorTargetIds={errorTargetIds}
                                        />
                                    </div>
                                )
                            })}
                        </div>

                        <ButtonGhost
                            size="md"
                            className={s.addBlockBtn}
                            leftIcon={<IconPlus size={15} />}
                            onClick={() => {
                                const nextIdx = sections.length
                                actions.handleAddSection()
                                setOpenMap((prev) => ({
                                    ...prev,
                                    [`s-${nextIdx}`]: true,
                                    [`s-${nextIdx}-p-0`]: true,
                                }))
                            }}
                        >
                            Thêm Phần thi (Section)
                        </ButtonGhost>

                        {/* Bottom Actions */}
                        <div className={s.actions}>
                            <ButtonGhost disabled={isBusy} onClick={onCancel}>
                                Hủy
                            </ButtonGhost>

                            {mode === 'create' && (
                                <>
                                    <ButtonPrimary
                                        onClick={onSubmitDraft}
                                        loading={submittingStatus === 'draft'}
                                        loadingText="Đang lưu nháp..."
                                        disabled={isBusy}
                                        variant="outline"
                                        leftIcon={<IconSave size={15} />}
                                    >
                                        Lưu nháp
                                    </ButtonPrimary>
                                    <ButtonPrimary
                                        onClick={onSubmitPublish}
                                        loading={
                                            submittingStatus === 'published'
                                        }
                                        loadingText="Đang xuất bản..."
                                        disabled={isBusy}
                                        leftIcon={<IconSend size={15} />}
                                    >
                                        Tạo &amp; Xuất bản
                                    </ButtonPrimary>
                                </>
                            )}

                            {mode === 'edit' && (
                                <>
                                    <ButtonPrimary
                                        onClick={onSubmitSave}
                                        loading={submittingStatus === 'saving'}
                                        loadingText="Đang lưu..."
                                        disabled={isBusy}
                                        leftIcon={<IconSave size={15} />}
                                    >
                                        Lưu thay đổi
                                    </ButtonPrimary>

                                    {isDraft && onSubmitPublish && (
                                        <ButtonPrimary
                                            onClick={onSubmitPublish}
                                            loading={
                                                submittingStatus ===
                                                'publishing'
                                            }
                                            loadingText="Đang xuất bản..."
                                            disabled={isBusy}
                                            variant="gradient"
                                            leftIcon={<IconSend size={15} />}
                                        >
                                            Xuất bản
                                        </ButtonPrimary>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
