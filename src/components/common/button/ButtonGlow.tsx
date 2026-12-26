import React from 'react'
import Button, { type ButtonProps } from './Button'

type Mode = 'light' | 'dark'
type Variant = 'glass' | 'solid' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'xl'

export interface ButtonGlowProps extends Omit<ButtonProps, 'variant' | 'size'> {
    mode?: Mode
    variant?: Variant
    size?: Size
    leftIcon?: React.ReactNode
    rightIcon?: React.ReactNode
    block?: boolean
    loading?: boolean
    glow?: boolean
}

export default function ButtonGlow({
    mode: _mode,
    variant = 'glass',
    size = 'md',
    glow = true,
    tone = 'brand',
    ...rest
}: ButtonGlowProps) {
    void _mode
    return (
        <Button
            variant={variant}
            tone={tone}
            size={size}
            glow={glow}
            {...rest}
        />
    )
}
