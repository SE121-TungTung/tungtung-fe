import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import type { DialogType } from '@/context/dialog.constants'
import s from './ActionDialog.module.css'

export interface ActionDialogProps {
    open: boolean
    type?: DialogType
    title: string
    message?: string
    confirmText?: string
    cancelText?: string
    showCancel?: boolean
    renderContent?: () => React.ReactNode
    onConfirm: () => void
    onCancel: () => void
}

function DialogIcon({ type }: { type: DialogType }) {
    if (type === 'danger') {
        return (
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M3 6h18" />
                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
        )
    }
    if (type === 'warning') {
        return (
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
            </svg>
        )
    }
    if (type === 'success') {
        return (
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
        )
    }
    if (type === 'confirm') {
        return (
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <path d="M12 17h.01" />
            </svg>
        )
    }
    return (
        <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
        </svg>
    )
}

export const ActionDialog: React.FC<ActionDialogProps> = ({
    open,
    type = 'info',
    title,
    message,
    confirmText = 'Xác nhận',
    cancelText = 'Hủy',
    showCancel = true,
    renderContent,
    onConfirm,
    onCancel,
}) => {
    const titleId = useId()
    const descId = useId()
    const confirmBtnRef = useRef<HTMLButtonElement | null>(null)
    const cancelBtnRef = useRef<HTMLButtonElement | null>(null)

    useEffect(() => {
        if (!open) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const focusTimer = window.setTimeout(() => {
            if (type === 'danger' && showCancel && cancelBtnRef.current) {
                cancelBtnRef.current.focus()
            } else {
                confirmBtnRef.current?.focus()
            }
        }, 0)

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault()
                onCancel()
                return
            }
            if (event.key === 'Enter') {
                const target = event.target as HTMLElement | null
                if (
                    target?.tagName === 'TEXTAREA' ||
                    target?.tagName === 'BUTTON' ||
                    target?.isContentEditable
                ) {
                    return
                }
                event.preventDefault()
                onConfirm()
            }
        }

        document.addEventListener('keydown', handleKeyDown)
        return () => {
            window.clearTimeout(focusTimer)
            document.body.style.overflow = prevOverflow
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [open, type, showCancel, onCancel, onConfirm])

    if (!open || typeof document === 'undefined') {
        return null
    }

    return createPortal(
        <div className={s.overlay} onClick={onCancel}>
            <div
                className={`${s.dialog} ${renderContent ? s.dialogWide : ''}`}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={message ? descId : undefined}
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    className={s.closeBtn}
                    onClick={onCancel}
                    aria-label="Đóng thông báo"
                >
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                </button>

                <div className={s.body}>
                    <div
                        className={`${s.iconCircle} ${s[`tone_${type}`]}`}
                        aria-hidden="true"
                    >
                        <DialogIcon type={type} />
                    </div>

                    <div className={s.textBlock}>
                        <h2 id={titleId} className={s.title}>
                            {title}
                        </h2>
                        {renderContent ? (
                            <div className={s.customContent}>
                                {renderContent()}
                            </div>
                        ) : (
                            message && (
                                <p id={descId} className={s.message}>
                                    {message}
                                </p>
                            )
                        )}
                    </div>
                </div>

                <div className={s.footer}>
                    {showCancel && (
                        <ButtonGhost
                            ref={cancelBtnRef}
                            size="sm"
                            onClick={onCancel}
                        >
                            {cancelText}
                        </ButtonGhost>
                    )}
                    <ButtonPrimary
                        ref={confirmBtnRef}
                        size="sm"
                        tone={type === 'danger' ? 'danger' : 'brand'}
                        onClick={onConfirm}
                    >
                        {confirmText}
                    </ButtonPrimary>
                </div>
            </div>
        </div>,
        document.body
    )
}

export default ActionDialog
