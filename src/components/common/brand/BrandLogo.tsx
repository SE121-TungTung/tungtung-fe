import React from 'react'
import logoLight from '@/assets/logo.png'
import logoDark from '@/assets/logo-dark.png'
import { useUIStore, type ThemeMode } from '@/stores/ui.store'
import s from './BrandLogo.module.css'

const LOGO_ASPECT_RATIO = 533 / 448

export interface BrandLogoProps {
    /** Rendered height in CSS pixels (width scales proportionally, zero CLS) */
    height?: number
    /** Accessible brand label; pass "" if wrapped inside text that already names TungTung */
    alt?: string
    /** Optional explicit theme override; defaults to active theme in useUIStore */
    mode?: ThemeMode
    className?: string
    style?: React.CSSProperties
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
    height = 38,
    alt = 'TungTung',
    mode,
    className = '',
    style,
}) => {
    const storeTheme = useUIStore((state) => state.theme)
    const activeTheme = mode ?? storeTheme
    const src = activeTheme === 'dark' ? logoDark : logoLight
    const computedWidth = Math.round(height * LOGO_ASPECT_RATIO)

    return (
        <img
            src={src}
            alt={alt}
            width={computedWidth}
            height={height}
            decoding="async"
            draggable={false}
            aria-hidden={alt === '' ? true : undefined}
            className={`${s.logo} ${className}`.trim()}
            style={{ height: `${height}px`, ...style }}
        />
    )
}

export default BrandLogo
