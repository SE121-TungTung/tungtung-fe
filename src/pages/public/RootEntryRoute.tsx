import { Navigate } from 'react-router-dom'
import { useSession } from '@/stores/session.store'
import PublicHomePage from './PublicHomePage'

export default function RootEntryRoute() {
    const isAuthenticated = useSession((state) => state.isAuthenticated)
    return isAuthenticated ? (
        <Navigate to="/dashboard" replace />
    ) : (
        <PublicHomePage />
    )
}
