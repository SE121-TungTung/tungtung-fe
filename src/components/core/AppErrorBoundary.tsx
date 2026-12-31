import { Component, type ErrorInfo, type ReactNode } from 'react'
import { isChunkLoadError, tryAutoRecoverChunkError } from '@/lib/chunkRecovery'
import { ErrorFallbackView } from './ErrorFallbackView'

interface AppErrorBoundaryProps {
    children: ReactNode
}

interface AppErrorBoundaryState {
    hasError: boolean
    isChunkError: boolean
}

export class AppErrorBoundary extends Component<
    AppErrorBoundaryProps,
    AppErrorBoundaryState
> {
    public state: AppErrorBoundaryState = {
        hasError: false,
        isChunkError: false,
    }

    public static getDerivedStateFromError(
        error: unknown
    ): AppErrorBoundaryState {
        return {
            hasError: true,
            isChunkError: isChunkLoadError(error),
        }
    }

    public componentDidCatch(error: unknown, errorInfo: ErrorInfo): void {
        console.error('[AppErrorBoundary]', error, errorInfo)
        tryAutoRecoverChunkError(error)
    }

    public render(): ReactNode {
        if (this.state.hasError) {
            return (
                <ErrorFallbackView
                    variant={this.state.isChunkError ? 'chunk' : 'generic'}
                />
            )
        }
        return this.props.children
    }
}

export default AppErrorBoundary
