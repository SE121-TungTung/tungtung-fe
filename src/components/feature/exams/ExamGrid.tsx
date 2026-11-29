import ExamCard from './ExamCard'
import s from './ExamGrid.module.css'
import type { TestListItem, StudentTestListItem } from '@/types/test.types'
import type { ExamUserRole } from './examCardMeta'

interface ExamGridProps {
    exams: (TestListItem | StudentTestListItem)[]
    onExamClick: (examId: string) => void
    onHistoryClick?: (examId: string) => void
    onGradingClick?: (examId: string) => void
    userRole: ExamUserRole
    searchQuery?: string
    onClearSearch?: () => void
}

export default function ExamGrid({
    exams,
    onExamClick,
    onHistoryClick,
    onGradingClick,
    userRole,
    searchQuery,
    onClearSearch,
}: ExamGridProps) {
    if (exams.length === 0) {
        const trimmedQuery = searchQuery?.trim() ?? ''
        return (
            <div className={s.emptyStateCard}>
                <div className={s.emptyIconWrap} aria-hidden="true">
                    <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                </div>
                <h3 className={s.emptyTitle}>Không tìm thấy đề thi phù hợp</h3>
                <p className={s.emptyDesc}>
                    {trimmedQuery
                        ? `Không có kết quả cho từ khóa "${trimmedQuery}". Hãy thử từ khóa khác hoặc xóa bộ lọc.`
                        : 'Hiện chưa có đề thi nào trong mục này.'}
                </p>
                {trimmedQuery && onClearSearch && (
                    <button
                        type="button"
                        className={s.clearFilterBtn}
                        onClick={onClearSearch}
                    >
                        Xóa bộ lọc tìm kiếm
                    </button>
                )}
            </div>
        )
    }

    return (
        <div className={s.gridContainer}>
            {exams.map((exam) => (
                <ExamCard
                    key={exam.id}
                    exam={exam}
                    onClick={() => onExamClick(exam.id)}
                    onHistoryClick={onHistoryClick}
                    onGradingClick={onGradingClick}
                    userRole={userRole}
                />
            ))}
        </div>
    )
}
