import { type JSX } from 'react'
import s from './ButtonLogo.module.css'

type ButtonLogoVariant = 'glass' | 'outline' | 'flat'

interface Props {
    mode?: 'dark' | 'light'
    size?: 'large' | 'extra-large' | 'medium' | 'small'
    variant?: ButtonLogoVariant
    /** @deprecated Use `variant` instead (avoids collision with React `style` prop). */
    style?: ButtonLogoVariant
    className?: string
    icon?: JSX.Element
}

export const ButtonLogo = ({
    mode = 'light',
    size = 'extra-large',
    variant,
    style = 'glass',
    className = '',
    icon,
}: Props): JSX.Element => {
    const visualVariant = variant ?? style
    return (
        <span
            className={`${s['button-logo']} ${s[visualVariant]} ${s[mode]} ${s[size]} ${className}`}
            data-spacing-mode={size}
            aria-hidden="true"
        >
            <span className={`${s.icon} ${s[mode]}`}>{icon}</span>
        </span>
    )
}

export default ButtonLogo
