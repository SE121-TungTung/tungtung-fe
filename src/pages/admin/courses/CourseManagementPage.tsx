import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import CourseTable from './CourseTable'
import { CourseFormModal } from './CourseFormModal'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import Card from '@/components/common/card/Card'
import Pagination from '@/components/common/menu/Pagination'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { useUIStore } from '@/stores/ui.store'

import s from './CourseManagementPage.module.css'

import { usePermissions } from '@/hooks/usePermissions'
import { useTableParams } from '@/hooks/useTableParams'
import { useDialog } from '@/hooks/useDialog'
import { useCourses, useDeleteCourse } from '@/hooks/domain/useCourses'

import {
    type Course,
    type CourseStatus,
    type CourseLevel,
    type ListCoursesParams,
} from '@/lib/courses'

const COURSE_LEVEL_OPTIONS = [
    { label: 'Tất cả cấp độ', value: '' },
    { label: 'Mất gốc', value: 'beginner' },
    { label: 'Cơ bản', value: 'elementary' },
    { label: 'Trung cấp', value: 'intermediate' },
    { label: 'Trung cấp+', value: 'upper_intermediate' },
    { label: 'Cao cấp', value: 'advanced' },
    { label: 'Chuyên gia', value: 'proficiency' },
]

const COURSE_STATUS_OPTIONS = [
    { label: 'Tất cả trạng thái', value: '' },
    { label: 'Đang hoạt động', value: 'active' },
    { label: 'Không hoạt động', value: 'inactive' },
    { label: 'Lưu trữ', value: 'archived' },
]

const SORT_BY_OPTIONS = [
    { label: 'Sắp theo ngày tạo', value: 'created_at' },
    { label: 'Sắp theo tên', value: 'name' },
    { label: 'Sắp theo học phí', value: 'fee_amount' },
    { label: 'Sắp theo thời lượng', value: 'duration_hours' },
]

const SORT_ORDER_OPTIONS = [
    { label: 'Giảm dần', value: 'desc' },
    { label: 'Tăng dần', value: 'asc' },
]

interface CourseFilters {
    level: CourseLevel | ''
    status: CourseStatus | ''
}

export default function CourseManagementPage() {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const qc = useQueryClient()
    const { can } = usePermissions()
    const { confirm, alert } = useDialog()
    const canCreateCourse = can('course:create')

    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingCourse, setEditingCourse] = useState<Course | null>(null)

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
    } = useTableParams<CourseFilters>(
        {
            level: '',
            status: '',
        },
        { field: 'created_at', order: 'desc' }
    )

    const {
        data: coursesData,
        isLoading,
        isFetching,
    } = useCourses({
        ...apiParams,
        level: (apiParams.level as CourseLevel) || undefined,
        status: (apiParams.status as CourseStatus) || undefined,
        sortBy: apiParams.sortBy as ListCoursesParams['sortBy'],
        sortOrder: sort.order as 'asc' | 'desc',
    })

    const { mutateAsync: deleteCourseMutate } = useDeleteCourse()

    const handleOpenCreateModal = () => {
        setEditingCourse(null)
        setIsModalOpen(true)
    }

    const handleOpenEditModal = (c: Course) => {
        setEditingCourse(c)
        setIsModalOpen(true)
    }

    const handleCloseModal = () => {
        setIsModalOpen(false)
        setEditingCourse(null)
    }

    const handleDeleteCourse = async (course: Course) => {
        const confirmed = await confirm(`Xóa khóa học "${course.name}"?`)
        if (!confirmed) return

        try {
            await deleteCourseMutate(course.id)
        } catch (err: any) {
            await alert(`Không thể xóa khóa học: ${err.message}`, 'Lỗi')
        }
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <AdminPageHeader
                    title="Quản lý khóa học"
                    subtitle="Quản lý danh mục khóa học, cấp độ, học phí và trạng thái mở bán."
                    actions={
                        canCreateCourse ? (
                            <ButtonPrimary onClick={handleOpenCreateModal}>
                                Tạo khóa học
                            </ButtonPrimary>
                        ) : undefined
                    }
                />

                <Card className={s.filterCard} variant="glass" mode={cardMode}>
                    <div className={s.filterGrid}>
                        <InputField
                            id="search"
                            label="Tìm kiếm"
                            placeholder="Tìm theo tên hoặc mô tả..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            variant="glass"
                            mode={cardMode}
                            fullWidth
                        />

                        <SelectField
                            id="levelFilter"
                            label="Cấp độ"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'levelFilter' as any }}
                            value={filters.level}
                            options={COURSE_LEVEL_OPTIONS}
                            onChange={(e) =>
                                setFilters({
                                    level: e.target.value as CourseLevel | '',
                                })
                            }
                        />

                        <SelectField
                            id="statusFilter"
                            label="Trạng thái"
                            placeholder=""
                            variant="glass"
                            mode={cardMode}
                            registration={{ name: 'statusFilter' as any }}
                            value={filters.status}
                            options={COURSE_STATUS_OPTIONS}
                            onChange={(e) =>
                                setFilters({
                                    status: e.target.value as CourseStatus | '',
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

                <Card className={s.tableCard} variant="glass" mode={cardMode}>
                    <div className={s.tableScroll}>
                        <CourseTable
                            courses={coursesData?.items || []}
                            onEditCourse={handleOpenEditModal}
                            onDeleteCourse={handleDeleteCourse}
                            isLoading={isLoading || isFetching}
                        />
                    </div>

                    <div className={s.tableFooter}>
                        {!isLoading && coursesData && (
                            <div className={s.paginationInfo}>
                                Hiển thị {coursesData.items?.length || 0} /{' '}
                                {coursesData.total || 0} khóa học
                            </div>
                        )}
                        <Pagination
                            currentPage={page}
                            totalPages={coursesData?.pages || 0}
                            onPageChange={setPage}
                        />
                    </div>
                </Card>
            </main>

            <CourseFormModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                editing={editingCourse}
                onSaved={() => {
                    qc.invalidateQueries({ queryKey: ['courses'] })
                }}
            />
        </div>
    )
}
