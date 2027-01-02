import { useState } from 'react'
import s from '../users/UserManagementPage.module.css'
import Card from '@/components/common/card/Card'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { KpiPeriodSelector } from '@/components/common/input/KpiPeriodSelector'
import { useSearchParams } from 'react-router-dom'
import { useBulkCalculatePeriod } from '@/hooks/domain/useKpi'

export default function AdminKpiCalculationPage() {
    const [searchParams] = useSearchParams()
    const [periodId, setPeriodId] = useState(
        () => searchParams.get('periodId') ?? ''
    )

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

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <AdminPageHeader
                    title="Tính toán KPI hàng loạt"
                    breadcrumbs={[{ label: 'Tính toán KPI' }]}
                />

                <Card
                    variant="glass"
                    style={{ padding: '32px', maxWidth: 600 }}
                >
                    <p
                        style={{
                            margin: '0 0 24px',
                            color: 'var(--color-text-secondary)',
                            fontSize: 14,
                            lineHeight: 1.6,
                        }}
                    >
                        Hệ thống sẽ tính toán điểm KPI cho{' '}
                        <strong>tất cả bản ghi</strong> ở trạng thái Nháp và Chờ
                        duyệt trong kỳ được chọn. Các bản ghi đã duyệt sẽ không
                        bị ảnh hưởng.
                    </p>

                    <div style={{ marginBottom: 24 }}>
                        <KpiPeriodSelector
                            value={periodId}
                            onChange={setPeriodId}
                            label="Chọn kỳ cần tính"
                        />
                    </div>

                    <ButtonPrimary
                        onClick={handleCalculate}
                        disabled={!periodId || bulkCalc.isPending}
                        style={{ minWidth: 200 }}
                    >
                        {bulkCalc.isPending
                            ? 'Đang tính toán...'
                            : 'Tính toán KPI'}
                    </ButtonPrimary>

                    {/* Result */}
                    {result && (
                        <div
                            style={{
                                marginTop: 24,
                                padding: 16,
                                borderRadius: 8,
                                background:
                                    result.errors.length > 0
                                        ? 'var(--color-status-danger-bg)'
                                        : 'var(--color-status-success-bg)',
                                border: `1px solid ${result.errors.length > 0 ? 'rgba(214, 40, 57, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                            }}
                        >
                            <p style={{ margin: 0, fontWeight: 600 }}>
                                Đã xử lý {result.processed}/{result.total} bản
                                ghi
                            </p>
                            {result.errors.length > 0 && (
                                <div style={{ marginTop: 8 }}>
                                    <p
                                        style={{
                                            margin: '0 0 4px',
                                            fontSize: 13,
                                            color: 'var(--color-status-danger)',
                                            fontWeight: 600,
                                        }}
                                    >
                                        Lỗi ({result.errors.length}):
                                    </p>
                                    <ul
                                        style={{
                                            margin: 0,
                                            padding: '0 0 0 16px',
                                            fontSize: 12,
                                            color: 'var(--color-status-danger)',
                                        }}
                                    >
                                        {result.errors.map((e, i) => (
                                            <li key={i}>{e}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Error */}
                    {bulkCalc.isError && (
                        <div
                            style={{
                                marginTop: 16,
                                padding: 12,
                                borderRadius: 8,
                                background: 'var(--color-status-danger-bg)',
                                border: '1px solid rgba(214, 40, 57, 0.3)',
                                fontSize: 14,
                                color: 'var(--color-status-danger)',
                            }}
                        >
                            {(bulkCalc.error as Error)?.message ??
                                'Đã xảy ra lỗi khi tính toán.'}
                        </div>
                    )}
                </Card>
            </main>
        </div>
    )
}
