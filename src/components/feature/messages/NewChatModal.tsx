import { useState, useRef, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { Modal } from '@/components/core/Modal'
import InputField from '@/components/common/input/InputField'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import s from './NewChatModal.module.css'
import { listUsers } from '@/lib/users'
import { UserAvatar } from '@/components/common/avatar'
import { useDialog } from '@/hooks/useDialog'
import { CheckIcon, CloseXIcon, SearchIcon } from './MessageIcons'

interface UserResult {
    id: string
    firstName: string
    lastName: string
    email: string
    avatarUrl?: string
}

interface NewChatModalProps {
    onClose: () => void
    onStartChat: (
        selectedUserIds: string[],
        groupName?: string,
        groupAvatar?: File,
        groupDesc?: string
    ) => void
    isSubmitting?: boolean
}

export function NewChatModal({
    onClose,
    onStartChat,
    isSubmitting = false,
}: NewChatModalProps) {
    const { alert } = useDialog()
    const theme = useUIStore((st) => st.theme)
    const controlMode = theme === 'dark' ? 'dark' : 'light'

    const [searchTerm, setSearchTerm] = useState('')
    const [selectedUsers, setSelectedUsers] = useState<UserResult[]>([])

    // Group State
    const [isGroup, setIsGroup] = useState(false)
    const [groupName, setGroupName] = useState('')
    const [groupDesc, setGroupDesc] = useState('')

    const [avatarFile, setAvatarFile] = useState<File | null>(null)
    const [avatarPreview, setAvatarPreview] = useState<string>('')
    const fileInputRef = useRef<HTMLInputElement>(null)

    const currentUserId = useSession((st) => st.user?.id)
    const searchInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        searchInputRef.current?.focus()
    }, [isGroup])

    const trimmedSearch = searchTerm.trim()

    const { data: searchResults = [], isLoading } = useQuery({
        queryKey: ['users', 'search', trimmedSearch],
        queryFn: async () => {
            if (!trimmedSearch) return []
            const users = await listUsers({
                search: trimmedSearch,
                limit: 8,
            })

            return users.users.map((user) => ({
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                avatarUrl: user.avatarUrl,
            })) as UserResult[]
        },
        enabled: trimmedSearch.length >= 2,
    })

    const filteredUsers = searchResults.filter((u) => u.id !== currentUserId)

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            if (!file.type.startsWith('image/')) {
                alert('Vui lòng chọn file ảnh')
                return
            }

            if (file.size > 5 * 1024 * 1024) {
                alert('Kích thước file không được vượt quá 5MB')
                return
            }

            setAvatarFile(file)

            const reader = new FileReader()
            reader.onloadend = () => {
                setAvatarPreview(reader.result as string)
            }
            reader.readAsDataURL(file)
        }
    }

    const handleRemoveAvatar = () => {
        setAvatarFile(null)
        setAvatarPreview('')
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    const handleSelectUser = (user: UserResult) => {
        if (isSubmitting) return
        if (!isGroup) {
            onStartChat([user.id])
        } else {
            const exists = selectedUsers.find((u) => u.id === user.id)
            if (exists) {
                setSelectedUsers(selectedUsers.filter((u) => u.id !== user.id))
            } else {
                setSelectedUsers([...selectedUsers, user])
                setSearchTerm('')
                searchInputRef.current?.focus()
            }
        }
    }

    const handleRemoveUser = (userId: string) => {
        setSelectedUsers(selectedUsers.filter((u) => u.id !== userId))
    }

    const handleSubmitGroup = () => {
        if (!groupName.trim() || selectedUsers.length === 0 || isSubmitting) {
            return
        }
        onStartChat(
            selectedUsers.map((u) => u.id),
            groupName.trim(),
            avatarFile || undefined,
            groupDesc.trim() || undefined
        )
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={isGroup ? 'Tạo nhóm trò chuyện' : 'Cuộc trò chuyện mới'}
            footer={
                <div className={s.footer}>
                    <ButtonGhost
                        onClick={onClose}
                        size="sm"
                        mode={controlMode}
                        disabled={isSubmitting}
                    >
                        Hủy bỏ
                    </ButtonGhost>
                    {isGroup && (
                        <ButtonPrimary
                            onClick={handleSubmitGroup}
                            disabled={
                                !groupName.trim() ||
                                selectedUsers.length === 0 ||
                                isSubmitting
                            }
                            loading={isSubmitting}
                            size="sm"
                        >
                            Tạo nhóm ({selectedUsers.length})
                        </ButtonPrimary>
                    )}
                </div>
            }
        >
            <div className={s.body}>
                <SegmentedControl
                    items={[
                        { label: 'Trò chuyện 1-1', value: 'direct' },
                        { label: 'Tạo nhóm', value: 'group' },
                    ]}
                    value={isGroup ? 'group' : 'direct'}
                    onChange={(val) => {
                        setIsGroup(val === 'group')
                        setSelectedUsers([])
                    }}
                    variant="glass"
                    mode={controlMode}
                    size="md"
                    fullWidth
                />

                {isGroup && (
                    <div className={s.groupForm}>
                        <div className={s.groupHeaderInput}>
                            <div className={s.avatarUpload}>
                                <UserAvatar
                                    src={avatarPreview}
                                    name={groupName || 'Nhóm mới'}
                                    alt="Group Avatar"
                                    className={s.avatarPreview}
                                    size={56}
                                />

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleAvatarChange}
                                    style={{ display: 'none' }}
                                />

                                <div className={s.avatarBtnGroup}>
                                    <button
                                        type="button"
                                        className={s.uploadBtn}
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                    >
                                        {avatarFile ? 'Đổi ảnh' : 'Tải ảnh'}
                                    </button>

                                    {avatarFile && (
                                        <button
                                            type="button"
                                            className={s.removeBtn}
                                            onClick={handleRemoveAvatar}
                                        >
                                            Xóa
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className={s.groupInfoInputs}>
                                <InputField
                                    value={groupName}
                                    onChange={(e) =>
                                        setGroupName(e.target.value)
                                    }
                                    placeholder="Tên nhóm (Bắt buộc)"
                                    mode={controlMode}
                                    fullWidth
                                    uiSize="sm"
                                />
                                <InputField
                                    value={groupDesc}
                                    onChange={(e) =>
                                        setGroupDesc(e.target.value)
                                    }
                                    placeholder="Mô tả nhóm (Tùy chọn)"
                                    mode={controlMode}
                                    fullWidth
                                    uiSize="sm"
                                />
                            </div>
                        </div>

                        {selectedUsers.length > 0 && (
                            <div className={s.selectedContainer}>
                                <span className={s.selectedLabel}>
                                    Thành viên:
                                </span>
                                {selectedUsers.map((u) => {
                                    const labelName =
                                        `${u.firstName || ''} ${u.lastName || ''}`.trim() ||
                                        u.email
                                    return (
                                        <span
                                            key={u.id}
                                            className={s.selectedTag}
                                        >
                                            <UserAvatar
                                                userId={u.id}
                                                src={u.avatarUrl}
                                                name={labelName}
                                                className={s.tagAvatar}
                                                size={20}
                                            />
                                            <span>
                                                {u.lastName || labelName}
                                            </span>
                                            <button
                                                type="button"
                                                className={s.removeTag}
                                                onClick={() =>
                                                    handleRemoveUser(u.id)
                                                }
                                                aria-label={`Bỏ chọn ${labelName}`}
                                            >
                                                <CloseXIcon size={13} />
                                            </button>
                                        </span>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )}

                <div className={s.searchSection}>
                    <InputField
                        ref={searchInputRef}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder={
                            isGroup
                                ? 'Tìm người để thêm vào nhóm...'
                                : 'Tìm người muốn chat...'
                        }
                        leftIcon={<SearchIcon size={16} />}
                        mode={controlMode}
                        uiSize="sm"
                        fullWidth
                    />

                    <div className={s.resultList}>
                        {isLoading && (
                            <div className={s.loadingText}>
                                Đang tìm kiếm...
                            </div>
                        )}

                        {filteredUsers.map((user) => {
                            const isSelected = selectedUsers.some(
                                (u) => u.id === user.id
                            )
                            const userName =
                                `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
                                user.email
                            return (
                                <button
                                    type="button"
                                    key={user.id}
                                    className={`${s.userItem} ${isSelected ? s.selected : ''}`}
                                    onClick={() => handleSelectUser(user)}
                                    disabled={isSubmitting}
                                >
                                    <div className={s.userItemLeft}>
                                        <UserAvatar
                                            userId={user.id}
                                            src={user.avatarUrl}
                                            name={userName}
                                            className={s.avatar}
                                            size={36}
                                        />
                                        <div className={s.userInfo}>
                                            <div className={s.userName}>
                                                {userName}
                                            </div>
                                            <div className={s.userEmail}>
                                                {user.email}
                                            </div>
                                        </div>
                                    </div>

                                    {isGroup && (
                                        <span
                                            className={`${s.checkbox} ${isSelected ? s.checked : ''}`}
                                            aria-hidden="true"
                                        >
                                            {isSelected && (
                                                <CheckIcon size={13} />
                                            )}
                                        </span>
                                    )}
                                </button>
                            )
                        })}

                        {trimmedSearch.length >= 2 &&
                            filteredUsers.length === 0 &&
                            !isLoading && (
                                <div className={s.emptyText}>
                                    Không tìm thấy người dùng phù hợp
                                </div>
                            )}

                        {trimmedSearch.length < 2 && (
                            <div className={s.emptyText}>
                                Nhập ít nhất 2 ký tự để tìm kiếm người dùng
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Modal>
    )
}
