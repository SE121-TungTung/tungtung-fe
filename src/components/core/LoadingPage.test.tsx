import { describe, expect, it } from 'vitest'
import {
    MASCOT_ACTIVITIES,
    MASCOT_ACTIVITY_META,
    ROLE_LOADING_PROFILES,
    cycleMascotActivity,
    pickNextMascotActivity,
    resolveLoadingRoleBucket,
} from './loadingTips'

const EMOJI_REGEX = /\p{Extended_Pictographic}/u

describe('loadingTips & mascot activities', () => {
    it('maps every TungTung role to the expected loading profile bucket', () => {
        expect(resolveLoadingRoleBucket('student')).toBe('student')
        expect(resolveLoadingRoleBucket('guest_student')).toBe('student')
        expect(resolveLoadingRoleBucket('teacher')).toBe('teacher')
        expect(resolveLoadingRoleBucket('ta')).toBe('ta')
        expect(resolveLoadingRoleBucket('office_admin')).toBe('office_admin')
        expect(resolveLoadingRoleBucket('center_admin')).toBe('admin')
        expect(resolveLoadingRoleBucket('system_admin')).toBe('admin')
        expect(resolveLoadingRoleBucket('guest')).toBe('default')
        expect(resolveLoadingRoleBucket(undefined)).toBe('default')
    })

    it('provides non-empty, emoji-free tips for every role profile', () => {
        for (const profile of Object.values(ROLE_LOADING_PROFILES)) {
            expect(profile.badgeLabel.length).toBeGreaterThan(0)
            expect(profile.tips.length).toBeGreaterThanOrEqual(4)
            expect(EMOJI_REGEX.test(profile.badgeLabel)).toBe(false)
            expect(EMOJI_REGEX.test(profile.completedText)).toBe(false)

            for (const tip of profile.tips) {
                expect(tip.category.length).toBeGreaterThan(0)
                expect(tip.text.length).toBeGreaterThan(20)
                expect(EMOJI_REGEX.test(tip.category)).toBe(false)
                expect(EMOJI_REGEX.test(tip.text)).toBe(false)
            }
        }
    })

    it('cycles and picks non-repeating mascot activities across all 5 poses', () => {
        expect(MASCOT_ACTIVITIES).toHaveLength(5)
        for (const activity of MASCOT_ACTIVITIES) {
            expect(MASCOT_ACTIVITY_META[activity].label.length).toBeGreaterThan(
                0
            )
            const picked = pickNextMascotActivity(activity)
            expect(picked).not.toBe(activity)
            expect(MASCOT_ACTIVITIES).toContain(picked)
        }

        expect(cycleMascotActivity('running')).toBe('reading')
        expect(cycleMascotActivity('reading')).toBe('singing')
        expect(cycleMascotActivity('singing')).toBe('drumming')
        expect(cycleMascotActivity('drumming')).toBe('thinking')
        expect(cycleMascotActivity('thinking')).toBe('running')
    })
})
