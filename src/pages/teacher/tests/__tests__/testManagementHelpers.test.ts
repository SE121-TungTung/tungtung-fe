import { describe, expect, it } from 'vitest'
import { TestStatus } from '@/types/test.types'
import {
    buildTestListParams,
    formatPercent,
    getPageNumbers,
    getTestStatusMeta,
} from '../testManagementHelpers'

describe('testManagementHelpers', () => {
    it('maps test statuses to Vietnamese labels and tones', () => {
        expect(getTestStatusMeta(TestStatus.DRAFT)).toEqual({
            label: 'Nháp',
            tone: 'draft',
        })
        expect(getTestStatusMeta(TestStatus.PUBLISHED)).toEqual({
            label: 'Đã xuất bản',
            tone: 'published',
        })
        expect(getTestStatusMeta(TestStatus.ACTIVE)).toEqual({
            label: 'Đang mở',
            tone: 'active',
        })
        expect(getTestStatusMeta(TestStatus.CLOSED)).toEqual({
            label: 'Đã đóng',
            tone: 'closed',
        })
        expect(getTestStatusMeta(TestStatus.ARCHIVED)).toEqual({
            label: 'Lưu trữ',
            tone: 'archived',
        })
        expect(getTestStatusMeta(null)).toEqual({
            label: 'Không rõ',
            tone: 'archived',
        })
    })

    it('formats percentages safely', () => {
        expect(formatPercent(null)).toBe('—')
        expect(formatPercent(undefined)).toBe('—')
        expect(formatPercent(60)).toBe('60%')
        expect(formatPercent(54.6)).toBe('54.6%')
        expect(formatPercent(71.44)).toBe('71.4%')
    })

    it('builds query params from filter state', () => {
        expect(
            buildTestListParams({
                scope: 'mine',
                status: 'all',
                search: '  IELTS  ',
                skill: 'reading',
                testType: 'placement',
                kind: 'class',
                sortBy: 'total_attempts',
                sortOrder: 'desc',
                page: 2,
                pageSize: 20,
            })
        ).toEqual({
            skip: 20,
            limit: 20,
            scope: 'mine',
            search: 'IELTS',
            skill: 'reading',
            test_type: 'placement',
            kind: 'class',
            sort_by: 'total_attempts',
            sort_order: 'desc',
        })

        expect(
            buildTestListParams({
                scope: 'all',
                status: TestStatus.DRAFT,
                search: '   ',
                skill: '',
                testType: '',
                kind: '',
                sortBy: 'created_at',
                sortOrder: 'asc',
                page: 1,
                pageSize: 10,
            })
        ).toEqual({
            skip: 0,
            limit: 10,
            scope: 'all',
            status: TestStatus.DRAFT,
            sort_by: 'created_at',
            sort_order: 'asc',
        })
    })

    it('computes compact page numbers with ellipsis', () => {
        expect(getPageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5])
        expect(getPageNumbers(1, 10)).toEqual([1, 2, 'ellipsis', 10])
        expect(getPageNumbers(5, 10)).toEqual([
            1,
            'ellipsis',
            4,
            5,
            6,
            'ellipsis',
            10,
        ])
        expect(getPageNumbers(10, 10)).toEqual([1, 'ellipsis', 9, 10])
    })
})
