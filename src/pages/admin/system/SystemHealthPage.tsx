import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import Skeleton from '@/components/effect/Skeleton'
import { useUIStore } from '@/stores/ui.store'
import { getSystemHealth, type ServiceHealthStatus } from '@/lib/systemHealth'
import s from './SystemHealthPage.module.css'

const STATUS_META: Record<
    ServiceHealthStatus,
    { label: string; variant: StatusBadgeVariant }
> = {
    healthy: { label: 'Ổn định', variant: 'success' },
    degraded: { label: 'Gián đoạn', variant: 'danger' },
    not_configured: { label: 'Chưa cấu hình', variant: 'neutral' },
}

export default function SystemHealthPage() {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
        queryKey: ['system-health'],
        queryFn: getSystemHealth,
        refetchInterval: 60_000,
    })

    const healthyCount =
        data?.services.filter((svc) => svc.status === 'healthy').length ?? 0
    const totalCount = data?.services.length ?? 0

    const checkedTime = data?.checked_at
        ? new Date(data.checked_at).toLocaleString('vi-VN')
        : '—'

    return (
        <div className={s.page}>
            <AdminPageHeader
                title="Sức khỏe Hệ thống & AI"
                subtitle="Giám sát kết nối thời gian thực của cơ sở dữ liệu, bộ nhớ đệm và các dịch vụ AI microservices. Tự động cập nhật mỗi 60 giây."
                actions={
                    <ButtonPrimary
                        size="sm"
                        onClick={() => void refetch()}
                        loading={isFetching}
                    >
                        Kiểm tra lại
                    </ButtonPrimary>
                }
            />

            {isLoading ? (
                <Skeleton height={120} variant="rect" count={2} />
            ) : isError ? (
                <Card title="Không thể tải trạng thái hệ thống">
                    <div className={s.errorBox}>
                        {error instanceof Error
                            ? error.message
                            : 'Đã xảy ra lỗi khi kiểm tra các dịch vụ.'}
                    </div>
                </Card>
            ) : data ? (
                <>
                    <section className={s.overallBanner}>
                        <div className={s.overallMeta}>
                            <span className={s.overallLabel}>
                                Trạng thái tổng thể
                            </span>
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    flexWrap: 'wrap',
                                }}
                            >
                                <StatusBadge
                                    variant={
                                        data.overall_status === 'healthy'
                                            ? 'success'
                                            : 'danger'
                                    }
                                    label={
                                        data.overall_status === 'healthy'
                                            ? 'Toàn hệ thống ổn định'
                                            : 'Có dịch vụ gián đoạn'
                                    }
                                />
                                <span className={s.overallStatusText}>
                                    {healthyCount}/{totalCount} dịch vụ ổn định
                                </span>
                            </div>
                            <span className={s.subtitle}>
                                Lần kiểm tra gần nhất: {checkedTime}
                            </span>
                        </div>
                        <div className={s.runtimeChips}>
                            <span className={s.runtimeChip}>
                                Phiên bản: {data.runtime.version}
                            </span>
                            <span className={s.runtimeChip}>
                                Model: {data.runtime.gemini_model}
                            </span>
                            <span className={s.runtimeChip}>
                                Email mode:{' '}
                                {data.runtime.email_verification_mode}
                            </span>
                        </div>
                    </section>

                    <section className={s.servicesGrid}>
                        {data.services.map((svc) => {
                            const meta = STATUS_META[svc.status]
                            return (
                                <article
                                    key={svc.key}
                                    className={s.serviceCard}
                                >
                                    <div className={s.serviceTop}>
                                        <div>
                                            <h2 className={s.serviceName}>
                                                {svc.name}
                                            </h2>
                                            <div className={s.serviceCategory}>
                                                {svc.category ===
                                                'infrastructure'
                                                    ? 'Hạ tầng cốt lõi'
                                                    : 'Microservice AI'}
                                            </div>
                                        </div>
                                        <StatusBadge
                                            variant={meta.variant}
                                            size="sm"
                                            label={meta.label}
                                        />
                                    </div>

                                    <p className={s.serviceDetail}>
                                        {svc.detail}
                                    </p>

                                    {svc.endpoint && (
                                        <div className={s.endpointText}>
                                            {svc.endpoint}
                                        </div>
                                    )}

                                    <div className={s.serviceMetrics}>
                                        <span className={s.metricLabel}>
                                            Độ trễ phản hồi
                                        </span>
                                        <span className={s.metricValue}>
                                            {svc.latency_ms !== null
                                                ? `${svc.latency_ms} ms`
                                                : '—'}
                                        </span>
                                    </div>
                                </article>
                            )
                        })}
                    </section>
                </>
            ) : null}

            <Card
                variant="glass"
                mode={cardMode}
                title="Công cụ quản trị kỹ thuật"
                subtitle="Chuyển nhanh tới các màn hình cấu hình và kiểm toán"
            >
                <div className={s.shortcutsGrid}>
                    <button
                        type="button"
                        className={s.shortcutBtn}
                        onClick={() => navigate('/admin/audit-logs')}
                    >
                        <span className={s.shortcutTitle}>
                            Nhật ký kiểm toán (Audit Logs)
                        </span>
                        <span className={s.shortcutDesc}>
                            Truy vết thao tác nhạy cảm và thay đổi dữ liệu.
                        </span>
                    </button>
                    <button
                        type="button"
                        className={s.shortcutBtn}
                        onClick={() => navigate('/admin/system')}
                    >
                        <span className={s.shortcutTitle}>
                            Cấu hình hệ thống
                        </span>
                        <span className={s.shortcutDesc}>
                            Tham số điểm danh, thông báo toàn cục và welcome
                            message.
                        </span>
                    </button>
                    <button
                        type="button"
                        className={s.shortcutBtn}
                        onClick={() =>
                            navigate('/admin/system/chatbot-documents')
                        }
                    >
                        <span className={s.shortcutTitle}>
                            Kho tri thức Chatbot RAG
                        </span>
                        <span className={s.shortcutDesc}>
                            Tải lên và đồng bộ tài liệu cho trợ lý ảo.
                        </span>
                    </button>
                    <button
                        type="button"
                        className={s.shortcutBtn}
                        onClick={() => navigate('/admin/system/roles')}
                    >
                        <span className={s.shortcutTitle}>
                            Ma trận phân quyền RBAC
                        </span>
                        <span className={s.shortcutDesc}>
                            Xem phân bố 8 vai trò và phạm vi truy cập từng phân
                            hệ.
                        </span>
                    </button>
                </div>
            </Card>
        </div>
    )
}
