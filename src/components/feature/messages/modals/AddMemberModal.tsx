import React, { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listUsers } from '@/lib/users'
import { Modal } from '@/components/core/Modal'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import InputField from '@/components/common/input/InputField'
import { UserAvatar } from '@/components/common/avatar'
import { useUIStore } from '@/stores/ui.store'
import { CheckIcon, CloseXIcon, SearchIcon } from '../MessageIcons'
import s from '../ChatDetailsPanel.module.css'

export interface UserResult {
    id: string
    firstName: string
    lastName: string
    email: string
    avatarUrl?: string
}

interface AddMemberModalProps {
    isOpen: boolean
    existingParticipantIds: string[]
    onClose: () => void
    onSubmit: (userIds: string[]) => void
    isSubmitting: boolean
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({
    isOpen,
    existingParticipantIds,
    onClose,
    onSubmit,
    isSubmitting,
}) => {
    const [searchTerm, setSearchTerm] = useState('')
    const [selectedUsers, setSelectedUsers] = useState<UserResult[]>([])
    const theme = useUIStore((st) => st.theme)
    const controlMode = theme === 'dark' ? 'dark' : 'light'

    useEffect(() => {
        if (isOpen) {
            setSearchTerm('')
            setSelectedUsers([])
        }
    }, [isOpen])

    const trimmedSearch = searchTerm.trim()

    const { data: searchResults = [], isLoading: isSearching } = useQuery({
        queryKey: ['users', 'search', trimmedSearch],
        queryFn: async () => {
            if (!trimmedSearch) return []
            const users = await listUsers({
                search: trimmedSearch,
                limit: 10,
            })
            return users.users.map((user) => ({
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                avatarUrl: user.avatarUrl,
            })) as UserResult[]
        },
        enabled: isOpen && trimmedSearch.length >= 2,
        staleTime: 5000,
    })

    const filteredSearchResults = searchResults.filter(
        (user) => !existingParticipantIds.includes(user.id)
    )

    const toggleSelectUser = (user: UserResult) => {
        const isSelected = selectedUsers.some((u) => u.id === user.id)
        if (isSelected) {
            setSelectedUsers((prev) => prev.filter((u) => u.id !== user.id))
        } else {
            setSelectedUsers((prev) => [...prev, user])
        }
    }

    const handleSubmit = () => {
        if (selectedUsers.length > 0) {
            onSubmit(selectedUsers.map((u) => u.id))
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Thêm thành viên"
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
                        disabled={selectedUsers.length === 0 || isSubmitting}
                        loading={isSubmitting}
                    >
                        {isSubmitting
                            ? 'Đang thêm...'
                            : `Thêm (${selectedUsers.length})`}
                    </ButtonPrimary>
                </div>
            }
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    minHeight: '300px',
                }}
            >
                <InputField
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm người muốn thêm..."
                    mode={controlMode}
                    uiSize="sm"
                    fullWidth
                    autoFocus
                    leftIcon={<SearchIcon size={16} />}
                />
                {selectedUsers.length > 0 && (
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '8px',
                        }}
                    >
                        {selectedUsers.map((u) => {
                            const fullName =
                                `${u.firstName || ''} ${u.lastName || ''}`.trim() ||
                                u.email
                            return (
                                <span
                                    key={u.id}
                                    style={{
                                        background:
                                            'color-mix(in oklab, var(--color-brand-primary) 12%, transparent)',
                                        color: 'var(--color-text-primary)',
                                        border: '1px solid color-mix(in oklab, var(--color-brand-primary) 26%, transparent)',
                                        padding: '4px 10px',
                                        borderRadius:
                                            'var(--primitive-radius-full)',
                                        fontSize: '12px',
                                        fontWeight: 500,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                    }}
                                >
                                    <span>{fullName}</span>
                                    <button
                                        type="button"
                                        onClick={() => toggleSelectUser(u)}
                                        aria-label={`Bỏ chọn ${fullName}`}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            padding: '2px',
                                            borderRadius: '50%',
                                            border: 'none',
                                            background: 'transparent',
                                            color: 'var(--color-text-muted)',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <CloseXIcon size={13} />
                                    </button>
                                </span>
                            )
                        })}
                    </div>
                )}
                <div
                    style={{
                        flex: 1,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                    }}
                >
                    {isSearching ? (
                        <p className={s.loadingHint}>Đang tìm...</p>
                    ) : filteredSearchResults.length > 0 ? (
                        filteredSearchResults.map((user) => {
                            const isSelected = selectedUsers.some(
                                (u) => u.id === user.id
                            )
                            const fullName =
                                `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
                                user.email
                            return (
                                <button
                                    type="button"
                                    key={user.id}
                                    onClick={() => toggleSelectUser(user)}
                                    className={s.memberItem}
                                    style={{
                                        width: '100%',
                                        textAlign: 'left',
                                        cursor: 'pointer',
                                        backgroundColor: isSelected
                                            ? 'color-mix(in oklab, var(--color-brand-primary) 12%, transparent)'
                                            : 'transparent',
                                        border: isSelected
                                            ? '1px solid color-mix(in oklab, var(--color-brand-primary) 35%, transparent)'
                                            : '1px solid transparent',
                                    }}
                                >
                                    <UserAvatar
                                        userId={user.id}
                                        src={user.avatarUrl}
                                        name={fullName}
                                        className={s.memberAvatar}
                                        size={36}
                                    />
                                    <div className={s.memberInfo}>
                                        <div className={s.memberName}>
                                            {fullName}
                                        </div>
                                        <div className={s.memberStatus}>
                                            {user.email}
                                        </div>
                                    </div>
                                    {isSelected && (
                                        <span
                                            style={{
                                                color: 'var(--color-brand-primary)',
                                                display: 'inline-flex',
                                            }}
                                            aria-hidden="true"
                                        >
                                            <CheckIcon size={15} />
                                        </span>
                                    )}
                                </button>
                            )
                        })
                    ) : trimmedSearch.length >= 2 ? (
                        <p className={s.loadingHint}>Không tìm thấy.</p>
                    ) : (
                        <p className={s.loadingHint}>
                            Nhập ít nhất 2 ký tự để tìm người dùng.
                        </p>
                    )}
                </div>
            </div>
        </Modal>
    )
}
