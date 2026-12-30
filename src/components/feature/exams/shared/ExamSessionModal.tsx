import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import s from './ExamSessionModal.module.css'

export interface ExamSessionModalProps {
    isOpen: boolean
    title: string
    subtitle?: string
    badgeText?: string
    tone?: 'warning' | 'brand'
    secondaryTone?: 'danger' | 'neutral'
    primaryLabel: string
    onPrimary: () => void
    primaryDisabled?: boolean
    secondaryLabel?: string
    onSecondary?: () => void
    secondaryDisabled?: boolean
    tertiaryLabel?: string
    onTertiary?: () => void
    onDismiss: () => void
    children?: React.ReactNode
}

function isPointerOutsideDialog(
    event: PointerEvent,
    dialogEl: HTMLDialogElement
): boolean {
    const rect = dialogEl.getBoundingClientRect()
    return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
    )
}

export const ExamSessionModal: React.FC<ExamSessionModalProps> = ({
    isOpen,
    title,
    subtitle,
    badgeText,
    tone = 'brand',
    secondaryTone,
    primaryLabel,
    onPrimary,
    primaryDisabled = false,
    secondaryLabel,
    onSecondary,
    secondaryDisabled = false,
    tertiaryLabel,
    onTertiary,
    onDismiss,
    children,
}) => {
    const titleId = useId()
    const dialogRef = useRef<HTMLDialogElement | null>(null)
    const primaryBtnRef = useRef<HTMLButtonElement | null>(null)
    const isOpenRef = useRef(isOpen)
    const onDismissRef = useRef(onDismiss)

    useEffect(() => {
        isOpenRef.current = isOpen
    }, [isOpen])

    useEffect(() => {
        onDismissRef.current = onDismiss
    }, [onDismiss])

    useEffect(() => {
        const el = dialogRef.current
        if (!el) return

        if (isOpen) {
            if (!el.open) {
                if (typeof el.showModal === 'function') {
                    el.showModal()
                } else {
                    el.setAttribute('open', '')
                }
            }
            window.requestAnimationFrame(() => {
                primaryBtnRef.current?.focus()
            })
        } else if (el.open) {
            if (typeof el.close === 'function') {
                el.close()
            } else {
                el.removeAttribute('open')
            }
        }
    }, [isOpen])

    useEffect(() => {
        const el = dialogRef.current
        if (!el) return

        const handleClose = () => {
            el.returnValue = ''
            if (isOpenRef.current) {
                onDismissRef.current()
            }
        }

        let pressedOutside = false
        const handlePointerDown = (e: PointerEvent) => {
            if (!el.open) return
            pressedOutside = isPointerOutsideDialog(e, el)
        }
        const handlePointerUp = (e: PointerEvent) => {
            if (!el.open) return
            if (pressedOutside && isPointerOutsideDialog(e, el)) {
                el.close()
            }
            pressedOutside = false
        }

        el.addEventListener('close', handleClose)
        el.addEventListener('pointerdown', handlePointerDown)
        el.addEventListener('pointerup', handlePointerUp)
        return () => {
            el.removeEventListener('close', handleClose)
            el.removeEventListener('pointerdown', handlePointerDown)
            el.removeEventListener('pointerup', handlePointerUp)
        }
    }, [])

    const modalContent = (
        <dialog ref={dialogRef} aria-labelledby={titleId} className={s.dialog}>
            <div className={s.header}>
                <div className={s.titleGroup}>
                    {badgeText && (
                        <span
                            className={`${s.badge} ${
                                tone === 'warning'
                                    ? s.badgeWarning
                                    : s.badgeBrand
                            }`}
                        >
                            {tone === 'warning' ? (
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                    <line x1="12" y1="9" x2="12" y2="13" />
                                    <line x1="12" y1="17" x2="12.01" y2="17" />
                                </svg>
                            ) : (
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="12" r="10" />
                                    <polyline points="12 6 12 12 16 14" />
                                </svg>
                            )}
                            <span>{badgeText}</span>
                        </span>
                    )}
                    <h1 id={titleId} className={s.title}>
                        {title}
                    </h1>
                    {subtitle && <p className={s.subtitle}>{subtitle}</p>}
                </div>

                <button
                    type="button"
                    onClick={onDismiss}
                    className={s.closeBtn}
                    aria-label="Đóng hộp thoại"
                >
                    <svg
                        width="16"
                        height="16"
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
            </div>

            {children && <div className={s.body}>{children}</div>}

            <div className={s.footer}>
                {tertiaryLabel && onTertiary && (
                    <button
                        type="button"
                        onClick={onTertiary}
                        className={s.tertiaryBtn}
                    >
                        {tertiaryLabel}
                    </button>
                )}

                <div className={s.actionGroup}>
                    {secondaryLabel && onSecondary && (
                        <button
                            type="button"
                            onClick={onSecondary}
                            disabled={secondaryDisabled}
                            className={`${s.secondaryBtn} ${
                                (secondaryTone ??
                                    (tone === 'warning'
                                        ? 'danger'
                                        : 'neutral')) === 'danger'
                                    ? s.secondaryDanger
                                    : ''
                            }`}
                        >
                            {secondaryLabel}
                        </button>
                    )}

                    <button
                        ref={primaryBtnRef}
                        type="button"
                        autoFocus
                        onClick={onPrimary}
                        disabled={primaryDisabled}
                        className={s.primaryBtn}
                    >
                        {primaryLabel}
                    </button>
                </div>
            </div>
        </dialog>
    )

    if (typeof document === 'undefined') {
        return modalContent
    }
    return createPortal(modalContent, document.body)
}

export default ExamSessionModal
