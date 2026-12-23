import React, { useState, useCallback, useRef } from 'react'
import { ActionDialog } from '@/components/core/ActionDialog'
import {
    DialogContext,
    type DialogOptions,
    type DialogType,
} from './dialog.constants'

// eslint-disable-next-line react-refresh/only-export-components
export let globalAlert: (
    message: string,
    title?: string
) => Promise<void> = () => Promise.resolve()
// eslint-disable-next-line react-refresh/only-export-components
export let globalConfirm: (
    options: DialogOptions | string
) => Promise<boolean> = () => Promise.resolve(false)

function inferAlertType(message: string, title: string): DialogType {
    const combined = `${title} ${message}`.toLowerCase()
    if (/lỗi|thất bại|không thể|error|failed/.test(combined)) {
        return 'danger'
    }
    if (/thành công|hoàn tất|success/.test(combined)) {
        return 'success'
    }
    if (/cảnh báo|chú ý|warning/.test(combined)) {
        return 'warning'
    }
    return 'info'
}

export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [isOpen, setIsOpen] = useState(false)
    const [config, setConfig] = useState<
        DialogOptions & { showCancel?: boolean }
    >({
        message: '',
        type: 'info',
        showCancel: false,
    })

    const awaiter = useRef<(value: boolean) => void>(() => {})

    const handleConfirm = useCallback(() => {
        setIsOpen(false)
        awaiter.current(true)
    }, [])

    const handleCancel = useCallback(() => {
        setIsOpen(false)
        awaiter.current(false)
    }, [])

    const alert = useCallback((message: string, title = 'Thông báo') => {
        return new Promise<void>((resolve) => {
            setConfig({
                title,
                message,
                type: inferAlertType(message, title),
                confirmText: 'Đóng',
                showCancel: false,
            })
            awaiter.current = () => resolve()
            setIsOpen(true)
        })
    }, [])

    const confirm = useCallback((options: DialogOptions | string) => {
        return new Promise<boolean>((resolve) => {
            if (typeof options === 'string') {
                const isDanger = /xóa|delete|gỡ/i.test(options)
                setConfig({
                    title: isDanger ? 'Xác nhận xóa' : 'Xác nhận',
                    message: options,
                    type: isDanger ? 'danger' : 'confirm',
                    confirmText: isDanger ? 'Xóa' : 'Xác nhận',
                    cancelText: 'Hủy',
                    showCancel: true,
                })
            } else {
                const resolvedType = options.type || 'confirm'
                setConfig({
                    title:
                        options.title ||
                        (resolvedType === 'danger'
                            ? 'Xác nhận xóa'
                            : 'Xác nhận'),
                    message: options.message,
                    confirmText:
                        options.confirmText ||
                        (resolvedType === 'danger' ? 'Xóa' : 'Xác nhận'),
                    cancelText: options.cancelText || 'Hủy',
                    type: resolvedType,
                    renderConfirm: options.renderConfirm,
                    showCancel:
                        resolvedType !== 'info' && resolvedType !== 'success',
                })
            }
            awaiter.current = resolve
            setIsOpen(true)
        })
    }, [])

    globalAlert = alert
    globalConfirm = confirm

    return (
        <DialogContext.Provider value={{ alert, confirm }}>
            {children}

            <ActionDialog
                open={isOpen}
                type={config.type || 'info'}
                title={config.title || 'Thông báo'}
                message={config.message}
                confirmText={config.confirmText || 'Xác nhận'}
                cancelText={config.cancelText || 'Hủy'}
                showCancel={config.showCancel ?? true}
                renderContent={config.renderConfirm}
                onConfirm={handleConfirm}
                onCancel={handleCancel}
            />
        </DialogContext.Provider>
    )
}
