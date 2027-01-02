import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

// Components
import ClassTable from './ClassTable'
import { ClassFormModal } from './ClassFormModal'
import { ClassDetailModal } from './ClassDetailModal'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import Card from '@/components/common/card/Card'
import Pagination from '@/components/common/menu/Pagination'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { useUIStore } from '@/stores/ui.store'

// Assets & Styles
import s from './ClassManagementPage.module.css'

// Hooks & Types
import { usePermissions } from '@/hooks/usePermissions'
import { useTableParams } from '@/hooks/useTableParams'
import { useDialog } from '@/hooks/useDialog'
import {
    useClasses,
    useDeleteClass,
    useUpdateClass,
} from '@/hooks/domain/useClasses'
import { type Class, type ClassStatus } from '@/lib/classes'

// Options Constants
const CLASS_STATUS_OPTIONS = [
    { label: 'Tất cả trạng thái', value: '' },
    { label: 'Đã lên lịch', value: 'scheduled' },
    { label: 'Đang diễn ra', value: 'active' },
    { label: 'Đã hoàn thành', value: 'completed' },
    { label: 'Đã hủy', value: 'cancelled' },
    { label: 'Dời ngày', value: 'postponed' },
    { label: 'Nháp (DRAFT)', value: 'draft' },
    { label: 'Mở đăng ký (OPEN)', value: 'open' },
    { label: 'Đang học (ONGOING)', value: 'ongoing' },
]

const SORT_BY_OPTIONS = [
    { label: 'Sắp theo ngày tạo', value: 'created_at' },
    { label: 'Sắp theo tên', value: 'name' },
    { label: 'Sắp theo ngày bắt đầu', value: 'start_date' },
    { label: 'Sắp theo sĩ số', value: 'max_students' },
]

const SORT_ORDER_OPTIONS = [
    { label: 'Giảm dần', value: 'desc' },
    { label: 'Tăng dần', value: 'asc' },
]

// Định nghĩa Filter Interface
interface ClassFilters {
    status: ClassStatus | ''
}

export default function ClassManagementPage() {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const qc = useQueryClient()
    const { can } = usePermissions()
    const { confirm, alert } = useDialog()
    const canCreateClass = can('class:create')

    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingClass, setEditingClass] = useState<Class | null>(null)
    const [detailingClass, setDetailingClass] = useState<Class | null>(null)

    const handleOpenDetailModal = (c: Class) => {
        setDetailingClass(c)
    }

    // 1. Setup Table Logic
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
    } = useTableParams<ClassFilters>(
        {
            status: '',
        },
        { field: 'created_at', order: 'desc' }
    )

    // 2. Data Fetching Hook
    const {
        data: classesData,
        isLoading,
        isFetching,
    } = useClasses({
        ...apiParams,
        status: (apiParams.status as ClassStatus) || undefined,
        sortDir: apiParams.sortOrder,
        sortBy: apiParams.sortBy,
    })

    // 3. Delete & Update Hooks
    const { mutateAsync: deleteClassMutate } = useDeleteClass()
    const { mutateAsync: updateClassMutate } = useUpdateClass()

    // Handlers
    const handleOpenCreateModal = () => {
        setEditingClass(null)
        setIsModalOpen(true)
    }

    const handleOpenEditModal = (c: Class) => {
        setEditingClass(c)
        setIsModalOpen(true)
    }

    const handleCloseModal = () => {
        setIsModalOpen(false)
        setEditingClass(null)
    }

    const handleDeleteClass = async (classItem: Class) => {
        const confirmed = await confirm(`Xóa lớp học "${classItem.name}"?`)
        if (!confirmed) return

        try {
            await deleteClassMutate(classItem.id)
        } catch (err: any) {
            await alert(`Không thể xóa lớp học: ${err.message}`, 'Lỗi')
        }
    }

    const handleUpdateStatus = async (
        classItem: Class,
        newStatus: ClassStatus
    ) => {
        const actionText = newStatus === 'open' ? 'mở đăng ký cho' : 'bắt đầu'
        const confirmed = await confirm(
            `Bạn có chắc chắn muốn ${actionText} lớp học "${classItem.name}"?`
        )
        if (!confirmed) return

        try {
            await updateClassMutate({
                id: classItem.id,
                body: {
                    status: newStatus,
                },
            })
        } catch (err: any) {
            await alert(
                `Không thể cập nhật trạng thái lớp học: ${err.message}`,
                'Lỗi'
            )
        }
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <AdminPageHeader
                    title="Quản lý Lớp học"
                    subtitle="Quản lý danh sách lớp học, trạng thái tuyển sinh và sĩ số từng khóa."
                    actions={
                        canCreateClass ? (
                            <ButtonPrimary onClick={handleOpenCreateModal}>
                                Tạo lớp học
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
                            placeholder="Tìm theo tên lớp..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            variant="glass"
                            mode={cardMode}
                            fullWidth
                        />
                        <SelectField
                            id="statusFilter"
                            label="Trạng thái"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'statusFilter' as any }}
                            value={filters.status}
                            options={CLASS_STATUS_OPTIONS}
                            onChange={(e) =>
                                setFilters({
                                    status: e.target.value as ClassStatus | '',
                                })
                            }
                        />
                        <SelectField
                            id="sortBy"
                            label="Sắp xếp"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'sortBy' as any }}
                            value={sort.field}
                            onChange={(e) =>
                                setSort({ ...sort, field: e.target.value })
                            }
                            options={SORT_BY_OPTIONS}
                        />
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
                                    order: e.target.value as 'asc' | 'desc',
                                })
                            }
                            options={SORT_ORDER_OPTIONS}
                        />
                    </div>
                </Card>

                {/* TABLE CARD */}
                <Card className={s.tableCard} variant="glass" mode={cardMode}>
                    <div className={s.tableScroll}>
                        <ClassTable
                            classes={classesData?.items || []}
                            onEditClass={handleOpenEditModal}
                            onDeleteClass={handleDeleteClass}
                            onUpdateStatus={handleUpdateStatus}
                            onViewDetail={handleOpenDetailModal}
                            isLoading={isLoading || isFetching}
                        />
                    </div>

                    {/* PAGINATION */}
                    <div className={s.tableFooter}>
                        {!isLoading && classesData && (
                            <div className={s.paginationInfo}>
                                Hiển thị {classesData.items?.length || 0} /{' '}
                                {classesData.total || 0} lớp học
                            </div>
                        )}
                        <Pagination
                            currentPage={page}
                            totalPages={classesData?.pages || 0}
                            onPageChange={setPage}
                        />
                    </div>
                </Card>
            </main>

            {/* MODAL */}
            <ClassFormModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                editing={editingClass}
                onSaved={() => {
                    qc.invalidateQueries({ queryKey: ['classes'] })
                }}
            />

            {/* DETAIL & ENROLLMENT MODAL */}
            <ClassDetailModal
                isOpen={!!detailingClass}
                onClose={() => setDetailingClass(null)}
                classItem={detailingClass}
            />
        </div>
    )
}
