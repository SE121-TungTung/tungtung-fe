import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark' | 'monochrome'
export type ThemeMode = Theme

interface UIState {
    isChatOpen: boolean
    isGuestProfileOpen: boolean
    theme: Theme
    pendingChatPrompt: string | null
    toggleChat: () => void
    setChatOpen: (isOpen: boolean) => void
    openGuestProfile: () => void
    closeGuestProfile: () => void
    toggleGuestProfile: () => void
    openChatWithPrompt: (prompt: string) => void
    clearPendingChatPrompt: () => void
    setTheme: (theme: Theme) => void
}

export const useUIStore = create<UIState>()(
    persist(
        (set) => ({
            isChatOpen: false,
            isGuestProfileOpen: false,
            theme: 'light',
            pendingChatPrompt: null,
            toggleChat: () =>
                set((state) => ({ isChatOpen: !state.isChatOpen })),
            setChatOpen: (isOpen) => set({ isChatOpen: isOpen }),
            openGuestProfile: () => set({ isGuestProfileOpen: true }),
            closeGuestProfile: () => set({ isGuestProfileOpen: false }),
            toggleGuestProfile: () =>
                set((state) => ({
                    isGuestProfileOpen: !state.isGuestProfileOpen,
                })),
            openChatWithPrompt: (prompt) =>
                set({ isChatOpen: true, pendingChatPrompt: prompt }),
            clearPendingChatPrompt: () => set({ pendingChatPrompt: null }),
            setTheme: (theme) => set({ theme }),
        }),
        {
            name: 'ui-storage', // name of the item in the storage (must be unique)
            partialize: (state) => ({ theme: state.theme }), // only save theme
        }
    )
)
