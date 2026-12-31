import React from 'react'
import { BrandLogo } from '@/components/common/brand/BrandLogo'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useUIStore } from '@/stores/ui.store'
import s from './ErrorFallbackView.module.css'

export type ErrorFallbackVariant = 'chunk' | 'not_found' | 'generic'

export interface ErrorFallbackViewProps {
    variant: ErrorFallbackVariant
    onReload?: () => void
    onGoHome?: () => void
    onGoBack?: () => void
}

interface VariantCopy {
    badge: string
    title: string
    description: string
    primaryLabel: string
    secondaryLabel: string
}

const VARIANT_COPY: Record<ErrorFallbackVariant, VariantCopy> = {
    chunk: {
        badge: 'Cập nhật phiên bản mới',
        title: 'Hệ thống vừa được cập nhật',
        description:
            'Phiên bản mới đã sẵn sàng nên trang hiện tại cần được tải lại. Dữ liệu và tiến trình của bạn vẫn an toàn.',
        primaryLabel: 'Tải lại trang',
        secondaryLabel: 'Về trang chủ',
    },
    not_found: {
        badge: 'Lỗi 404',
        title: 'Không tìm thấy trang',
        description:
            'Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi.',
        primaryLabel: 'Về trang chủ',
        secondaryLabel: 'Quay lại',
    },
    generic: {
        badge: 'Sự cố tạm thời',
        title: 'Đã xảy ra sự cố khi tải trang',
        description:
            'Trang này gặp trục trặc tạm thời khi hiển thị. Vui lòng tải lại trang hoặc quay về trang chủ để tiếp tục.',
        primaryLabel: 'Tải lại trang',
        secondaryLabel: 'Về trang chủ',
    },
}

const VariantIcon: React.FC<{ variant: ErrorFallbackVariant }> = ({
    variant,
}) => {
    if (variant === 'chunk') {
        return (
            <svg
                className={s.icon}
                width="44"
                height="44"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
            </svg>
        )
    }

    if (variant === 'not_found') {
        return (
            <svg
                className={s.icon}
                width="44"
                height="44"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
        )
    }

    return (
        <svg
            className={`${s.icon} ${s.iconError}`}
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
    )
}

export const ErrorFallbackView: React.FC<ErrorFallbackViewProps> = ({
    variant,
    onReload,
    onGoHome,
    onGoBack,
}) => {
    const theme = useUIStore((state) => state.theme)
    const ghostMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const copy = VARIANT_COPY[variant]

    const handleReload = () => {
        if (onReload) {
            onReload()
            return
        }
        window.location.reload()
    }

    const handleGoHome = () => {
        if (onGoHome) {
            onGoHome()
            return
        }
        window.location.assign('/')
    }

    const handleGoBack = () => {
        if (onGoBack) {
            onGoBack()
            return
        }
        window.history.back()
    }

    const badgeClass =
        variant === 'chunk'
            ? `${s.badge} ${s.badgeChunk}`
            : variant === 'generic'
              ? `${s.badge} ${s.badgeError}`
              : s.badge

    return (
        <main className={s.root} role="alert" aria-live="assertive">
            <div className={s.ambient} aria-hidden="true">
                <span className={`${s.orb} ${s.orbPrimary}`} />
                <span className={`${s.orb} ${s.orbSecondary}`} />
                <span className={`${s.orb} ${s.orbAccent}`} />
            </div>

            <section className={s.card}>
                <div className={s.logoRow}>
                    <BrandLogo height={36} />
                </div>

                <span className={badgeClass}>{copy.badge}</span>

                <VariantIcon variant={variant} />

                <h1 className={s.title}>{copy.title}</h1>
                <p className={s.description}>{copy.description}</p>

                <div className={s.actions}>
                    {variant === 'not_found' ? (
                        <>
                            <ButtonPrimary onClick={handleGoHome}>
                                {copy.primaryLabel}
                            </ButtonPrimary>
                            <ButtonGhost
                                mode={ghostMode}
                                onClick={handleGoBack}
                            >
                                {copy.secondaryLabel}
                            </ButtonGhost>
                        </>
                    ) : (
                        <>
                            <ButtonPrimary onClick={handleReload}>
                                {copy.primaryLabel}
                            </ButtonPrimary>
                            <ButtonGhost
                                mode={ghostMode}
                                onClick={handleGoHome}
                            >
                                {copy.secondaryLabel}
                            </ButtonGhost>
                        </>
                    )}
                </div>
            </section>
        </main>
    )
}

export default ErrorFallbackView
