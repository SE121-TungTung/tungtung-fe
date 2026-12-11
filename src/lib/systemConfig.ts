import { api } from '@/lib/api'

export interface CenterWelcomeConfig {
    enabled: boolean
    message: string
}

export async function getCenterWelcomeConfig(): Promise<CenterWelcomeConfig> {
    return api<CenterWelcomeConfig>('/api/v1/system/center-welcome-message', {
        method: 'GET',
    })
}

export async function updateCenterWelcomeConfig(
    payload: CenterWelcomeConfig
): Promise<CenterWelcomeConfig> {
    return api<CenterWelcomeConfig>('/api/v1/system/center-welcome-message', {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
}
