import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import styles from './MessageContextMenu.module.css'
import { EditPenIcon, TrashIcon } from './MessageIcons'

interface MessageContextMenuProps {
    x: number
    y: number
    onEdit: () => void
    onDelete: () => void
    onClose: () => void
    canEdit: boolean
}

export const MessageContextMenu: React.FC<MessageContextMenuProps> = ({
    x,
    y,
    onEdit,
    onDelete,
    onClose,
    canEdit,
}) => {
    const menuRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(e.target as Node)
            ) {
                onClose()
            }
        }

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose()
            }
        }

        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('keydown', handleEscape)

        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleEscape)
        }
    }, [onClose])

    useEffect(() => {
        if (menuRef.current) {
            const rect = menuRef.current.getBoundingClientRect()
            const viewportWidth = window.innerWidth
            const viewportHeight = window.innerHeight

            let adjustedX = Math.max(10, x)
            let adjustedY = Math.max(10, y)

            if (adjustedX + rect.width > viewportWidth - 10) {
                adjustedX = Math.max(10, viewportWidth - rect.width - 10)
            }

            if (adjustedY + rect.height > viewportHeight - 10) {
                adjustedY = Math.max(10, viewportHeight - rect.height - 10)
            }

            menuRef.current.style.left = `${adjustedX}px`
            menuRef.current.style.top = `${adjustedY}px`
        }
    }, [x, y])

    return createPortal(
        <div
            ref={menuRef}
            className={styles.menu}
            style={{ left: x, top: y }}
            role="menu"
        >
            {canEdit && (
                <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                        onEdit()
                        onClose()
                    }}
                    role="menuitem"
                >
                    <EditPenIcon size={15} />
                    <span>Chỉnh sửa</span>
                </button>
            )}
            <button
                type="button"
                className={`${styles.menuItem} ${styles.danger}`}
                onClick={() => {
                    onDelete()
                    onClose()
                }}
                role="menuitem"
            >
                <TrashIcon size={15} />
                <span>Xóa tin nhắn</span>
            </button>
        </div>,
        document.body
    )
}
