import s from './Pagination.module.css'

interface PaginationProps {
    currentPage: number
    totalPages: number
    onPageChange: (pageIndex: number) => void
    className?: string
}

export default function Pagination({
    currentPage,
    totalPages,
    onPageChange,
    className = '',
}: PaginationProps) {
    const handlePrevious = () => {
        if (currentPage > 0) {
            onPageChange(currentPage - 1)
        }
    }

    const handleNext = () => {
        if (currentPage < totalPages - 1) {
            onPageChange(currentPage + 1)
        }
    }

    if (totalPages <= 1) {
        return null
    }

    return (
        <nav className={`${s.pagination} ${className}`} aria-label="Pagination">
            <button
                type="button"
                className={s.navButton}
                onClick={handlePrevious}
                disabled={currentPage === 0}
                aria-label="Previous Page"
            >
                <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <polyline points="15 18 9 12 15 6" />
                </svg>
                <span>Trước</span>
            </button>

            <span className={s.pageInfo} aria-live="polite">
                Trang {currentPage + 1} / {totalPages}
            </span>

            <button
                type="button"
                className={s.navButton}
                onClick={handleNext}
                disabled={currentPage >= totalPages - 1}
                aria-label="Next Page"
            >
                <span>Sau</span>
                <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <polyline points="9 18 15 12 9 6" />
                </svg>
            </button>
        </nav>
    )
}
