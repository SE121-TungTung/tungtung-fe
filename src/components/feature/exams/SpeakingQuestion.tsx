import { useState, useRef, useCallback, useEffect } from 'react'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import s from './SpeakingQuestion.module.css'
import { useDialog } from '@/hooks/useDialog'

interface SpeakingQuestionProps {
    questionId: string
    globalNumber: number
    questionText: string
    audioUrl?: string | null
    onUpload?: (
        questionId: string,
        audioBlob: Blob,
        duration: number
    ) => Promise<void>
    onReRecord?: (questionId: string) => void
    recommendedSeconds?: number
    uploadStatus?: 'idle' | 'uploading' | 'uploaded' | 'error'
    uploadError?: string
    uploadedAudioUrl?: string
    registerRef: (id: string, el: HTMLElement | null) => void
}

const DEFAULT_METER_BARS = [18, 28, 40, 52, 66, 54, 42, 32, 46, 24]

function getSupportedAudioMimeType(): string | undefined {
    if (typeof MediaRecorder === 'undefined') return undefined
    const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
    ]
    return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}

function formatDurationMs(ms: number): string {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}:${secs.toString().padStart(2, '0')}`
}

function formatDurationSeconds(seconds: number): string {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
}

export const SpeakingQuestion = ({
    questionId,
    globalNumber,
    questionText,
    audioUrl,
    onUpload,
    onReRecord,
    recommendedSeconds,
    uploadStatus = 'idle',
    uploadError,
    uploadedAudioUrl,
    registerRef,
}: SpeakingQuestionProps) => {
    const { alert } = useDialog()

    const [isRecording, setIsRecording] = useState(false)
    const [recordingTime, setRecordingTime] = useState(0)
    const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null)
    const [meterLevels, setMeterLevels] = useState<number[]>(DEFAULT_METER_BARS)

    const mediaRecorderRef = useRef<MediaRecorder | null>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const chunksRef = useRef<Blob[]>([])
    const timerRef = useRef<number | null>(null)
    const startTimeRef = useRef<number>(0)
    const audioCtxRef = useRef<AudioContext | null>(null)
    const rafRef = useRef<number | null>(null)
    const localUrlRef = useRef<string | null>(null)

    const stopAudioVisualizer = useCallback(() => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current)
            rafRef.current = null
        }
        if (audioCtxRef.current) {
            audioCtxRef.current.close().catch(() => {})
            audioCtxRef.current = null
        }
        setMeterLevels(DEFAULT_METER_BARS)
    }, [])

    const stopActiveResources = useCallback(() => {
        if (timerRef.current !== null) {
            clearInterval(timerRef.current)
            timerRef.current = null
        }
        if (
            mediaRecorderRef.current &&
            mediaRecorderRef.current.state !== 'inactive'
        ) {
            try {
                mediaRecorderRef.current.stop()
            } catch {
                // Ignore if already stopped during unmount
            }
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop())
            streamRef.current = null
        }
        stopAudioVisualizer()
    }, [stopAudioVisualizer])

    useEffect(() => {
        localUrlRef.current = localAudioUrl
    }, [localAudioUrl])

    useEffect(() => {
        return () => {
            stopActiveResources()
            if (localUrlRef.current) {
                URL.revokeObjectURL(localUrlRef.current)
            }
        }
    }, [stopActiveResources])

    const startAudioVisualizer = useCallback((stream: MediaStream) => {
        try {
            const AudioCtx =
                window.AudioContext ||
                (
                    window as unknown as {
                        webkitAudioContext?: typeof AudioContext
                    }
                ).webkitAudioContext
            if (!AudioCtx) return

            const ctx = new AudioCtx()
            const source = ctx.createMediaStreamSource(stream)
            const analyser = ctx.createAnalyser()
            analyser.fftSize = 64
            source.connect(analyser)
            audioCtxRef.current = ctx

            const dataArray = new Uint8Array(analyser.frequencyBinCount)

            const tick = () => {
                analyser.getByteFrequencyData(dataArray)
                const bars = Array.from({ length: 10 }, (_, idx) => {
                    const binIdx = Math.min(dataArray.length - 1, idx * 2)
                    const raw = dataArray[binIdx] || 0
                    return Math.max(16, Math.round((raw / 255) * 100))
                })
                setMeterLevels(bars)
                rafRef.current = requestAnimationFrame(tick)
            }

            rafRef.current = requestAnimationFrame(tick)
        } catch {
            // Graceful fallback to static visual bars if AudioContext is restricted
            setMeterLevels(DEFAULT_METER_BARS)
        }
    }, [])

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 44100,
                },
            })

            streamRef.current = stream
            const mimeType = getSupportedAudioMimeType()
            const mediaRecorder = mimeType
                ? new MediaRecorder(stream, { mimeType })
                : new MediaRecorder(stream)

            mediaRecorderRef.current = mediaRecorder
            chunksRef.current = []

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data)
                }
            }

            mediaRecorder.onstop = async () => {
                const blobType = mimeType || 'audio/webm'
                const blob = new Blob(chunksRef.current, { type: blobType })
                const url = URL.createObjectURL(blob)

                setLocalAudioUrl((prev) => {
                    if (prev) URL.revokeObjectURL(prev)
                    return url
                })

                stopAudioVisualizer()

                if (streamRef.current) {
                    streamRef.current
                        .getTracks()
                        .forEach((track) => track.stop())
                    streamRef.current = null
                }

                const duration = Math.max(
                    1,
                    Math.floor((Date.now() - startTimeRef.current) / 1000)
                )
                if (onUpload) {
                    try {
                        await onUpload(questionId, blob, duration)
                    } catch (error) {
                        console.error('Upload failed:', error)
                    }
                }
            }

            mediaRecorder.start()
            setIsRecording(true)
            setRecordingTime(0)
            startTimeRef.current = Date.now()
            startAudioVisualizer(stream)

            timerRef.current = window.setInterval(() => {
                setRecordingTime(Date.now() - startTimeRef.current)
            }, 100)
        } catch (error) {
            console.error('Failed to start recording:', error)
            alert('Could not access microphone. Please check permissions.')
        }
    }, [questionId, onUpload, alert, startAudioVisualizer, stopAudioVisualizer])

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop()
            setIsRecording(false)

            if (timerRef.current !== null) {
                clearInterval(timerRef.current)
                timerRef.current = null
            }
        }
    }, [isRecording])

    const reRecord = useCallback(() => {
        setLocalAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev)
            return null
        })
        setRecordingTime(0)
        onReRecord?.(questionId)
    }, [onReRecord, questionId])

    const hasRecordedAudio = Boolean(localAudioUrl || uploadedAudioUrl)
    const audioToPlay = uploadedAudioUrl || localAudioUrl || audioUrl

    const statusBadge = (() => {
        if (isRecording) {
            return {
                label: 'Recording',
                toneClass: s.statusPillRecording,
            }
        }
        if (uploadStatus === 'uploading') {
            return {
                label: 'Uploading...',
                toneClass: s.statusPillUploading,
            }
        }
        if (uploadStatus === 'uploaded') {
            return {
                label: 'Recorded',
                toneClass: s.statusPillSuccess,
            }
        }
        if (uploadStatus === 'error') {
            return {
                label: 'Upload failed',
                toneClass: s.statusPillError,
            }
        }
        return {
            label: 'Ready',
            toneClass: s.statusPillIdle,
        }
    })()

    const cardStateClass = isRecording
        ? s.questionCardRecording
        : uploadStatus === 'uploaded'
          ? s.questionCardDone
          : ''

    return (
        <div
            ref={(el) => registerRef(questionId, el)}
            className={`${s.questionCard} ${cardStateClass}`}
        >
            {/* Question Header */}
            <div className={s.questionHeader}>
                <div className={s.questionTitleGroup}>
                    <span className={s.questionNumber}>
                        Question {globalNumber}
                    </span>
                    {recommendedSeconds && (
                        <span className={s.recommendedPill}>
                            Suggested{' '}
                            {formatDurationSeconds(recommendedSeconds)}
                        </span>
                    )}
                </div>

                <span
                    className={`${s.statusPill} ${statusBadge.toneClass}`}
                    aria-live="polite"
                >
                    {isRecording && (
                        <span className={s.statusLiveDot} aria-hidden="true" />
                    )}
                    {uploadStatus === 'uploaded' && !isRecording && (
                        <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <polyline points="20 6 9 17 4 12" />
                        </svg>
                    )}
                    {uploadStatus === 'uploading' && !isRecording && (
                        <span className={s.miniSpinner} aria-hidden="true" />
                    )}
                    {uploadStatus === 'error' && !isRecording && (
                        <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                    )}
                    <span>{statusBadge.label}</span>
                </span>
            </div>

            {/* Question Text */}
            {questionText && (
                <div className={s.questionText}>{questionText}</div>
            )}

            {/* Recording Controls */}
            <div className={s.recordingControls}>
                {!isRecording &&
                    !hasRecordedAudio &&
                    uploadStatus !== 'uploading' && (
                        <div className={s.idleActionRow}>
                            <ButtonPrimary
                                onClick={startRecording}
                                tone="brand"
                                leftIcon={
                                    <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.1"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                        <line x1="12" y1="19" x2="12" y2="23" />
                                        <line x1="8" y1="23" x2="16" y2="23" />
                                    </svg>
                                }
                            >
                                Start Recording
                            </ButtonPrimary>
                        </div>
                    )}

                {isRecording && (
                    <div className={s.recordingStudioBar}>
                        <div className={s.recordingStudioMeta}>
                            <span
                                className={s.recordingDot}
                                aria-hidden="true"
                            />
                            <span className={s.recordingTimerText}>
                                {formatDurationMs(recordingTime)}
                            </span>
                            {recommendedSeconds && (
                                <span className={s.recordingTargetText}>
                                    /{' '}
                                    {formatDurationSeconds(recommendedSeconds)}
                                </span>
                            )}
                        </div>

                        <div className={s.waveformBars} aria-hidden="true">
                            {meterLevels.map((level, idx) => (
                                <span
                                    key={idx}
                                    className={s.waveBar}
                                    style={{ height: `${level}%` }}
                                />
                            ))}
                        </div>

                        <ButtonPrimary
                            onClick={stopRecording}
                            tone="danger"
                            variant="solid"
                            leftIcon={
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="6"
                                        y="6"
                                        width="12"
                                        height="12"
                                        rx="2"
                                    />
                                </svg>
                            }
                        >
                            Stop Recording
                        </ButtonPrimary>
                    </div>
                )}

                {hasRecordedAudio && !isRecording && (
                    <div className={s.playbackSection}>
                        <div className={s.audioPlayerFrame}>
                            <audio
                                controls
                                src={audioToPlay || undefined}
                                className={s.audioPlayer}
                            />
                        </div>

                        {uploadStatus !== 'uploading' && (
                            <ButtonGhost
                                onClick={reRecord}
                                size="sm"
                                leftIcon={
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.1"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <polyline points="1 4 1 10 7 10" />
                                        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                                    </svg>
                                }
                            >
                                Re-record
                            </ButtonGhost>
                        )}
                    </div>
                )}
            </div>

            {/* Upload Status Messages */}
            {uploadStatus === 'uploading' && (
                <div className={s.uploadingMessage} role="status">
                    <span className={s.miniSpinner} aria-hidden="true" />
                    <span>Uploading your audio response...</span>
                </div>
            )}

            {uploadStatus === 'uploaded' && !isRecording && (
                <div className={s.successMessage} role="status">
                    <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>
                        Audio response uploaded. You can proceed or re-record
                        anytime before submitting.
                    </span>
                </div>
            )}

            {uploadStatus === 'error' && uploadError && (
                <div className={s.errorMessage} role="alert">
                    <div className={s.errorContent}>
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span>Upload failed: {uploadError}</span>
                    </div>
                    <ButtonGhost onClick={reRecord} size="sm">
                        Try Again
                    </ButtonGhost>
                </div>
            )}
        </div>
    )
}
