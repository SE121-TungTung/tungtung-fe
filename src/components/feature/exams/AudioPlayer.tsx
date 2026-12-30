import { useRef, useState, useEffect, type CSSProperties } from 'react'
import s from './AudioPlayer.module.css'

export interface AudioPlayerProps {
    audioUrl: string | null
    onTimeUpdate?: (currentTime: number) => void
    onPlayingChange?: (playing: boolean) => void
    showTranscript?: boolean
    transcript?: string | null
    mode?: 'exam' | 'practice'
    allowSeek?: boolean
    allowSpeedControl?: boolean
    compact?: boolean
    trackLabel?: string
    storageKey?: string
}

function readSavedPositions(storageKey?: string): Record<string, number> {
    if (!storageKey || typeof window === 'undefined') return {}
    try {
        const raw = localStorage.getItem(`${storageKey}_pos`)
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
        return {}
    }
}

function writeSavedPosition(
    storageKey: string | undefined,
    url: string | null,
    seconds: number | null
) {
    if (!storageKey || !url || typeof window === 'undefined') return
    try {
        const map = readSavedPositions(storageKey)
        if (seconds === null || !Number.isFinite(seconds) || seconds <= 1) {
            delete map[url]
        } else {
            map[url] = Math.floor(seconds)
        }
        localStorage.setItem(`${storageKey}_pos`, JSON.stringify(map))
    } catch {
        // ignore quota errors
    }
}

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const

type SliderCssVars = CSSProperties & {
    '--slider-ratio'?: number
    '--attr-min'?: string
    '--attr-max'?: string
    '--control-value'?: string
}

export function AudioPlayer({
    audioUrl,
    onTimeUpdate,
    onPlayingChange,
    showTranscript = false,
    transcript,
    mode = 'practice',
    allowSeek,
    allowSpeedControl,
    compact = false,
    trackLabel,
    storageKey,
}: AudioPlayerProps) {
    const audioRef = useRef<HTMLAudioElement>(null)
    const finishedUrlsRef = useRef<Set<string>>(new Set())
    const lastSavedSecRef = useRef<number>(-1)
    const onPlayingChangeRef = useRef(onPlayingChange)
    onPlayingChangeRef.current = onPlayingChange
    const onTimeUpdateRef = useRef(onTimeUpdate)
    onTimeUpdateRef.current = onTimeUpdate

    const isExamMode = mode === 'exam'
    const canSeek = allowSeek ?? !isExamMode
    const canChangeSpeed = allowSpeedControl ?? !isExamMode

    const [isPlaying, setIsPlaying] = useState(false)
    const [currentTime, setCurrentTime] = useState(0)
    const [duration, setDuration] = useState(0)
    const [volume, setVolume] = useState(1)
    const [isMuted, setIsMuted] = useState(false)
    const [playbackRate, setPlaybackRate] = useState(1)
    const [showTranscriptText, setShowTranscriptText] = useState(false)
    const [hasFinishedExamTrack, setHasFinishedExamTrack] = useState(false)
    const [audioError, setAudioError] = useState(false)
    const [resumedFromSec, setResumedFromSec] = useState<number | null>(null)

    const playbackRateRef = useRef(playbackRate)
    playbackRateRef.current = playbackRate
    const isExamModeRef = useRef(isExamMode)
    isExamModeRef.current = isExamMode

    // Sync persisted finished state when exam mode or source changes without resetting duration/playback
    useEffect(() => {
        if (!isExamMode || !audioUrl) {
            setHasFinishedExamTrack(false)
            return
        }
        let persistedFinished = false
        if (storageKey && typeof window !== 'undefined') {
            try {
                const raw = localStorage.getItem(storageKey)
                if (raw) {
                    const parsed = JSON.parse(raw)
                    if (Array.isArray(parsed)) {
                        const nextSet = new Set(
                            parsed.filter(
                                (u): u is string => typeof u === 'string'
                            )
                        )
                        finishedUrlsRef.current = nextSet
                        persistedFinished = nextSet.has(audioUrl)
                    }
                }
            } catch {
                // ignore corrupted storage
            }
        }
        setHasFinishedExamTrack(
            persistedFinished || finishedUrlsRef.current.has(audioUrl)
        )
    }, [isExamMode, storageKey, audioUrl])

    useEffect(() => {
        onPlayingChangeRef.current?.(isPlaying)
    }, [isPlaying])

    useEffect(() => {
        return () => {
            onPlayingChangeRef.current?.(false)
            const audio = audioRef.current
            if (audio && audioUrl && storageKey && audio.currentTime > 1) {
                writeSavedPosition(storageKey, audioUrl, audio.currentTime)
            }
        }
    }, [audioUrl, storageKey])

    const progressRatio =
        duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0
    const effectiveVolume = isMuted ? 0 : volume

    // Reset transient playback state cleanly ONLY when switching audio source or storage key
    useEffect(() => {
        setIsPlaying(false)
        setCurrentTime(0)
        setAudioError(false)
        setResumedFromSec(null)
        lastSavedSecRef.current = -1
        const audio = audioRef.current
        if (audio) {
            audio.pause()
            audio.currentTime = 0
            audio.playbackRate = isExamModeRef.current
                ? 1
                : playbackRateRef.current
            if (
                audio.readyState >= 1 &&
                Number.isFinite(audio.duration) &&
                audio.duration > 0
            ) {
                setDuration(audio.duration)
            } else {
                setDuration(0)
            }
        } else {
            setDuration(0)
        }
    }, [audioUrl, storageKey])

    // Apply speed / exam-mode playbackRate without pausing or resetting currentTime/duration
    useEffect(() => {
        const audio = audioRef.current
        if (!audio) return
        audio.playbackRate = isExamMode ? 1 : playbackRate
    }, [isExamMode, playbackRate])

    useEffect(() => {
        const audio = audioRef.current
        if (!audio) return

        const handleLoadedMetadata = () => {
            const dur = Number.isFinite(audio.duration) ? audio.duration : 0
            setDuration(dur)
            setAudioError(false)
            audio.playbackRate = isExamModeRef.current
                ? 1
                : playbackRateRef.current

            if (
                storageKey &&
                audioUrl &&
                dur > 2 &&
                !finishedUrlsRef.current.has(audioUrl)
            ) {
                const savedPos = readSavedPositions(storageKey)[audioUrl]
                if (
                    typeof savedPos === 'number' &&
                    savedPos > 1 &&
                    savedPos < dur - 1
                ) {
                    audio.currentTime = savedPos
                    setCurrentTime(savedPos)
                    setResumedFromSec(savedPos)
                }
            }
        }

        if (
            audio.readyState >= 1 &&
            Number.isFinite(audio.duration) &&
            audio.duration > 0
        ) {
            setDuration(audio.duration)
            setAudioError(false)
        }

        const handleTimeUpdate = () => {
            setCurrentTime(audio.currentTime)
            onTimeUpdateRef.current?.(audio.currentTime)
            if (storageKey && audioUrl) {
                const secInt = Math.floor(audio.currentTime)
                if (secInt !== lastSavedSecRef.current && secInt > 0) {
                    lastSavedSecRef.current = secInt
                    writeSavedPosition(storageKey, audioUrl, secInt)
                }
            }
        }

        const handleEnded = () => {
            setIsPlaying(false)
            setResumedFromSec(null)
            writeSavedPosition(storageKey, audioUrl, null)
            if (isExamMode && audioUrl) {
                finishedUrlsRef.current.add(audioUrl)
                setHasFinishedExamTrack(true)
                if (storageKey && typeof window !== 'undefined') {
                    try {
                        localStorage.setItem(
                            storageKey,
                            JSON.stringify(Array.from(finishedUrlsRef.current))
                        )
                    } catch {
                        // ignore storage quota errors
                    }
                }
            }
        }

        const handleError = () => {
            setIsPlaying(false)
            setAudioError(true)
        }

        audio.addEventListener('loadedmetadata', handleLoadedMetadata)
        audio.addEventListener('timeupdate', handleTimeUpdate)
        audio.addEventListener('ended', handleEnded)
        audio.addEventListener('error', handleError)

        return () => {
            audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
            audio.removeEventListener('timeupdate', handleTimeUpdate)
            audio.removeEventListener('ended', handleEnded)
            audio.removeEventListener('error', handleError)
        }
    }, [audioUrl, isExamMode, storageKey])

    const togglePlay = () => {
        const audio = audioRef.current
        if (!audio) return

        if (isExamMode && (hasFinishedExamTrack || isPlaying)) {
            return
        }

        if (isPlaying) {
            audio.pause()
            setIsPlaying(false)
            writeSavedPosition(storageKey, audioUrl, audio.currentTime)
            return
        }

        setResumedFromSec(null)
        const playPromise = audio.play()
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                setIsPlaying(false)
            })
        }
        setIsPlaying(true)
    }

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!canSeek) return
        const audio = audioRef.current
        if (!audio) return

        const newTime = parseFloat(e.target.value)
        if (!Number.isFinite(newTime)) return
        audio.currentTime = newTime
        setCurrentTime(newTime)
        onTimeUpdate?.(newTime)
    }

    const handleSkip = (deltaSeconds: number) => {
        if (!canSeek) return
        const audio = audioRef.current
        if (!audio) return

        const maxDur = Number.isFinite(duration) && duration > 0 ? duration : 0
        const nextTime = Math.min(
            maxDur,
            Math.max(0, audio.currentTime + deltaSeconds)
        )
        audio.currentTime = nextTime
        setCurrentTime(nextTime)
        onTimeUpdate?.(nextTime)
    }

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const audio = audioRef.current
        if (!audio) return

        const newVolume = parseFloat(e.target.value)
        if (!Number.isFinite(newVolume)) return
        audio.volume = newVolume
        setVolume(newVolume)
        if (newVolume > 0 && isMuted) {
            setIsMuted(false)
            audio.muted = false
        }
    }

    const toggleMute = () => {
        const audio = audioRef.current
        if (!audio) return

        const nextMuted = !isMuted
        audio.muted = nextMuted
        setIsMuted(nextMuted)
    }

    const handleSpeedChange = (speed: number) => {
        if (!canChangeSpeed) return
        const audio = audioRef.current
        if (audio) {
            audio.playbackRate = speed
        }
        setPlaybackRate(speed)
    }

    const formatTime = (seconds: number) => {
        if (!seconds || Number.isNaN(seconds) || !Number.isFinite(seconds)) {
            return '00:00'
        }
        const mins = Math.floor(seconds / 60)
        const secs = Math.floor(seconds % 60)
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }

    if (!audioUrl) {
        return (
            <div
                className={`${s.audioContainer} ${compact ? s.compactContainer : ''}`}
            >
                <div className={s.noAudio}>
                    <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                    </svg>
                    <span>Không có audio cho phần thi này</span>
                </div>
            </div>
        )
    }

    const playDisabled =
        audioError || (isExamMode && (isPlaying || hasFinishedExamTrack))
    const statusText = audioError
        ? 'Không thể tải tệp âm thanh'
        : isExamMode && hasFinishedExamTrack
          ? 'Đã phát xong 1 lượt'
          : isPlaying
            ? 'Đang phát âm thanh'
            : resumedFromSec !== null && resumedFromSec > 1
              ? `Tiếp tục từ ${formatTime(resumedFromSec)}`
              : isExamMode
                ? 'Sẵn sàng nghe (1 lượt)'
                : 'Sẵn sàng nghe'

    const progressStyle: SliderCssVars = {
        '--slider-ratio': progressRatio,
        '--attr-min': '0',
        '--attr-max': String(duration || 100),
        '--control-value': String(currentTime),
    }

    const volumeStyle: SliderCssVars = {
        '--slider-ratio': effectiveVolume,
        '--attr-min': '0',
        '--attr-max': '1',
        '--control-value': String(effectiveVolume),
    }

    return (
        <div
            className={`${s.audioContainer} ${compact ? s.compactContainer : ''}`}
        >
            <div className={`${s.audioCard} ${compact ? s.compactCard : ''}`}>
                <audio ref={audioRef} src={audioUrl} preload="metadata" />

                {/* Header with Visualizer & Mode Pill */}
                <div className={s.audioStatusRow}>
                    <div className={s.statusBadge}>
                        <span
                            className={`${s.statusDot} ${isPlaying ? s.playing : ''}`}
                        />
                        <span>{trackLabel || statusText}</span>
                    </div>

                    <div className={s.statusRight}>
                        {isExamMode && (
                            <span
                                className={s.examModeBadge}
                                title="Chế độ thi thật: phát liên tục 1 lượt, không tua"
                            >
                                <svg
                                    width="12"
                                    height="12"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="3"
                                        y="11"
                                        width="18"
                                        height="11"
                                        rx="2"
                                        ry="2"
                                    />
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                </svg>
                                <span>Thi thật · Nghe 1 lượt</span>
                            </span>
                        )}

                        <div
                            className={`${s.waveContainer} ${isPlaying ? s.waveActive : ''}`}
                            aria-hidden="true"
                        >
                            <span className={s.waveBar} />
                            <span className={s.waveBar} />
                            <span className={s.waveBar} />
                            <span className={s.waveBar} />
                            <span className={s.waveBar} />
                        </div>
                    </div>
                </div>

                {/* Progress Track & Timing */}
                <div className={s.progressSection}>
                    {canSeek ? (
                        <input
                            type="range"
                            min={0}
                            max={duration || 100}
                            step={0.1}
                            value={currentTime}
                            onChange={handleSeek}
                            className={s.progressBar}
                            style={progressStyle}
                            disabled={!duration}
                            aria-label="Tiến độ âm thanh"
                            aria-valuetext={`${formatTime(currentTime)} trên ${formatTime(duration)}`}
                        />
                    ) : (
                        <div
                            className={s.examProgressTrack}
                            role="progressbar"
                            aria-label="Tiến độ âm thanh bài thi"
                            aria-valuemin={0}
                            aria-valuemax={Math.round(duration || 100)}
                            aria-valuenow={Math.round(currentTime)}
                            aria-valuetext={`${formatTime(currentTime)} trên ${formatTime(duration)}`}
                        >
                            <div
                                className={s.examProgressFill}
                                style={{
                                    width: `${(progressRatio * 100).toFixed(2)}%`,
                                }}
                            />
                        </div>
                    )}

                    <div className={s.timeRow}>
                        <span className={s.currentTime}>
                            {formatTime(currentTime)}
                        </span>
                        <span className={s.durationTime}>
                            {formatTime(duration)}
                        </span>
                    </div>
                </div>

                {/* Controls Bar */}
                <div className={s.controls}>
                    <div className={s.transportGroup}>
                        {canSeek && (
                            <button
                                type="button"
                                onClick={() => handleSkip(-5)}
                                className={s.skipButton}
                                disabled={!duration}
                                title="Lùi 5 giây"
                                aria-label="Lùi 5 giây"
                            >
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polyline points="1 4 1 10 7 10" />
                                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                                </svg>
                                <span>5s</span>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={togglePlay}
                            disabled={playDisabled}
                            className={`${s.playButton} ${compact ? s.compactPlayButton : ''}`}
                            title={
                                isExamMode && isPlaying
                                    ? 'Bài thi đang phát liên tục theo chuẩn IELTS'
                                    : isExamMode && hasFinishedExamTrack
                                      ? 'Bạn đã hoàn thành lượt nghe cho phần này'
                                      : isPlaying
                                        ? 'Tạm dừng'
                                        : 'Phát audio'
                            }
                            aria-label={
                                isPlaying ? 'Tạm dừng audio' : 'Phát audio'
                            }
                        >
                            {isPlaying ? (
                                <svg
                                    width="18"
                                    height="18"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="6"
                                        y="4"
                                        width="4"
                                        height="16"
                                        rx="1"
                                    />
                                    <rect
                                        x="14"
                                        y="4"
                                        width="4"
                                        height="16"
                                        rx="1"
                                    />
                                </svg>
                            ) : (
                                <svg
                                    width="18"
                                    height="18"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    style={{ marginLeft: '2px' }}
                                    aria-hidden="true"
                                >
                                    <polygon points="5 3 19 12 5 21 5 3" />
                                </svg>
                            )}
                        </button>

                        {canSeek && (
                            <button
                                type="button"
                                onClick={() => handleSkip(5)}
                                className={s.skipButton}
                                disabled={!duration}
                                title="Tua tới 5 giây"
                                aria-label="Tua tới 5 giây"
                            >
                                <span>5s</span>
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polyline points="23 4 23 10 17 10" />
                                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                                </svg>
                            </button>
                        )}
                    </div>

                    {canChangeSpeed && (
                        <div
                            className={s.speedControl}
                            role="group"
                            aria-label="Tốc độ phát"
                        >
                            {PLAYBACK_SPEEDS.map((speed) => (
                                <button
                                    key={speed}
                                    type="button"
                                    onClick={() => handleSpeedChange(speed)}
                                    className={`${s.speedButton} ${
                                        playbackRate === speed
                                            ? s.activeSpeed
                                            : ''
                                    }`}
                                    aria-pressed={playbackRate === speed}
                                >
                                    {speed}x
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Volume Control */}
                    <div className={s.volumeControl}>
                        <button
                            type="button"
                            onClick={toggleMute}
                            className={s.volumeBtn}
                            aria-label={
                                isMuted || volume === 0
                                    ? 'Bật âm thanh'
                                    : 'Tắt tiếng'
                            }
                        >
                            {isMuted || volume === 0 ? (
                                <svg
                                    width="17"
                                    height="17"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                    <line x1="23" y1="9" x2="17" y2="15" />
                                    <line x1="17" y1="9" x2="23" y2="15" />
                                </svg>
                            ) : (
                                <svg
                                    width="17"
                                    height="17"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                                </svg>
                            )}
                        </button>
                        <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={effectiveVolume}
                            onChange={handleVolumeChange}
                            className={s.volumeSlider}
                            style={volumeStyle}
                            aria-label="Âm lượng"
                            aria-valuetext={`${Math.round(effectiveVolume * 100)}%`}
                        />
                    </div>
                </div>

                {/* Transcript Toggle (Optional) */}
                {showTranscript && transcript && (
                    <div className={s.transcriptBox}>
                        <button
                            type="button"
                            onClick={() =>
                                setShowTranscriptText(!showTranscriptText)
                            }
                            className={s.transcriptToggle}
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
                                aria-hidden="true"
                            >
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                <polyline points="14 2 14 8 20 8" />
                                <line x1="16" y1="13" x2="8" y2="13" />
                                <line x1="16" y1="17" x2="8" y2="17" />
                            </svg>
                            {showTranscriptText
                                ? 'Ẩn Transcript'
                                : 'Hiện Transcript'}
                        </button>
                        {showTranscriptText && (
                            <div className={s.transcriptText}>{transcript}</div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
