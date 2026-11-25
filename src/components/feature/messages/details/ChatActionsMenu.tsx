import React from 'react'
import s from '../ChatDetailsPanel.module.css'
import {
    BanIcon,
    EditPenIcon,
    ImageEditIcon,
    LogOutIcon,
    SearchIcon,
    TrashIcon,
    UserPlusIcon,
} from '../MessageIcons'

interface ChatActionsMenuProps {
    isGroup: boolean
    isAdmin: boolean
    onAddMember: () => void
    onRename: () => void
    onChangeAvatarClick: () => void
    onSearchClick: () => void
    onLeaveClick: () => void
    onDeleteClick: () => void
    onBlockClick: () => void
}

export const ChatActionsMenu: React.FC<ChatActionsMenuProps> = ({
    isGroup,
    isAdmin,
    onAddMember,
    onRename,
    onChangeAvatarClick,
    onSearchClick,
    onLeaveClick,
    onDeleteClick,
    onBlockClick,
}) => {
    return (
        <ul className={s.menuList}>
            {isGroup ? (
                <>
                    {isAdmin && (
                        <>
                            <li>
                                <button
                                    type="button"
                                    className={s.menuItem}
                                    onClick={onAddMember}
                                >
                                    <UserPlusIcon size={18} />
                                    <span>Thêm thành viên</span>
                                </button>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    className={s.menuItem}
                                    onClick={onRename}
                                >
                                    <EditPenIcon size={18} />
                                    <span>Đổi tên nhóm</span>
                                </button>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    className={s.menuItem}
                                    onClick={onChangeAvatarClick}
                                >
                                    <ImageEditIcon size={18} />
                                    <span>Đổi ảnh đại diện</span>
                                </button>
                            </li>
                        </>
                    )}
                    <li>
                        <button
                            type="button"
                            className={s.menuItem}
                            onClick={onSearchClick}
                        >
                            <SearchIcon size={18} />
                            <span>Tìm kiếm tin nhắn</span>
                        </button>
                    </li>
                    <li role="separator" className={s.divider} />
                    <li>
                        <button
                            type="button"
                            className={`${s.menuItem} ${s.danger}`}
                            onClick={onLeaveClick}
                        >
                            <LogOutIcon size={18} />
                            <span>Rời khỏi nhóm</span>
                        </button>
                    </li>
                    {isAdmin && (
                        <>
                            <li role="separator" className={s.divider} />
                            <li>
                                <button
                                    type="button"
                                    className={`${s.menuItem} ${s.danger}`}
                                    onClick={onDeleteClick}
                                >
                                    <TrashIcon size={18} />
                                    <span>Xóa nhóm vĩnh viễn</span>
                                </button>
                            </li>
                        </>
                    )}
                </>
            ) : (
                <>
                    <li>
                        <button
                            type="button"
                            className={s.menuItem}
                            onClick={onSearchClick}
                        >
                            <SearchIcon size={18} />
                            <span>Tìm kiếm tin nhắn</span>
                        </button>
                    </li>
                    <li role="separator" className={s.divider} />
                    <li>
                        <button
                            type="button"
                            className={`${s.menuItem} ${s.danger}`}
                            onClick={onBlockClick}
                        >
                            <BanIcon size={18} />
                            <span>Chặn người này</span>
                        </button>
                    </li>
                    <li>
                        <button
                            type="button"
                            className={`${s.menuItem} ${s.danger}`}
                            onClick={onDeleteClick}
                        >
                            <TrashIcon size={18} />
                            <span>Xóa cuộc trò chuyện</span>
                        </button>
                    </li>
                </>
            )}
        </ul>
    )
}
