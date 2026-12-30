import { act, renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
    getContextualQuickPrompts,
    getEffectivePageContext,
    isBlockedExamRoute,
    resolveRouteFallbackContext,
    usePageContextStore,
    useRegisterPageContext,
} from './pageContext.store'

function createWrapper(initialEntry: string) {
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter initialEntries={[initialEntry]}>
                {children}
            </MemoryRouter>
        )
    }
}

describe('pageContext.store', () => {
    beforeEach(() => {
        usePageContextStore.setState({ registered: null })
    })

    it('strictly blocks active exam and adaptive quiz routes', () => {
        expect(isBlockedExamRoute('/student/tests/t1/take/a1')).toBe(true)
        expect(isBlockedExamRoute('/student/adaptive-quiz/session-1')).toBe(
            true
        )
        expect(isBlockedExamRoute('/student/placement-test/take')).toBe(true)
        expect(isBlockedExamRoute('/student/results/a1')).toBe(false)

        expect(resolveRouteFallbackContext('/student/tests/t1/take/a1')).toBe(
            null
        )
        expect(getEffectivePageContext('/student/adaptive-quiz/s1')).toBe(null)
    })

    it('resolves Tier 1 route fallback metadata for student, teacher, admin, and public routes', () => {
        expect(resolveRouteFallbackContext('/student/results/att-1')).toEqual({
            route: '/student/results/att-1',
            page_name: 'Kết quả bài thi',
            entity_type: 'attempt',
            entity_id: 'att-1',
        })
        expect(resolveRouteFallbackContext('/teacher/schedule')).toMatchObject({
            page_name: 'Lịch giảng dạy & dạy thế',
            entity_type: 'teacher_schedule',
        })
        expect(resolveRouteFallbackContext('/admin/operations')).toMatchObject({
            page_name: 'Trung tâm vận hành ERP',
            entity_type: 'admin_operations',
        })
        expect(resolveRouteFallbackContext('/')).toMatchObject({
            page_name: 'Trang chủ TungTung',
        })
    })

    it('registers, merges, ignores blocked routes, and cleans up Tier 2 context on unmount', () => {
        const { unmount } = renderHook(
            () =>
                useRegisterPageContext({
                    page_name: 'Kết quả bài thi',
                    entity_type: 'attempt',
                    entity_id: 'att-42',
                    active_tab: 'reading',
                    summary: 'Reading Band 6.5 (27/40)',
                    metrics: { band: '6.5' },
                }),
            { wrapper: createWrapper('/student/results/att-42') }
        )

        expect(getEffectivePageContext('/student/results/att-42')).toEqual({
            route: '/student/results/att-42',
            page_name: 'Kết quả bài thi',
            entity_type: 'attempt',
            entity_id: 'att-42',
            active_tab: 'reading',
            summary: 'Reading Band 6.5 (27/40)',
            metrics: { band: '6.5' },
        })

        // Another route must NOT inherit att-42's registered summary
        expect(getEffectivePageContext('/student/roadmap')).toEqual({
            route: '/student/roadmap',
            page_name: 'Lộ trình học AI',
            entity_type: 'roadmap',
        })

        unmount()
        expect(usePageContextStore.getState().registered).toBe(null)

        // Attempted registration inside active exam route is suppressed
        renderHook(
            () =>
                useRegisterPageContext({
                    page_name: 'Secret Exam',
                    summary: 'Do not leak',
                }),
            { wrapper: createWrapper('/student/tests/t1/take/att-1') }
        )
        expect(usePageContextStore.getState().registered).toBe(null)

        act(() => {
            usePageContextStore.getState().setPageContext({
                route: '/student/adaptive-quiz/id-1',
                page_name: 'CAT',
                summary: 'Should drop',
            })
        })
        expect(usePageContextStore.getState().registered).toBe(null)
    })

    it('returns contextual quick prompts per route and role fallback', () => {
        expect(
            getContextualQuickPrompts('/student/results/att-1', 'student')[0]
        ).toContain('bài thi này')
        expect(
            getContextualQuickPrompts('/student/roadmap', 'student')[0]
        ).toContain('hôm nay')
        expect(
            getContextualQuickPrompts('/student/pronunciation', 'student')[0]
        ).toContain('phát âm')
        expect(
            getContextualQuickPrompts(
                '/student/flashcards/d1/review',
                'student'
            )[0]
        ).toContain('FSRS')
        expect(
            getContextualQuickPrompts('/teacher/schedule', 'teacher')[1]
        ).toContain('QR')
        expect(
            getContextualQuickPrompts('/admin/operations', 'center_admin')[0]
        ).toContain('vận hành')
        expect(
            getContextualQuickPrompts('/student/dashboard', 'student')[0]
        ).toContain('Lịch học')
        expect(getContextualQuickPrompts('/courses', 'guest')[0]).toContain(
            'IELTS Intensive'
        )
    })
})
