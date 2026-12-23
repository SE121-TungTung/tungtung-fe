import React from 'react'
import { SlotSelectionMatrix } from '@/components/feature/schedule/SlotSelectionMatrix'
import Pagination from '@/components/common/menu/Pagination'
import s from '../TeacherClassDetail.module.css'

interface ClassScheduleTabProps {
    subTab: 'schedule' | 'sessions'
    classDetail: any
    sessions: any[]
    filteredSessions: any[]
    paginatedSessions: any[]
    attendanceFilter: string
    setAttendanceFilter: (val: string) => void
    timeFilter: string
    setTimeFilter: (val: string) => void
    currentPage: number
    setCurrentPage: (page: number) => void
    totalPages: number
    isGeneratingQr: boolean
    onGenerateQr: (sessionId: string) => void
    onOpenQrModal: (session: any) => void
    onOpenSubstitutionModal: (session: any) => void
    onOpenAttendanceModal: (session: any) => void
    onOpenPersonalSchedule?: () => void
}

export const ClassScheduleTab: React.FC<ClassScheduleTabProps> = ({
    subTab,
    classDetail,
    sessions,
    filteredSessions,
    paginatedSessions,
    attendanceFilter,
    setAttendanceFilter,
    timeFilter,
    setTimeFilter,
    currentPage,
    setCurrentPage,
    totalPages,
    isGeneratingQr,
    onGenerateQr,
    onOpenQrModal,
    onOpenSubstitutionModal,
    onOpenAttendanceModal,
    onOpenPersonalSchedule,
}) => {
    if (subTab === 'schedule') {
        return (
            <div style={{ width: '100%', textAlign: 'left' }}>
                <div className={s.card}>
                    <div
                        role="note"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '12px',
                            marginBottom: '20px',
                            padding: '12px 14px',
                            borderRadius: '12px',
                            fontSize: '13px',
                            lineHeight: 1.45,
                            color: 'var(--color-brand-primary, #175676)',
                            background: 'rgba(36, 132, 181, 0.08)',
                            border: '1px solid rgba(36, 132, 181, 0.2)',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                flex: 1,
                                minWidth: '220px',
                            }}
                        >
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                style={{ flexShrink: 0 }}
                            >
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="16" x2="12" y2="12" />
                                <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                            <span>
                                Lịch học khung do Admin quản lý để xếp thời khóa
                                biểu toàn trung tâm. Giáo viên có thể đăng ký
                                lịch bận cá nhân hoặc gửi yêu cầu dạy thế theo
                                từng buổi.
                            </span>
                        </div>
                        {onOpenPersonalSchedule && (
                            <button
                                type="button"
                                onClick={onOpenPersonalSchedule}
                                style={{
                                    padding: '6px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(23, 86, 118, 0.3)',
                                    background: 'rgba(255, 255, 255, 0.85)',
                                    color: 'var(--color-brand-primary, #175676)',
                                    fontSize: '12.5px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                Lịch bận cá nhân
                            </button>
                        )}
                    </div>
                    <p style={{ fontWeight: 600, marginBottom: 12 }}>
                        Lịch học mong muốn:
                    </p>
                    <div style={{ marginBottom: 24 }}>
                        <SlotSelectionMatrix
                            value={classDetail?.preferredSlots || []}
                            readOnly
                        />
                    </div>
                    <p style={{ fontWeight: 600, marginBottom: 12 }}>
                        Lịch bận cố định:
                    </p>
                    <div>
                        <SlotSelectionMatrix
                            value={classDetail?.unavailableSlots || []}
                            readOnly
                        />
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div style={{ width: '100%', textAlign: 'left' }}>
            <div className={s.card}>
                {/* Header & Filter Row */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '20px',
                        gap: '16px',
                        flexWrap: 'wrap',
                    }}
                >
                    <h3
                        style={{
                            fontSize: '18px',
                            fontWeight: '600',
                            color: '#1e293b',
                            margin: 0,
                        }}
                    >
                        Danh sách buổi học ({filteredSessions.length}/
                        {sessions.length})
                    </h3>

                    <div
                        style={{
                            display: 'flex',
                            gap: '12px',
                            flexWrap: 'wrap',
                        }}
                    >
                        {/* Filter 1: Attendance */}
                        <select
                            value={attendanceFilter}
                            onChange={(e) =>
                                setAttendanceFilter(e.target.value)
                            }
                            style={{
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#fff',
                                color: '#1e293b',
                                fontSize: '13px',
                                fontWeight: '500',
                                cursor: 'pointer',
                                outline: 'none',
                            }}
                        >
                            <option value="all">Tất cả điểm danh</option>
                            <option value="taken">Đã điểm danh</option>
                            <option value="not_taken">Chưa điểm danh</option>
                        </select>

                        {/* Filter 2: Time / Status */}
                        <select
                            value={timeFilter}
                            onChange={(e) => setTimeFilter(e.target.value)}
                            style={{
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#fff',
                                color: '#1e293b',
                                fontSize: '13px',
                                fontWeight: '500',
                                cursor: 'pointer',
                                outline: 'none',
                            }}
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="ongoing">Đang diễn ra</option>
                            <option value="ended_unattended">
                                Đã kết thúc & Chưa điểm danh
                            </option>
                            <option value="not_started">Chưa bắt đầu</option>
                        </select>
                    </div>
                </div>

                {sessions.length === 0 ? (
                    <p className={s.emptyText}>
                        Không có thông tin buổi học nào cho lớp học này.
                    </p>
                ) : filteredSessions.length === 0 ? (
                    <p className={s.emptyText}>
                        Không tìm thấy buổi học nào phù hợp với bộ lọc đã chọn.
                    </p>
                ) : (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '16px',
                        }}
                    >
                        {paginatedSessions.map((session: any) => {
                            const sessionDate = new Date(session.session_date)
                            const now = new Date()
                            const normalizedStatus = String(
                                session.status || ''
                            ).toLowerCase()
                            const isSessionEnded =
                                normalizedStatus === 'completed' ||
                                normalizedStatus === 'cancelled'
                            const isCompleted =
                                isSessionEnded || session.attendance_taken
                            const isQrActive =
                                session.qr_token &&
                                session.qr_expires_at &&
                                new Date(session.qr_expires_at).getTime() >
                                    now.getTime()

                            return (
                                <div
                                    key={session.id}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: '16px',
                                        borderRadius: '12px',
                                        border: '1px solid #e2e8f0',
                                        backgroundColor: '#f8fafc',
                                        flexWrap: 'wrap',
                                        gap: '12px',
                                    }}
                                >
                                    <div>
                                        <div
                                            style={{
                                                fontSize: '15px',
                                                fontWeight: '600',
                                                color: '#1e293b',
                                                marginBottom: '4px',
                                            }}
                                        >
                                            {session.topic ||
                                                session.title ||
                                                'Buổi học'}
                                        </div>
                                        <div
                                            style={{
                                                fontSize: '13px',
                                                color: '#64748b',
                                                display: 'flex',
                                                gap: '12px',
                                                alignItems: 'center',
                                            }}
                                        >
                                            <span
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                }}
                                            >
                                                <svg
                                                    width="14"
                                                    height="14"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <rect
                                                        x="3"
                                                        y="4"
                                                        width="18"
                                                        height="18"
                                                        rx="2"
                                                        ry="2"
                                                    />
                                                    <line
                                                        x1="16"
                                                        y1="2"
                                                        x2="16"
                                                        y2="6"
                                                    />
                                                    <line
                                                        x1="8"
                                                        y1="2"
                                                        x2="8"
                                                        y2="6"
                                                    />
                                                    <line
                                                        x1="3"
                                                        y1="10"
                                                        x2="21"
                                                        y2="10"
                                                    />
                                                </svg>
                                                {sessionDate.toLocaleDateString(
                                                    'vi-VN'
                                                )}
                                            </span>
                                            <span
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                }}
                                            >
                                                <svg
                                                    width="14"
                                                    height="14"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <circle
                                                        cx="12"
                                                        cy="12"
                                                        r="10"
                                                    />
                                                    <polyline points="12 6 12 12 16 14" />
                                                </svg>
                                                {session.start_time?.slice(
                                                    0,
                                                    5
                                                )}{' '}
                                                -{' '}
                                                {session.end_time?.slice(0, 5)}
                                            </span>
                                            {isCompleted && (
                                                <span
                                                    style={{
                                                        color: '#16a34a',
                                                        fontWeight: '600',
                                                        backgroundColor:
                                                            '#dcfce7',
                                                        padding: '2px 8px',
                                                        borderRadius: '6px',
                                                        fontSize: '11px',
                                                    }}
                                                >
                                                    Đã điểm danh
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div
                                        style={{
                                            display: 'flex',
                                            gap: '8px',
                                            alignItems: 'center',
                                        }}
                                    >
                                        {/* QR Code Actions */}
                                        {isQrActive ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onOpenQrModal(session)
                                                }
                                                style={{
                                                    padding: '8px 14px',
                                                    borderRadius: '8px',
                                                    border: '1px solid #10b981',
                                                    backgroundColor: '#ecfdf5',
                                                    color: '#047857',
                                                    fontSize: '13px',
                                                    fontWeight: '600',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                Xem mã QR
                                            </button>
                                        ) : (
                                            !isSessionEnded && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onGenerateQr(session.id)
                                                    }
                                                    disabled={isGeneratingQr}
                                                    style={{
                                                        padding: '8px 14px',
                                                        borderRadius: '8px',
                                                        border: '1px solid #cbd5e1',
                                                        backgroundColor: '#fff',
                                                        color: '#334155',
                                                        fontSize: '13px',
                                                        fontWeight: '600',
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    Tạo mã QR
                                                </button>
                                            )
                                        )}

                                        {/* Substitution Action */}
                                        {!isCompleted && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onOpenSubstitutionModal(
                                                        session
                                                    )
                                                }
                                                style={{
                                                    padding: '8px 14px',
                                                    borderRadius: '8px',
                                                    border: '1px solid #cbd5e1',
                                                    backgroundColor: '#fff',
                                                    color: '#475569',
                                                    fontSize: '13px',
                                                    fontWeight: '600',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                Dạy thế
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() =>
                                                onOpenAttendanceModal(session)
                                            }
                                            style={
                                                isSessionEnded
                                                    ? {
                                                          padding: '8px 14px',
                                                          borderRadius: '8px',
                                                          border: '1px solid rgba(23, 86, 118, 0.3)',
                                                          backgroundColor:
                                                              'rgba(23, 86, 118, 0.06)',
                                                          color: 'var(--color-brand-primary, #175676)',
                                                          fontSize: '13px',
                                                          fontWeight: '600',
                                                          cursor: 'pointer',
                                                      }
                                                    : {
                                                          padding: '8px 14px',
                                                          borderRadius: '8px',
                                                          border: 'none',
                                                          backgroundColor:
                                                              'var(--color-brand-primary, #175676)',
                                                          color: '#fff',
                                                          fontSize: '13px',
                                                          fontWeight: '600',
                                                          cursor: 'pointer',
                                                      }
                                            }
                                        >
                                            {isSessionEnded
                                                ? 'Ghi chú'
                                                : 'Điểm danh'}
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div style={{ marginTop: '24px' }}>
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={setCurrentPage}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}

export default ClassScheduleTab
