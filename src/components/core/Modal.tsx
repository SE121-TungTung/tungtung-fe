import React, { type PropsWithChildren, useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import styles from './Modal.module.css'
import { ButtonPrimary } from '../common/button/ButtonPrimary'

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

export interface ModalProps {
    isOpen: boolean
    onClose: () => void
    title?: string
    footer?: React.ReactNode
    size?: ModalSize
    className?: string
    dismissible?: boolean
    hideHeader?: boolean
}

export const Modal: React.FC<PropsWithChildren<ModalProps>> = ({
    isOpen,
    onClose,
    title,
    children,
    footer,
    size = 'md',
    className = '',
    dismissible = true,
    hideHeader = false,
}) => {
    const titleId = useId()

    useEffect(() => {
        if (!isOpen) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && dismissible) {
                onClose()
            }
        }
        document.addEventListener('keydown', handleEsc)
        return () => {
            document.body.style.overflow = prevOverflow
            document.removeEventListener('keydown', handleEsc)
        }
    }, [isOpen, onClose, dismissible])

    if (!isOpen || typeof document === 'undefined') {
        return null
    }

    const modalClasses = [styles.modal, styles[`size-${size}`], className]
        .filter(Boolean)
        .join(' ')

    return createPortal(
        <div
            className={styles.overlay}
            onClick={dismissible ? onClose : undefined}
        >
            <div
                className={modalClasses}
                role="dialog"
                aria-modal="true"
                aria-labelledby={!hideHeader && title ? titleId : undefined}
                onClick={(e) => e.stopPropagation()}
            >
                {!hideHeader && (
                    <header className={styles.header}>
                        <h2 id={titleId} className={styles.title}>
                            {title}
                        </h2>
                        {dismissible && (
                            <ButtonPrimary
                                variant="ghost"
                                size="sm"
                                iconOnly
                                onClick={onClose}
                                aria-label="Đóng modal"
                            >
                                <svg
                                    width="18"
                                    height="18"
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
                            </ButtonPrimary>
                        )}
                    </header>
                )}

                <div className={styles.content}>{children}</div>

                {footer && <footer className={styles.footer}>{footer}</footer>}
            </div>
        </div>,
        document.body
    )
}
