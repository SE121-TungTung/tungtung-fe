import React, { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import type {
    AdaptiveSkillArea,
    AssessmentAssignment,
} from '@/types/adaptive-quiz'
import { useDialog } from '@/hooks/useDialog'
import { Modal } from '@/components/core/Modal'

interface ClassAdaptiveAssessmentsTabProps {
    classId: string
}

const SKILL_OPTIONS: { value: AdaptiveSkillArea; label: string }[] = [
    { value: 'mixed', label: 'Tổng hợp 4 kỹ năng' },
    { value: 'reading', label: 'Reading' },
    { value: 'listening', label: 'Listening' },
    { value: 'grammar', label: 'Grammar' },
    { value: 'vocabulary', label: 'Vocabulary' },
]

const SKILL_LABEL_MAP: Record<string, string> = Object.fromEntries(
    SKILL_OPTIONS.map((o) => [o.value, o.label])
)

export const ClassAdaptiveAssessmentsTab: React.FC<
    ClassAdaptiveAssessmentsTabProps
> = ({ classId }) => {
    const queryClient = useQueryClient()
    const { alert, confirm } = useDialog()

    const [showCreateModal, setShowCreateModal] = useState(false)
    const [selectedAssignmentId, setSelectedAssignmentId] = useState<
        string | null
    >(null)

    const [title, setTitle] = useState('')
    const [skillArea, setSkillArea] = useState<AdaptiveSkillArea>('mixed')
    const [maxItems, setMaxItems] = useState(20)
    const [dueAt, setDueAt] = useState('')
    const [note, setNote] = useState('')

    const { data: assignments = [], isLoading } = useQuery({
        queryKey: ['class-cat-assignments', classId],
        queryFn: () => adaptiveQuizApi.listClassAssignments(classId),
        enabled: Boolean(classId),
    })

    const { data: report, isLoading: isLoadingReport } = useQuery({
        queryKey: ['cat-assignment-report', selectedAssignmentId],
        queryFn: () =>
            adaptiveQuizApi.getAssignmentReport(selectedAssignmentId!),
        enabled: Boolean(selectedAssignmentId),
    })

    const createMutation = useMutation({
        mutationFn: () =>
            adaptiveQuizApi.createAssignment({
                class_id: classId,
                title: title.trim(),
                skill_area: skillArea,
                max_items: maxItems,
                due_at: dueAt ? new Date(dueAt).toISOString() : null,
                note: note.trim() || null,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['class-cat-assignments', classId],
            })
            setShowCreateModal(false)
            setTitle('')
            setSkillArea('mixed')
            setMaxItems(20)
            setDueAt('')
            setNote('')
            alert('Đã giao bài đánh giá thích ứng cho lớp.', 'Thành công')
        },
        onError: (err: unknown) => {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể giao bài đánh giá lúc này.',
                'Thất bại'
            )
        },
    })

    const closeMutation = useMutation({
        mutationFn: (assignmentId: string) =>
            adaptiveQuizApi.closeAssignment(assignmentId),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['class-cat-assignments', classId],
            })
            if (selectedAssignmentId) {
                queryClient.invalidateQueries({
                    queryKey: ['cat-assignment-report', selectedAssignmentId],
                })
            }
        },
    })

    const handleClose = async (assignment: AssessmentAssignment) => {
        const ok = await confirm({
            title: 'Đóng bài đánh giá',
            message: `Bạn muốn đóng bài "${assignment.title}"? Học viên chưa làm sẽ không thể bắt đầu sau khi đóng.`,
            confirmText: 'Đóng bài',
            cancelText: 'Hủy',
            type: 'warning',
        })
        if (ok) {
            closeMutation.mutate(assignment.id)
        }
    }

    const histogramData = useMemo(
        () => report?.band_distribution ?? [],
        [report]
    )

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem',
            }}
        >
            {/* Header Bar */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    padding: '1.25rem 1.5rem',
                    borderRadius: 16,
                    background: 'var(--color-surface-card, #ffffff)',
                    border: '1px solid var(--color-border-soft, #e2e8f0)',
                }}
            >
                <div>
                    <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                        Đánh Giá Năng Lực Thích Ứng (CAT)
                    </h3>
                    <p
                        style={{
                            margin: '4px 0 0',
                            fontSize: '0.875rem',
                            color: '#64748b',
                        }}
                    >
                        Giao bài kiểm tra đầu kỳ / giữa kỳ tự chỉnh độ khó và
                        theo dõi tiến bộ (Δθ) của từng học viên.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    style={{
                        padding: '0.625rem 1.125rem',
                        borderRadius: 10,
                        border: 'none',
                        background: 'var(--color-brand-primary, #175676)',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                    }}
                >
                    Giao bài đánh giá mới
                </button>
            </div>

            {/* Assignments List */}
            <div
                style={{
                    padding: '1.25rem 1.5rem',
                    borderRadius: 16,
                    background: 'var(--color-surface-card, #ffffff)',
                    border: '1px solid var(--color-border-soft, #e2e8f0)',
                    overflowX: 'auto',
                }}
            >
                {isLoading ? (
                    <p style={{ color: '#64748b', margin: 0 }}>
                        Đang tải danh sách bài đánh giá...
                    </p>
                ) : assignments.length === 0 ? (
                    <p style={{ color: '#64748b', margin: 0 }}>
                        Chưa có bài đánh giá thích ứng nào được giao cho lớp
                        này.
                    </p>
                ) : (
                    <table
                        style={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            fontSize: '0.875rem',
                        }}
                    >
                        <thead>
                            <tr
                                style={{
                                    textAlign: 'left',
                                    borderBottom: '1px solid #e2e8f0',
                                    color: '#64748b',
                                }}
                            >
                                <th style={{ padding: '0.6rem' }}>Tiêu đề</th>
                                <th style={{ padding: '0.6rem' }}>Kỹ năng</th>
                                <th style={{ padding: '0.6rem' }}>Hạn nộp</th>
                                <th style={{ padding: '0.6rem' }}>
                                    Hoàn thành
                                </th>
                                <th style={{ padding: '0.6rem' }}>
                                    Trạng thái
                                </th>
                                <th style={{ padding: '0.6rem' }}>Hành động</th>
                            </tr>
                        </thead>
                        <tbody>
                            {assignments.map((a) => (
                                <tr
                                    key={a.id}
                                    style={{
                                        borderBottom: '1px solid #f1f5f9',
                                    }}
                                >
                                    <td
                                        style={{
                                            padding: '0.7rem 0.6rem',
                                            fontWeight: 600,
                                        }}
                                    >
                                        {a.title}
                                    </td>
                                    <td style={{ padding: '0.7rem 0.6rem' }}>
                                        {SKILL_LABEL_MAP[a.skill_area] ||
                                            a.skill_area}
                                    </td>
                                    <td style={{ padding: '0.7rem 0.6rem' }}>
                                        {a.due_at
                                            ? new Date(
                                                  a.due_at
                                              ).toLocaleDateString('vi-VN')
                                            : 'Không giới hạn'}
                                    </td>
                                    <td style={{ padding: '0.7rem 0.6rem' }}>
                                        {a.completed_count ?? 0} /{' '}
                                        {a.total_students ?? 0}
                                    </td>
                                    <td style={{ padding: '0.7rem 0.6rem' }}>
                                        <span
                                            style={{
                                                padding: '0.2rem 0.6rem',
                                                borderRadius: 999,
                                                fontSize: '0.75rem',
                                                fontWeight: 600,
                                                background:
                                                    a.status === 'active'
                                                        ? 'rgba(22, 163, 74, 0.12)'
                                                        : '#f1f5f9',
                                                color:
                                                    a.status === 'active'
                                                        ? '#15803d'
                                                        : '#475569',
                                            }}
                                        >
                                            {a.status === 'active'
                                                ? 'Đang mở'
                                                : 'Đã đóng'}
                                        </span>
                                    </td>
                                    <td
                                        style={{
                                            padding: '0.7rem 0.6rem',
                                            display: 'flex',
                                            gap: '0.5rem',
                                        }}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSelectedAssignmentId(a.id)
                                            }
                                            style={{
                                                padding: '0.35rem 0.7rem',
                                                borderRadius: 8,
                                                border: '1px solid #cbd5e1',
                                                background: '#ffffff',
                                                cursor: 'pointer',
                                                fontSize: '0.8rem',
                                                fontWeight: 500,
                                            }}
                                        >
                                            Xem báo cáo
                                        </button>
                                        {a.status === 'active' && (
                                            <button
                                                type="button"
                                                onClick={() => handleClose(a)}
                                                style={{
                                                    padding: '0.35rem 0.7rem',
                                                    borderRadius: 8,
                                                    border: '1px solid rgba(214,40,57,0.35)',
                                                    background: '#ffffff',
                                                    color: '#d62839',
                                                    cursor: 'pointer',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 500,
                                                }}
                                            >
                                                Đóng
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Report Panel */}
            {selectedAssignmentId && (
                <div
                    style={{
                        padding: '1.25rem 1.5rem',
                        borderRadius: 16,
                        background: 'var(--color-surface-card, #ffffff)',
                        border: '1px solid var(--color-border-soft, #e2e8f0)',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '1rem',
                        }}
                    >
                        <h4 style={{ margin: 0, fontSize: '1rem' }}>
                            Báo Cáo Phân Phổ Band &amp; Tiến Bộ Lớp Học
                            {report ? ` — ${report.title}` : ''}
                        </h4>
                        <button
                            type="button"
                            onClick={() => setSelectedAssignmentId(null)}
                            style={{
                                background: 'transparent',
                                border: '1px solid #cbd5e1',
                                borderRadius: 8,
                                padding: '0.25rem 0.65rem',
                                cursor: 'pointer',
                                fontSize: '0.8rem',
                            }}
                        >
                            Đóng báo cáo
                        </button>
                    </div>

                    {isLoadingReport || !report ? (
                        <p style={{ color: '#64748b' }}>Đang tải báo cáo...</p>
                    ) : (
                        <>
                            <div
                                style={{
                                    display: 'flex',
                                    gap: '1rem',
                                    flexWrap: 'wrap',
                                    marginBottom: '1rem',
                                    fontSize: '0.875rem',
                                }}
                            >
                                <span>
                                    Tỷ lệ hoàn thành:{' '}
                                    <strong>
                                        {(report.completion_rate * 100).toFixed(
                                            0
                                        )}
                                        %
                                    </strong>{' '}
                                    ({report.completed_count}/
                                    {report.total_students})
                                </span>
                            </div>

                            <div
                                style={{
                                    width: '100%',
                                    height: 220,
                                    marginBottom: '1.25rem',
                                }}
                            >
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={histogramData}>
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            vertical={false}
                                        />
                                        <XAxis dataKey="band" />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Bar
                                            dataKey="count"
                                            name="Số học viên"
                                            fill="#175676"
                                            radius={[6, 6, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>

                            <div style={{ overflowX: 'auto' }}>
                                <table
                                    style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: '0.85rem',
                                    }}
                                >
                                    <thead>
                                        <tr
                                            style={{
                                                textAlign: 'left',
                                                borderBottom:
                                                    '1px solid #e2e8f0',
                                                color: '#64748b',
                                            }}
                                        >
                                            <th style={{ padding: '0.5rem' }}>
                                                Học viên
                                            </th>
                                            <th style={{ padding: '0.5rem' }}>
                                                Trạng thái
                                            </th>
                                            <th style={{ padding: '0.5rem' }}>
                                                Band trước
                                            </th>
                                            <th style={{ padding: '0.5rem' }}>
                                                Band hiện tại
                                            </th>
                                            <th style={{ padding: '0.5rem' }}>
                                                Δθ
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {report.students.map((stu) => (
                                            <tr
                                                key={stu.student_id}
                                                style={{
                                                    borderBottom:
                                                        '1px solid #f1f5f9',
                                                }}
                                            >
                                                <td
                                                    style={{
                                                        padding: '0.55rem',
                                                        fontWeight: 500,
                                                    }}
                                                >
                                                    {stu.name}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.55rem',
                                                    }}
                                                >
                                                    {stu.status === 'completed'
                                                        ? 'Hoàn thành'
                                                        : stu.status ===
                                                            'in_progress'
                                                          ? 'Đang làm'
                                                          : 'Chưa làm'}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.55rem',
                                                    }}
                                                >
                                                    {stu.prior_band !== null &&
                                                    stu.prior_band !== undefined
                                                        ? stu.prior_band.toFixed(
                                                              1
                                                          )
                                                        : '--'}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.55rem',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {stu.band !== null &&
                                                    stu.band !== undefined
                                                        ? stu.band.toFixed(1)
                                                        : '--'}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: '0.55rem',
                                                        color:
                                                            stu.delta_theta ===
                                                                null ||
                                                            stu.delta_theta ===
                                                                undefined
                                                                ? '#64748b'
                                                                : stu.delta_theta >=
                                                                    0
                                                                  ? '#16a34a'
                                                                  : '#d62839',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {stu.delta_theta !== null &&
                                                    stu.delta_theta !==
                                                        undefined
                                                        ? `${stu.delta_theta >= 0 ? '+' : ''}${stu.delta_theta.toFixed(2)}`
                                                        : '--'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Create Assignment Modal */}
            <Modal
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                title="Giao bài đánh giá năng lực (CAT)"
                size="md"
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault()
                        if (title.trim().length < 2) return
                        createMutation.mutate()
                    }}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.9rem',
                        padding: '0.25rem 0',
                    }}
                >
                    <label
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            fontSize: '0.875rem',
                        }}
                    >
                        <span>Tiêu đề bài đánh giá</span>
                        <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={200}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="VD: Kiểm tra tiến độ giữa kỳ"
                            style={{
                                padding: '0.55rem 0.75rem',
                                borderRadius: 8,
                                border: '1px solid #cbd5e1',
                            }}
                        />
                    </label>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '0.75rem',
                        }}
                    >
                        <label
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 4,
                                fontSize: '0.875rem',
                            }}
                        >
                            <span>Kỹ năng</span>
                            <select
                                value={skillArea}
                                onChange={(e) =>
                                    setSkillArea(
                                        e.target.value as AdaptiveSkillArea
                                    )
                                }
                                style={{
                                    padding: '0.55rem 0.75rem',
                                    borderRadius: 8,
                                    border: '1px solid #cbd5e1',
                                }}
                            >
                                {SKILL_OPTIONS.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 4,
                                fontSize: '0.875rem',
                            }}
                        >
                            <span>Số câu tối đa</span>
                            <input
                                type="number"
                                min={5}
                                max={40}
                                value={maxItems}
                                onChange={(e) =>
                                    setMaxItems(
                                        Math.max(
                                            5,
                                            Math.min(
                                                40,
                                                Number(e.target.value) || 20
                                            )
                                        )
                                    )
                                }
                                style={{
                                    padding: '0.55rem 0.75rem',
                                    borderRadius: 8,
                                    border: '1px solid #cbd5e1',
                                }}
                            />
                        </label>
                    </div>
                    <label
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            fontSize: '0.875rem',
                        }}
                    >
                        <span>Hạn nộp (tùy chọn)</span>
                        <input
                            type="datetime-local"
                            value={dueAt}
                            onChange={(e) => setDueAt(e.target.value)}
                            style={{
                                padding: '0.55rem 0.75rem',
                                borderRadius: 8,
                                border: '1px solid #cbd5e1',
                            }}
                        />
                    </label>
                    <label
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            fontSize: '0.875rem',
                        }}
                    >
                        <span>Ghi chú cho học viên</span>
                        <textarea
                            rows={2}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Hướng dẫn ngắn gọn..."
                            style={{
                                padding: '0.55rem 0.75rem',
                                borderRadius: 8,
                                border: '1px solid #cbd5e1',
                            }}
                        />
                    </label>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '0.6rem',
                            marginTop: '0.5rem',
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setShowCreateModal(false)}
                            style={{
                                padding: '0.55rem 1rem',
                                borderRadius: 8,
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                cursor: 'pointer',
                            }}
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            disabled={createMutation.isPending}
                            style={{
                                padding: '0.55rem 1.1rem',
                                borderRadius: 8,
                                border: 'none',
                                background:
                                    'var(--color-brand-primary, #175676)',
                                color: '#ffffff',
                                fontWeight: 600,
                                cursor: 'pointer',
                            }}
                        >
                            {createMutation.isPending
                                ? 'Đang giao...'
                                : 'Xác nhận giao bài'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    )
}

export default ClassAdaptiveAssessmentsTab
