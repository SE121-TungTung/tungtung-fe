import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAttendanceConfig, updateAttendanceConfig } from '@/lib/attendance'
import type { AttendanceConfig } from '@/lib/attendance'
import {
    getCenterWelcomeConfig,
    updateCenterWelcomeConfig,
    getSystemPayrollDefaults,
    updateSystemPayrollDefaults,
    type CenterWelcomeConfig,
    type SystemPayrollDefaults,
    type PayrollTierDefaults,
} from '@/lib/systemConfig'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import {
    broadcastNotification,
    type BroadcastTargetRole,
} from '@/lib/notifications'
import PageSkeleton from '@/components/core/PageSkeleton'
import s from './SystemConfigPage.module.css'

export default function SystemConfigPage() {
    const navigate = useNavigate()
    const location = useLocation()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const { alert: showAlert } = useDialog()
    const queryClient = useQueryClient()

    // States for system broadcast
    const [targetType, setTargetType] = useState<'all' | 'role'>('all')
    const [targetRole, setTargetRole] = useState<BroadcastTargetRole>('student')
    const [broadcastTitle, setBroadcastTitle] = useState('')
    const [broadcastContent, setBroadcastContent] = useState('')
    const [broadcastPriority, setBroadcastPriority] = useState<
        'low' | 'normal' | 'high' | 'urgent'
    >('normal')
    const [isSendingBroadcast, setIsSendingBroadcast] = useState(false)

    const handleSendBroadcast = async () => {
        if (!broadcastTitle.trim()) {
            showAlert('Vui lòng nhập tiêu đề thông báo.', 'Lỗi')
            return
        }
        if (!broadcastContent.trim()) {
            showAlert('Vui lòng nhập nội dung thông báo.', 'Lỗi')
            return
        }

        setIsSendingBroadcast(true)
        try {
            await broadcastNotification({
                target_type: targetType,
                target_role: targetType === 'role' ? targetRole : undefined,
                title: broadcastTitle,
                content: broadcastContent,
                priority: broadcastPriority,
            })
            showAlert('Gửi thông báo hệ thống thành công!', 'Thành công')
            setBroadcastTitle('')
            setBroadcastContent('')
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể gửi thông báo hệ thống. Vui lòng thử lại!'
            showAlert(
                msg || 'Không thể gửi thông báo hệ thống. Vui lòng thử lại!',
                'Thất bại'
            )
        } finally {
            setIsSendingBroadcast(false)
        }
    }

    // Fetch config
    const {
        data: configData,
        isLoading,
        isError,
    } = useQuery({
        queryKey: ['attendanceConfig'],
        queryFn: getAttendanceConfig,
    })

    // Local form states
    const [minRatePercent, setMinRatePercent] = useState<number>(80)
    const [gracePeriodMin, setGracePeriodMin] = useState<number>(15)
    const [earlyCheckinMin, setEarlyCheckinMin] = useState<number>(30)
    const [alertAbsenceCount, setAlertAbsenceCount] = useState<number>(3)

    // Sync state when data is loaded
    useEffect(() => {
        if (configData) {
            setMinRatePercent(configData.min_rate_percent)
            setGracePeriodMin(configData.grace_period_min)
            setEarlyCheckinMin(configData.early_checkin_min)
            setAlertAbsenceCount(configData.alert_absence_count)
        }
    }, [configData])

    // Update Mutation
    const updateMutation = useMutation({
        mutationFn: (updatedData: AttendanceConfig) =>
            updateAttendanceConfig(updatedData),
        onSuccess: () => {
            showAlert(
                'Cấu hình tham số hệ thống đã được cập nhật thành công.',
                'Thành công'
            )
            queryClient.invalidateQueries({ queryKey: ['attendanceConfig'] })
        },
        onError: (error: unknown) => {
            console.error('Update config failed:', error)
            const msg =
                error instanceof Error
                    ? error.message
                    : 'Có lỗi xảy ra khi cập nhật cấu hình.'
            showAlert(msg || 'Có lỗi xảy ra khi cập nhật cấu hình.', 'Lỗi')
        },
    })

    // Center Welcome Message Config
    const { data: welcomeConfigData, isLoading: isWelcomeLoading } =
        useQuery<CenterWelcomeConfig>({
            queryKey: ['centerWelcomeConfig'],
            queryFn: getCenterWelcomeConfig,
        })

    // System Payroll Defaults Config
    const { data: payrollDefaultsData, isLoading: isPayrollDefaultsLoading } =
        useQuery<SystemPayrollDefaults>({
            queryKey: ['systemPayrollDefaults'],
            queryFn: getSystemPayrollDefaults,
        })

    const [payrollDraft, setPayrollDraft] = useState<SystemPayrollDefaults>({
        full_time: {
            base_salary: 12000000,
            lesson_rate: 250000,
            max_kpi_bonus: 5000000,
            fixed_allowance: 1000000,
        },
        part_time: {
            base_salary: 0,
            lesson_rate: 200000,
            max_kpi_bonus: 2500000,
            fixed_allowance: 0,
        },
        native: {
            base_salary: 20000000,
            lesson_rate: 450000,
            max_kpi_bonus: 5000000,
            fixed_allowance: 2000000,
        },
        native_multiplier: 1.0,
    })

    useEffect(() => {
        if (payrollDefaultsData) {
            setPayrollDraft(payrollDefaultsData)
        }
    }, [payrollDefaultsData])

    useEffect(() => {
        if (!isLoading && location.hash === '#payroll-defaults') {
            const el = document.getElementById('payroll-defaults')
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
        }
    }, [isLoading, location.hash])

    const updatePayrollDefaultsMutation = useMutation({
        mutationFn: (payload: SystemPayrollDefaults) =>
            updateSystemPayrollDefaults(payload),
        onSuccess: () => {
            showAlert(
                'Đã cập nhật khung lương mặc định thành công. Nhân sự chưa ghi đè riêng sẽ tự động áp dụng mức mới.',
                'Thành công'
            )
            queryClient.invalidateQueries({
                queryKey: ['systemPayrollDefaults'],
            })
            queryClient.invalidateQueries({
                queryKey: ['teacher-payroll-config'],
            })
            queryClient.invalidateQueries({ queryKey: ['payroll-precheck'] })
        },
        onError: (error: unknown) => {
            const msg =
                error instanceof Error
                    ? error.message
                    : 'Không thể cập nhật khung lương mặc định.'
            showAlert(msg, 'Lỗi')
        },
    })

    const updateTierField = (
        tier: 'full_time' | 'part_time' | 'native',
        field: keyof PayrollTierDefaults,
        value: string
    ) => {
        const numeric = Math.max(0, Number(value) || 0)
        setPayrollDraft((prev) => ({
            ...prev,
            [tier]: {
                ...prev[tier],
                [field]: numeric,
            },
        }))
    }

    const handleSavePayrollDefaults = () => {
        if (
            !Number.isFinite(payrollDraft.native_multiplier) ||
            payrollDraft.native_multiplier <= 0
        ) {
            showAlert(
                'Hệ số lương giáo viên bản ngữ phải lớn hơn 0.',
                'Lỗi nhập liệu'
            )
            return
        }
        updatePayrollDefaultsMutation.mutate(payrollDraft)
    }

    const handleResetPayrollDefaults = () => {
        if (payrollDefaultsData) {
            setPayrollDraft(payrollDefaultsData)
        }
    }

    const [welcomeEnabled, setWelcomeEnabled] = useState(false)
    const [welcomeMessage, setWelcomeMessage] = useState('')

    useEffect(() => {
        if (welcomeConfigData) {
            setWelcomeEnabled(Boolean(welcomeConfigData.enabled))
            setWelcomeMessage(welcomeConfigData.message || '')
        }
    }, [welcomeConfigData])

    const updateWelcomeMutation = useMutation({
        mutationFn: (payload: CenterWelcomeConfig) =>
            updateCenterWelcomeConfig(payload),
        onSuccess: () => {
            showAlert(
                'Đã cập nhật tin nhắn chào mừng tự động thành công.',
                'Thành công'
            )
            queryClient.invalidateQueries({ queryKey: ['centerWelcomeConfig'] })
        },
        onError: (error: unknown) => {
            console.error('Update center welcome config failed:', error)
            const msg =
                error instanceof Error
                    ? error.message
                    : 'Không thể cập nhật tin nhắn chào mừng tự động.'
            showAlert(
                msg || 'Không thể cập nhật tin nhắn chào mừng tự động.',
                'Lỗi'
            )
        },
    })

    const handleSaveWelcome = () => {
        const trimmedMessage = welcomeMessage.trim()
        if (welcomeEnabled && !trimmedMessage) {
            showAlert(
                'Vui lòng nhập nội dung tin nhắn chào mừng khi kích hoạt tính năng này.',
                'Lỗi nhập liệu'
            )
            return
        }
        if (welcomeMessage.length > 2000) {
            showAlert(
                'Nội dung tin nhắn chào mừng không được vượt quá 2000 ký tự.',
                'Lỗi nhập liệu'
            )
            return
        }

        updateWelcomeMutation.mutate({
            enabled: welcomeEnabled,
            message: trimmedMessage,
        })
    }

    const handleResetWelcome = () => {
        if (welcomeConfigData) {
            setWelcomeEnabled(Boolean(welcomeConfigData.enabled))
            setWelcomeMessage(welcomeConfigData.message || '')
        }
    }

    const handleSave = () => {
        // Validate inputs
        if (minRatePercent < 0 || minRatePercent > 100) {
            showAlert(
                'Tỷ lệ chuyên cần tối thiểu phải nằm trong khoảng từ 0% đến 100%',
                'Lỗi nhập liệu'
            )
            return
        }
        if (gracePeriodMin < 0) {
            showAlert(
                'Thời gian đi muộn cho phép không được là số âm',
                'Lỗi nhập liệu'
            )
            return
        }
        if (earlyCheckinMin < 0) {
            showAlert(
                'Thời gian điểm danh sớm tối đa không được là số âm',
                'Lỗi nhập liệu'
            )
            return
        }
        if (alertAbsenceCount < 0) {
            showAlert(
                'Ngưỡng số buổi vắng mặt cảnh báo không được là số âm',
                'Lỗi nhập liệu'
            )
            return
        }

        const payload: AttendanceConfig = {
            min_rate_percent: minRatePercent,
            grace_period_min: gracePeriodMin,
            early_checkin_min: earlyCheckinMin,
            alert_absence_count: alertAbsenceCount,
        }

        updateMutation.mutate(payload)
    }

    const handleReset = () => {
        if (configData) {
            setMinRatePercent(configData.min_rate_percent)
            setGracePeriodMin(configData.grace_period_min)
            setEarlyCheckinMin(configData.early_checkin_min)
            setAlertAbsenceCount(configData.alert_absence_count)
        }
    }

    if (isLoading) {
        return <PageSkeleton />
    }

    if (isError) {
        return (
            <div className={s.pageWrapperWithoutHeader}>
                <main className={s.mainContent}>
                    <div
                        style={{
                            padding: '40px',
                            textAlign: 'center',
                            color: '#ef4444',
                        }}
                    >
                        Có lỗi xảy ra khi lấy cấu hình hệ thống. Vui lòng tải
                        lại trang hoặc kiểm tra kết nối.
                    </div>
                </main>
            </div>
        )
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <AdminPageHeader
                    title="Cấu hình hệ thống"
                    subtitle="Thiết lập các quy định chung về điểm danh, chuyên cần và thông báo áp dụng cho toàn trung tâm."
                    actions={
                        <ButtonGhost
                            size="sm"
                            onClick={() => navigate('/admin/system/streak')}
                        >
                            Cấu hình Chuỗi học tập &amp; Huy hiệu ›
                        </ButtonGhost>
                    }
                />

                <Card variant="glass" mode={cardMode} className={s.configCard}>
                    <div className={s.cardHeader}>
                        <h2 className={s.cardTitle}>
                            Tham số điểm danh & học tập
                        </h2>
                        <p className={s.cardDescription}>
                            Thiết lập các quy định chung về thời gian, chuyên
                            cần và cảnh báo áp dụng cho toàn bộ trung tâm.
                        </p>
                    </div>

                    <div className={s.rulesGrid}>
                        {/* 1. Tỷ lệ chuyên cần tối thiểu */}
                        <div className={s.formGroup}>
                            <div className={s.labelWrapper}>
                                <span className={s.fieldLabel}>
                                    Tỷ lệ chuyên cần tối thiểu để nhận chứng chỉ
                                </span>
                                <div className={s.inputWrapper}>
                                    <input
                                        type="number"
                                        className={s.textInput}
                                        value={minRatePercent}
                                        onChange={(e) =>
                                            setMinRatePercent(
                                                Number(e.target.value)
                                            )
                                        }
                                        min={0}
                                        max={100}
                                    />
                                    <span className={s.inputUnit}>%</span>
                                </div>
                            </div>
                            <p className={s.fieldDescription}>
                                Tỷ lệ buổi học tối thiểu mà học viên phải tham
                                gia đầy đủ để được hệ thống cấp chứng chỉ ảo
                                hoàn thành khóa học.
                            </p>
                        </div>

                        {/* 2. Thời gian đi muộn cho phép */}
                        <div className={s.formGroup}>
                            <div className={s.labelWrapper}>
                                <span className={s.fieldLabel}>
                                    Thời gian đi muộn cho phép (Grace Period)
                                </span>
                                <div className={s.inputWrapper}>
                                    <input
                                        type="number"
                                        className={s.textInput}
                                        value={gracePeriodMin}
                                        onChange={(e) =>
                                            setGracePeriodMin(
                                                Number(e.target.value)
                                            )
                                        }
                                        min={0}
                                    />
                                    <span className={s.inputUnit}>phút</span>
                                </div>
                            </div>
                            <p className={s.fieldDescription}>
                                Số phút cho phép học viên đến muộn sau khi lớp
                                học bắt đầu mà vẫn được tính là "Đúng giờ". Vượt
                                quá thời gian này sẽ tự động chuyển trạng thái
                                thành "Đi muộn".
                            </p>
                        </div>

                        {/* 3. Thời gian điểm danh sớm */}
                        <div className={s.formGroup}>
                            <div className={s.labelWrapper}>
                                <span className={s.fieldLabel}>
                                    Thời gian điểm danh sớm tối đa
                                </span>
                                <div className={s.inputWrapper}>
                                    <input
                                        type="number"
                                        className={s.textInput}
                                        value={earlyCheckinMin}
                                        onChange={(e) =>
                                            setEarlyCheckinMin(
                                                Number(e.target.value)
                                            )
                                        }
                                        min={0}
                                    />
                                    <span className={s.inputUnit}>phút</span>
                                </div>
                            </div>
                            <p className={s.fieldDescription}>
                                Khoảng thời gian tối đa trước giờ bắt đầu buổi
                                học mà cổng tự điểm danh/mã QR điểm danh mở để
                                học viên bắt đầu quét mã/tự điểm danh.
                            </p>
                        </div>

                        {/* 4. Ngưỡng số buổi vắng cảnh báo */}
                        <div className={s.formGroup}>
                            <div className={s.labelWrapper}>
                                <span className={s.fieldLabel}>
                                    Ngưỡng số buổi vắng để cảnh báo (At-Risk)
                                </span>
                                <div className={s.inputWrapper}>
                                    <input
                                        type="number"
                                        className={s.textInput}
                                        value={alertAbsenceCount}
                                        onChange={(e) =>
                                            setAlertAbsenceCount(
                                                Number(e.target.value)
                                            )
                                        }
                                        min={0}
                                    />
                                    <span className={s.inputUnit}>buổi</span>
                                </div>
                            </div>
                            <p className={s.fieldDescription}>
                                Số buổi vắng tối đa cho phép. Khi một học viên
                                vắng vượt quá ngưỡng này, hệ thống sẽ đưa ra
                                cảnh báo "Học viên có nguy cơ" trong danh sách
                                quản lý.
                            </p>
                        </div>
                    </div>

                    <div className={s.actions}>
                        <ButtonGhost
                            mode={cardMode}
                            onClick={handleReset}
                            disabled={updateMutation.isPending}
                        >
                            Khôi phục ban đầu
                        </ButtonGhost>
                        <ButtonPrimary
                            onClick={handleSave}
                            disabled={updateMutation.isPending}
                        >
                            {updateMutation.isPending ? (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                    }}
                                >
                                    <span className={s.loadingSpinner} />
                                    Đang lưu...
                                </div>
                            ) : (
                                'Lưu thay đổi'
                            )}
                        </ButtonPrimary>
                    </div>
                </Card>

                <Card
                    id="payroll-defaults"
                    variant="glass"
                    mode={cardMode}
                    className={s.configCard}
                >
                    <div className={s.cardHeader}>
                        <h2 className={s.cardTitle}>
                            Khung lương &amp; phụ cấp mặc định (Giảng viên &amp;
                            Trợ giảng)
                        </h2>
                        <p className={s.cardDescription}>
                            Tự động áp dụng theo loại hợp đồng trên hồ sơ người
                            dùng. Chỉ cần chỉnh sửa riêng ở từng giáo viên/TA
                            khi có mức đãi ngộ đặc thù (ghi đè).
                        </p>
                    </div>

                    <div className={s.tierGrid}>
                        {(
                            [
                                {
                                    key: 'full_time' as const,
                                    title: 'Toàn thời gian (Cơ hữu)',
                                    subtitle:
                                        'Áp dụng cho Giáo viên Việt Nam · full_time',
                                },
                                {
                                    key: 'part_time' as const,
                                    title: 'Bán thời gian / Trợ giảng',
                                    subtitle:
                                        'Áp dụng cho part_time và vai trò TA mặc định',
                                },
                                {
                                    key: 'native' as const,
                                    title: 'Giáo viên Bản ngữ',
                                    subtitle:
                                        'Áp dụng cho Giáo viên · teacher_type = native',
                                },
                            ] as const
                        ).map((tier) => (
                            <div key={tier.key} className={s.tierCard}>
                                <div>
                                    <h3 className={s.tierTitle}>
                                        {tier.title}
                                    </h3>
                                    <p className={s.tierSubtitle}>
                                        {tier.subtitle}
                                    </p>
                                </div>
                                <div className={s.tierField}>
                                    <label className={s.tierFieldLabel}>
                                        Lương cơ bản / tháng (VNĐ)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        step={100000}
                                        className={s.textInput}
                                        disabled={isPayrollDefaultsLoading}
                                        value={
                                            payrollDraft[tier.key].base_salary
                                        }
                                        onChange={(e) =>
                                            updateTierField(
                                                tier.key,
                                                'base_salary',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>
                                <div className={s.tierField}>
                                    <label className={s.tierFieldLabel}>
                                        Đơn giá giờ / buổi dạy (VNĐ)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        step={10000}
                                        className={s.textInput}
                                        disabled={isPayrollDefaultsLoading}
                                        value={
                                            payrollDraft[tier.key].lesson_rate
                                        }
                                        onChange={(e) =>
                                            updateTierField(
                                                tier.key,
                                                'lesson_rate',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>
                                <div className={s.tierField}>
                                    <label className={s.tierFieldLabel}>
                                        Thưởng KPI tối đa (VNĐ)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        step={100000}
                                        className={s.textInput}
                                        disabled={isPayrollDefaultsLoading}
                                        value={
                                            payrollDraft[tier.key].max_kpi_bonus
                                        }
                                        onChange={(e) =>
                                            updateTierField(
                                                tier.key,
                                                'max_kpi_bonus',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>
                                <div className={s.tierField}>
                                    <label className={s.tierFieldLabel}>
                                        Phụ cấp cố định / tháng (VNĐ)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        step={50000}
                                        className={s.textInput}
                                        disabled={isPayrollDefaultsLoading}
                                        value={
                                            payrollDraft[tier.key]
                                                .fixed_allowance
                                        }
                                        onChange={(e) =>
                                            updateTierField(
                                                tier.key,
                                                'fixed_allowance',
                                                e.target.value
                                            )
                                        }
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className={s.multiplierRow}>
                        <div>
                            <div className={s.fieldLabel}>
                                Hệ số nhân lương Giáo viên Bản ngữ
                            </div>
                            <p className={s.fieldDescription}>
                                Nhân trực tiếp vào lương cơ bản hoặc đơn giá giờ
                                dạy của bậc Bản ngữ khi chạy bảng lương.
                            </p>
                        </div>
                        <div className={s.inputWrapper}>
                            <input
                                type="number"
                                min={0.1}
                                step={0.1}
                                className={s.textInput}
                                disabled={isPayrollDefaultsLoading}
                                value={payrollDraft.native_multiplier}
                                onChange={(e) =>
                                    setPayrollDraft((prev) => ({
                                        ...prev,
                                        native_multiplier:
                                            Number(e.target.value) || 0,
                                    }))
                                }
                            />
                            <span className={s.inputUnit}>×</span>
                        </div>
                    </div>

                    <div className={s.actions}>
                        <ButtonGhost
                            mode={cardMode}
                            onClick={handleResetPayrollDefaults}
                            disabled={
                                isPayrollDefaultsLoading ||
                                updatePayrollDefaultsMutation.isPending ||
                                !payrollDefaultsData
                            }
                        >
                            Khôi phục ban đầu
                        </ButtonGhost>
                        <ButtonPrimary
                            onClick={handleSavePayrollDefaults}
                            disabled={
                                isPayrollDefaultsLoading ||
                                updatePayrollDefaultsMutation.isPending
                            }
                        >
                            {updatePayrollDefaultsMutation.isPending
                                ? 'Đang lưu...'
                                : 'Lưu khung lương mặc định'}
                        </ButtonPrimary>
                    </div>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.configCard}>
                    <div className={s.cardHeader}>
                        <h2 className={s.cardTitle}>
                            Gửi thông báo hệ thống (Broadcast)
                        </h2>
                        <p className={s.cardDescription}>
                            Gửi thông báo tức thì đến toàn bộ người dùng hoặc
                            các nhóm vai trò cụ thể trong toàn bộ hệ thống.
                        </p>
                    </div>

                    <div className={s.formGroup}>
                        <label className={s.fieldLabel}>
                            Đối tượng nhận thông báo
                        </label>
                        <SegmentedControl
                            variant="glass"
                            size="sm"
                            mode={cardMode}
                            value={targetType}
                            onChange={(val) =>
                                setTargetType(val as 'all' | 'role')
                            }
                            items={[
                                { label: 'Toàn bộ người dùng', value: 'all' },
                                { label: 'Theo vai trò', value: 'role' },
                            ]}
                        />
                    </div>

                    {targetType === 'role' && (
                        <div className={s.formGroup}>
                            <label className={s.fieldLabel}>
                                Chọn vai trò nhận
                            </label>
                            <select
                                className={s.selectInput}
                                value={targetRole}
                                onChange={(e) =>
                                    setTargetRole(
                                        e.target.value as BroadcastTargetRole
                                    )
                                }
                            >
                                <option value="student">
                                    Học viên (Student)
                                </option>
                                <option value="teacher">
                                    Giảng viên (Teacher)
                                </option>
                                <option value="ta">Trợ giảng (TA)</option>
                                <option value="office_admin">
                                    Nhân viên văn phòng (Office Admin)
                                </option>
                                <option value="center_admin">
                                    Quản trị trung tâm (Center Admin)
                                </option>
                                <option value="system_admin">
                                    Quản trị hệ thống (System Admin)
                                </option>
                            </select>
                        </div>
                    )}

                    <div className={s.formGroup}>
                        <label className={s.fieldLabel}>
                            Tiêu đề thông báo
                        </label>
                        <input
                            type="text"
                            className={s.textInput}
                            value={broadcastTitle}
                            onChange={(e) => setBroadcastTitle(e.target.value)}
                            placeholder="Ví dụ: Bảo trì hệ thống định kỳ..."
                            style={{ width: '100%', marginTop: '4px' }}
                            required
                        />
                    </div>

                    <div className={s.formGroup}>
                        <label className={s.fieldLabel}>
                            Nội dung thông báo
                        </label>
                        <textarea
                            className={s.textareaInput}
                            value={broadcastContent}
                            onChange={(e) =>
                                setBroadcastContent(e.target.value)
                            }
                            placeholder="Nhập nội dung thông báo chi tiết..."
                            rows={4}
                            required
                        />
                    </div>

                    <div className={s.formGroup}>
                        <label className={s.fieldLabel}>Độ ưu tiên</label>
                        <select
                            className={s.selectInput}
                            value={broadcastPriority}
                            onChange={(e) =>
                                setBroadcastPriority(
                                    e.target.value as
                                        'low' | 'normal' | 'high' | 'urgent'
                                )
                            }
                        >
                            <option value="low">Thấp</option>
                            <option value="normal">Bình thường</option>
                            <option value="high">Cao</option>
                            <option value="urgent">Khẩn cấp</option>
                        </select>
                    </div>

                    <div className={s.actions}>
                        <ButtonPrimary
                            tone="danger"
                            onClick={handleSendBroadcast}
                            disabled={isSendingBroadcast}
                        >
                            {isSendingBroadcast
                                ? 'Đang gửi...'
                                : 'Gửi thông báo hệ thống'}
                        </ButtonPrimary>
                    </div>
                </Card>

                <Card variant="glass" mode={cardMode} className={s.configCard}>
                    <div className={s.cardHeader}>
                        <h2 className={s.cardTitle}>
                            Tin nhắn chào mừng tự động (Fanpage Trung tâm)
                        </h2>
                        <p className={s.cardDescription}>
                            Cấu hình lời chào tự động gửi tới học viên hoặc
                            khách khi họ mở hộp thư hỗ trợ Trung tâm lần đầu.
                        </p>
                    </div>

                    <div className={s.formGroup}>
                        <label className={s.toggleRow}>
                            <input
                                type="checkbox"
                                className={s.toggleCheckbox}
                                checked={welcomeEnabled}
                                onChange={(e) =>
                                    setWelcomeEnabled(e.target.checked)
                                }
                                disabled={
                                    isWelcomeLoading ||
                                    updateWelcomeMutation.isPending
                                }
                            />
                            <span className={s.fieldLabel}>
                                Tự động gửi lời chào khi học viên nhắn tin lần
                                đầu
                            </span>
                        </label>
                        <p className={s.fieldDescription}>
                            Khi bật, hệ thống sẽ tự động gửi tin nhắn chào mừng
                            ngay khi cuộc trò chuyện hỗ trợ mới được tạo.
                        </p>
                    </div>

                    <div className={s.formGroup}>
                        <div className={s.labelWrapper}>
                            <label
                                htmlFor="center-welcome-message"
                                className={s.fieldLabel}
                            >
                                Nội dung tin nhắn chào mừng
                            </label>
                            <span className={s.charCounter}>
                                {welcomeMessage.length}/2000
                            </span>
                        </div>
                        <textarea
                            id="center-welcome-message"
                            className={s.textareaInput}
                            value={welcomeMessage}
                            onChange={(e) => setWelcomeMessage(e.target.value)}
                            maxLength={2000}
                            rows={5}
                            required={welcomeEnabled}
                            disabled={
                                isWelcomeLoading ||
                                updateWelcomeMutation.isPending
                            }
                            placeholder="Xin chào! Trung tâm Anh ngữ TungTung rất hân hạnh được hỗ trợ bạn. Bạn đang quan tâm đến khóa học hoặc lộ trình IELTS nào ạ?"
                        />
                        <p className={s.fieldDescription}>
                            Tối đa 2000 ký tự. Nên nêu rõ khung giờ làm việc và
                            gợi ý thông tin học viên cần cung cấp.
                        </p>
                    </div>

                    <div className={s.actions}>
                        <ButtonGhost
                            onClick={handleResetWelcome}
                            disabled={
                                isWelcomeLoading ||
                                updateWelcomeMutation.isPending ||
                                !welcomeConfigData
                            }
                        >
                            Khôi phục ban đầu
                        </ButtonGhost>
                        <ButtonPrimary
                            onClick={handleSaveWelcome}
                            disabled={
                                isWelcomeLoading ||
                                updateWelcomeMutation.isPending
                            }
                        >
                            {updateWelcomeMutation.isPending ? (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                    }}
                                >
                                    <span className={s.loadingSpinner} />
                                    Đang lưu...
                                </div>
                            ) : (
                                'Lưu thay đổi'
                            )}
                        </ButtonPrimary>
                    </div>
                </Card>
            </main>
        </div>
    )
}
