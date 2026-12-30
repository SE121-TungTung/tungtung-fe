import React from 'react'
import s from './ProfileHeaderCard.module.css'
import Card from '@/components/common/card/Card'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { UserAvatar } from '@/components/common/avatar'
import { useUIStore } from '@/stores/ui.store'
import type { User } from '@/types/auth'

import RoleIcon from '@/assets/User Circle.svg'
import CalendarIcon from '@/assets/Calendar.svg'
import PhoneIcon from '@/assets/Contact Phone Mail.svg'

interface ProfileHeaderCardProps {
    user: User
    onEditClick?: () => void
}

const formatRole = (role: string) => {
    const roles: Record<string, string> = {
        student: 'Học viên',
        guest_student: 'Tài khoản miễn phí',
        guest: 'Khách trải nghiệm',
        teacher: 'Giảng viên',
        ta: 'Trợ giảng',
        office_admin: 'Quản trị văn phòng',
        center_admin: 'Quản trị trung tâm',
        system_admin: 'Quản trị hệ thống',
    }
    return roles[role] || 'Người dùng'
}

const formatDate = (dateString: string) => {
    try {
        return new Date(dateString).toLocaleDateString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        })
    } catch {
        return 'N/A'
    }
}

export const ProfileHeaderCard: React.FC<ProfileHeaderCardProps> = ({
    user,
    onEditClick,
}) => {
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim()

    return (
        <Card variant="glass" mode={uiMode} className={s.card}>
            <div className={s.identityRow}>
                <div className={s.identityMain}>
                    <div className={s.avatarWrap}>
                        <UserAvatar
                            userId={user.id}
                            src={user.avatarUrl}
                            name={fullName || user.email}
                            alt="Avatar"
                            className={s.avatar}
                            size={80}
                            animate
                        />
                    </div>
                    <div className={s.identityText}>
                        <div className={s.nameLine}>
                            <h2 className={s.name}>{fullName || user.email}</h2>
                            <span className={s.rolePill}>
                                {formatRole(user.role)}
                            </span>
                        </div>
                        <p className={s.email}>{user.email}</p>
                    </div>
                </div>

                {onEditClick && (
                    <ButtonGlow
                        size="sm"
                        variant="glass"
                        mode={uiMode}
                        glow={false}
                        onClick={onEditClick}
                    >
                        Chỉnh sửa
                    </ButtonGlow>
                )}
            </div>

            <div className={s.metaStrip}>
                <div className={s.metaCell}>
                    <img src={RoleIcon} alt="" aria-hidden="true" />
                    <div className={s.metaCopy}>
                        <span className={s.metaLabel}>Vai trò</span>
                        <strong className={s.metaValue}>
                            {formatRole(user.role)}
                        </strong>
                    </div>
                </div>
                <div className={s.metaCell}>
                    <img src={CalendarIcon} alt="" aria-hidden="true" />
                    <div className={s.metaCopy}>
                        <span className={s.metaLabel}>Tham gia</span>
                        <strong className={s.metaValue}>
                            {formatDate(user.createdAt)}
                        </strong>
                    </div>
                </div>
                <div className={s.metaCell}>
                    <img src={PhoneIcon} alt="" aria-hidden="true" />
                    <div className={s.metaCopy}>
                        <span className={s.metaLabel}>Điện thoại</span>
                        <strong className={s.metaValue}>
                            {user.phone || 'Chưa cập nhật'}
                        </strong>
                    </div>
                </div>
                <div className={s.metaCell}>
                    <img src={CalendarIcon} alt="" aria-hidden="true" />
                    <div className={s.metaCopy}>
                        <span className={s.metaLabel}>Ngày sinh</span>
                        <strong className={s.metaValue}>
                            {user.dateOfBirth
                                ? formatDate(user.dateOfBirth)
                                : 'Chưa cập nhật'}
                        </strong>
                    </div>
                </div>
            </div>
        </Card>
    )
}
