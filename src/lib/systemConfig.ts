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

export interface PayrollTierDefaults {
    base_salary: number
    lesson_rate: number
    max_kpi_bonus: number
    fixed_allowance: number
}

export interface SystemPayrollDefaults {
    full_time: PayrollTierDefaults
    part_time: PayrollTierDefaults
    native: PayrollTierDefaults
    native_multiplier: number
}

export async function getSystemPayrollDefaults(): Promise<SystemPayrollDefaults> {
    return api<SystemPayrollDefaults>('/api/v1/system/payroll-defaults', {
        method: 'GET',
    })
}

export async function updateSystemPayrollDefaults(
    payload: SystemPayrollDefaults
): Promise<SystemPayrollDefaults> {
    return api<SystemPayrollDefaults>('/api/v1/system/payroll-defaults', {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
}
