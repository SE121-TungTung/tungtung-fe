import {
    SkillArea,
    TestStatus,
    type ListTestsParams,
    type TestListSortBy,
} from '@/types/test.types'

export type TestStatusFilter = 'all' | TestStatus
export type TestKindFilter = '' | 'class' | 'practice'

export interface TestStatusMeta {
    label: string
    tone: 'draft' | 'published' | 'active' | 'closed' | 'archived'
}

export const TEST_STATUS_META: Record<TestStatus, TestStatusMeta> = {
    [TestStatus.DRAFT]: { label: 'Nháp', tone: 'draft' },
    [TestStatus.PUBLISHED]: { label: 'Đã xuất bản', tone: 'published' },
    [TestStatus.ACTIVE]: { label: 'Đang mở', tone: 'active' },
    [TestStatus.CLOSED]: { label: 'Đã đóng', tone: 'closed' },
    [TestStatus.ARCHIVED]: { label: 'Lưu trữ', tone: 'archived' },
}

export function getTestStatusMeta(
    status?: TestStatus | string | null
): TestStatusMeta {
    if (status && status in TEST_STATUS_META) {
        return TEST_STATUS_META[status as TestStatus]
    }
    return { label: status ? String(status) : 'Không rõ', tone: 'archived' }
}

export function formatPercent(value?: number | null): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return '—'
    }
    const rounded = Math.round(value * 10) / 10
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`
}

export function getPageNumbers(
    current: number,
    total: number
): (number | 'ellipsis')[] {
    if (total <= 7) {
        return Array.from({ length: Math.max(1, total) }, (_, i) => i + 1)
    }
    const pages: (number | 'ellipsis')[] = [1]
    const left = Math.max(2, current - 1)
    const right = Math.min(total - 1, current + 1)

    if (left > 2) pages.push('ellipsis')
    for (let i = left; i <= right; i += 1) {
        pages.push(i)
    }
    if (right < total - 1) pages.push('ellipsis')
    pages.push(total)
    return pages
}

export interface TestManagementFilterState {
    scope: 'mine' | 'all'
    status: TestStatusFilter
    search: string
    skill: string
    testType: string
    kind: TestKindFilter
    sortBy: TestListSortBy
    sortOrder: 'asc' | 'desc'
    page: number
    pageSize: number
}

export function buildTestListParams(
    state: TestManagementFilterState
): ListTestsParams {
    const trimmedSearch = state.search.trim()
    return {
        skip: (Math.max(1, state.page) - 1) * state.pageSize,
        limit: state.pageSize,
        scope: state.scope,
        ...(state.status !== 'all' ? { status: state.status } : {}),
        ...(trimmedSearch ? { search: trimmedSearch } : {}),
        ...(state.skill ? { skill: state.skill as SkillArea } : {}),
        ...(state.testType ? { test_type: state.testType } : {}),
        ...(state.kind ? { kind: state.kind } : {}),
        sort_by: state.sortBy,
        sort_order: state.sortOrder,
    }
}
