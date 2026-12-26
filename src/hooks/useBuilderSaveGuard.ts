import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router-dom'
import { useDialog } from '@/hooks/useDialog'
import type { TestSectionCreatePayload } from '@/types/test.types'
import type { TestBasicInfo } from '@/pages/student/exam/builder/types'

const DRAFT_KEY_PREFIX = 'testBuilderDraft_'

export interface SavedBuilderDraftSnapshot {
    basicInfo: TestBasicInfo
    sections: TestSectionCreatePayload[]
    savedAt: string
}

export function getBuilderDraftKey(testId?: string): string {
    return `${DRAFT_KEY_PREFIX}${testId || 'new'}`
}

export function saveBuilderDraftSnapshot(
    key: string,
    basicInfo: TestBasicInfo,
    sections: TestSectionCreatePayload[]
): void {
    if (typeof window === 'undefined') return
    try {
        const snapshot: SavedBuilderDraftSnapshot = {
            basicInfo,
            sections,
            savedAt: new Date().toISOString(),
        }
        localStorage.setItem(key, JSON.stringify(snapshot))
    } catch {
        // ignore quota errors
    }
}

export function loadBuilderDraftSnapshot(
    key: string
): SavedBuilderDraftSnapshot | null {
    if (typeof window === 'undefined') return null
    try {
        const raw = localStorage.getItem(key)
        if (!raw) return null
        const parsed = JSON.parse(raw) as SavedBuilderDraftSnapshot
        if (parsed && parsed.basicInfo && Array.isArray(parsed.sections)) {
            return parsed
        }
    } catch {
        // ignore malformed draft
    }
    return null
}

export function clearBuilderDraftSnapshot(key: string): void {
    if (typeof window === 'undefined') return
    try {
        localStorage.removeItem(key)
    } catch {
        // ignore
    }
}

/**
 * Prevents accidental tab close / navigation while a test save request is in flight.
 */
export function useBuilderSaveGuard(isSaving: boolean) {
    const { confirm } = useDialog()
    const isSavingRef = useRef(isSaving)
    isSavingRef.current = isSaving

    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            isSavingRef.current &&
            currentLocation.pathname !== nextLocation.pathname
    )

    useEffect(() => {
        if (!isSaving) return
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault()
            e.returnValue = ''
        }
        window.addEventListener('beforeunload', handleBeforeUnload)
        return () =>
            window.removeEventListener('beforeunload', handleBeforeUnload)
    }, [isSaving])

    useEffect(() => {
        if (blocker.state !== 'blocked') return
        let cancelled = false
        void (async () => {
            const leave = await confirm(
                'Đề thi đang được lưu. Rời trang lúc này có thể làm mất thay đổi chưa lưu.'
            )
            if (cancelled) return
            if (leave) {
                blocker.proceed()
            } else {
                blocker.reset()
            }
        })()
        return () => {
            cancelled = true
        }
    }, [blocker, confirm])
}
