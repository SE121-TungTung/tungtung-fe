import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import s from './UserManagementPage.module.css'
import Card from '@/components/common/card/Card'
import InputField from '@/components/common/input/InputField'
import { ALL_ROLES } from '@/types/auth'
import { UserFormModal } from './UserFormModal'
import { UserTable } from './UserTable'
import { UserEnrollmentsModal } from './UserEnrollmentsModal'
import { TeacherFinanceModal } from './TeacherFinanceModal'
import { usePermissions } from '@/hooks/usePermissions'
import { SelectField } from '@/components/common/input/SelectField'
import { useDialog } from '@/hooks/useDialog'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { useUIStore } from '@/stores/ui.store'
import type { User, Role } from '@/types/user.types'
import Pagination from '@/components/common/menu/Pagination'

// Imports Hooks
import { useUsers, useDeleteUser } from '@/hooks/domain/useUsers'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import { useTableParams } from '@/hooks/useTableParams'
import { useQueryClient } from '@tanstack/react-query'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'

export const UserManagementPage: React.FC = () => {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    // 1. Setup UI State (Modal)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingUser, setEditingUser] = useState<User | null>(null)
    const [enrollmentUser, setEnrollmentUser] = useState<User | null>(null)
    const [financeUser, setFinanceUser] = useState<User | null>(null)
    const [placementBusyUserId, setPlacementBusyUserId] = useState<
        string | null
    >(null)
    const { alert: showAlert, confirm: showConfirm } = useDialog()
    const { canAny, role: currentUserRole } = usePermissions()
    const canCreateUser = canAny(['user:create:student', 'user:create:teacher'])
    const canAssignPlacement =
        currentUserRole === 'system_admin' ||
        currentUserRole === 'center_admin' ||
        currentUserRole === 'office_admin'
    const [searchParams] = useSearchParams()
    const queryClient = useQueryClient()

    // 2. Setup Table Logic (Search, Sort, Filter, Pagination)
    const {
        page,
        search,
        filters,
        sort,
        setPage,
        setSearch,
        setFilters,
        setSort,
        apiParams,
    } = useTableParams<{ role: Role | '' }>({ role: '' })

    useEffect(() => {
        const qSearch = searchParams.get('search')
        if (qSearch !== null && qSearch.trim() !== '') {
            setSearch(qSearch.trim())
        }
        const qRole = searchParams.get('role')
        if (qRole && (ALL_ROLES as readonly string[]).includes(qRole)) {
            setFilters({ role: qRole as Role })
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams])

    // 3. Data Fetching Hook
    const {
        data: usersPage,
        isLoading,
        isFetching,
    } = useUsers({
        ...apiParams,
        role: apiParams.role || undefined,
    })

    // 4. Mutation Hook (Delete)
    const { mutateAsync: deleteUserMutate } = useDeleteUser()

    // --- Handlers ---

    const handleOpenCreateModal = () => {
        setEditingUser(null)
        setIsModalOpen(true)
    }

    const handleOpenEditModal = (user: User) => {
        setEditingUser(user)
        setIsModalOpen(true)
    }

    const handleCloseModal = () => {
        setIsModalOpen(false)
        setEditingUser(null)
    }

    const handleUserSaved = () => {
        queryClient.invalidateQueries({ queryKey: ['users'] })
        handleCloseModal()
    }

    const handleDeleteUser = async (user: User) => {
        if (!user?.id) return

        const confirmed = await showConfirm(`Xóa người dùng ${user.email}?`)

        if (confirmed) {
            try {
                await deleteUserMutate(user.id)
                showAlert('Đã xóa người dùng thành công', 'Thành công')
            } catch (err: any) {
                showAlert(`Không thể xóa: ${err.message}`, 'Lỗi')
            }
        }
    }

    const handleLockUser = async (user: User) => {
        if (
            await showConfirm(
                `Bạn có chắc chắn muốn ${user.status === 'suspended' ? 'mở khóa' : 'khóa'} tài khoản ${user.firstName}?`
            )
        ) {
            console.log('Toggling lock for user:', user.id)
            showAlert('Chức năng này chưa được triển khai.', 'Thông báo')
        }
    }

    const handleViewEnrollments = (user: User) => {
        setEnrollmentUser(user)
    }

    const handleViewFinance = (user: User) => {
        setFinanceUser(user)
    }

    const handleTogglePlacement = async (user: User, assign: boolean) => {
        if (!user?.id || placementBusyUserId) return
        const displayName = user.fullName || user.email
        const msg = assign
            ? `Chỉ định kiểm tra xếp lớp đầu vào cho ${displayName}? Học viên sẽ nhận thông báo và được phép làm bài ngay (bỏ qua giới hạn chờ 30 ngày / đang có lớp).`
            : `Hủy chỉ định kiểm tra xếp lớp của ${displayName}?`
        const confirmed = await showConfirm(msg)
        if (!confirmed) return
        setPlacementBusyUserId(user.id)
        try {
            await adaptiveQuizApi.assignPlacementTest(user.id, assign)
            await queryClient.invalidateQueries({ queryKey: ['users'] })
            showAlert(
                assign
                    ? `Đã chỉ định kiểm tra xếp lớp và gửi thông báo cho ${displayName}.`
                    : `Đã hủy chỉ định kiểm tra xếp lớp của ${displayName}.`,
                'Thành công'
            )
        } catch (err: unknown) {
            const errMsg =
                err instanceof Error
                    ? err.message
                    : 'Không thể cập nhật chỉ định xếp lớp.'
            showAlert(errMsg, 'Lỗi')
        } finally {
            setPlacementBusyUserId(null)
        }
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <AdminPageHeader
                    title="Quản lý người dùng"
                    subtitle="Quản lý tài khoản học viên, giáo viên, trợ giảng và phân quyền quản trị."
                    actions={
                        canCreateUser ? (
                            <ButtonPrimary onClick={handleOpenCreateModal}>
                                Tạo người dùng
                            </ButtonPrimary>
                        ) : undefined
                    }
                />

                {/* FILTER CARD */}
                <Card className={s.filterCard} variant="glass" mode={cardMode}>
                    <div className={s.filterGrid}>
                        <InputField
                            id="search"
                            label="Tìm kiếm"
                            placeholder="Tìm theo họ tên, email hoặc SĐT..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            variant="glass"
                            mode={cardMode}
                            fullWidth
                        />

                        {/* Filter by Role */}
                        <SelectField
                            id="roleFilter"
                            label="Vai trò"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'roleFilter' as any }}
                            value={filters.role}
                            onChange={(e) =>
                                setFilters({
                                    role: (e.target as HTMLSelectElement)
                                        .value as Role | '',
                                })
                            }
                            options={[
                                { label: 'Tất cả vai trò', value: '' as any },
                                ...ALL_ROLES.map((r) => ({
                                    label: getRoleLabel(r),
                                    value: r,
                                })),
                            ]}
                        />

                        {/* Sort By Field */}
                        <SelectField
                            id="sortBy"
                            label="Sắp xếp"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'sortBy' as any }}
                            value={sort.field}
                            onChange={(e) =>
                                setSort({
                                    ...sort,
                                    field: (e.target as HTMLSelectElement)
                                        .value,
                                })
                            }
                            options={[
                                { label: 'Ngày tạo', value: 'createdAt' },
                                { label: 'Tên', value: 'firstName' },
                                { label: 'Email', value: 'email' },
                                { label: 'Vai trò', value: 'role' },
                                { label: 'Trạng thái', value: 'status' },
                            ]}
                        />

                        {/* Sort Order */}
                        <SelectField
                            id="sortOrder"
                            label="Thứ tự"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'sortOrder' as any }}
                            value={sort.order}
                            onChange={(e) =>
                                setSort({
                                    ...sort,
                                    order: (e.target as HTMLSelectElement)
                                        .value as 'asc' | 'desc',
                                })
                            }
                            options={[
                                { label: 'Giảm dần', value: 'desc' },
                                { label: 'Tăng dần', value: 'asc' },
                            ]}
                        />
                    </div>
                </Card>

                {/* TABLE CARD */}
                <Card className={s.tableCard} variant="glass" mode={cardMode}>
                    <div className={s.tableScroll}>
                        <UserTable
                            users={usersPage?.users || []}
                            isLoading={isLoading || isFetching}
                            onEditUser={handleOpenEditModal}
                            onDeleteUser={handleDeleteUser}
                            onLockUser={handleLockUser}
                            onViewEnrollments={handleViewEnrollments}
                            onViewFinance={handleViewFinance}
                            onTogglePlacement={
                                canAssignPlacement
                                    ? handleTogglePlacement
                                    : undefined
                            }
                            placementBusyUserId={placementBusyUserId}
                        />
                    </div>
                    <div className={s.tableFooter}>
                        {!isLoading && usersPage && (
                            <div className={s.paginationInfo}>
                                Hiển thị {usersPage.users?.length || 0} /{' '}
                                {usersPage.total || 0} người dùng
                            </div>
                        )}
                        <Pagination
                            currentPage={page}
                            totalPages={usersPage?.pages || 0}
                            onPageChange={setPage}
                        />
                    </div>
                </Card>
            </main>

            <UserFormModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                editingUser={editingUser}
                onSuccess={handleUserSaved}
            />

            <UserEnrollmentsModal
                isOpen={!!enrollmentUser}
                onClose={() => setEnrollmentUser(null)}
                user={enrollmentUser}
            />

            <TeacherFinanceModal
                isOpen={!!financeUser}
                onClose={() => setFinanceUser(null)}
                user={financeUser}
            />
        </div>
    )
}

function getRoleLabel(r: string) {
    const map: Record<string, string> = {
        student: 'Học sinh',
        teacher: 'Giáo viên',
        office_admin: 'Quản trị viên Văn phòng',
        center_admin: 'Quản trị viên Trung tâm',
        system_admin: 'Quản trị viên Hệ thống',
    }
    return map[r] || r
}
