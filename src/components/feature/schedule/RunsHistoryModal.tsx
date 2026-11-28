import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { getScheduleRuns } from '@/lib/ga-schedule'
import s from './ProposalReviewModal.module.css'

export interface RunsHistoryModalProps {
    isOpen: boolean
    onClose: () => void
    onSelectRun: (runId: string) => void
}

export const RunsHistoryModal: React.FC<RunsHistoryModalProps> = ({
    isOpen,
    onClose,
    onSelectRun,
}) => {
    const {
        data: runsData,
        isLoading,
        error,
    } = useQuery({
        queryKey: ['schedule-runs', 'list'],
        queryFn: () => getScheduleRuns(1, 20),
        enabled: isOpen,
    })

    if (!isOpen) return null

    const runs = runsData?.data || []

    return (
        <div className={s.overlay} onClick={onClose}>
            <div
                className={s.modal}
                style={{ maxWidth: 840 }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className={s.header}>
                    <div className={s.titleArea}>
                        <h2 className={s.title}>
                            Lịch Sử Các Lần Chạy Xếp Lịch
                        </h2>
                        <span className={s.algorithmBadge}>Runs History</span>
                    </div>
                    <button className={s.closeButton} onClick={onClose}>
                        &times;
                    </button>
                </div>

                <div className={s.content}>
                    {isLoading ? (
                        <div
                            style={{
                                textAlign: 'center',
                                padding: '30px 0',
                                color: '#64748b',
                            }}
                        >
                            <span>⏳</span> Đang tải lịch sử các lần chạy...
                        </div>
                    ) : error ? (
                        <div
                            style={{
                                color: '#ef4444',
                                padding: '16px',
                                background: '#fee2e2',
                                borderRadius: '8px',
                            }}
                        >
                            ⚠ Lỗi tải lịch sử: {(error as Error).message}
                        </div>
                    ) : (
                        <div className={s.tableWrapper}>
                            <table className={s.table}>
                                <thead>
                                    <tr>
                                        <th>Thời gian chạy</th>
                                        <th>Thuật toán</th>
                                        <th>Khoảng ngày</th>
                                        <th>Runtime</th>
                                        <th>Vi phạm cứng</th>
                                        <th>Trạng thái</th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {runs.map((r) => {
                                        const isApplied =
                                            r.review_status === 'applied' ||
                                            r.status === 'applied'
                                        return (
                                            <tr key={r.run_id}>
                                                <td>
                                                    {new Date(
                                                        r.created_at
                                                    ).toLocaleString('vi-VN')}
                                                </td>
                                                <td>
                                                    <span
                                                        style={{
                                                            fontWeight: 700,
                                                            color: '#2563eb',
                                                        }}
                                                    >
                                                        {r.algorithm_type ||
                                                            'CP_SAT'}
                                                    </span>
                                                </td>
                                                <td>
                                                    {r.start_date} →{' '}
                                                    {r.end_date}
                                                </td>
                                                <td>
                                                    {r.runtime !== undefined &&
                                                    r.runtime !== null
                                                        ? `${Number(r.runtime).toFixed(2)}s`
                                                        : 'N/A'}
                                                </td>
                                                <td>
                                                    {r.hard_violations === 0 ? (
                                                        <span
                                                            style={{
                                                                color: '#16a34a',
                                                                fontWeight: 700,
                                                            }}
                                                        >
                                                            0 (Chuẩn)
                                                        </span>
                                                    ) : (
                                                        <span
                                                            style={{
                                                                color: '#dc2626',
                                                                fontWeight: 700,
                                                            }}
                                                        >
                                                            {r.hard_violations ??
                                                                'N/A'}
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    <span
                                                        style={{
                                                            fontSize: '0.75rem',
                                                            fontWeight: 700,
                                                            padding: '2px 8px',
                                                            borderRadius:
                                                                '999px',
                                                            backgroundColor:
                                                                isApplied
                                                                    ? '#dcfce7'
                                                                    : r.status ===
                                                                        'completed'
                                                                      ? '#dbeafe'
                                                                      : '#fef3c7',
                                                            color: isApplied
                                                                ? '#15803d'
                                                                : r.status ===
                                                                    'completed'
                                                                  ? '#1d4ed8'
                                                                  : '#b45309',
                                                        }}
                                                    >
                                                        {isApplied
                                                            ? 'Đã áp dụng'
                                                            : r.status ===
                                                                'completed'
                                                              ? 'Chờ duyệt'
                                                              : r.status}
                                                    </span>
                                                </td>
                                                <td>
                                                    <button
                                                        onClick={() => {
                                                            onClose()
                                                            onSelectRun(
                                                                r.run_id
                                                            )
                                                        }}
                                                        style={{
                                                            padding: '6px 12px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #2563eb',
                                                            backgroundColor:
                                                                '#eff6ff',
                                                            color: '#2563eb',
                                                            fontSize: '0.8rem',
                                                            fontWeight: 600,
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        Xem & Duyệt →
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                    {runs.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={7}
                                                style={{
                                                    textAlign: 'center',
                                                    padding: '30px',
                                                    color: '#94a3b8',
                                                }}
                                            >
                                                Chưa có lần chạy xếp lịch nào.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className={s.footer}>
                    <div></div>
                    <button className={s.cancelBtn} onClick={onClose}>
                        Đóng
                    </button>
                </div>
            </div>
        </div>
    )
}

export default RunsHistoryModal
