import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import Skeleton from '@/components/effect/Skeleton'
import {
    getRbacMatrix,
    type RbacAccessLevel,
    type RbacLayer,
} from '@/lib/systemHealth'
import { hasPermission, type Permission } from '@/config/permissions.config'
import { useUIStore } from '@/stores/ui.store'
import type { Role } from '@/types/auth'
import s from './RbacMatrixPage.module.css'

const LAYER_LABELS: Record<RbacLayer, string> = {
    governance: 'Tầng Quản trị',
    operations: 'Tầng Vận hành',
    teaching: 'Tầng Giảng dạy',
    learning: 'Tầng Học tập',
}

const ACCESS_META: Record<
    RbacAccessLevel,
    { label: string; className: string }
> = {
    full: { label: 'Toàn quyền', className: s.badgeFull },
    write: { label: 'Thao tác', className: s.badgeWrite },
    read: { label: 'Chỉ xem', className: s.badgeRead },
    self: { label: 'Cá nhân', className: s.badgeSelf },
    none: { label: '—', className: s.badgeNone },
}

const FE_PERMISSION_CHECKS: { key: Permission; label: string }[] = [
    { key: 'user:create:admin', label: 'Tạo tài khoản Admin' },
    { key: 'user:lock', label: 'Khóa tài khoản' },
    { key: 'class:delete', label: 'Xóa lớp học' },
    { key: 'kpi:manage', label: 'Quản trị KPI' },
    { key: 'payroll:run', label: 'Chạy bảng lương' },
    { key: 'salary:approve', label: 'Duyệt bảng lương' },
]

export default function RbacMatrixPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ['rbac-matrix'],
        queryFn: getRbacMatrix,
    })

    return (
        <div className={s.page}>
            <AdminPageHeader
                title="Ma trận Phân quyền (RBAC)"
                subtitle="Tổng quan 8 vai trò hệ thống, số lượng tài khoản hiện có và ranh giới quyền hạn giữa Frontend và Backend."
                actions={
                    <ButtonPrimary
                        size="sm"
                        onClick={() => navigate('/admin/users')}
                    >
                        Quản lý người dùng
                    </ButtonPrimary>
                }
            />

            {isLoading ? (
                <Skeleton height={140} variant="rect" count={2} />
            ) : isError ? (
                <Card
                    variant="glass"
                    mode={cardMode}
                    title="Không thể tải ma trận phân quyền"
                >
                    <div className={s.errorBox}>
                        {error instanceof Error
                            ? error.message
                            : 'Đã xảy ra lỗi khi tải dữ liệu phân quyền.'}
                    </div>
                </Card>
            ) : data ? (
                <>
                    <section className={s.rolesGrid}>
                        {data.roles.map((r) => (
                            <article key={r.role} className={s.roleCard}>
                                <div className={s.roleHeader}>
                                    <span className={s.roleName}>
                                        {r.label}
                                    </span>
                                    <span className={s.roleCount}>
                                        {r.user_count} tài khoản
                                    </span>
                                </div>
                                <span className={s.roleCode}>{r.role}</span>
                                <p className={s.roleScope}>{r.scope}</p>
                                <span className={s.layerTag}>
                                    {LAYER_LABELS[r.layer]}
                                </span>
                            </article>
                        ))}
                    </section>

                    <Card
                        variant="glass"
                        mode={cardMode}
                        title="Phân quyền theo phân hệ nghiệp vụ"
                        subtitle={`Tổng số tài khoản đang quản lý: ${data.total_users}`}
                    >
                        <div className={s.legendRow}>
                            {(
                                [
                                    'full',
                                    'write',
                                    'read',
                                    'self',
                                ] as RbacAccessLevel[]
                            ).map((lvl) => (
                                <span key={lvl} className={s.legendItem}>
                                    <span
                                        className={`${s.badge} ${ACCESS_META[lvl].className}`}
                                    >
                                        {ACCESS_META[lvl].label}
                                    </span>
                                </span>
                            ))}
                        </div>

                        <div className={s.tableWrap}>
                            <table className={s.matrixTable}>
                                <thead>
                                    <tr>
                                        <th>Phân hệ</th>
                                        {data.roles.map((r) => (
                                            <th key={r.role}>{r.label}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.modules.map((mod) => (
                                        <tr key={mod.module}>
                                            <td>
                                                <div className={s.moduleTitle}>
                                                    {mod.module}
                                                </div>
                                                <div className={s.moduleDesc}>
                                                    {mod.description}
                                                </div>
                                            </td>
                                            {data.roles.map((r) => {
                                                const level =
                                                    mod.permissions[r.role] ??
                                                    'none'
                                                const meta = ACCESS_META[level]
                                                return (
                                                    <td
                                                        key={r.role}
                                                        className={s.accessCell}
                                                    >
                                                        <span
                                                            className={`${s.badge} ${meta.className}`}
                                                        >
                                                            {meta.label}
                                                        </span>
                                                    </td>
                                                )
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    <Card
                        title="Quyền nhạy cảm tại Frontend (permissions.config)"
                        subtitle="Đối chiếu nhanh các thao tác trọng yếu theo vai trò"
                    >
                        <div className={s.tableWrap}>
                            <table className={s.matrixTable}>
                                <thead>
                                    <tr>
                                        <th>Quyền thao tác</th>
                                        {data.roles.map((r) => (
                                            <th key={r.role}>{r.label}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {FE_PERMISSION_CHECKS.map((perm) => (
                                        <tr key={perm.key}>
                                            <td>
                                                <div className={s.moduleTitle}>
                                                    {perm.label}
                                                </div>
                                                <div className={s.moduleDesc}>
                                                    {perm.key}
                                                </div>
                                            </td>
                                            {data.roles.map((r) => {
                                                const allowed = hasPermission(
                                                    r.role as Role,
                                                    perm.key
                                                )
                                                return (
                                                    <td
                                                        key={r.role}
                                                        className={s.accessCell}
                                                    >
                                                        <span
                                                            className={`${s.badge} ${
                                                                allowed
                                                                    ? s.badgeFull
                                                                    : s.badgeNone
                                                            }`}
                                                        >
                                                            {allowed
                                                                ? 'Có'
                                                                : '—'}
                                                        </span>
                                                    </td>
                                                )
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </>
            ) : null}
        </div>
    )
}
