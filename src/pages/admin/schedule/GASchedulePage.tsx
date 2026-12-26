import { Navigate } from 'react-router-dom'

/** Legacy route redirected to dedicated Run Wizard Page */
export default function GASchedulePage() {
    return <Navigate to="/admin/schedule/auto/new" replace />
}
