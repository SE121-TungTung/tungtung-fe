import React, { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createScheduleRun } from '@/lib/ga-schedule'
import { listClasses } from '@/lib/classes'
import { useDialog } from '@/hooks/useDialog'
import s from './ProposalReviewModal.module.css'

function toDateInputValue(value: Date): string {
    const localDate = new Date(
        value.getTime() - value.getTimezoneOffset() * 60_000
    )
    return localDate.toISOString().slice(0, 10)
}

export interface AutoScheduleSavedParams {
    startDate: string
    endDate: string
    classScope: 'all' | 'selected'
    selectedClassIds: string[]
    timeLimitSeconds: number
}

export interface AutoScheduleModalProps {
    isOpen: boolean
    onClose: () => void
    onRunCreated: (runId: string, params?: AutoScheduleSavedParams) => void
    initialParams?: AutoScheduleSavedParams | null
    savedRunCount?: number
    onOpenCompare?: () => void
}

export const AutoScheduleModal: React.FC<AutoScheduleModalProps> = ({
    isOpen,
    onClose,
    onRunCreated,
    initialParams,
    savedRunCount = 0,
    onOpenCompare,
}) => {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const [startDate, setStartDate] = useState(() =>
        toDateInputValue(new Date())
    )
    const [endDate, setEndDate] = useState(() => {
        const date = new Date()
        date.setDate(date.getDate() + 14)
        return toDateInputValue(date)
    })
    const [algorithmType, setAlgorithmType] = useState<
        'CP_SAT' | 'HYBRID_SEQ' | 'HYBRID_SEL' | 'GA'
    >('CP_SAT')
    const [timeLimitSeconds, setTimeLimitSeconds] = useState(60)
    const [classScope, setClassScope] = useState<'all' | 'selected'>('all')
    const [selectedClassIds, setSelectedClassIds] = useState<string[]>([])
    const [classSearch, setClassSearch] = useState('')

    useEffect(() => {
        if (!isOpen || !initialParams) return
        setStartDate(initialParams.startDate)
        setEndDate(initialParams.endDate)
        setClassScope(initialParams.classScope)
        setSelectedClassIds(initialParams.selectedClassIds)
        setTimeLimitSeconds(initialParams.timeLimitSeconds)
    }, [isOpen, initialParams])

    const {
        data: classesData,
        isLoading: isLoadingClasses,
        error: classesError,
    } = useQuery({
        queryKey: ['schedule-run-class-options'],
        queryFn: () => listClasses({ status: 'active', limit: 100 }),
        enabled: isOpen,
    })
    const activeClasses = classesData?.items ?? []
    const visibleClasses = activeClasses.filter((classItem) =>
        `${classItem.name} ${classItem.course.name} ${classItem.teacher.name}`
            .toLocaleLowerCase('vi')
            .includes(classSearch.toLocaleLowerCase('vi'))
    )
    const dateRangeIsValid = Boolean(
        startDate && endDate && startDate <= endDate
    )
    const hasNoActiveClasses =
        classScope === 'all' &&
        !isLoadingClasses &&
        !classesError &&
        activeClasses.length === 0
    const classSelectionIsValid =
        (classScope === 'all' && !hasNoActiveClasses) ||
        (classScope === 'selected' && selectedClassIds.length > 0)

    const runMutation = useMutation({
        mutationFn: () =>
            createScheduleRun({
                start_date: startDate,
                end_date: endDate,
                algorithm_type: algorithmType,
                time_limit_seconds: timeLimitSeconds,
                class_ids:
                    classScope === 'selected' ? selectedClassIds : undefined,
                population_size: 100,
                generations: 150,
            }),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['schedule-runs'] })
            onClose()
            onRunCreated(res.run_id, {
                startDate,
                endDate,
                classScope,
                selectedClassIds,
                timeLimitSeconds,
            })
        },
        onError: (err: unknown) => {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Có lỗi xảy ra khi khởi chạy thuật toán xếp lịch.',
                'Lỗi khởi chạy'
            )
        },
    })

    if (!isOpen) return null

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        runMutation.mutate()
    }

    return (
        <div className={s.overlay} onClick={onClose}>
            <div
                className={`${s.modal} ${s.runModal}`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className={s.header}>
                    <div className={s.titleArea}>
                        <div>
                            <h2 className={s.title}>
                                Xếp lịch học bằng{' '}
                                {algorithmType === 'CP_SAT'
                                    ? 'CP-SAT'
                                    : algorithmType}
                            </h2>
                            <p className={s.modalSubtitle}>
                                Chọn bộ giải, khoảng ngày và các lớp cần lập
                                lịch.
                            </p>
                        </div>
                        <span className={s.algorithmBadge}>
                            {algorithmType === 'CP_SAT'
                                ? 'CP-SAT'
                                : algorithmType}
                        </span>
                    </div>
                    <button className={s.closeButton} onClick={onClose}>
                        &times;
                    </button>
                </div>

                <form onSubmit={handleSubmit} className={s.runForm}>
                    <div className={`${s.content} ${s.runModalContent}`}>
                        {/* Algorithm selector */}
                        <section className={s.formSection}>
                            <div className={s.formSectionHeading}>
                                <span className={s.stepNumber}>1</span>
                                <div>
                                    <h3>Bộ giải xếp lịch</h3>
                                    <p>
                                        {algorithmType === 'CP_SAT'
                                            ? 'Tìm nghiệm thỏa các ràng buộc cứng rồi tối ưu điểm phạt mềm.'
                                            : algorithmType === 'HYBRID_SEQ'
                                              ? 'GA tìm nghiệm khởi tạo rồi CP-SAT tối ưu hóa.'
                                              : algorithmType === 'HYBRID_SEL'
                                                ? 'GA kết hợp CP-SAT LNS Fix-and-Optimize cho nhóm tinh hoa.'
                                                : 'Tìm phương án bằng chọn lọc, lai ghép và đột biến.'}
                                    </p>
                                </div>
                            </div>
                            <div className={s.algorithmOptions}>
                                <label
                                    className={`${s.algorithmOption} ${algorithmType === 'CP_SAT' ? s.algorithmOptionSelected : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="algorithm"
                                        value="CP_SAT"
                                        checked={algorithmType === 'CP_SAT'}
                                        onChange={() =>
                                            setAlgorithmType('CP_SAT')
                                        }
                                        className={s.algorithmRadio}
                                    />
                                    <div className={s.algorithmOptionText}>
                                        <strong>Google OR-Tools CP-SAT</strong>
                                        <span className={s.recommendedTag}>
                                            Khuyên dùng
                                        </span>
                                        <p>
                                            Tìm nghiệm thỏa ràng buộc giáo viên,
                                            phòng, lịch bận và sức chứa; giới
                                            hạn giải tối đa 30 giây.
                                        </p>
                                    </div>
                                </label>

                                <label
                                    className={`${s.algorithmOption} ${algorithmType === 'HYBRID_SEQ' ? s.algorithmOptionSelected : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="algorithm"
                                        value="HYBRID_SEQ"
                                        checked={algorithmType === 'HYBRID_SEQ'}
                                        onChange={() =>
                                            setAlgorithmType('HYBRID_SEQ')
                                        }
                                        className={s.algorithmRadio}
                                    />
                                    <div className={s.algorithmOptionText}>
                                        <strong>
                                            Hybrid Sequential (HYBRID_SEQ)
                                        </strong>
                                        <p>
                                            Dùng GA tạo nghiệm khả thi ban đầu,
                                            sau đó CP-SAT tiếp tục tối ưu
                                            nghiệm.
                                        </p>
                                    </div>
                                </label>

                                <label
                                    className={`${s.algorithmOption} ${algorithmType === 'HYBRID_SEL' ? s.algorithmOptionSelected : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="algorithm"
                                        value="HYBRID_SEL"
                                        checked={algorithmType === 'HYBRID_SEL'}
                                        onChange={() =>
                                            setAlgorithmType('HYBRID_SEL')
                                        }
                                        className={s.algorithmRadio}
                                    />
                                    <div className={s.algorithmOptionText}>
                                        <strong>
                                            Hybrid Selective LNS (HYBRID_SEL)
                                        </strong>
                                        <p>
                                            GA kết hợp CP-SAT Fix-and-Optimize
                                            định kỳ trên tập cá thể tinh hoa.
                                        </p>
                                    </div>
                                </label>

                                <label
                                    className={`${s.algorithmOption} ${algorithmType === 'GA' ? s.algorithmOptionSelected : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="algorithm"
                                        value="GA"
                                        checked={algorithmType === 'GA'}
                                        onChange={() => setAlgorithmType('GA')}
                                        className={s.algorithmRadio}
                                    />
                                    <div className={s.algorithmOptionText}>
                                        <strong>Genetic Algorithm (GA)</strong>
                                        <p>
                                            Giải thuật di truyền truyền thống
                                            qua chọn lọc, lai ghép và đột biến.
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </section>

                        <section className={s.formSection}>
                            <div className={s.formSectionHeading}>
                                <span className={s.stepNumber}>2</span>
                                <div>
                                    <h3>Khoảng thời gian</h3>
                                    <p>
                                        Chỉ các buổi nằm trong khoảng này được
                                        đưa vào đề xuất.
                                    </p>
                                </div>
                            </div>
                            <div className={s.dateFields}>
                                <div>
                                    <label
                                        className={s.fieldLabel}
                                        htmlFor="schedule-start-date"
                                    >
                                        Từ ngày
                                    </label>
                                    <input
                                        id="schedule-start-date"
                                        type="date"
                                        value={startDate}
                                        onChange={(e) =>
                                            setStartDate(e.target.value)
                                        }
                                        required
                                        className={s.dateInput}
                                    />
                                </div>

                                <div>
                                    <label
                                        className={s.fieldLabel}
                                        htmlFor="schedule-end-date"
                                    >
                                        Đến ngày
                                    </label>
                                    <input
                                        id="schedule-end-date"
                                        type="date"
                                        value={endDate}
                                        onChange={(e) =>
                                            setEndDate(e.target.value)
                                        }
                                        required
                                        min={startDate}
                                        className={s.dateInput}
                                    />
                                </div>
                            </div>
                        </section>

                        <section className={s.formSection}>
                            <div className={s.formSectionHeading}>
                                <span className={s.stepNumber}>3</span>
                                <div>
                                    <h3>Phạm vi lớp học</h3>
                                    <p>
                                        Chọn toàn bộ lớp đang hoạt động hoặc chỉ
                                        các lớp cần xếp lịch.
                                    </p>
                                </div>
                            </div>
                            <div className={s.scopeOptions}>
                                <label
                                    className={`${s.scopeOption} ${classScope === 'all' ? s.scopeOptionSelected : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="class-scope"
                                        checked={classScope === 'all'}
                                        onChange={() => setClassScope('all')}
                                    />
                                    <span>Tất cả lớp hoạt động</span>
                                </label>
                                <label
                                    className={`${s.scopeOption} ${classScope === 'selected' ? s.scopeOptionSelected : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="class-scope"
                                        checked={classScope === 'selected'}
                                        onChange={() =>
                                            setClassScope('selected')
                                        }
                                    />
                                    <span>Chọn lớp cụ thể</span>
                                </label>
                            </div>
                            {classScope === 'all' ? (
                                <div className={s.scopeSummary}>
                                    {isLoadingClasses
                                        ? 'Đang tải danh sách lớp…'
                                        : hasNoActiveClasses
                                          ? 'Không tìm thấy lớp đang hoạt động để xếp lịch.'
                                          : 'Bộ giải sẽ lấy toàn bộ lớp đang hoạt động.'}
                                </div>
                            ) : (
                                <div className={s.classPicker}>
                                    <input
                                        type="search"
                                        value={classSearch}
                                        onChange={(e) =>
                                            setClassSearch(e.target.value)
                                        }
                                        placeholder="Tìm theo tên lớp, khóa học hoặc giáo viên"
                                        className={s.classSearch}
                                    />
                                    {classesError ? (
                                        <p className={s.inlineError}>
                                            Không tải được danh sách lớp. Hãy
                                            thử lại.
                                        </p>
                                    ) : isLoadingClasses ? (
                                        <p className={s.scopeSummary}>
                                            Đang tải danh sách lớp…
                                        </p>
                                    ) : (
                                        <div className={s.classList}>
                                            {visibleClasses.map((classItem) => (
                                                <label
                                                    key={classItem.id}
                                                    className={s.classOption}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedClassIds.includes(
                                                            classItem.id
                                                        )}
                                                        onChange={(event) => {
                                                            setSelectedClassIds(
                                                                (current) =>
                                                                    event.target
                                                                        .checked
                                                                        ? [
                                                                              ...current,
                                                                              classItem.id,
                                                                          ]
                                                                        : current.filter(
                                                                              (
                                                                                  id
                                                                              ) =>
                                                                                  id !==
                                                                                  classItem.id
                                                                          )
                                                            )
                                                        }}
                                                    />
                                                    <span
                                                        className={
                                                            s.classOptionInfo
                                                        }
                                                    >
                                                        <strong>
                                                            {classItem.name}
                                                        </strong>
                                                        <small>
                                                            {
                                                                classItem.course
                                                                    .name
                                                            }{' '}
                                                            · GV:{' '}
                                                            {
                                                                classItem
                                                                    .teacher
                                                                    .name
                                                            }
                                                        </small>
                                                    </span>
                                                    <small>
                                                        {
                                                            classItem.currentStudents
                                                        }
                                                        /{classItem.maxStudents}{' '}
                                                        HV
                                                    </small>
                                                </label>
                                            ))}
                                            {visibleClasses.length === 0 && (
                                                <p className={s.scopeSummary}>
                                                    Không tìm thấy lớp phù hợp.
                                                </p>
                                            )}
                                        </div>
                                    )}
                                    <div className={s.scopeSummary}>
                                        {selectedClassIds.length} lớp được chọn
                                    </div>
                                </div>
                            )}
                        </section>

                        <section className={s.formSection}>
                            <div className={s.formSectionHeading}>
                                <span className={s.stepNumber}>4</span>
                                <div>
                                    <h3>
                                        Giới hạn thời gian giải:{' '}
                                        {timeLimitSeconds} giây
                                    </h3>
                                    <p>
                                        Điều chỉnh thời gian tối đa cho bộ giải
                                        (10s - 300s).
                                    </p>
                                </div>
                            </div>
                            <input
                                type="range"
                                min={10}
                                max={300}
                                step={10}
                                value={timeLimitSeconds}
                                onChange={(e) =>
                                    setTimeLimitSeconds(Number(e.target.value))
                                }
                                style={{ width: '100%' }}
                            />
                        </section>
                    </div>

                    <div className={s.footer}>
                        <div className={s.footerInfo}>
                            {!dateRangeIsValid
                                ? 'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.'
                                : hasNoActiveClasses
                                  ? 'Cần có ít nhất một lớp hoạt động để chạy bộ xếp lịch.'
                                  : !classSelectionIsValid
                                    ? 'Chọn ít nhất một lớp hoặc đổi phạm vi sang tất cả lớp.'
                                    : `Sẽ chạy ${algorithmType === 'CP_SAT' ? 'CP-SAT' : algorithmType} rồi mở màn hình xem trước và duyệt.`}
                        </div>
                        <div className={s.buttonGroup}>
                            {savedRunCount > 0 && onOpenCompare && (
                                <button
                                    type="button"
                                    className={s.cancelBtn}
                                    onClick={() => {
                                        onClose()
                                        onOpenCompare()
                                    }}
                                >
                                    So sánh ({savedRunCount})
                                </button>
                            )}
                            <button
                                type="button"
                                className={s.cancelBtn}
                                onClick={onClose}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className={`${s.applyBtn} ${s.runButton}`}
                                disabled={
                                    runMutation.isPending ||
                                    !dateRangeIsValid ||
                                    !classSelectionIsValid ||
                                    (classScope === 'selected' &&
                                        isLoadingClasses)
                                }
                            >
                                {runMutation.isPending
                                    ? 'Đang khởi chạy…'
                                    : `Chạy ${algorithmType === 'CP_SAT' ? 'CP-SAT' : algorithmType}`}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    )
}

export default AutoScheduleModal
