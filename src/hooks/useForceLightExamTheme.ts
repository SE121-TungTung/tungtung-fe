import { useLayoutEffect } from 'react'

/**
 * Forces standard high-contrast light mode on <html> while an IELTS exam room
 * is mounted, preventing dark/monochrome portal theme tokens from leaking into
 * exam passages, question cards, or portal modals, and restores the prior
 * attribute on unmount.
 */
export function useForceLightExamTheme(): void {
    useLayoutEffect(() => {
        if (typeof document === 'undefined') return
        const root = document.documentElement
        const previousTheme = root.getAttribute('data-theme')
        root.setAttribute('data-theme', 'light')

        return () => {
            if (previousTheme !== null) {
                root.setAttribute('data-theme', previousTheme)
            } else {
                root.removeAttribute('data-theme')
            }
        }
    }, [])
}
