import React from 'react'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import s from './ErrorState.module.css'

export interface ErrorStateAction {
    label: string
    onClick: () => void
}

export interface ErrorStateProps {
    status?: number
    title?: string
    message?: string
    primaryAction?: ErrorStateAction
    secondaryAction?: ErrorStateAction
    compact?: boolean
}

function getDefaultTitle(status?: number): string {
    if (status === 403) return 'Không có quyền truy cập'
    if (status === 404) return 'Không tìm thấy dữ liệu'
    return 'Đã xảy ra lỗi'
}

export const ErrorState: React.FC<ErrorStateProps> = ({
    status,
    title,
    message,
    primaryAction,
    secondaryAction,
    compact = false,
}) => {
    const resolvedTitle = title ?? getDefaultTitle(status)
    const toneClass =
        status === 403
            ? s.toneForbidden
            : status === 404
              ? s.toneNotFound
              : s.toneError

    return (
        <div className={`${s.wrapper} ${compact ? '' : s.wrapperFull}`}>
            <div className={s.card} role="alert">
                <div
                    className={`${s.iconWrap} ${toneClass}`}
                    aria-hidden="true"
                >
                    {status === 403 ? (
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect
                                x="3"
                                y="11"
                                width="18"
                                height="11"
                                rx="2"
                                ry="2"
                            />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                    ) : status === 404 ? (
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            <line x1="8" y1="11" x2="14" y2="11" />
                        </svg>
                    ) : (
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                            <path d="M12 9v4" />
                            <path d="M12 17h.01" />
                        </svg>
                    )}
                </div>

                {status ? (
                    <span className={s.statusTag}>Mã {status}</span>
                ) : null}

                <h2 className={s.title}>{resolvedTitle}</h2>

                {message && <p className={s.message}>{message}</p>}

                {(primaryAction || secondaryAction) && (
                    <div className={s.actions}>
                        {secondaryAction && (
                            <ButtonGhost
                                size="sm"
                                onClick={secondaryAction.onClick}
                            >
                                {secondaryAction.label}
                            </ButtonGhost>
                        )}
                        {primaryAction && (
                            <ButtonPrimary
                                size="sm"
                                onClick={primaryAction.onClick}
                            >
                                {primaryAction.label}
                            </ButtonPrimary>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

export default ErrorState
