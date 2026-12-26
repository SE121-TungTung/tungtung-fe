import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts'
import Card from '@/components/common/card/Card'
import TabMenu, { type TabItem } from '@/components/common/menu/TabMenu'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { AdminLoadingSkeleton } from '@/components/common/skeleton/AdminLoadingSkeleton'
import { Modal } from '@/components/core/Modal'
import { UserAvatar } from '@/components/common/avatar'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import {
    createAdminStreakTier,
    deleteAdminStreakTier,
    getCenterStreakOverview,
    getStreakAdminConfig,
    listAdminStreakTiers,
    toAvatarFrameProp,
    triggerStreakReminders,
    updateAdminStreakTier,
    updateStreakAdminConfig,
} from '@/lib/streak'
import type {
    StreakActivityRule,
    StreakTier,
    StreakTierPayload,
} from '@/types/streak'
import {
    ActivityColorIcon,
    ColorfulFlameIcon,
    TierBadgeIcon,
} from '@/components/feature/streak/StreakIcons'
import { useDialog } from '@/hooks/useDialog'
import { useUIStore } from '@/stores/ui.store'
import { useSession } from '@/stores/session.store'
import s from './StreakConfigPage.module.css'

const ICON_OPTIONS = [
    { value: 'spark', label: 'Tia lửa (Spark)' },
    { value: 'flame', label: 'Ngọn lửa (Flame)' },
    { value: 'shield', label: 'Khiên (Shield)' },
    { value: 'crown', label: 'Vương miện (Crown)' },
    { value: 'phoenix', label: 'Phượng hoàng (Phoenix)' },
    { value: 'star', label: 'Ngôi sao (Star)' },
    { value: 'diamond', label: 'Kim cương (Diamond)' },
]

const FRAME_STYLE_OPTIONS = [
    { value: 'none', label: 'Không khung' },
    { value: 'cyan_ring', label: 'Vòng Cyan' },
    { value: 'crimson_flame', label: 'Viền Đỏ Crimson' },
    { value: 'aurora_prism', label: 'Hào quang Kép' },
    { value: 'gold_laurel', label: 'Vòng Nguyệt Quế Vàng' },
    { value: 'royal_crest', label: 'Hoàng Gia Đỏ-Vàng' },
    { value: 'custom', label: 'Ảnh khung tùy chỉnh (URL)' },
]

const EMPTY_TIER_FORM: StreakTierPayload = {
    name: '',
    min_days: 7,
    badge_label: '',
    badge_icon_key: 'flame',
    badge_image_url: '',
    badge_color: '#d62839',
    avatar_frame_style: 'crimson_flame',
    avatar_frame_color: '#d62839',
    avatar_frame_image_url: '',
    description: '',
    display_order: 0,
    is_active: true,
}

export default function StreakConfigPage() {
    const { alert: showAlert, confirm: showConfirm } = useDialog()
    const queryClient = useQueryClient()
    const theme = useUIStore((state) => state.theme)
    const user = useSession((state) => state.user)
    const cardMode = theme === 'dark' ? 'dark' : 'light'

    const [activeTab, setActiveTab] = useState<'rules' | 'tiers' | 'overview'>(
        'rules'
    )

    // ── Tab 1: Rules & Reminders ──────────────────────────────
    const { data: configData, isLoading: configLoading } = useQuery({
        queryKey: ['streak-admin-config'],
        queryFn: getStreakAdminConfig,
    })

    const [rules, setRules] = useState<StreakActivityRule[]>([])
    const [reminderEnabled, setReminderEnabled] = useState(true)
    const [reminderHourVn, setReminderHourVn] = useState(20)

    useEffect(() => {
        if (configData) {
            setRules(configData.activities)
            setReminderEnabled(configData.reminder_enabled)
            setReminderHourVn(configData.reminder_hour_vn)
        }
    }, [configData])

    const saveConfigMutation = useMutation({
        mutationFn: () =>
            updateStreakAdminConfig({
                activities: rules.map((r) => ({
                    activity_type: r.activity_type,
                    enabled: r.enabled,
                    min_count: Math.max(1, Number(r.min_count) || 1),
                })),
                reminder_enabled: reminderEnabled,
                reminder_hour_vn: Math.min(
                    23,
                    Math.max(0, Number(reminderHourVn) || 0)
                ),
            }),
        onSuccess: () => {
            showAlert(
                'Đã lưu cấu hình điều kiện chuỗi & thông báo nhắc nhở.',
                'Thành công'
            )
            void queryClient.invalidateQueries({
                queryKey: ['streak-admin-config'],
            })
        },
        onError: (err: Error) => {
            showAlert(err.message || 'Không thể lưu cấu hình chuỗi.', 'Lỗi')
        },
    })

    const triggerReminderMutation = useMutation({
        mutationFn: triggerStreakReminders,
        onSuccess: (res) => {
            showAlert(
                `Đã kiểm tra ${res.checked_count} học viên sắp đứt chuỗi và gửi thông báo tới ${res.notified_count} học viên.`,
                'Hoàn tất nhắc nhở'
            )
        },
        onError: (err: Error) => {
            showAlert(err.message || 'Không thể gửi thông báo.', 'Lỗi')
        },
    })

    // ── Tab 2: Tiers & Avatar Frames ──────────────────────────
    const { data: tiers = [], isLoading: tiersLoading } = useQuery({
        queryKey: ['streak-admin-tiers'],
        queryFn: listAdminStreakTiers,
    })

    const [tierModalOpen, setTierModalOpen] = useState(false)
    const [editingTier, setEditingTier] = useState<StreakTier | null>(null)
    const [tierForm, setTierForm] = useState<StreakTierPayload>(EMPTY_TIER_FORM)

    const openCreateTier = () => {
        setEditingTier(null)
        setTierForm({
            ...EMPTY_TIER_FORM,
            display_order: tiers.length + 1,
        })
        setTierModalOpen(true)
    }

    const openEditTier = (tier: StreakTier) => {
        setEditingTier(tier)
        setTierForm({
            name: tier.name,
            min_days: tier.min_days,
            badge_label: tier.badge_label,
            badge_icon_key: tier.badge_icon_key,
            badge_image_url: tier.badge_image_url || '',
            badge_color: tier.badge_color,
            avatar_frame_style: tier.avatar_frame_style,
            avatar_frame_color: tier.avatar_frame_color,
            avatar_frame_image_url: tier.avatar_frame_image_url || '',
            description: tier.description || '',
            display_order: tier.display_order,
            is_active: tier.is_active,
        })
        setTierModalOpen(true)
    }

    const saveTierMutation = useMutation({
        mutationFn: () => {
            const cleaned: StreakTierPayload = {
                ...tierForm,
                badge_image_url: tierForm.badge_image_url?.trim() || null,
                avatar_frame_image_url:
                    tierForm.avatar_frame_image_url?.trim() || null,
                description: tierForm.description?.trim() || null,
            }
            return editingTier
                ? updateAdminStreakTier(editingTier.id, cleaned)
                : createAdminStreakTier(cleaned)
        },
        onSuccess: () => {
            setTierModalOpen(false)
            void queryClient.invalidateQueries({
                queryKey: ['streak-admin-tiers'],
            })
            void queryClient.invalidateQueries({
                queryKey: ['streak-admin-overview'],
            })
            showAlert(
                editingTier
                    ? 'Cập nhật cấp độ chuỗi thành công.'
                    : 'Đã tạo cấp độ chuỗi mới.',
                'Thành công'
            )
        },
        onError: (err: Error) => {
            showAlert(err.message || 'Không thể lưu cấp độ chuỗi.', 'Lỗi')
        },
    })

    const deleteTierMutation = useMutation({
        mutationFn: deleteAdminStreakTier,
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: ['streak-admin-tiers'],
            })
            showAlert('Đã xóa cấp độ chuỗi.', 'Thành công')
        },
        onError: (err: Error) => {
            showAlert(err.message || 'Không thể xóa cấp độ chuỗi.', 'Lỗi')
        },
    })

    const handleDeleteTier = async (tier: StreakTier) => {
        const ok = await showConfirm({
            title: 'Xác nhận xóa',
            message: `Bạn có chắc muốn xóa cấp độ "${tier.name}" (${tier.min_days} ngày)?`,
            type: 'danger',
        })
        if (ok) {
            deleteTierMutation.mutate(tier.id)
        }
    }

    // ── Tab 3: Center Overview ────────────────────────────────
    const { data: overviewData, isLoading: overviewLoading } = useQuery({
        queryKey: ['streak-admin-overview'],
        queryFn: () => getCenterStreakOverview(30),
        enabled: activeTab === 'overview',
    })

    const tabItems: TabItem[] = [
        { label: 'Quy tắc & Nhắc nhở', value: 'rules' },
        { label: 'Cấp độ, Huy hiệu & Khung Avatar', value: 'tiers' },
        { label: 'Tổng quan toàn trung tâm', value: 'overview' },
    ]

    const previewFrame = toAvatarFrameProp({
        id: 'preview',
        ...tierForm,
    })

    return (
        <div className={s.pageWrapper}>
            <div className={s.header}>
                <div className={s.titleRow}>
                    <ColorfulFlameIcon size={28} active />
                    <div>
                        <h1 className={s.pageTitle}>
                            Quản Lý Chuỗi Học Tập Toàn Hệ Thống
                        </h1>
                        <p className={s.pageSubtitle}>
                            Cấu hình hoạt động tính chuỗi, cấp độ huy hiệu,
                            khung avatar và theo dõi tiến độ toàn trung tâm.
                        </p>
                    </div>
                </div>
            </div>

            <TabMenu
                items={tabItems}
                value={activeTab}
                onChange={(val) =>
                    setActiveTab(val as 'rules' | 'tiers' | 'overview')
                }
                mode={cardMode}
                variant="glass"
            />

            {/* TAB 1: RULES & REMINDERS */}
            {activeTab === 'rules' && (
                <div className={s.tabBody}>
                    <Card variant="glass" mode={cardMode} className={s.card}>
                        <div className={s.cardHead}>
                            <div>
                                <h2 className={s.cardTitle}>
                                    Điều kiện hoàn thành 1 ngày chuỗi
                                </h2>
                                <p className={s.cardDesc}>
                                    Học viên chỉ cần hoàn thành tối thiểu 1
                                    trong các hoạt động đang bật dưới đây để
                                    được ghi nhận chuỗi trong ngày (theo giờ
                                    Việt Nam UTC+7).
                                </p>
                            </div>
                        </div>

                        {configLoading ? (
                            <AdminLoadingSkeleton
                                variant="form"
                                rows={4}
                                bare
                            />
                        ) : (
                            <div className={s.rulesList}>
                                {rules.map((rule, idx) => (
                                    <div
                                        key={rule.activity_type}
                                        className={s.ruleRow}
                                    >
                                        <div className={s.ruleInfo}>
                                            <ActivityColorIcon
                                                type={rule.activity_type}
                                                size={22}
                                            />
                                            <div>
                                                <strong className={s.ruleName}>
                                                    {rule.label}
                                                </strong>
                                                <p className={s.ruleDesc}>
                                                    {rule.description}
                                                </p>
                                            </div>
                                        </div>

                                        <div className={s.ruleControls}>
                                            <label className={s.minInputGroup}>
                                                <span>Tối thiểu</span>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={500}
                                                    value={rule.min_count}
                                                    disabled={!rule.enabled}
                                                    onChange={(e) => {
                                                        const val = Math.max(
                                                            1,
                                                            Number(
                                                                e.target.value
                                                            ) || 1
                                                        )
                                                        setRules((prev) =>
                                                            prev.map((r, i) =>
                                                                i === idx
                                                                    ? {
                                                                          ...r,
                                                                          min_count:
                                                                              val,
                                                                      }
                                                                    : r
                                                            )
                                                        )
                                                    }}
                                                    className={s.numInput}
                                                />
                                                <span>{rule.unit}</span>
                                            </label>

                                            <label className={s.toggleLabel}>
                                                <input
                                                    type="checkbox"
                                                    checked={rule.enabled}
                                                    onChange={(e) => {
                                                        const checked =
                                                            e.target.checked
                                                        setRules((prev) =>
                                                            prev.map((r, i) =>
                                                                i === idx
                                                                    ? {
                                                                          ...r,
                                                                          enabled:
                                                                              checked,
                                                                      }
                                                                    : r
                                                            )
                                                        )
                                                    }}
                                                />
                                                <span>
                                                    {rule.enabled
                                                        ? 'Đang bật'
                                                        : 'Đã tắt'}
                                                </span>
                                            </label>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    <Card variant="glass" mode={cardMode} className={s.card}>
                        <div className={s.cardHead}>
                            <div>
                                <h2 className={s.cardTitle}>
                                    Thông báo nhắc nhở tự động
                                </h2>
                                <p className={s.cardDesc}>
                                    Hệ thống gửi thông báo in-app tới học viên
                                    đang giữ chuỗi nhưng chưa học trong ngày
                                    trước 23:59.
                                </p>
                            </div>
                        </div>

                        <div className={s.reminderRow}>
                            <label className={s.toggleLabel}>
                                <input
                                    type="checkbox"
                                    checked={reminderEnabled}
                                    onChange={(e) =>
                                        setReminderEnabled(e.target.checked)
                                    }
                                />
                                <span>Bật nhắc nhở giữ chuỗi hằng ngày</span>
                            </label>

                            <label className={s.minInputGroup}>
                                <span>Giờ gửi (UTC+7):</span>
                                <input
                                    type="number"
                                    min={0}
                                    max={23}
                                    value={reminderHourVn}
                                    disabled={!reminderEnabled}
                                    onChange={(e) =>
                                        setReminderHourVn(
                                            Math.min(
                                                23,
                                                Math.max(
                                                    0,
                                                    Number(e.target.value) || 0
                                                )
                                            )
                                        )
                                    }
                                    className={s.numInput}
                                />
                                <span>giờ</span>
                            </label>
                        </div>

                        <div className={s.actionsRow}>
                            <ButtonPrimary
                                disabled={saveConfigMutation.isPending}
                                onClick={() => saveConfigMutation.mutate()}
                            >
                                {saveConfigMutation.isPending
                                    ? 'Đang lưu...'
                                    : 'Lưu cấu hình chuỗi'}
                            </ButtonPrimary>
                            <ButtonGhost
                                disabled={triggerReminderMutation.isPending}
                                onClick={() => triggerReminderMutation.mutate()}
                            >
                                {triggerReminderMutation.isPending
                                    ? 'Đang gửi...'
                                    : 'Gửi nhắc nhở ngay'}
                            </ButtonGhost>
                        </div>
                    </Card>
                </div>
            )}

            {/* TAB 2: TIERS, BADGES & AVATAR FRAMES */}
            {activeTab === 'tiers' && (
                <div className={s.tabBody}>
                    <div className={s.tiersTopBar}>
                        <p className={s.cardDesc}>
                            Tùy chỉnh các mốc ngày liên tiếp, huy hiệu và khung
                            avatar hiển thị cho học viên toàn trung tâm.
                        </p>
                        <ButtonPrimary size="sm" onClick={openCreateTier}>
                            + Thêm cấp độ mới
                        </ButtonPrimary>
                    </div>

                    {tiersLoading ? (
                        <AdminLoadingSkeleton variant="cards" rows={4} />
                    ) : (
                        <div className={s.tiersGrid}>
                            {tiers.map((tier) => (
                                <Card
                                    key={tier.id}
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.tierCard}
                                >
                                    <div className={s.tierCardTop}>
                                        <UserAvatar
                                            userId={tier.id}
                                            name={tier.name}
                                            size={52}
                                            streakFrame={toAvatarFrameProp(
                                                tier
                                            )}
                                        />
                                        <div className={s.tierMeta}>
                                            <div className={s.tierTitleLine}>
                                                <strong>{tier.name}</strong>
                                                <StatusBadge
                                                    variant={
                                                        tier.is_active
                                                            ? 'success'
                                                            : 'neutral'
                                                    }
                                                    label={
                                                        tier.is_active
                                                            ? 'Đang bật'
                                                            : 'Ẩn'
                                                    }
                                                />
                                            </div>
                                            <div className={s.tierSubLine}>
                                                <TierBadgeIcon
                                                    iconKey={
                                                        tier.badge_icon_key
                                                    }
                                                    color={tier.badge_color}
                                                    imageUrl={
                                                        tier.badge_image_url
                                                    }
                                                    size={15}
                                                />
                                                <span>{tier.badge_label}</span>
                                                <span>·</span>
                                                <strong>
                                                    {tier.min_days} ngày
                                                </strong>
                                            </div>
                                            {tier.description && (
                                                <p className={s.tierDesc}>
                                                    {tier.description}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className={s.tierActions}>
                                        <ButtonGhost
                                            size="sm"
                                            onClick={() => openEditTier(tier)}
                                        >
                                            Chỉnh sửa
                                        </ButtonGhost>
                                        <ButtonGhost
                                            size="sm"
                                            onClick={() =>
                                                void handleDeleteTier(tier)
                                            }
                                        >
                                            Xóa
                                        </ButtonGhost>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: CENTER OVERVIEW */}
            {activeTab === 'overview' && (
                <div className={s.tabBody}>
                    {overviewLoading || !overviewData ? (
                        <AdminLoadingSkeleton variant="cards" rows={4} />
                    ) : (
                        <>
                            <div className={s.kpiGrid}>
                                <Card
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.kpiCard}
                                >
                                    <span className={s.kpiLabel}>
                                        Học viên đang giữ chuỗi
                                    </span>
                                    <strong className={s.kpiValue}>
                                        {overviewData.keeping_streak_count}/
                                        {overviewData.total_learners}
                                    </strong>
                                    <span className={s.kpiSub}>
                                        Chuỗi TB: {overviewData.avg_streak} ngày
                                    </span>
                                </Card>
                                <Card
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.kpiCard}
                                >
                                    <span className={s.kpiLabel}>
                                        Hoạt động hôm nay
                                    </span>
                                    <strong className={s.kpiValue}>
                                        {overviewData.active_today_rate}%
                                    </strong>
                                    <span className={s.kpiSub}>
                                        {overviewData.active_today_count} học
                                        viên đã đạt
                                    </span>
                                </Card>
                                <Card
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.kpiCard}
                                >
                                    <span className={s.kpiLabel}>
                                        Chuỗi cao nhất trung tâm
                                    </span>
                                    <strong className={s.kpiValue}>
                                        {overviewData.max_streak} ngày
                                    </strong>
                                    <span className={s.kpiSub}>
                                        Đang duy trì liên tục
                                    </span>
                                </Card>
                                <Card
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.kpiCard}
                                >
                                    <span className={s.kpiLabel}>
                                        Sắp đứt chuỗi hôm nay
                                    </span>
                                    <strong className={s.kpiValueDanger}>
                                        {overviewData.at_risk_count}
                                    </strong>
                                    <span className={s.kpiSub}>
                                        Có chuỗi &gt; 0 nhưng chưa học hôm nay
                                    </span>
                                </Card>
                            </div>

                            <div className={s.overviewChartsGrid}>
                                <Card
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.card}
                                >
                                    <h3 className={s.cardTitle}>
                                        Phân bố học viên theo Cấp độ chuỗi
                                    </h3>
                                    <div className={s.chartBox}>
                                        <ResponsiveContainer
                                            width="100%"
                                            height={240}
                                        >
                                            <BarChart
                                                data={
                                                    overviewData.tier_distribution
                                                }
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    stroke="rgba(148,163,184,0.22)"
                                                />
                                                <XAxis
                                                    dataKey="tier_name"
                                                    tick={{ fontSize: 11 }}
                                                />
                                                <YAxis
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11 }}
                                                />
                                                <Tooltip />
                                                <Bar
                                                    dataKey="student_count"
                                                    name="Số học viên"
                                                    fill="#175676"
                                                    radius={[6, 6, 0, 0]}
                                                />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </Card>

                                <Card
                                    variant="glass"
                                    mode={cardMode}
                                    className={s.card}
                                >
                                    <h3 className={s.cardTitle}>
                                        Hoạt động phổ biến (30 ngày)
                                    </h3>
                                    <div className={s.chartBox}>
                                        <ResponsiveContainer
                                            width="100%"
                                            height={240}
                                        >
                                            <BarChart
                                                data={
                                                    overviewData.activity_breakdown
                                                }
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    stroke="rgba(148,163,184,0.22)"
                                                />
                                                <XAxis
                                                    dataKey="label"
                                                    tick={{ fontSize: 10 }}
                                                />
                                                <YAxis
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11 }}
                                                />
                                                <Tooltip />
                                                <Bar
                                                    dataKey="total_count"
                                                    name="Tổng lượt"
                                                    fill="#d62839"
                                                    radius={[6, 6, 0, 0]}
                                                />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </Card>
                            </div>

                            <Card
                                variant="glass"
                                mode={cardMode}
                                className={s.card}
                            >
                                <h3 className={s.cardTitle}>
                                    Bảng xếp hạng lớp học năng động
                                </h3>
                                <div className={s.tableScroll}>
                                    <table className={s.table}>
                                        <thead>
                                            <tr>
                                                <th>Lớp học</th>
                                                <th>Sĩ số</th>
                                                <th>Đã học hôm nay</th>
                                                <th>Tỷ lệ đạt</th>
                                                <th>Chuỗi TB</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {overviewData.top_classes.map(
                                                (cls) => (
                                                    <tr key={cls.class_id}>
                                                        <td>
                                                            <strong>
                                                                {cls.class_name}
                                                            </strong>
                                                        </td>
                                                        <td>
                                                            {cls.total_students}
                                                        </td>
                                                        <td>
                                                            {
                                                                cls.active_today_count
                                                            }
                                                        </td>
                                                        <td>
                                                            {
                                                                cls.active_today_rate
                                                            }
                                                            %
                                                        </td>
                                                        <td>
                                                            {cls.avg_streak}{' '}
                                                            ngày
                                                        </td>
                                                    </tr>
                                                )
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        </>
                    )}
                </div>
            )}

            {/* TIER MODAL */}
            <Modal
                isOpen={tierModalOpen}
                onClose={() => setTierModalOpen(false)}
                title={
                    editingTier
                        ? `Chỉnh sửa cấp độ: ${editingTier.name}`
                        : 'Thêm cấp độ chuỗi mới'
                }
            >
                <div className={s.modalForm}>
                    <div className={s.previewBox}>
                        <UserAvatar
                            userId={user?.id || 'preview'}
                            src={user?.avatarUrl}
                            name={tierForm.name || 'Học viên'}
                            size={60}
                            streakFrame={previewFrame}
                        />
                        <div>
                            <div className={s.previewTitle}>
                                <TierBadgeIcon
                                    iconKey={tierForm.badge_icon_key}
                                    color={tierForm.badge_color}
                                    imageUrl={tierForm.badge_image_url}
                                    size={18}
                                />
                                <strong>{tierForm.name || 'Tên cấp độ'}</strong>
                            </div>
                            <span className={s.mutedText}>
                                {tierForm.badge_label || 'Nhãn huy hiệu'} · Mốc{' '}
                                {tierForm.min_days} ngày
                            </span>
                        </div>
                    </div>

                    <div className={s.formGrid}>
                        <label className={s.field}>
                            <span>Tên cấp độ *</span>
                            <input
                                type="text"
                                value={tierForm.name}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        name: e.target.value,
                                    }))
                                }
                                placeholder="VD: Chiến Binh Bền Bỉ"
                            />
                        </label>
                        <label className={s.field}>
                            <span>Số ngày tối thiểu *</span>
                            <input
                                type="number"
                                min={1}
                                max={3650}
                                value={tierForm.min_days}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        min_days: Math.max(
                                            1,
                                            Number(e.target.value) || 1
                                        ),
                                    }))
                                }
                            />
                        </label>
                        <label className={s.field}>
                            <span>Nhãn huy hiệu *</span>
                            <input
                                type="text"
                                value={tierForm.badge_label}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        badge_label: e.target.value,
                                    }))
                                }
                                placeholder="VD: Ngọn Lửa Bất Diệt"
                            />
                        </label>
                        <label className={s.field}>
                            <span>Icon huy hiệu</span>
                            <select
                                value={tierForm.badge_icon_key}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        badge_icon_key: e.target.value,
                                    }))
                                }
                            >
                                {ICON_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className={s.field}>
                            <span>Màu huy hiệu</span>
                            <input
                                type="color"
                                value={tierForm.badge_color}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        badge_color: e.target.value,
                                    }))
                                }
                            />
                        </label>
                        <label className={s.field}>
                            <span>URL ảnh huy hiệu (tùy chọn)</span>
                            <input
                                type="url"
                                value={tierForm.badge_image_url || ''}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        badge_image_url: e.target.value,
                                    }))
                                }
                                placeholder="https://..."
                            />
                        </label>
                        <label className={s.field}>
                            <span>Kiểu khung Avatar</span>
                            <select
                                value={tierForm.avatar_frame_style}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        avatar_frame_style: e.target.value,
                                    }))
                                }
                            >
                                {FRAME_STYLE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className={s.field}>
                            <span>Màu khung Avatar</span>
                            <input
                                type="color"
                                value={tierForm.avatar_frame_color}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        avatar_frame_color: e.target.value,
                                    }))
                                }
                            />
                        </label>
                    </div>

                    {tierForm.avatar_frame_style === 'custom' && (
                        <label className={s.field}>
                            <span>URL ảnh khung Avatar PNG trong suốt</span>
                            <input
                                type="url"
                                value={tierForm.avatar_frame_image_url || ''}
                                onChange={(e) =>
                                    setTierForm((p) => ({
                                        ...p,
                                        avatar_frame_image_url: e.target.value,
                                    }))
                                }
                                placeholder="https://..."
                            />
                        </label>
                    )}

                    <label className={s.field}>
                        <span>Mô tả</span>
                        <textarea
                            rows={2}
                            value={tierForm.description || ''}
                            onChange={(e) =>
                                setTierForm((p) => ({
                                    ...p,
                                    description: e.target.value,
                                }))
                            }
                            placeholder="Mô tả ngắn về cột mốc này..."
                        />
                    </label>

                    <label className={s.toggleLabel}>
                        <input
                            type="checkbox"
                            checked={tierForm.is_active}
                            onChange={(e) =>
                                setTierForm((p) => ({
                                    ...p,
                                    is_active: e.target.checked,
                                }))
                            }
                        />
                        <span>Kích hoạt cấp độ này</span>
                    </label>

                    <div className={s.modalActions}>
                        <ButtonGhost onClick={() => setTierModalOpen(false)}>
                            Hủy
                        </ButtonGhost>
                        <ButtonPrimary
                            disabled={
                                saveTierMutation.isPending ||
                                !tierForm.name.trim() ||
                                !tierForm.badge_label.trim()
                            }
                            onClick={() => saveTierMutation.mutate()}
                        >
                            {saveTierMutation.isPending
                                ? 'Đang lưu...'
                                : 'Lưu cấp độ'}
                        </ButtonPrimary>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
