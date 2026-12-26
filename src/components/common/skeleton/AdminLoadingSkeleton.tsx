import React from 'react'
import Skeleton from '@/components/effect/Skeleton'
import s from './AdminLoadingSkeleton.module.css'

export interface AdminLoadingSkeletonProps {
    variant?: 'table' | 'cards' | 'detail' | 'form'
    rows?: number
    /** Render without outer glass card wrapper when placed inside an existing card */
    bare?: boolean
    className?: string
    label?: string
}

export const AdminLoadingSkeleton: React.FC<AdminLoadingSkeletonProps> = ({
    variant = 'table',
    rows = 5,
    bare = false,
    className = '',
    label = 'Đang tải dữ liệu...',
}) => {
    if (variant === 'cards') {
        return (
            <div
                className={`${s.cardsGrid} ${className}`.trim()}
                role="status"
                aria-busy="true"
                aria-label={label}
            >
                {Array.from({ length: rows }).map((_, i) => (
                    <div key={i} className={s.card}>
                        <Skeleton width="55%" height={12} variant="text" />
                        <Skeleton
                            width="45%"
                            height={28}
                            variant="rect"
                            style={{ borderRadius: 8 }}
                        />
                        <Skeleton width="75%" height={12} variant="text" />
                    </div>
                ))}
            </div>
        )
    }

    const containerClass =
        `${bare ? s.wrapperBare : s.wrapper} ${className}`.trim()

    if (variant === 'form') {
        return (
            <div
                className={containerClass}
                role="status"
                aria-busy="true"
                aria-label={label}
            >
                <div className={s.formStack}>
                    {Array.from({ length: rows }).map((_, i) => (
                        <div key={i} className={s.field}>
                            <Skeleton width={160} height={14} variant="text" />
                            <Skeleton
                                width="100%"
                                height={40}
                                variant="rect"
                                style={{ borderRadius: 8 }}
                            />
                        </div>
                    ))}
                </div>
            </div>
        )
    }

    if (variant === 'detail') {
        return (
            <div
                className={containerClass}
                role="status"
                aria-busy="true"
                aria-label={label}
            >
                <div className={s.detailMeta}>
                    <Skeleton
                        width={96}
                        height={24}
                        variant="rect"
                        style={{ borderRadius: 999 }}
                    />
                    <Skeleton
                        width={110}
                        height={24}
                        variant="rect"
                        style={{ borderRadius: 999 }}
                    />
                    <Skeleton
                        width={80}
                        height={24}
                        variant="rect"
                        style={{ borderRadius: 999 }}
                    />
                </div>
                <div className={s.detailStack}>
                    {Array.from({ length: rows }).map((_, i) => (
                        <Skeleton
                            key={i}
                            width={i % 3 === 2 ? '68%' : '100%'}
                            height={15}
                            variant="text"
                        />
                    ))}
                </div>
            </div>
        )
    }

    // Default: table variant
    return (
        <div
            className={containerClass}
            role="status"
            aria-busy="true"
            aria-label={label}
        >
            <div className={s.headerBar}>
                <Skeleton width={180} height={16} variant="text" />
                <Skeleton width={90} height={16} variant="text" />
            </div>
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className={s.row}>
                    <Skeleton width="88%" height={16} variant="text" />
                    <Skeleton width="72%" height={16} variant="text" />
                    <Skeleton width="65%" height={16} variant="text" />
                    <Skeleton
                        width={76}
                        height={22}
                        variant="rect"
                        style={{ borderRadius: 999 }}
                    />
                    <Skeleton
                        width={64}
                        height={28}
                        variant="rect"
                        style={{ borderRadius: 8 }}
                    />
                </div>
            ))}
        </div>
    )
}

export default AdminLoadingSkeleton
