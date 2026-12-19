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
