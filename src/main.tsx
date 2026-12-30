import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppProviders } from '@/app/AppProviders.tsx'
import { AppBootstrap } from '@/app/AppBootstrap.tsx'
import { AppRouter } from '@/app/AppRouter.tsx'
import { AppErrorBoundary } from '@/components/core/AppErrorBoundary.tsx'
import { registerChunkPreloadErrorHandler } from '@/lib/chunkRecovery.ts'
import '@/styles/globals.css'

registerChunkPreloadErrorHandler()

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <AppErrorBoundary>
            <AppProviders>
                <AppBootstrap>
                    <AppRouter />
                </AppBootstrap>
            </AppProviders>
        </AppErrorBoundary>
    </StrictMode>
)
