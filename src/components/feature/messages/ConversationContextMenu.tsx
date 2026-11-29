import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import styles from './ConversationContextMenu.module.css'
import { BellOffIcon, BellOnIcon, CheckIcon, TrashIcon } from './MessageIcons'

interface ConversationContextMenuProps {
    x: number
    y: number
    isMuted: boolean
    onMuteToggle: () => void
    onMarkAsRead: () => void
    onDelete: () => void
    onClose: () => void
}

export const ConversationContextMenu: React.FC<
    ConversationContextMenuProps
> = ({ x, y, isMuted, onMuteToggle, onMarkAsRead, onDelete, onClose }) => {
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
            <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                    onMuteToggle()
                    onClose()
                }}
                role="menuitem"
            >
                {isMuted ? <BellOnIcon size={16} /> : <BellOffIcon size={16} />}
                <span>{isMuted ? 'Bỏ tắt tiếng' : 'Tắt tiếng'}</span>
            </button>
            <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                    onMarkAsRead()
                    onClose()
                }}
                role="menuitem"
            >
                <CheckIcon size={16} />
                <span>Đánh dấu đã đọc</span>
            </button>
            <div className={styles.divider} role="separator" />
            <button
                type="button"
                className={`${styles.menuItem} ${styles.danger}`}
                onClick={() => {
                    onDelete()
                    onClose()
                }}
                role="menuitem"
            >
                <TrashIcon size={16} />
                <span>Xóa cuộc trò chuyện</span>
            </button>
        </div>,
        document.body
    )
}
