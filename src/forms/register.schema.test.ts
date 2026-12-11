import { describe, expect, it } from 'vitest'
import { registerSchema } from './register.schema'

const VALID_BASE = {
    full_name: 'Nguyen Minh Anh',
    email: 'anh.nguyen@uit.edu.vn',
    phone: '0912345678',
    password: 'Password1',
    confirmPassword: 'Password1',
}

describe('registerSchema', () => {
    it('accepts valid non-gmail emails and optional empty phone', () => {
        const res1 = registerSchema.safeParse(VALID_BASE)
        expect(res1.success).toBe(true)

        const res2 = registerSchema.safeParse({
            ...VALID_BASE,
            email: 'student@company.org.vn',
            phone: '',
        })
        expect(res2.success).toBe(true)
    })

    it('rejects disposable and invalid email formats', () => {
        const disposable = registerSchema.safeParse({
            ...VALID_BASE,
            email: 'tester@mailinator.com',
        })
        expect(disposable.success).toBe(false)

        const yopmail = registerSchema.safeParse({
            ...VALID_BASE,
            email: 'foo@yopmail.com',
        })
        expect(yopmail.success).toBe(false)

        const invalidFormat = registerSchema.safeParse({
            ...VALID_BASE,
            email: 'not-an-email',
        })
        expect(invalidFormat.success).toBe(false)
    })

    it('enforces password policy rules (length, upper, lower, digit, no leading/trailing spaces)', () => {
        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                password: 'Short1',
                confirmPassword: 'Short1',
            }).success
        ).toBe(false)

        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                password: 'lowercase1',
                confirmPassword: 'lowercase1',
            }).success
        ).toBe(false)

        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                password: 'UPPERCASE1',
                confirmPassword: 'UPPERCASE1',
            }).success
        ).toBe(false)

        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                password: 'NoDigitsHere',
                confirmPassword: 'NoDigitsHere',
            }).success
        ).toBe(false)

        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                password: ' Password1',
                confirmPassword: ' Password1',
            }).success
        ).toBe(false)
    })

    it('requires confirmPassword to match password', () => {
        const mismatch = registerSchema.safeParse({
            ...VALID_BASE,
            confirmPassword: 'Password2',
        })
        expect(mismatch.success).toBe(false)
        if (!mismatch.success) {
            expect(mismatch.error.issues[0]?.path).toContain('confirmPassword')
        }
    })

    it('validates Vietnamese 10-digit phone numbers starting with 0', () => {
        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                phone: '0987654321',
            }).success
        ).toBe(true)

        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                phone: '84987654321',
            }).success
        ).toBe(false)

        expect(
            registerSchema.safeParse({
                ...VALID_BASE,
                phone: '091234',
            }).success
        ).toBe(false)
    })
})
