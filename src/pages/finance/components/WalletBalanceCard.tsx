import Card from '@/components/common/card/Card'
import type { User } from '@/types/auth'
import s from '../Wallet.module.css'

interface WalletBalanceCardProps {
    user: User | null | undefined
    balance: number
    isLoading: boolean
}

const ROLE_LABELS: Record<string, string> = {
    guest_student: 'Tài khoản miễn phí',
    guest: 'Khách',
    student: 'Học viên',
    teacher: 'Giảng viên',
    ta: 'Trợ giảng',
    office_admin: 'Học vụ',
    center_admin: 'Quản trị trung tâm',
    system_admin: 'Quản trị hệ thống',
}

export function WalletBalanceCard({
    user,
    balance,
    isLoading,
}: WalletBalanceCardProps) {
    const fullName = user
        ? `${user.lastName ?? ''} ${user.firstName ?? ''}`.trim() || user.email
        : '—'
    const roleLabel = user?.role
        ? ROLE_LABELS[user.role] || user.role
        : 'Thành viên'

    return (
        <Card variant="glass" className={s.glassCard}>
            <div className={s.cardGlowOrb} />

            <div className={s.cardTopRow}>
                <div>
                    <span className={s.cardLabel}>Số dư Ví nội bộ</span>
                    <h2 className={s.cardBalance}>
                        {isLoading
                            ? '...'
                            : Number(balance || 0).toLocaleString('vi-VN')}{' '}
                        <span className={s.cardUnit}>đ</span>
                    </h2>
                </div>
                <div className={s.cardBrandLogo}>TUNGTUNG</div>
            </div>

            <div className={s.cardBottomRow}>
                <div>
                    <span className={s.cardUserLabel}>Chủ tài khoản</span>
                    <span className={s.cardUserName}>{fullName}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <span className={s.cardUserLabel}>Vai trò</span>
                    <span className={s.roleBadge}>{roleLabel}</span>
                </div>
            </div>
        </Card>
    )
}
