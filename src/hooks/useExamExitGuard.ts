import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker, useNavigate } from 'react-router-dom'

interface UseExamExitGuardOptions {
    isActive: boolean
    fallbackExitPath: string
    sessionKey?: string
    onBeforeExit?: () => void
}

export function useExamExitGuard({
    isActive,
    fallbackExitPath,
    sessionKey,
    onBeforeExit,
}: UseExamExitGuardOptions) {
    const navigate = useNavigate()
    const allowNavigationRef = useRef(false)
    const onBeforeExitRef = useRef(onBeforeExit)
    const [manualExitRequested, setManualExitRequested] = useState(false)

    useEffect(() => {
        onBeforeExitRef.current = onBeforeExit
    }, [onBeforeExit])

    // Re-arm guard whenever user enters a distinct attempt / session
    useEffect(() => {
        allowNavigationRef.current = false
        setManualExitRequested(false)
    }, [sessionKey])

    const blocker = useBlocker(({ currentLocation, nextLocation }) => {
        if (allowNavigationRef.current || !isActive) {
            return false
        }
        return (
            currentLocation.pathname !== nextLocation.pathname ||
            currentLocation.search !== nextLocation.search
        )
    })

    // Protect browser tab close / reload while test attempt is active
    useEffect(() => {
        if (!isActive) return

        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            onBeforeExitRef.current?.()
            if (allowNavigationRef.current) return
            e.preventDefault()
            e.returnValue = ''
        }

        window.addEventListener('beforeunload', handleBeforeUnload)
        return () =>
            window.removeEventListener('beforeunload', handleBeforeUnload)
    }, [isActive])

    const requestManualExit = useCallback(() => {
        onBeforeExitRef.current?.()
        if (!isActive || allowNavigationRef.current) {
            navigate(fallbackExitPath)
            return
        }
        setManualExitRequested(true)
    }, [isActive, navigate, fallbackExitPath])

    const cancelExit = useCallback(() => {
        setManualExitRequested(false)
        if (blocker.state === 'blocked') {
            blocker.reset?.()
        }
    }, [blocker])

    const confirmExit = useCallback(() => {
        onBeforeExitRef.current?.()
        allowNavigationRef.current = true
        setManualExitRequested(false)
        if (blocker.state === 'blocked') {
            blocker.proceed?.()
        } else {
            navigate(fallbackExitPath)
        }
    }, [blocker, navigate, fallbackExitPath])

    const markNavigationAllowed = useCallback(() => {
        allowNavigationRef.current = true
    }, [])

    return {
        isExitModalOpen: blocker.state === 'blocked' || manualExitRequested,
        requestManualExit,
        cancelExit,
        confirmExit,
        markNavigationAllowed,
    }
}
