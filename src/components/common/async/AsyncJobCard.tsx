import React, { useState, useEffect, useRef } from 'react'
import Card from '@/components/common/card/Card'
import { ButtonPrimary } from '../button/ButtonPrimary'
import ButtonGhost from '../button/ButtonGhost'
import {
    StatusBadge,
    type StatusBadgeVariant,
} from '@/components/common/typography/StatusBadge'
import { useUIStore } from '@/stores/ui.store'
import s from './AsyncJobCard.module.css'

export interface AsyncJobHandlerProps {
    title: string
    description?: string
    onStart: () => Promise<string> // Returns jobId
    pollJob: (jobId: string) => Promise<{
        status: string
        processed?: number
        total?: number
        error?: string
    }>
    onSuccess: () => void
    buttonText?: string
    successButtonText?: string
    resetKey?: string | number
    disabled?: boolean
    disabledHint?: string
}

type AsyncJobState =
    'IDLE' | 'STARTING' | 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

function isValidState(value: string): value is AsyncJobState {
    return (
        value === 'IDLE' ||
        value === 'STARTING' ||
        value === 'PENDING' ||
        value === 'PROCESSING' ||
        value === 'COMPLETED' ||
        value === 'FAILED'
    )
}

function CheckCircleIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M20 6 9 17l-5-5" />
        </svg>
    )
}

function AlertTriangleIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
    )
}

function XCircleIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="12" cy="12" r="9" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
    )
}

export const AsyncJobCard: React.FC<AsyncJobHandlerProps> = ({
    title,
    description,
    onStart,
    pollJob,
    onSuccess,
    buttonText = 'Bắt đầu',
    successButtonText = 'Tiếp tục',
    resetKey,
    disabled = false,
    disabledHint,
}) => {
    const theme = useUIStore((st) => st.theme)
    const cardMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [jobId, setJobId] = useState<string | null>(null)
    const [status, setStatus] = useState<AsyncJobState>('IDLE')
    const [progress, setProgress] = useState({ processed: 0, total: 0 })
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const prevResetKeyRef = useRef<string | number | undefined>(resetKey)

    useEffect(() => {
        if (prevResetKeyRef.current !== resetKey) {
            prevResetKeyRef.current = resetKey
            setJobId(null)
            setStatus('IDLE')
            setProgress({ processed: 0, total: 0 })
            setErrorMsg(null)
        }
    }, [resetKey])

    const handleStart = async () => {
        setStatus('STARTING')
        setErrorMsg(null)
        setProgress({ processed: 0, total: 0 })
        try {
            const id = await onStart()
            setJobId(id)
            setStatus('PENDING')
        } catch (err: unknown) {
            setStatus('FAILED')
            setErrorMsg(
                err instanceof Error ? err.message : 'Lỗi khởi tạo tác vụ'
            )
        }
    }

    useEffect(() => {
        if (!jobId || status === 'COMPLETED' || status === 'FAILED') return

        let active = true
        const timer = window.setInterval(async () => {
            try {
                const res = await pollJob(jobId)
                if (!active) return
                const nextStatus = isValidState(res.status)
                    ? res.status
                    : 'PROCESSING'
                setStatus(nextStatus)
                setProgress({
                    processed: res.processed ?? 0,
                    total: res.total ?? 0,
                })
                if (nextStatus === 'COMPLETED') {
                    window.clearInterval(timer)
                    if (res.error) {
                        setErrorMsg(res.error)
                    }
                } else if (nextStatus === 'FAILED') {
                    window.clearInterval(timer)
                    setErrorMsg(res.error || 'Tác vụ thất bại trên máy chủ')
                }
            } catch (err) {
                console.error('Poll error', err)
            }
        }, 3000)

        return () => {
            active = false
            window.clearInterval(timer)
        }
    }, [jobId, status, pollJob])

    const hasWarning =
        status === 'COMPLETED' &&
        (Boolean(errorMsg) || progress.processed < progress.total)

    const badgeMeta: { label: string; variant: StatusBadgeVariant } =
        status === 'IDLE'
            ? { label: 'Sẵn sàng', variant: 'neutral' }
            : status === 'STARTING'
              ? { label: 'Đang khởi tạo', variant: 'info' }
              : status === 'PENDING' || status === 'PROCESSING'
                ? { label: 'Đang xử lý', variant: 'info' }
                : status === 'FAILED'
                  ? { label: 'Thất bại', variant: 'danger' }
                  : hasWarning
                    ? { label: 'Có cảnh báo', variant: 'warning' }
                    : { label: 'Hoàn tất', variant: 'success' }

    const percent =
        progress.total > 0
            ? Math.min(
                  100,
                  Math.round((progress.processed / progress.total) * 100)
              )
            : 0
    const isIndeterminate =
        status === 'STARTING' ||
        ((status === 'PENDING' || status === 'PROCESSING') &&
            progress.total === 0)

    return (
        <Card variant="glass" mode={cardMode} className={s.card}>
            <div className={s.inner}>
                <div className={s.header}>
                    <div className={s.headerText}>
                        <h3 className={s.title}>{title}</h3>
                        {description && (
                            <p className={s.description}>{description}</p>
                        )}
                    </div>
                    <StatusBadge
                        variant={badgeMeta.variant}
                        size="sm"
                        label={badgeMeta.label}
                    />
                </div>

                {status === 'IDLE' && (
                    <div className={s.idleFooter}>
                        <div className={s.idleActions}>
                            <ButtonPrimary
                                size="sm"
                                onClick={() => void handleStart()}
                                disabled={disabled}
                            >
                                {buttonText}
                            </ButtonPrimary>
                            {disabled && disabledHint && (
                                <p className={s.disabledHint}>{disabledHint}</p>
                            )}
                        </div>
                    </div>
                )}

                {(status === 'STARTING' ||
                    status === 'PENDING' ||
                    status === 'PROCESSING') && (
                    <div className={s.progressBox}>
                        <div className={s.progressTop}>
                            <span className={s.progressLabel}>
                                {status === 'STARTING'
                                    ? 'Đang khởi tạo tác vụ...'
                                    : 'Đang xử lý dữ liệu...'}
                            </span>
                            {!isIndeterminate && (
                                <span className={s.progressPercent}>
                                    {percent}%
                                </span>
                            )}
                        </div>
                        <div
                            className={s.progressTrack}
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={
                                isIndeterminate ? undefined : percent
                            }
                        >
                            <div
                                className={`${s.progressFill} ${isIndeterminate ? s.progressFillIndeterminate : ''}`}
                                style={
                                    isIndeterminate
                                        ? undefined
                                        : { width: `${percent}%` }
                                }
                            />
                        </div>
                        <span className={s.progressMeta}>
                            Tiến độ: {progress.processed} /{' '}
                            {progress.total || '?'} mục
                        </span>
                    </div>
                )}

                {status === 'COMPLETED' && (
                    <>
                        <div
                            className={`${s.resultBox} ${hasWarning ? s.resultWarning : s.resultSuccess}`}
                        >
                            <div className={s.resultHeader}>
                                <span
                                    className={`${s.resultIcon} ${hasWarning ? s.resultIconWarning : s.resultIconSuccess}`}
                                >
                                    {hasWarning ? (
                                        <AlertTriangleIcon />
                                    ) : (
                                        <CheckCircleIcon />
                                    )}
                                </span>
                                <div className={s.resultText}>
                                    <p className={s.resultTitle}>
                                        {hasWarning
                                            ? `Hoàn tất có cảnh báo (${progress.processed}/${progress.total})`
                                            : `Hoàn tất xử lý (${progress.processed}/${progress.total} mục)`}
                                    </p>
                                    <p className={s.resultSub}>
                                        {hasWarning
                                            ? 'Một số mục gặp cảnh báo trong lúc xử lý. Vui lòng rà soát chi tiết bên dưới.'
                                            : 'Toàn bộ dữ liệu đã được cập nhật. Bạn có thể chuyển sang bước tiếp theo.'}
                                    </p>
                                </div>
                            </div>
                            {hasWarning && errorMsg && (
                                <pre className={s.errorLog}>{errorMsg}</pre>
                            )}
                        </div>
                        <div className={s.actionRow}>
                            <ButtonGhost
                                size="sm"
                                mode={cardMode}
                                onClick={() => void handleStart()}
                                disabled={disabled}
                            >
                                Chạy lại
                            </ButtonGhost>
                            <ButtonPrimary size="sm" onClick={onSuccess}>
                                {successButtonText}
                            </ButtonPrimary>
                        </div>
                    </>
                )}

                {status === 'FAILED' && (
                    <>
                        <div className={`${s.resultBox} ${s.resultDanger}`}>
                            <div className={s.resultHeader}>
                                <span
                                    className={`${s.resultIcon} ${s.resultIconDanger}`}
                                >
                                    <XCircleIcon />
                                </span>
                                <div className={s.resultText}>
                                    <p className={s.resultTitle}>
                                        Không thể hoàn tất tác vụ
                                    </p>
                                    <p className={s.resultSub}>
                                        {errorMsg || 'Xử lý thất bại.'}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className={s.actionRow}>
                            <ButtonPrimary
                                size="sm"
                                onClick={() => void handleStart()}
                                disabled={disabled}
                            >
                                Thử lại
                            </ButtonPrimary>
                        </div>
                    </>
                )}
            </div>
        </Card>
    )
}
