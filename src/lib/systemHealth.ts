import { api } from '@/lib/api'

export type ServiceHealthStatus = 'healthy' | 'degraded' | 'not_configured'

export interface ServiceHealthItem {
    key: string
    name: string
    category: 'infrastructure' | 'ai_service'
    status: ServiceHealthStatus
    latency_ms: number | null
    endpoint: string | null
    detail: string
}

export interface SystemRuntimeInfo {
    project_name: string
    version: string
    gemini_model: string
    email_verification_mode: string
}

export interface SystemHealthResponse {
    overall_status: 'healthy' | 'degraded'
    checked_at: string
    services: ServiceHealthItem[]
    runtime: SystemRuntimeInfo
}

export type RbacLayer = 'governance' | 'operations' | 'teaching' | 'learning'

export type RbacAccessLevel = 'full' | 'write' | 'read' | 'self' | 'none'

export interface RbacRoleInfo {
    role: string
    label: string
    layer: RbacLayer
    scope: string
    user_count: number
}

export interface RbacMatrixModule {
    module: string
    description: string
    permissions: Record<string, RbacAccessLevel>
}

export interface RbacMatrixResponse {
    roles: RbacRoleInfo[]
    modules: RbacMatrixModule[]
    total_users: number
}

export interface PendingApprovalsResponse {
    pending_leads: number
    pending_substitutions: number
    pending_kpi_disputes: number
    pending_refunds: number
    pending_wallet_transactions: number
    total: number
}

export async function getSystemHealth(): Promise<SystemHealthResponse> {
    return api<SystemHealthResponse>('/api/v1/system/health', {
        method: 'GET',
    })
}

export async function getRbacMatrix(): Promise<RbacMatrixResponse> {
    return api<RbacMatrixResponse>('/api/v1/system/rbac-matrix', {
        method: 'GET',
    })
}

export async function getPendingApprovals(): Promise<PendingApprovalsResponse> {
    return api<PendingApprovalsResponse>('/api/v1/system/pending-approvals', {
        method: 'GET',
    })
}
