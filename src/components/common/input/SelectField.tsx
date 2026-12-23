import React, { useId } from 'react'
import { type UseFormRegisterReturn } from 'react-hook-form'
import s from './SelectField.module.css'
import FieldMessage from '@/components/common/typography/FieldMessage'

type SelectOption = {
    label: string
    value: string | number
}

type Variant = 'glass' | 'neutral' | 'soft'
type Size = 'sm' | 'md' | 'lg'
type Mode = 'light' | 'dark'

interface SelectFieldProps
    extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string
    registration?: Partial<UseFormRegisterReturn>
    error?: string
    options: SelectOption[]
    variant?: Variant
    uiSize?: Size
    mode?: Mode
    fullWidth?: boolean
    placeholder?: string
    placeholderDisabled?: boolean
}

export const SelectField: React.FC<SelectFieldProps> = ({
    label,
    registration,
    error,
    options,
    id,
    variant = 'glass',
    uiSize = 'md',
    mode = 'light',
    fullWidth = true,
    className = '',
    placeholder = '-- Chọn --',
    placeholderDisabled = true,
    ...props
}) => {
    const autoId = useId()
    const inputId = id || registration?.name || `sel-${autoId}`

    const wrapperClasses = [
        s.wrapper,
        s[`variant-${variant}`],
        s[`size-${uiSize}`],
        s[mode],
        fullWidth ? s.fullWidth : '',
        error ? s.invalid : '',
        className,
    ].join(' ')

    return (
        <div className={wrapperClasses}>
            <div className={s.labelRow}>
                {label && (
                    <label htmlFor={inputId} className={s.label}>
                        {label}
                    </label>
                )}
            </div>
            <div className={s.inputContainer}>
                <select
                    id={inputId}
                    className={s.select}
                    {...registration}
                    {...props}
                    aria-invalid={!!error}
                >
                    {placeholder && (
                        <option value="" disabled={placeholderDisabled}>
                            {placeholder}
                        </option>
                    )}
                    {options.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
                <div className={s.icon} aria-hidden="true">
                    <svg
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M5.5 7.5L10 12l4.5-4.5" />
                    </svg>
                </div>
            </div>
            {error && (
                <FieldMessage variant="chip" tone="error">
                    {error}
                </FieldMessage>
            )}
        </div>
    )
}
