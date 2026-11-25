import React, { useState, useEffect } from 'react'
import { Modal } from '@/components/core/Modal'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import InputField from '@/components/common/input/InputField'
import { useUIStore } from '@/stores/ui.store'

interface RenameGroupModalProps {
    isOpen: boolean
    currentName?: string | null
    onClose: () => void
    onSubmit: (newName: string) => void
    isSubmitting: boolean
}

export const RenameGroupModal: React.FC<RenameGroupModalProps> = ({
    isOpen,
    currentName = '',
    onClose,
    onSubmit,
    isSubmitting,
}) => {
    const [name, setName] = useState(currentName || '')
    const theme = useUIStore((st) => st.theme)
    const controlMode = theme === 'dark' ? 'dark' : 'light'

    useEffect(() => {
        if (isOpen) {
            setName(currentName || '')
        }
    }, [isOpen, currentName])

    const handleSubmit = () => {
        const trimmed = (name || '').trim()
        const initial = (currentName || '').trim()
        if (trimmed && trimmed !== initial) {
            onSubmit(trimmed)
        } else {
            onClose()
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Đổi tên nhóm"
            footer={
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: '10px',
                    }}
                >
                    <ButtonGhost onClick={onClose} mode={controlMode}>
                        Hủy
                    </ButtonGhost>
                    <ButtonPrimary
                        onClick={handleSubmit}
                        disabled={!(name || '').trim() || isSubmitting}
                        loading={isSubmitting}
                    >
                        {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </ButtonPrimary>
                </div>
            }
        >
            <div style={{ paddingTop: '6px' }}>
                <InputField
                    label="Tên nhóm mới"
                    value={name || ''}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nhập tên nhóm..."
                    mode={controlMode}
                    fullWidth
                    autoFocus
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault()
                            if (
                                e.nativeEvent.isComposing ||
                                e.keyCode === 229
                            ) {
                                return
                            }
                            handleSubmit()
                        }
                    }}
                />
            </div>
        </Modal>
    )
}
