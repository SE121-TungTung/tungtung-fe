import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import s from './AdminKpiCalculationPage.module.css'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { StatusBadge } from '@/components/common/typography/StatusBadge'
import { KpiPeriodSelector } from '@/components/common/input/KpiPeriodSelector'
import { useBulkCalculatePeriod, useKpiPeriods } from '@/hooks/domain/useKpi'
import { useUIStore } from '@/stores/ui.store'

export default function AdminKpiCalculationPage() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [periodId, setPeriodId] = useState(
        () => searchParams.get('periodId') ?? ''
    )

    const { data: periods = [] } = useKpiPeriods()
    const selectedPeriod = periods.find((p) => p.id === periodId)
    const bulkCalc = useBulkCalculatePeriod()
    const [result, setResult] = useState<{
        total: number
        processed: number
        errors: string[]
    } | null>(null)

    const handleCalculate = () => {
        if (!periodId) return
        setResult(null)
        bulkCalc.mutate(periodId, {
            onSuccess: (data) => setResult(data),
        })
    }

    const badgeMeta = bulkCalc.isPending
        ? { label: 'Đang tính toán', variant: 'info' as const }
        : bulkCalc.isError
          ? { label: 'Thất bại', variant: 'danger' as const }
          : result
            ? result.errors.length > 0
                ? { label: 'Có cảnh báo', variant: 'warning' as const }
                : { label: 'Hoàn tất', variant: 'success' as const }
            : { label: 'Sẵn sàng', variant: 'neutral' as const }

    return (
        <div className={s.page}>
            <main className={s.container}>
                <AdminPageHeader
                    title="Tính toán KPI hàng loạt"
                    subtitle="Đồng bộ dữ liệu tự động và tính lại điểm KPI cho toàn bộ nhân sự trong kỳ."
                    breadcrumbs={[{ label: 'Tính toán KPI' }]}
                    actions={
                        <ButtonGhost
                            type="button"
                            size="sm"
                            mode={cardMode}
                            onClick={() =>
                                navigate(
                                    `/admin/kpi${periodId ? `?periodId=${periodId}` : ''}`
                                )
                            }
                        >
                            Tổng quan KPI
                        </ButtonGhost>
                    }
                />

                <div className={s.workspace}>
                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.panelCard}
                    >
                        <div className={s.panelInner}>
                            <div className={s.panelHeader}>
                                <div>
                                    <h2 className={s.panelTitle}>
                                        Thực thi tính điểm KPI
                                    </h2>
                                    <p className={s.panelDesc}>
                                        Hệ thống sẽ tính toán điểm KPI cho tất
                                        cả bản ghi ở trạng thái Nháp và Chờ
                                        duyệt trong kỳ được chọn. Các bản ghi đã
                                        duyệt sẽ không bị ảnh hưởng.
                                    </p>
                                </div>
                                <StatusBadge
                                    variant={badgeMeta.variant}
                                    size="sm"
                                    label={badgeMeta.label}
                                />
                            </div>

                            <KpiPeriodSelector
                                value={periodId}
                                onChange={(id) => {
                                    setPeriodId(id)
                                    setResult(null)
                                }}
                                label="Chọn kỳ cần tính"
                                variant="glass"
                                mode={cardMode}
                                width="100%"
                            />

                            {result && (
                                <div
                                    className={`${s.resultBox} ${result.errors.length > 0 ? s.resultDanger : s.resultSuccess}`}
                                >
                                    <p className={s.resultTitle}>
                                        Đã xử lý {result.processed}/
                                        {result.total} bản ghi KPI
                                    </p>
                                    <p className={s.resultMeta}>
                                        {result.errors.length > 0
                                            ? `Phát sinh ${result.errors.length} lỗi cần kiểm tra lại bên dưới.`
                                            : 'Toàn bộ điểm KPI trong kỳ đã được cập nhật.'}
                                    </p>
                                    {result.errors.length > 0 && (
                                        <ul className={s.errorList}>
                                            {result.errors.map((e, i) => (
                                                <li key={i}>{e}</li>
                                            ))}
                                        </ul>
                                    )}
                                    <div className={s.resultActions}>
                                        <ButtonGhost
                                            type="button"
                                            size="sm"
                                            mode={cardMode}
                                            onClick={() =>
                                                navigate(
                                                    `/admin/kpi?periodId=${periodId}`
                                                )
                                            }
                                        >
                                            Xem bảng KPI
                                        </ButtonGhost>
                                    </div>
                                </div>
                            )}

                            {bulkCalc.isError && (
                                <div
                                    className={`${s.resultBox} ${s.resultDanger}`}
                                >
                                    <p className={s.resultTitle}>
                                        Không thể tính toán KPI
                                    </p>
                                    <p className={s.resultMeta}>
                                        {(bulkCalc.error as Error)?.message ??
                                            'Đã xảy ra lỗi khi tính toán.'}
                                    </p>
                                </div>
                            )}

                            <div className={s.actionFooter}>
                                <span className={s.resultMeta}>
                                    {selectedPeriod
                                        ? `Kỳ đang chọn: ${selectedPeriod.name}`
                                        : 'Chưa chọn kỳ KPI'}
                                </span>
                                <ButtonPrimary
                                    type="button"
                                    size="sm"
                                    onClick={handleCalculate}
                                    disabled={
                                        !periodId ||
                                        bulkCalc.isPending ||
                                        selectedPeriod?.is_active === false
                                    }
                                >
                                    {bulkCalc.isPending
                                        ? 'Đang tính toán...'
                                        : 'Tính toán KPI'}
                                </ButtonPrimary>
                            </div>
                        </div>
                    </Card>

                    <Card
                        variant="glass"
                        mode={cardMode}
                        className={s.panelCard}
                    >
                        <div className={s.panelInner}>
                            <div className={s.panelHeader}>
                                <h2 className={s.panelTitle}>
                                    Phạm vi &amp; nguyên tắc tính điểm
                                </h2>
                            </div>
                            <ul className={s.ruleList}>
                                <li>
                                    Chỉ cập nhật các bản ghi KPI ở trạng thái{' '}
                                    <strong>Nháp</strong> và{' '}
                                    <strong>Chờ duyệt</strong>. Bản ghi{' '}
                                    <strong>Đã duyệt</strong> được khóa an toàn.
                                </li>
                                <li>
                                    Các tiêu chí có nguồn tự động (chuyên cần,
                                    tải giảng dạy, phản hồi...) sẽ đồng bộ lại
                                    từ dữ liệu mới nhất của kỳ.
                                </li>
                                <li>
                                    Tiền thưởng KPI dự kiến được tính dựa trên{' '}
                                    <strong>Template KPI</strong> đang áp dụng
                                    cho từng loại hợp đồng nhân sự.
                                </li>
                                <li>
                                    Sau khi tính toán xong, quản trị viên cần rà
                                    soát và phê duyệt trước khi chuyển sang bước{' '}
                                    <strong>Chạy bảng lương</strong>.
                                </li>
                            </ul>
                            <div className={s.infoFooter}>
                                <ButtonGhost
                                    type="button"
                                    size="sm"
                                    mode={cardMode}
                                    onClick={() =>
                                        navigate('/admin/kpi/templates')
                                    }
                                >
                                    Quản lý Template
                                </ButtonGhost>
                                <ButtonGhost
                                    type="button"
                                    size="sm"
                                    mode={cardMode}
                                    onClick={() =>
                                        navigate('/admin/payroll/run')
                                    }
                                >
                                    Chạy bảng lương
                                </ButtonGhost>
                            </div>
                        </div>
                    </Card>
                </div>
            </main>
        </div>
    )
}
