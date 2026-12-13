import s from './PasswordRequirements.module.css'

/**
 * PasswordRequirements Component
 *
 * Shows password validation rules with visual feedback
 * Highlights requirements that are met
 */

export interface PasswordRequirementsProps {
    password: string
    className?: string
}

interface Requirement {
    label: string
    test: (pwd: string) => boolean
}

const requirements: Requirement[] = [
    {
        label: 'Tối thiểu 8 ký tự',
        test: (pwd) => pwd.length >= 8,
    },
    {
        label: 'Ít nhất 1 chữ hoa (A-Z)',
        test: (pwd) => /[A-Z]/.test(pwd),
    },
    {
        label: 'Ít nhất 1 chữ thường (a-z)',
        test: (pwd) => /[a-z]/.test(pwd),
    },
    {
        label: 'Ít nhất 1 chữ số (0-9)',
        test: (pwd) => /[0-9]/.test(pwd),
    },
]

const CheckCircleIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <circle cx="12" cy="12" r="9" />
        <polyline points="8.5 12.5 11 15 15.5 9.5" />
    </svg>
)

const EmptyCircleIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
    >
        <circle cx="12" cy="12" r="9" />
    </svg>
)

export default function PasswordRequirements({
    password,
    className = '',
}: PasswordRequirementsProps) {
    return (
        <div className={`${s.container} ${className}`}>
            <div className={s.title}>Yêu cầu mật khẩu:</div>
            <ul className={s.list}>
                {requirements.map((req, index) => {
                    const isMet = Boolean(password && req.test(password))
                    return (
                        <li
                            key={index}
                            className={`${s.item} ${isMet ? s.itemMet : ''}`}
                        >
                            <span className={s.icon}>
                                {isMet ? (
                                    <CheckCircleIcon />
                                ) : (
                                    <EmptyCircleIcon />
                                )}
                            </span>
                            <span>{req.label}</span>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
