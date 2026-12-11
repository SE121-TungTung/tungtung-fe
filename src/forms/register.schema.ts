import { z } from 'zod'

export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
    'mailinator.com',
    'guerrillamail.com',
    '10minutemail.com',
    'tempmail.com',
    'temp-mail.org',
    'yopmail.com',
    'trashmail.com',
    'sharklasers.com',
    'dispostable.com',
    'fakeinbox.com',
    'getnada.com',
    'throwaway.email',
])

const VN_PHONE_REGEX = /^0\d{9}$/

export const registerSchema = z
    .object({
        full_name: z
            .string()
            .transform((v) => v.trim().replace(/\s+/g, ' '))
            .refine((v) => v.length >= 2, {
                message: 'Họ và tên phải có ít nhất 2 ký tự',
            })
            .refine((v) => v.length <= 200, {
                message: 'Họ và tên tối đa 200 ký tự',
            }),
        email: z
            .string()
            .trim()
            .toLowerCase()
            .email('Email không hợp lệ')
            .refine(
                (val) => {
                    const domain = val.split('@')[1] || ''
                    return !DISPOSABLE_EMAIL_DOMAINS.has(domain)
                },
                {
                    message:
                        'Vui lòng sử dụng email cá nhân hợp lệ, không dùng email tạm thời',
                }
            ),
        phone: z
            .string()
            .optional()
            .transform((v) => (v ? v.trim() : ''))
            .refine((v) => v === '' || VN_PHONE_REGEX.test(v), {
                message:
                    'Số điện thoại không hợp lệ (cần 10 chữ số, bắt đầu bằng 0)',
            }),
        password: z
            .string()
            .min(8, 'Mật khẩu phải có từ 8 đến 128 ký tự')
            .max(128, 'Mật khẩu phải có từ 8 đến 128 ký tự')
            .refine((v) => v === v.trim(), {
                message:
                    'Mật khẩu không được chứa khoảng trắng ở đầu hoặc cuối',
            })
            .regex(/[A-Z]/, 'Mật khẩu phải có ít nhất 1 chữ in hoa')
            .regex(/[a-z]/, 'Mật khẩu phải có ít nhất 1 chữ thường')
            .regex(/[0-9]/, 'Mật khẩu phải có ít nhất 1 chữ số'),
        confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu'),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'Mật khẩu xác nhận không khớp',
        path: ['confirmPassword'],
    })

export type RegisterValues = z.infer<typeof registerSchema>
