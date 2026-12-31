import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as dialogContext from '@/context/DialogContext'
import {
    api,
    decodeJwtExpMs,
    ensureValidAccessToken,
    hasAnyAuthToken,
    isTokenExpiredOrExpiring,
} from './api'

function toBase64Url(input: string): string {
    return btoa(input)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '')
}

function makeJwtWithExp(expSeconds: number): string {
    const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    const payload = toBase64Url(
        JSON.stringify({
            sub: 'user+test~sub/a@example.com',
            exp: expSeconds,
        })
    )
    return `${header}.${payload}.sig-part_with-base64url`
}

describe('api auth & refresh lifecycle', () => {
    beforeEach(() => {
        localStorage.clear()
        sessionStorage.clear()
        vi.restoreAllMocks()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('decodes Base64URL JWT expiration cleanly even with - and _ characters', () => {
        const futureSec = Math.floor(Date.now() / 1000) + 3600
        const pastSec = Math.floor(Date.now() / 1000) - 60

        const validJwt = makeJwtWithExp(futureSec)
        const expiredJwt = makeJwtWithExp(pastSec)

        expect(decodeJwtExpMs(validJwt)).toBe(futureSec * 1000)
        expect(isTokenExpiredOrExpiring(validJwt)).toBe(false)
        expect(isTokenExpiredOrExpiring(expiredJwt)).toBe(true)
        expect(decodeJwtExpMs('malformed')).toBeNull()
    })

    it('recognizes session when only refresh_token remains in storage', () => {
        expect(hasAnyAuthToken()).toBe(false)
        localStorage.setItem('refresh_token', 'rt-123')
        expect(hasAnyAuthToken()).toBe(true)
    })

    it('deduplicates concurrent refresh calls into a single /auth/refresh request and preserves sessionStorage vs localStorage', async () => {
        const pastJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) - 10)
        const freshJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) + 3600)

        sessionStorage.setItem('access_token', pastJwt)
        sessionStorage.setItem('refresh_token', 'rt-session-1')

        const fetchMock = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    success: true,
                    data: {
                        access_token: freshJwt,
                        refresh_token: 'rt-session-2',
                        token_type: 'bearer',
                    },
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
        )
        vi.stubGlobal('fetch', fetchMock)

        const [t1, t2] = await Promise.all([
            ensureValidAccessToken(),
            ensureValidAccessToken(),
        ])

        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(t1).toBe(freshJwt)
        expect(t2).toBe(freshJwt)
        expect(sessionStorage.getItem('access_token')).toBe(freshJwt)
        expect(sessionStorage.getItem('refresh_token')).toBe('rt-session-2')
        expect(localStorage.getItem('access_token')).toBeNull()
    })

    it('preserves refresh_token on transient network errors during refresh and retries 401 cleanly', async () => {
        const pastJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) - 10)
        const freshJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) + 3600)

        localStorage.setItem('access_token', pastJwt)
        localStorage.setItem('refresh_token', 'rt-keep-me')

        // Transient failure while offline should NOT wipe refresh_token
        const netFailFetch = vi
            .fn()
            .mockRejectedValue(new TypeError('Failed to fetch'))
        vi.stubGlobal('fetch', netFailFetch)

        const fallback = await ensureValidAccessToken()
        expect(fallback).toBeNull()
        expect(localStorage.getItem('refresh_token')).toBe('rt-keep-me')

        // Subsequent recovery with working /auth/refresh refreshes and completes API call
        const validButRevokedAccess = makeJwtWithExp(
            Math.floor(Date.now() / 1000) + 3600
        )
        localStorage.setItem('access_token', validButRevokedAccess)

        const recoveryFetch = vi
            .fn()
            .mockResolvedValueOnce(
                new Response(JSON.stringify({ detail: 'Expired' }), {
                    status: 401,
                    headers: { 'Content-Type': 'application/json' },
                })
            )
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        success: true,
                        data: {
                            access_token: freshJwt,
                            refresh_token: 'rt-keep-me',
                            token_type: 'bearer',
                        },
                    }),
                    {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                    }
                )
            )
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({ success: true, data: { ok: true } }),
                    {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                    }
                )
            )
        vi.stubGlobal('fetch', recoveryFetch)

        const data = await api<{ ok: boolean }>('/api/v1/users/me')
        expect(data).toEqual({ ok: true })
        expect(localStorage.getItem('access_token')).toBe(freshJwt)
    })

    it('preserves backend 429 error messages for OTP_COOLDOWN and OTP_MAX_ATTEMPTS without triggering generic alert', async () => {
        const alertSpy = vi
            .spyOn(dialogContext, 'globalAlert')
            .mockResolvedValue(undefined)

        const cooldownMsg =
            'Vui lòng đợi 60 giây trước khi yêu cầu gửi lại mã OTP.'
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        success: false,
                        error: {
                            code: 'OTP_COOLDOWN',
                            message: cooldownMsg,
                        },
                    }),
                    {
                        status: 429,
                        headers: { 'Content-Type': 'application/json' },
                    }
                )
            )
        )

        await expect(
            api('/api/v1/auth/register/request-otp', {
                method: 'POST',
                body: JSON.stringify({
                    email: 'a@example.com',
                    full_name: 'Alice',
                }),
            })
        ).rejects.toMatchObject({
            message: cooldownMsg,
            status: 429,
            code: 'OTP_COOLDOWN',
        })
        expect(alertSpy).not.toHaveBeenCalled()

        const maxAttemptsMsg =
            'Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu mã mới.'
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        success: false,
                        error: {
                            code: 'OTP_MAX_ATTEMPTS',
                            message: maxAttemptsMsg,
                        },
                    }),
                    {
                        status: 429,
                        headers: { 'Content-Type': 'application/json' },
                    }
                )
            )
        )

        await expect(
            api('/api/v1/auth/register', {
                method: 'POST',
                body: JSON.stringify({ email: 'a@example.com' }),
            })
        ).rejects.toMatchObject({
            message: maxAttemptsMsg,
            status: 429,
            code: 'OTP_MAX_ATTEMPTS',
        })
        expect(alertSpy).not.toHaveBeenCalled()

        // Generic infrastructure 429 still uses generic rate-limit message and alerts
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValueOnce(
                new Response(
                    JSON.stringify({ detail: 'Rate limit exceeded' }),
                    {
                        status: 429,
                        headers: { 'Content-Type': 'application/json' },
                    }
                )
            )
        )

        await expect(api('/api/v1/courses')).rejects.toMatchObject({
            message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau.',
            status: 429,
        })
        expect(alertSpy).toHaveBeenCalledTimes(1)
    })

    it('preserves backend 429 messages for expanded business rate-limit codes without triggering generic alert', async () => {
        const alertSpy = vi
            .spyOn(dialogContext, 'globalAlert')
            .mockResolvedValue(undefined)

        const cases = [
            {
                code: 'GUEST_SESSION_LIMIT_EXCEEDED',
                message:
                    'Tài khoản miễn phí chỉ được làm tối đa 3 bài đánh giá thích ứng mỗi ngày.',
            },
            {
                code: 'ADAPTIVE_QUIZ_LIMIT_EXCEEDED',
                message:
                    'Bạn đã đạt giới hạn 10 bài kiểm tra thích ứng hôm nay. Vui lòng thử lại vào ngày mai.',
            },
            {
                code: 'PLACEMENT_COOLDOWN',
                message:
                    'Bạn đã hoàn thành bài kiểm tra xếp lớp trong vòng 30 ngày qua.',
            },
            {
                code: 'QUOTA_EXCEEDED',
                message: 'Bạn đã dùng hết lượt miễn phí trong ngày hôm nay.',
            },
            {
                code: 'RATE_LIMIT_EXCEEDED',
                message: 'Đã vượt giới hạn sử dụng tính năng trong hôm nay.',
            },
        ]

        for (const item of cases) {
            vi.stubGlobal(
                'fetch',
                vi.fn().mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            success: false,
                            error: {
                                code: item.code,
                                message: item.message,
                            },
                        }),
                        {
                            status: 429,
                            headers: { 'Content-Type': 'application/json' },
                        }
                    )
                )
            )

            await expect(
                api('/api/v1/adaptive-quiz/sessions', { method: 'POST' })
            ).rejects.toMatchObject({
                message: item.message,
                status: 429,
                code: item.code,
            })
        }
        expect(alertSpy).not.toHaveBeenCalled()

        // Generic infrastructure 429 still replaces message and alerts
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValueOnce(
                new Response(JSON.stringify({ detail: 'Too many requests' }), {
                    status: 429,
                    headers: { 'Content-Type': 'application/json' },
                })
            )
        )

        await expect(api('/api/v1/courses')).rejects.toMatchObject({
            message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau.',
            status: 429,
        })
        expect(alertSpy).toHaveBeenCalledTimes(1)
    })
})
