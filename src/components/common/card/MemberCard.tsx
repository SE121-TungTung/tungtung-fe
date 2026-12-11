import { useNavigate } from 'react-router-dom'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import s from './MemberCard.module.css'

import { UserAvatar } from '@/components/common/avatar'
import { useUIStore } from '@/stores/ui.store'

export interface ClassMember {
    id: string
    firstName: string
    lastName: string
    avatarUrl?: string | null
    role: 'student' | 'teacher'
    isOnline: boolean
    email?: string
}

interface MemberCardProps {
    member: ClassMember
}

const SendMessageSvg = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M22 2L11 13" />
        <path d="M22 2L15 22L11 13L2 9L22 2Z" />
    </svg>
)

export default function MemberCard({ member }: MemberCardProps) {
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const handleSendMessage = () => {
        navigate('/messages', {
            state: { startChatWith: member.id },
        })
    }

    const fullName = `${member.firstName} ${member.lastName}`
    const isTeacher = member.role === 'teacher'

    return (
        <div className={s.card} title={member.email}>
            <UserAvatar
                userId={member.id}
                src={member.avatarUrl}
                name={fullName}
                alt={`${fullName}'s avatar`}
                className={s.avatar}
                size={46}
            />
            <div className={s.info}>
                <div className={s.nameWrapper}>
                    <h4 className={s.name}>{fullName}</h4>
                    <span
                        className={`${s.statusIndicator} ${member.isOnline ? s.online : s.offline}`}
                        title={member.isOnline ? 'Online' : 'Offline'}
                    />
                </div>
                <span
                    className={`${s.roleBadge} ${isTeacher ? s.roleTeacher : ''}`}
                >
                    {isTeacher ? 'Giáo viên' : 'Học viên'}
                </span>
            </div>
            <div className={s.actions}>
                <ButtonGhost
                    size="sm"
                    mode={cardMode}
                    leftIcon={<SendMessageSvg />}
                    onClick={handleSendMessage}
                    className={s.messageButton}
                >
                    Nhắn tin
                </ButtonGhost>
            </div>
        </div>
    )
}
