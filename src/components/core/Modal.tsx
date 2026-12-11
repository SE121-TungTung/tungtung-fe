import React, { type PropsWithChildren, useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import styles from './Modal.module.css'
import { ButtonPrimary } from '../common/button/ButtonPrimary'

interface ModalProps {
    isOpen: boolean
    onClose: () => void
    title: string
    footer?: React.ReactNode
}

export const Modal: React.FC<PropsWithChildren<ModalProps>> = ({
    isOpen,
    onClose,
    title,
    children,
    footer,
}) => {
    const titleId = useId()

    useEffect(() => {
        if (!isOpen) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose()
            }
        }
        document.addEventListener('keydown', handleEsc)
        return () => {
            document.body.style.overflow = prevOverflow
            document.removeEventListener('keydown', handleEsc)
        }
    }, [isOpen, onClose])

    if (!isOpen || typeof document === 'undefined') {
        return null
    }

    return createPortal(
        <div className={styles.overlay} onClick={onClose}>
            <div
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onClick={(e) => e.stopPropagation()}
            >
                <header className={styles.header}>
                    <h2 id={titleId} className={styles.title}>
                        {title}
                    </h2>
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
                </header>

                <div className={styles.content}>{children}</div>

                {footer && <footer className={styles.footer}>{footer}</footer>}
            </div>
        </div>,
        document.body
    )
}
