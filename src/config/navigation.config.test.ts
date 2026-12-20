import { describe, expect, it, vi } from 'vitest'
import type React from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { getNavItems, getUserMenuItems } from './navigation.config'

describe('navigation.config guest_student & guest', () => {
    it('returns guest_student nav items including Tin nhắn Trung tâm and study tools', () => {
        const navigate = vi.fn() as unknown as NavigateFunction
        const items = getNavItems('guest_student', '/messages', navigate)

        const ids = items.map((item) => item.id)
        expect(ids).toEqual(['dashboard', 'study', 'messages'])

        const messagesItem = items.find((item) => item.id === 'messages')
        expect(messagesItem?.label).toBe('Tin nhắn Trung tâm')
        expect(messagesItem?.href).toBe('/messages')
        expect(messagesItem?.active).toBe(true)
        expect(messagesItem?.rightIcon).toBeDefined()

        const studyItem = items.find((item) => item.id === 'study')
        const studyDropdownIds = studyItem?.dropdownItems?.map((d) => d.id)
        expect(studyDropdownIds).toEqual([
            'exams',
            'adaptive-quiz',
            'pronunciation',
            'flashcards',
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
