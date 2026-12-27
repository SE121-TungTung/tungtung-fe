import { useState, useMemo, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    generateQrToken,
    getSessionAttendance,
    type AttendanceRecord,
} from '@/lib/attendance'
import { useDialog } from '@/hooks/useDialog'

interface QrModalSession {
    id?: string
    session_id?: string
    qr_token?: string | null
    qr_expires_at?: string | null
    qr_svg_data_uri?: string | null
    class_name?: string
    topic?: string | null
}

interface QrCodeModalProps {
    session: QrModalSession
    onClose: () => void
}

function getStatusLabel(status: string): string {
    switch (status) {
        case 'present':
            return 'Có mặt'
        case 'late':
            return 'Muộn'
        case 'absent':
            return 'Vắng'
        case 'excused':
            return 'Có phép'
        default:
            return status
    }
}

function getStatusStyle(status: string): { bg: string; fg: string } {
    switch (status) {
        case 'present':
            return { bg: '#dcfce7', fg: '#166534' }
        case 'late':
            return { bg: '#fef3c7', fg: '#92400e' }
        case 'absent':
            return { bg: '#fee2e2', fg: '#991b1b' }
        case 'excused':
            return { bg: '#dbeafe', fg: '#1e40af' }
        default:
            return { bg: '#f1f5f9', fg: '#475569' }
    }
}

export function QrCodeModal({ session, onClose }: QrCodeModalProps) {
    const queryClient = useQueryClient()
    const { alert } = useDialog()
    const sessionId = session.session_id || session.id || ''

    const [copied, setCopied] = useState(false)
    const [qrToken, setQrToken] = useState(session.qr_token || '')
    const [qrExpiresAtString, setQrExpiresAtString] = useState(
        session.qr_expires_at || ''
    )
    const [qrSvgDataUri, setQrSvgDataUri] = useState<string | null>(
        session.qr_svg_data_uri || null
    )

    useEffect(() => {
        setQrToken(session.qr_token || '')
        setQrExpiresAtString(session.qr_expires_at || '')
        setQrSvgDataUri(session.qr_svg_data_uri || null)
    }, [session.qr_token, session.qr_expires_at, session.qr_svg_data_uri])

    const qrExpiresAt = useMemo(() => {
        return qrExpiresAtString ? new Date(qrExpiresAtString) : null
    }, [qrExpiresAtString])

    const [timeLeft, setTimeLeft] = useState('')

    useEffect(() => {
        if (!qrExpiresAt) return
        const updateTimer = () => {
            const now = new Date()
            const diff = qrExpiresAt.getTime() - now.getTime()
            if (diff <= 0) {
                setTimeLeft('Đã hết hạn')
            } else {
                const minutes = Math.floor(diff / 60000)
                const seconds = Math.floor((diff % 60000) / 1000)
                setTimeLeft(`${minutes}:${seconds.toString().padStart(2, '0')}`)
            }
        }
        updateTimer()
        const interval = setInterval(updateTimer, 1000)
        return () => clearInterval(interval)
    }, [qrExpiresAt])

    const { data: liveAttendance = [] } = useQuery<AttendanceRecord[]>({
        queryKey: ['session-attendance', sessionId],
        queryFn: () => getSessionAttendance(sessionId),
        enabled: Boolean(sessionId),
        refetchInterval: 4000,
    })

    const checkedInRecords = useMemo(
        () => liveAttendance.filter((r) => Boolean(r.check_in_time)),
        [liveAttendance]
    )

    const rotateMutation = useMutation({
        mutationFn: () => generateQrToken(sessionId),
        onSuccess: (res) => {
            setQrToken(res.qr_token)
            setQrExpiresAtString(res.expires_at)
            setQrSvgDataUri(res.qr_svg_data_uri || null)
            queryClient.invalidateQueries({ queryKey: ['teacher-schedule'] })
            queryClient.invalidateQueries({ queryKey: ['my-classes'] })
        },
        onError: (err: Error) => {
            alert(err?.message || 'Không thể làm mới mã QR.', 'Lỗi')
        },
    })

    const handleCopy = () => {
        navigator.clipboard.writeText(qrToken)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    return (
        <div style={{ textAlign: 'center', padding: '8px' }}>
            <h2
                style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    marginBottom: '6px',
                    color: '#1e293b',
                }}
            >
                Mã QR Điểm Danh Tự Động
            </h2>
            <p
                style={{
                    fontSize: '13px',
                    color: '#64748b',
                    marginBottom: '18px',
                }}
            >
                {session.class_name
                    ? `${session.class_name}${session.topic ? ` · ${session.topic}` : ''}`
                    : 'Học viên quét mã bên dưới hoặc nhập mã token để tự điểm danh.'}
            </p>

            <div
                style={{
                    width: '236px',
                    height: '236px',
                    margin: '0 auto 16px',
                    padding: '10px',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    backgroundColor: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(23, 86, 118, 0.08)',
                }}
            >
                {qrSvgDataUri ? (
                    <img
                        src={qrSvgDataUri}
                        alt="Mã QR điểm danh cục bộ"
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                        }}
                    />
                ) : (
                    <div
                        style={{
                            color: '#64748b',
                            fontSize: '13px',
                            padding: '12px',
                        }}
                    >
                        {qrToken
                            ? 'Bấm "Làm mới mã QR" để tạo ảnh QR cục bộ.'
                            : 'Mã QR chưa được khởi tạo.'}
                    </div>
                )}
            </div>

            {qrExpiresAt && (
                <div style={{ marginBottom: '14px' }}>
                    <span style={{ fontSize: '13px', color: '#64748b' }}>
                        Thời gian còn lại:{' '}
                    </span>
                    <span
                        style={{
                            fontSize: '15px',
                            fontWeight: 700,
                            color:
                                timeLeft === 'Đã hết hạn'
                                    ? '#991b1b'
                                    : '#065f46',
                            backgroundColor:
                                timeLeft === 'Đã hết hạn'
                                    ? '#fef2f2'
                                    : '#ecfdf5',
                            padding: '3px 12px',
                            borderRadius: '20px',
                        }}
                    >
                        {timeLeft}
                    </span>
                </div>
            )}

            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    backgroundColor: '#f8fafc',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    marginBottom: '14px',
                }}
            >
                <span
                    style={{
                        fontSize: '12px',
                        color: '#475569',
                        fontWeight: 600,
                        fontFamily: 'monospace',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                        textAlign: 'left',
                    }}
                >
                    {qrToken || '—'}
                </span>
                <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!qrToken}
                    style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: copied ? '#10b981' : '#175676',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: qrToken ? 'pointer' : 'not-allowed',
                        minWidth: '72px',
                    }}
                >
                    {copied ? 'Đã copy' : 'Copy'}
                </button>
                {sessionId && (
                    <button
                        type="button"
                        onClick={() => rotateMutation.mutate()}
                        disabled={rotateMutation.isPending}
                        style={{
                            padding: '6px 10px',
                            borderRadius: '6px',
                            border: '1px solid rgba(23, 86, 118, 0.35)',
                            backgroundColor: '#fff',
                            color: '#175676',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {rotateMutation.isPending
                            ? 'Đang tạo...'
                            : 'Làm mới mã QR'}
                    </button>
                )}
            </div>

            {sessionId && (
                <div
                    style={{
                        textAlign: 'left',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '12px',
                        marginBottom: '16px',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '8px',
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#1e293b',
                        }}
                    >
                        <span>Trạng thái điểm danh trực tiếp</span>
                        <span style={{ color: '#175676' }}>
                            {checkedInRecords.length}/{liveAttendance.length}{' '}
                            học viên
                        </span>
                    </div>
                    {checkedInRecords.length === 0 ? (
                        <div
                            style={{
                                fontSize: '12px',
                                color: '#64748b',
                                padding: '6px 0',
                            }}
                        >
                            Chưa có học viên nào quét mã điểm danh.
                        </div>
                    ) : (
                        <div
                            style={{
                                maxHeight: '140px',
                                overflowY: 'auto',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                            }}
                        >
                            {checkedInRecords.map((rec) => {
                                const badge = getStatusStyle(rec.status)
                                return (
                                    <div
                                        key={rec.student_id}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            fontSize: '12.5px',
                                            background: '#fff',
                                            padding: '6px 10px',
                                            borderRadius: '8px',
                                            border: '1px solid #e2e8f0',
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontWeight: 500,
                                                color: '#1e293b',
                                            }}
                                        >
                                            {rec.student_name || rec.student_id}
                                        </span>
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                            }}
                                        >
                                            {rec.check_in_time && (
                                                <span
                                                    style={{
                                                        color: '#64748b',
                                                        fontSize: '11.5px',
                                                    }}
                                                >
                                                    {new Date(
                                                        rec.check_in_time
                                                    ).toLocaleTimeString(
                                                        'vi-VN',
                                                        {
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        }
                                                    )}
                                                </span>
                                            )}
                                            <span
                                                style={{
                                                    padding: '2px 8px',
                                                    borderRadius: '999px',
                                                    fontSize: '11px',
                                                    fontWeight: 600,
                                                    backgroundColor: badge.bg,
                                                    color: badge.fg,
                                                }}
                                            >
                                                {getStatusLabel(rec.status)}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            )}

            <button
                type="button"
                onClick={onClose}
                style={{
                    width: '100%',
                    padding: '11px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    fontWeight: 600,
                    cursor: 'pointer',
                }}
            >
                Đóng
            </button>
        </div>
    )
}

export default QrCodeModal
