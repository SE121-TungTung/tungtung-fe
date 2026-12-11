import { api } from './api'
import type {
    CenterStreakOverviewResponse,
    ClassStreakAnalyticsResponse,
    StreakAdminConfig,
    StreakAdminConfigUpdatePayload,
    StreakAvatarFrameProp,
    StreakCalendarResponse,
    StreakReminderTriggerResponse,
    StreakTier,
    StreakTierPayload,
    SystemStreakSummary,
} from '@/types/streak'

export function toAvatarFrameProp(
    tier?: StreakTier | null
): StreakAvatarFrameProp | null {
    if (!tier || tier.avatar_frame_style === 'none') return null
    return {
        style: tier.avatar_frame_style,
        color: tier.avatar_frame_color,
        imageUrl: tier.avatar_frame_image_url,
        badgeIconKey: tier.badge_icon_key,
        badgeColor: tier.badge_color,
        badgeImageUrl: tier.badge_image_url,
        tierName: `${tier.name} (${tier.badge_label})`,
    }
}

export async function getSystemStreak(): Promise<SystemStreakSummary> {
    return api<SystemStreakSummary>('/api/v1/streak/me', { method: 'GET' })
}

export async function getStreakCalendar(
    year: number,
    month: number
): Promise<StreakCalendarResponse> {
    const q = new URLSearchParams({
        year: String(year),
        month: String(month),
    })
    return api<StreakCalendarResponse>(
        `/api/v1/streak/me/calendar?${q.toString()}`,
        { method: 'GET' }
    )
}

export async function getPublicStreakTiers(): Promise<StreakTier[]> {
    return api<StreakTier[]>('/api/v1/streak/tiers', { method: 'GET' })
}

// ── Center Admin APIs ────────────────────────────────────────

export async function getStreakAdminConfig(): Promise<StreakAdminConfig> {
    return api<StreakAdminConfig>('/api/v1/streak/admin/config', {
        method: 'GET',
    })
}

export async function updateStreakAdminConfig(
    payload: StreakAdminConfigUpdatePayload
): Promise<StreakAdminConfig> {
    return api<StreakAdminConfig>('/api/v1/streak/admin/config', {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
}

export async function listAdminStreakTiers(): Promise<StreakTier[]> {
    return api<StreakTier[]>('/api/v1/streak/admin/tiers', { method: 'GET' })
}

export async function createAdminStreakTier(
    payload: StreakTierPayload
): Promise<StreakTier> {
    return api<StreakTier>('/api/v1/streak/admin/tiers', {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}

export async function updateAdminStreakTier(
    tierId: string,
    payload: Partial<StreakTierPayload>
): Promise<StreakTier> {
    return api<StreakTier>(`/api/v1/streak/admin/tiers/${tierId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
    })
}

export async function deleteAdminStreakTier(tierId: string): Promise<void> {
    await api<Record<string, never>>(`/api/v1/streak/admin/tiers/${tierId}`, {
        method: 'DELETE',
    })
}

export async function getCenterStreakOverview(
    days = 30
): Promise<CenterStreakOverviewResponse> {
    return api<CenterStreakOverviewResponse>(
        `/api/v1/streak/admin/overview?days=${days}`,
        { method: 'GET' }
    )
}

export async function triggerStreakReminders(): Promise<StreakReminderTriggerResponse> {
    return api<StreakReminderTriggerResponse>(
        '/api/v1/streak/admin/reminders/trigger',
        { method: 'POST' }
    )
}

// ── Teacher & Admin Class Analytics APIs ─────────────────────

export async function getClassStreakAnalytics(
    classId: string,
    days = 14
): Promise<ClassStreakAnalyticsResponse> {
    return api<ClassStreakAnalyticsResponse>(
        `/api/v1/streak/classes/${classId}/analytics?days=${days}`,
        { method: 'GET' }
    )
}

export async function remindClassStudents(
    classId: string,
    payload?: { student_ids?: string[]; custom_message?: string }
): Promise<StreakReminderTriggerResponse> {
    return api<StreakReminderTriggerResponse>(
        `/api/v1/streak/classes/${classId}/remind`,
        {
            method: 'POST',
            body: JSON.stringify(payload ?? {}),
        }
    )
}
