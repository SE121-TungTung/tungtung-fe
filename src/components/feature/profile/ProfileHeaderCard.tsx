import React from 'react'
import s from './ProfileHeaderCard.module.css'
import Card from '@/components/common/card/Card'
import { UserAvatar } from '@/components/common/avatar'
import type { User } from '@/types/auth'

import EmailIcon from '@/assets/Mail.svg'
import RoleIcon from '@/assets/User Circle.svg'
import JoinIcon from '@/assets/Calendar.svg'
import PhoneIcon from '@/assets/Contact Phone Mail.svg'

interface ProfileHeaderCardProps {
    user: User
}

const formatRole = (role: string) => {
    const roles: Record<string, string> = {
        student: 'Học viên',
        guest_student: 'Tài khoản miễn phí',
        guest: 'Khách trải nghiệm',
        teacher: 'Giảng viên',
        office_admin: 'Quản trị viên (Văn phòng)',
        center_admin: 'Quản trị viên (Trung tâm)',
        system_admin: 'Quản trị viên (Hệ thống)',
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
}) => {
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`

    return (
        <Card variant="flat" mode="light" className={s.card}>
            <div className={s.header}>
                <UserAvatar
                    userId={user.id}
                    src={user.avatarUrl}
                    name={fullName || user.email}
                    alt="Avatar"
                    className={s.avatar}
                    size={80}
                    animate
                />
                <h2 className={s.name}>{fullName}</h2>
                <p className={s.email}>{user.email}</p>
            </div>

            <ul className={s.infoList}>
                <li className={s.infoItem}>
                    <img src={RoleIcon} alt="Role" />
                    <span>Vai trò:</span>
                    <strong>{formatRole(user.role)}</strong>
                </li>
                <li className={s.infoItem}>
                    <img src={JoinIcon} alt="Join date" />
                    <span>Ngày tham gia:</span>
                    <strong>{formatDate(user.createdAt)}</strong>
                </li>
                <li className={s.infoItem}>
                    <img src={PhoneIcon} alt="Phone" />
                    <span>Điện thoại:</span>
                    <strong>{user.phone || 'Chưa cập nhật'}</strong>
                </li>
                <li className={s.infoItem}>
                    <img src={EmailIcon} alt="Email" />
                    <span>Ngày sinh:</span>
                    <strong>
                        {user.dateOfBirth
                            ? formatDate(user.dateOfBirth)
                            : 'Chưa cập nhật'}
                    </strong>
                </li>
            </ul>
        </Card>
    )
}
