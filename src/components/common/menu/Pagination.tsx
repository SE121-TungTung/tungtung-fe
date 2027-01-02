import React, { useEffect, useMemo, useState } from 'react'
import s from './Pagination.module.css'

export type PaginationToken = number | 'ellipsis'

// eslint-disable-next-line react-refresh/only-export-components
export function getPaginationTokens(
    currentPage: number,
    totalPages: number
): PaginationToken[] {
    if (totalPages <= 0) return []
    const safePage = Math.max(0, Math.min(totalPages - 1, currentPage))

    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, idx) => idx)
    }

    if (safePage <= 3) {
        return [0, 1, 2, 3, 4, 'ellipsis', totalPages - 1]
    }

    if (safePage >= totalPages - 4) {
        return [
            0,
            'ellipsis',
            totalPages - 5,
            totalPages - 4,
            totalPages - 3,
            totalPages - 2,
            totalPages - 1,
        ]
    }

    return [
        0,
        'ellipsis',
        safePage - 1,
        safePage,
        safePage + 1,
        'ellipsis',
        totalPages - 1,
    ]
}

interface PaginationProps {
    currentPage: number
    totalPages: number
    onPageChange: (pageIndex: number) => void
    className?: string
    showQuickJumper?: boolean
}

export default function Pagination({
    currentPage,
    totalPages,
    onPageChange,
    className = '',
    showQuickJumper,
}: PaginationProps) {
    const safePage =
        totalPages > 0 ? Math.max(0, Math.min(totalPages - 1, currentPage)) : 0
    const [jumpValue, setJumpValue] = useState('')

    useEffect(() => {
        setJumpValue('')
    }, [safePage, totalPages])

    const tokens = useMemo(
        () => getPaginationTokens(safePage, totalPages),
        [safePage, totalPages]
    )

    const shouldShowQuickJumper = showQuickJumper ?? totalPages > 7

    const handlePrevious = () => {
        if (safePage > 0) {
            onPageChange(safePage - 1)
        }
    }

    const handleNext = () => {
        if (safePage < totalPages - 1) {
            onPageChange(safePage + 1)
        }
    }

    const handleJumpSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const trimmed = jumpValue.trim()
        if (!trimmed) return
        const parsed = Math.trunc(Number(trimmed))
        if (!Number.isFinite(parsed)) return
        const clamped = Math.max(1, Math.min(totalPages, parsed))
        onPageChange(clamped - 1)
        setJumpValue('')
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
                disabled={safePage === 0}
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
                <span className={s.navLabel}>Trước</span>
            </button>

            <div className={s.pageList}>
                {tokens.map((token, idx) =>
                    token === 'ellipsis' ? (
                        <span
                            key={`ellipsis-${idx}`}
                            className={s.ellipsis}
                            aria-hidden="true"
                        >
                            …
                        </span>
                    ) : (
                        <button
                            key={token}
                            type="button"
                            className={`${s.pageButton} ${
                                token === safePage ? s.pageButtonActive : ''
                            }`}
                            aria-label={`Trang ${token + 1}`}
                            aria-current={
                                token === safePage ? 'page' : undefined
                            }
                            onClick={() => onPageChange(token)}
                        >
                            {token + 1}
                        </button>
                    )
                )}
            </div>

            <span className={s.pageInfo} aria-live="polite">
                Trang {safePage + 1} / {totalPages}
            </span>

            <button
                type="button"
                className={s.navButton}
                onClick={handleNext}
                disabled={safePage >= totalPages - 1}
                aria-label="Next Page"
            >
                <span className={s.navLabel}>Sau</span>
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

            {shouldShowQuickJumper && (
                <form
                    className={s.jumpForm}
                    onSubmit={handleJumpSubmit}
                    noValidate
                >
                    <label className={s.jumpLabel}>
                        Tới trang
                        <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={totalPages}
                            placeholder={String(safePage + 1)}
                            value={jumpValue}
                            onChange={(e) => setJumpValue(e.target.value)}
                            className={s.jumpInput}
                            aria-label="Nhập số trang muốn chuyển tới"
                        />
                    </label>
                    <button type="submit" className={s.jumpButton}>
                        Đi
                    </button>
                </form>
            )}
        </nav>
    )
}
