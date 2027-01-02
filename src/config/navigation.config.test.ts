import { describe, expect, it, vi } from 'vitest'
import type React from 'react'
import type { NavigateFunction } from 'react-router-dom'
import {
    getAdminPageTitle,
    getAdminSidebarGroups,
    getNavItems,
    getUserMenuItems,
    isAdminRole,
} from './navigation.config'

describe('navigation.config guest_student & guest', () => {
    it('returns guest_student nav items including Tin nhắn Trung tâm and study tools', () => {
        const navigate = vi.fn() as unknown as NavigateFunction
        const items = getNavItems('guest_student', '/messages', navigate)

        const ids = items.map((item) => item.id)
        expect(ids).toEqual(['dashboard', 'study', 'messages', 'finance'])

        const messagesItem = items.find((item) => item.id === 'messages')
        expect(messagesItem?.label).toBe('Tin nhắn Trung tâm')
        expect(messagesItem?.href).toBe('/messages')
        expect(messagesItem?.active).toBe(true)
        expect(messagesItem?.rightIcon).toBeDefined()

        const studyItem = items.find((item) => item.id === 'study')
        const studyDropdownIds = studyItem?.dropdownItems?.map((d) => d.id)
        expect(studyDropdownIds).toEqual([
            'exams',
            'placement-test',
            'adaptive-quiz',
            'pronunciation',
            'flashcards',
        ])

        const financeItem = items.find((item) => item.id === 'finance')
        expect(financeItem?.dropdownItems?.map((d) => d.href)).toEqual([
            '/student/finance/invoices',
            '/finance/wallet',
        ])
    })

    it('returns commonUserMenu items for guest_student and guest with preserved click handlers', () => {
        const navigate = vi.fn() as unknown as NavigateFunction

        for (const role of ['guest_student', 'guest'] as const) {
            const menuItems = getUserMenuItems(role, navigate)
            const ids = menuItems.map((item) => item.id)
            expect(ids).toEqual([
                'theme-switcher',
                'profile',
                'settings',
                'help',
                'logout',
            ])

            const themeItem = menuItems.find((m) => m.id === 'theme-switcher')
            const stopPropagation = vi.fn()
            const fakeEvent = {
                stopPropagation,
            } as unknown as React.MouseEvent
            themeItem?.onClick?.(fakeEvent)
            expect(stopPropagation).toHaveBeenCalledTimes(1)
            expect(navigate).not.toHaveBeenCalled()

            const profileItem = menuItems.find((m) => m.id === 'profile')
            profileItem?.onClick?.(fakeEvent)
            expect(navigate).toHaveBeenCalledWith('/profile')

            vi.clearAllMocks()
        }
    })
})

describe('navigation.config teacher, ta, and admin roles', () => {
    it('returns teaching nav items including flashcards for teacher and ta', () => {
        const navigate = vi.fn() as unknown as NavigateFunction

        for (const role of ['teacher', 'ta'] as const) {
            const items = getNavItems(role, '/teacher/classes', navigate)
            const ids = items.map((item) => item.id)
            expect(ids).toEqual([
                'dashboard',
                'teaching',
                'exams',
                'messages',
                'personal',
            ])

            const teachingItem = items.find((item) => item.id === 'teaching')
            const teachingDropdownIds =
                teachingItem?.dropdownItems?.map((d) => d.id) ?? []
            expect(teachingDropdownIds).not.toContain('center-analytics')

            const examsItem = items.find((item) => item.id === 'exams')
            const examDropdownIds = examsItem?.dropdownItems?.map((d) => d.id)
            expect(examDropdownIds).toContain('flashcards')
            expect(examDropdownIds).toContain('grading-queue')

            const menuItems = getUserMenuItems(role, navigate)
            expect(menuItems.map((m) => m.id)).toEqual([
                'theme-switcher',
                'profile',
                'settings',
                'help',
                'logout',
            ])
        }
    })

    it('filters admin nav items accurately for office_admin vs center_admin', () => {
        const navigate = vi.fn() as unknown as NavigateFunction

        const officeItems = getNavItems(
            'office_admin',
            '/admin/leads',
            navigate
        )
        expect(officeItems.map((i) => i.id)).toEqual([
            'dashboard',
            'center-analytics',
            'management',
            'messages',
        ])
        const officeMgmt = officeItems.find((i) => i.id === 'management')
        const officeMgmtIds = officeMgmt?.dropdownItems?.map((d) => d.id) ?? []
        expect(officeMgmtIds).toContain('leads')
        expect(officeMgmtIds).not.toContain('flashcards')

        const officeKpi = officeMgmt?.dropdownItems?.find(
            (d) => d.id === 'kpi-payroll'
        )
        expect(officeKpi?.subItems?.map((s) => s.id)).not.toContain(
            'kpi-templates'
        )

        const officeFinance = officeMgmt?.dropdownItems?.find(
            (d) => d.id === 'finance'
        )
        expect(officeFinance?.subItems?.map((s) => s.id)).not.toContain(
            'finance-reports'
        )

        const centerItems = getNavItems(
            'center_admin',
            '/admin/system',
            navigate
        )
        expect(centerItems.map((i) => i.id)).toEqual([
            'dashboard',
            'center-analytics',
            'management',
            'system',
            'messages',
        ])
        const centerMgmt = centerItems.find((i) => i.id === 'management')
        const centerMgmtIds = centerMgmt?.dropdownItems?.map((d) => d.id) ?? []
        expect(centerMgmtIds).toContain('leads')
        expect(centerMgmtIds).toContain('flashcards')

        const centerKpi = centerMgmt?.dropdownItems?.find(
            (d) => d.id === 'kpi-payroll'
        )
        expect(centerKpi?.subItems?.map((s) => s.id)).toContain('kpi-templates')

        const centerFinance = centerMgmt?.dropdownItems?.find(
            (d) => d.id === 'finance'
        )
        expect(centerFinance?.subItems?.map((s) => s.id)).toContain(
            'finance-reports'
        )

        const centerSystem = centerItems.find((i) => i.id === 'system')
        expect(centerSystem?.dropdownItems?.map((d) => d.id)).not.toContain(
            'audit-logs'
        )
    })

    it('separates system_admin navigation from center_admin operational menus', () => {
        const navigate = vi.fn() as unknown as NavigateFunction

        const sysItems = getNavItems(
            'system_admin',
            '/admin/system/health',
            navigate
        )
        expect(sysItems.map((i) => i.id)).toEqual([
            'dashboard',
            'access',
            'system-ai',
            'audit',
            'support-ops',
        ])

        const accessIds =
            sysItems
                .find((i) => i.id === 'access')
                ?.dropdownItems?.map((d) => d.id) ?? []
        expect(accessIds).toEqual(['users', 'rbac-matrix'])

        const systemAiIds =
            sysItems
                .find((i) => i.id === 'system-ai')
                ?.dropdownItems?.map((d) => d.id) ?? []
        expect(systemAiIds).toContain('system-health')
        expect(systemAiIds).toContain('system-settings')
        expect(systemAiIds).toContain('chatbot-documents')

        const supportIds =
            sysItems
                .find((i) => i.id === 'support-ops')
                ?.dropdownItems?.map((d) => d.id) ?? []
        expect(supportIds).toContain('center-analytics')
        expect(supportIds).toContain('classes')
        expect(supportIds).toContain('kpi')
        expect(supportIds).toContain('invoices')
    })
})

describe('navigation.config admin sidebar groups', () => {
    it('identifies admin roles accurately', () => {
        expect(isAdminRole('office_admin')).toBe(true)
        expect(isAdminRole('center_admin')).toBe(true)
        expect(isAdminRole('system_admin')).toBe(true)
        expect(isAdminRole('teacher')).toBe(false)
        expect(isAdminRole('student')).toBe(false)
    })

    it('groups management and schedule submenus and filters by office_admin vs center_admin', () => {
        const officeGroups = getAdminSidebarGroups(
            'office_admin',
            '/admin/schedule',
            ''
        )
        expect(officeGroups.map((g) => g.id)).toEqual([
            'overview',
            'academic',
            'operations',
        ])

        const officeAcademic = officeGroups.find((g) => g.id === 'academic')
        const officeMgmt = officeAcademic?.items.find(
            (i) => i.id === 'management'
        )
        expect(officeMgmt?.subItems?.map((s) => s.id)).toContain('leads')
        expect(officeMgmt?.subItems?.map((s) => s.id)).not.toContain(
            'flashcards'
        )

        const officeSchedule = officeAcademic?.items.find(
            (i) => i.id === 'schedule-group'
        )
        expect(officeSchedule?.subItems?.map((s) => s.id)).toEqual([
            'schedules',
            'schedule-runs',
            'schedule-substitutions',
        ])
        expect(
            officeSchedule?.subItems?.find((s) => s.id === 'schedules')?.active
        ).toBe(true)
        expect(
            officeSchedule?.subItems?.find(
                (s) => s.id === 'schedule-substitutions'
            )?.active
        ).toBe(false)
        expect(getAdminPageTitle(officeGroups)).toEqual({
            section: 'Lịch học & Xếp lịch',
            title: 'Quản lý lịch học',
        })

        const officeOps = officeGroups.find((g) => g.id === 'operations')
        expect(
            officeOps?.items
                .find((i) => i.id === 'kpi-payroll')
                ?.subItems?.map((s) => s.id)
        ).not.toContain('kpi-templates')
        expect(
            officeOps?.items
                .find((i) => i.id === 'finance')
                ?.subItems?.map((s) => s.id)
        ).not.toContain('finance-reports')

        // Auto schedule create route active matching is mutually exclusive
        const centerAutoGroups = getAdminSidebarGroups(
            'center_admin',
            '/admin/schedule/auto/new',
            ''
        )
        expect(centerAutoGroups.map((g) => g.id)).toEqual([
            'overview',
            'academic',
            'operations',
            'system',
        ])
        const centerSchedule = centerAutoGroups
            .find((g) => g.id === 'academic')
            ?.items.find((i) => i.id === 'schedule-group')
        expect(
            centerSchedule?.subItems?.find((s) => s.id === 'schedules')?.active
        ).toBe(false)
        expect(
            centerSchedule?.subItems?.find((s) => s.id === 'schedule-runs')
                ?.active
        ).toBe(true)
        expect(
            centerSchedule?.subItems?.find(
                (s) => s.id === 'schedule-substitutions'
            )?.active
        ).toBe(false)
        expect(centerSchedule?.subItems?.map((s) => s.id)).toContain(
            'schedule-config'
        )
        expect(getAdminPageTitle(centerAutoGroups)).toEqual({
            section: 'Lịch học & Xếp lịch',
            title: 'Hàng đợi xếp lịch',
        })

        const centerMgmt = centerAutoGroups
            .find((g) => g.id === 'academic')
            ?.items.find((i) => i.id === 'management')
        expect(centerMgmt?.subItems?.map((s) => s.id)).toContain('flashcards')
    })

    it('builds distinct sidebar groups for system_admin', () => {
        const sysGroups = getAdminSidebarGroups(
            'system_admin',
            '/admin/system/health',
            ''
        )
        expect(sysGroups.map((g) => g.id)).toEqual([
            'overview',
            'access-system',
            'support-ops',
        ])
        expect(
            sysGroups
                .find((g) => g.id === 'access-system')
                ?.items.find((i) => i.id === 'system-health')?.active
        ).toBe(true)
        expect(
            sysGroups
                .find((g) => g.id === 'support-ops')
                ?.items.find((i) => i.id === 'schedule-group')
                ?.subItems?.map((s) => s.id)
        ).toEqual([
            'schedules',
            'schedule-runs',
            'schedule-substitutions',
            'schedule-config',
        ])

        const configGroups = getAdminSidebarGroups(
            'center_admin',
            '/admin/schedule/config',
            ''
        )
        const configSchedule = configGroups
            .find((g) => g.id === 'academic')
            ?.items.find((i) => i.id === 'schedule-group')
        expect(
            configSchedule?.subItems?.find((s) => s.id === 'schedule-config')
                ?.active
        ).toBe(true)
        expect(
            configSchedule?.subItems?.find((s) => s.id === 'schedules')?.active
        ).toBe(false)
        expect(getAdminPageTitle(configGroups)).toEqual({
            section: 'Lịch học & Xếp lịch',
            title: 'Khung giờ học',
        })

        const queueGroups = getAdminSidebarGroups(
            'center_admin',
            '/admin/schedule/auto',
            ''
        )
        const queueSchedule = queueGroups
            .find((g) => g.id === 'academic')
            ?.items.find((i) => i.id === 'schedule-group')
        expect(
            queueSchedule?.subItems?.find((s) => s.id === 'schedule-runs')
                ?.active
        ).toBe(true)
        expect(
            queueSchedule?.subItems?.find((s) => s.id === 'schedules')?.active
        ).toBe(false)
    })

    it('uses longest-prefix match so parent routes are not highlighted on child routes', () => {
        const chatbotGroups = getAdminSidebarGroups(
            'center_admin',
            '/admin/system/chatbot-documents',
            ''
        )
        const systemGroup = chatbotGroups.find((g) => g.id === 'system')
        expect(
            systemGroup?.items.find((i) => i.id === 'chatbot-documents')?.active
        ).toBe(true)
        expect(
            systemGroup?.items.find((i) => i.id === 'system-settings')?.active
        ).toBe(false)

        const kpiTemplateGroups = getAdminSidebarGroups(
            'center_admin',
            '/admin/kpi/templates',
            ''
        )
        const kpiSubItems = kpiTemplateGroups
            .find((g) => g.id === 'operations')
            ?.items.find((i) => i.id === 'kpi-payroll')?.subItems
        expect(kpiSubItems?.find((s) => s.id === 'kpi-templates')?.active).toBe(
            true
        )
        expect(kpiSubItems?.find((s) => s.id === 'kpi')?.active).toBe(false)

        const opsGroups = getAdminSidebarGroups(
            'center_admin',
            '/admin/operations',
            ''
        )
        expect(
            opsGroups
                .find((g) => g.id === 'operations')
                ?.items.find((i) => i.id === 'operations-overview')?.active
        ).toBe(true)
    })
})
