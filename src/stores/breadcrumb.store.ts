import { create } from 'zustand'

export interface BreadcrumbCrumb {
    label: string
    to?: string
}

interface BreadcrumbStoreState {
    trail: BreadcrumbCrumb[]
    replace: boolean
    setTrail: (trail: BreadcrumbCrumb[], replace?: boolean) => void
    clearTrail: () => void
}

export const useBreadcrumbStore = create<BreadcrumbStoreState>((set) => ({
    trail: [],
    replace: false,
    setTrail: (trail, replace = false) => set({ trail, replace }),
    clearTrail: () => set({ trail: [], replace: false }),
}))
