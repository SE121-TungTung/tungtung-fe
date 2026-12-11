export type StreakActivityType =
    | 'pronunciation'
    | 'flashcard'
    | 'exam'
    | 'adaptive_quiz'
    | 'class_attendance'
    | 'mistake_retry'
    | 'pomodoro'

export type TierBadgeIconKey =
    'spark' | 'flame' | 'shield' | 'crown' | 'phoenix' | 'star' | 'diamond'

export type AvatarFrameStyle =
    | 'none'
    | 'cyan_ring'
    | 'crimson_flame'
    | 'aurora_prism'
    | 'gold_laurel'
    | 'royal_crest'
    | 'custom'

export interface StreakTier {
    id: string
    name: string
    min_days: number
    badge_label: string
    badge_icon_key: string
    badge_image_url?: string | null
    badge_color: string
    avatar_frame_style: string
    avatar_frame_color: string
    avatar_frame_image_url?: string | null
    description?: string | null
    display_order: number
    is_active: boolean
}

export interface StreakTierPayload {
    name: string
    min_days: number
    badge_label: string
    badge_icon_key: string
    badge_image_url?: string | null
    badge_color: string
    avatar_frame_style: string
    avatar_frame_color: string
    avatar_frame_image_url?: string | null
    description?: string | null
    display_order: number
    is_active: boolean
}

export interface TodayActivityProgress {
    activity_type: StreakActivityType | string
    label: string
    unit: string
    enabled: boolean
    current_count: number
    min_count: number
    qualifies_streak: boolean
    xp_earned: number
    action_route: string
}

export interface WeekDayStreakItem {
    date: string
    weekday_label: string
    status: 'completed' | 'missed' | 'pending' | 'upcoming' | string
    activities: string[]
}

export interface SystemStreakSummary {
    current_streak: number
    longest_streak: number
    last_active_date: string | null
    streak_started_date: string | null
    today_completed: boolean
    active_days_this_month: number
    total_active_days: number
    current_tier: StreakTier | null
    next_tier: StreakTier | null
    days_to_next_tier: number | null
    all_tiers: StreakTier[]
    today_activities: TodayActivityProgress[]
    week_overview: WeekDayStreakItem[]
    reminder_enabled: boolean
    reminder_hour_vn: number
}

export interface CalendarActivityDetail {
    activity_type: string
    label: string
    count: number
    unit: string
    qualifies_streak: boolean
}

export interface StreakCalendarDay {
    date: string
    qualifies_streak: boolean
    total_count: number
    activities: CalendarActivityDetail[]
}

export interface StreakCalendarResponse {
    year: number
    month: number
    active_days_count: number
    days: StreakCalendarDay[]
}

export interface StreakActivityRule {
    activity_type: string
    label: string
    unit: string
    description: string
    enabled: boolean
    min_count: number
}

export interface StreakAdminConfig {
    activities: StreakActivityRule[]
    reminder_enabled: boolean
    reminder_hour_vn: number
}

export interface StreakAdminConfigUpdatePayload {
    activities: Array<{
        activity_type: string
        enabled: boolean
        min_count: number
    }>
    reminder_enabled: boolean
    reminder_hour_vn: number
}

export interface ClassDailyTrendItem {
    date: string
    active_students: number
    total_activities: number
    by_type: Record<string, number>
}

export interface ClassActivityBreakdownItem {
    activity_type: string
    label: string
    total_count: number
    active_students: number
}

export interface ClassTierDistributionItem {
    tier_id: string | null
    tier_name: string
    badge_color: string
    student_count: number
}

export interface ClassStudentStreakItem {
    student_id: string
    full_name: string
    email: string
    avatar_url?: string | null
    current_streak: number
    longest_streak: number
    last_active_date: string | null
    today_completed: boolean
    risk_status: 'safe' | 'warning' | 'inactive' | string
    current_tier: StreakTier | null
    period_active_days: number
    period_total_activities: number
    activity_counts: Record<string, number>
}

export interface ClassStreakSummary {
    total_students: number
    active_today_count: number
    active_today_rate: number
    keeping_streak_count: number
    at_risk_count: number
    avg_streak: number
    max_streak: number
}

export interface ClassStreakAnalyticsResponse {
    class_id: string
    class_name: string
    days: number
    summary: ClassStreakSummary
    daily_trend: ClassDailyTrendItem[]
    activity_breakdown: ClassActivityBreakdownItem[]
    tier_distribution: ClassTierDistributionItem[]
    students: ClassStudentStreakItem[]
}

export interface CenterClassRankingItem {
    class_id: string
    class_name: string
    total_students: number
    active_today_count: number
    active_today_rate: number
    avg_streak: number
}

export interface CenterStreakOverviewResponse {
    total_learners: number
    keeping_streak_count: number
    active_today_count: number
    active_today_rate: number
    at_risk_count: number
    avg_streak: number
    max_streak: number
    tier_distribution: ClassTierDistributionItem[]
    activity_breakdown: ClassActivityBreakdownItem[]
    top_classes: CenterClassRankingItem[]
}

export interface StreakReminderTriggerResponse {
    notified_count: number
    checked_count: number
}

export interface StreakAvatarFrameProp {
    style: string
    color?: string
    imageUrl?: string | null
    badgeIconKey?: string
    badgeColor?: string
    badgeImageUrl?: string | null
    tierName?: string
}
