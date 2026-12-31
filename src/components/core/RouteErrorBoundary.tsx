import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { isChunkLoadError, tryAutoRecoverChunkError } from '@/lib/chunkRecovery'
import {
    ErrorFallbackView,
    type ErrorFallbackVariant,
} from './ErrorFallbackView'

export function RouteErrorBoundary() {
    const error = useRouteError()
    const isChunk = isChunkLoadError(error)
    const isNotFound = isRouteErrorResponse(error) && error.status === 404

    useEffect(() => {
        console.error('[RouteErrorBoundary]', error)
        if (isChunk) {
            tryAutoRecoverChunkError(error)
        }
    }, [error, isChunk])

    const variant: ErrorFallbackVariant = isChunk
        ? 'chunk'
        : isNotFound
          ? 'not_found'
          : 'generic'

    return <ErrorFallbackView variant={variant} />
}

export default RouteErrorBoundary
