import type React from 'react'
import { createContext } from 'react'

export type DialogType = 'info' | 'danger' | 'confirm' | 'success' | 'warning'

export interface DialogOptions {
    title?: string
    message: string
    confirmText?: string
    cancelText?: string
    type?: DialogType
    renderConfirm?: () => React.ReactNode
}

export interface DialogContextType {
    alert: (message: string, title?: string) => Promise<void>
    confirm: (options: DialogOptions | string) => Promise<boolean>
}

export const DialogContext = createContext<DialogContextType | undefined>(
    undefined
)
