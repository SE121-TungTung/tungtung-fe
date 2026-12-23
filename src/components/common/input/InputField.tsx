import React, { useId, useState, useRef, forwardRef, useCallback } from 'react'
import s from './InputField.module.css'
import FieldMessage from '@/components/common/typography/FieldMessage'
import RichMarkdownEditor from './RichMarkdownEditor'

import ActionEyeVisable from '@/assets/Action Eye Visible.svg'
import ActionEyeInvisable from '@/assets/Action Invisible.svg'

type Variant = 'glass' | 'neutral' | 'soft'
type Size = 'sm' | 'md' | 'lg'
type Mode = 'light' | 'dark'

export interface InputFieldProps
    extends React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> {
    label?: string
    hint?: string
    error?: string
    leftIcon?: React.ReactNode
    rightIcon?: React.ReactNode
    variant?: Variant
    uiSize?: Size
    mode?: Mode
    fullWidth?: boolean
    enablePasswordToggle?: boolean
    multiline?: boolean
    rows?: number
    enableMarkdown?: boolean
    markdownExtraActions?: React.ReactNode
    onTextSelect?: (selectedText: string) => void
}

const InputField = forwardRef<
    HTMLInputElement | HTMLTextAreaElement,
    InputFieldProps
>(
    (
        {
            label,
            hint,
            error,
            leftIcon,
            rightIcon,
            variant = 'glass',
            uiSize = 'md',
            mode = 'light',
            enableMarkdown = false,
            markdownExtraActions,
            onTextSelect,
            fullWidth,
            enablePasswordToggle,
            multiline = false,
            rows = 4,
            type = 'text',
            className = '',
            value,
            id,
            onChange,
            onKeyDown,
            disabled,
            ...rest
        },
        ref
    ) => {
        const autoId = useId()
        const inputId = id ?? `in-${autoId}`
        const localTextareaRef = useRef<HTMLTextAreaElement | null>(null)

        const [reveal, setReveal] = useState(false)
        const [editorFocusTrigger, setEditorFocusTrigger] = useState(0)

        const useRichEditor = enableMarkdown && multiline
        const labelId = `${inputId}-label`

        const isPassword = type === 'password' && !multiline
        const isFile = type === 'file'

        const inputType =
            isPassword && enablePasswordToggle
                ? reveal
                    ? 'text'
                    : 'password'
                : type

        const setCombinedRef = useCallback(
            (node: HTMLInputElement | HTMLTextAreaElement | null) => {
                if (multiline) {
                    localTextareaRef.current =
                        node as HTMLTextAreaElement | null
                }
                if (typeof ref === 'function') {
                    ref(node)
                } else if (ref) {
                    ;(
                        ref as React.MutableRefObject<
                            HTMLInputElement | HTMLTextAreaElement | null
                        >
                    ).current = node
                }
            },
            [multiline, ref]
        )

        const emitSyntheticChange = useCallback(
            (nextValue: string) => {
                if (!onChange) return
                const syntheticEvent = {
                    target: { value: nextValue, id: inputId, name: rest.name },
                    currentTarget: {
                        value: nextValue,
                        id: inputId,
                        name: rest.name,
                    },
                } as React.ChangeEvent<HTMLTextAreaElement>
                onChange(syntheticEvent)
            },
            [onChange, inputId, rest.name]
        )

        const handleTextareaKeyDown = (
            e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
        ) => {
            onKeyDown?.(e)
        }

        const wrapperClasses = [
            s.wrapper,
            s[`variant-${variant}`],
            s[`size-${uiSize}`],
            s[mode],
            fullWidth ? s.fullWidth : '',
            error ? s.invalid : '',
            multiline ? s.isMultiline : '',
            isFile ? s.isFile : '',
            className,
        ].join(' ')

        const InputComponent = multiline ? 'textarea' : 'input'

        return (
            <div className={wrapperClasses}>
                <div className={s.labelRow}>
                    {label && (
                        <label
                            id={labelId}
                            htmlFor={useRichEditor ? undefined : inputId}
                            className={s.label}
                            onClick={
                                useRichEditor
                                    ? () => setEditorFocusTrigger((c) => c + 1)
                                    : undefined
                            }
                        >
                            {label}
                        </label>
                    )}
                </div>

                {useRichEditor ? (
                    <RichMarkdownEditor
                        id={inputId}
                        labelId={label ? labelId : undefined}
                        value={String(value ?? '')}
                        onChange={emitSyntheticChange}
                        placeholder={rest.placeholder}
                        rows={rows}
                        disabled={disabled}
                        mode={mode}
                        extraActions={markdownExtraActions}
                        onTextSelect={onTextSelect}
                        focusTrigger={editorFocusTrigger}
                    />
                ) : (
                    <div className={s.inputContainer}>
                        {leftIcon && (
                            <span className={[s.icon, s.prefix].join(' ')}>
                                {leftIcon}
                            </span>
                        )}

                        <InputComponent
                            id={inputId}
                            ref={setCombinedRef}
                            className={s.input}
                            type={multiline ? undefined : inputType}
                            rows={multiline ? rows : undefined}
                            value={value}
                            onChange={onChange}
                            onKeyDown={handleTextareaKeyDown}
                            disabled={disabled}
                            {...rest}
                        />

                        {/* Toggle Password Icon */}
                        {isPassword && enablePasswordToggle && !multiline ? (
                            <button
                                type="button"
                                className={[s.icon, s.suffix, s.toggleBtn].join(
                                    ' '
                                )}
                                onClick={() => setReveal(!reveal)}
                                tabIndex={-1}
                            >
                                <img
                                    src={
                                        reveal
                                            ? ActionEyeVisable
                                            : ActionEyeInvisable
                                    }
                                    alt={
                                        reveal
                                            ? 'Hide password'
                                            : 'Show password'
                                    }
                                />
                            </button>
                        ) : (
                            rightIcon && (
                                <span className={[s.icon, s.suffix].join(' ')}>
                                    {rightIcon}
                                </span>
                            )
                        )}
                    </div>
                )}

                {error ? (
                    <FieldMessage
                        id={`${inputId}-error`}
                        variant="chip"
                        tone="error"
                    >
                        {error}
                    </FieldMessage>
                ) : (
                    hint && (
                        <FieldMessage
                            id={`${inputId}-hint`}
                            variant="chip"
                            tone="info"
                        >
                            {hint}
                        </FieldMessage>
                    )
                )}
            </div>
        )
    }
)

InputField.displayName = 'InputField'
export default InputField
