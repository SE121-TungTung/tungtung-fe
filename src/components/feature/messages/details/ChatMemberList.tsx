import React from 'react'
import s from '../ChatDetailsPanel.module.css'
import { UserAvatar } from '@/components/common/avatar'
import type { Participant } from '@/types/message.types'

interface ChatMemberListProps {
    participants: Participant[]
    currentUserId: string
    isLoading: boolean
}

export const ChatMemberList: React.FC<ChatMemberListProps> = ({
    participants,
    currentUserId,
    isLoading,
}) => {
    return (
        <div className={s.section}>
            <h5 className={s.sectionTitle}>
                Thành viên ({participants.length})
            </h5>
            {isLoading ? (
                <div className={s.loadingHint}>Đang tải danh sách...</div>
            ) : (
                <div className={s.memberList}>
                    {participants.map((p) => {
                        const memberName =
                            `${p.firstName || ''} ${p.lastName || ''}`.trim() ||
                            p.fullName ||
                            'Thành viên'
                        const isAdminMember = p.role?.toLowerCase() === 'admin'

                        return (
                            <div key={p.id} className={s.memberItem}>
                                <UserAvatar
                                    userId={p.id}
                                    src={p.avatarUrl}
                                    name={memberName}
                                    className={s.memberAvatar}
                                    size={36}
                                />
                                <div className={s.memberInfo}>
                                    <div className={s.memberName}>
                                        {memberName}
                                        {p.id === currentUserId && (
                                            <span className={s.youBadge}>
                                                (Bạn)
                                            </span>
                                        )}
                                    </div>
                                    <div className={s.memberStatus}>
                                        {isAdminMember ? (
                                            <span className={s.adminRoleBadge}>
                                                Quản trị viên
                                            </span>
                                        ) : p.isOnline ? (
                                            <span className={s.onlineText}>
                                                Đang hoạt động
                                            </span>
                                        ) : (
                                            'Không hoạt động'
                                        )}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
