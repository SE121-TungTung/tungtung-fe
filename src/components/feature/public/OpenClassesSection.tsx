import { useEffect, useMemo, useState } from 'react'
import type { PublicClass } from '@/lib/public'
import BorderGlow from '@/components/effect/BorderGlow'
import s from './OpenClassesSection.module.css'

export interface OpenClassesSectionProps {
    classes: PublicClass[]
    isLoading?: boolean
    isDark?: boolean
    formatLevel: (level: string) => string
    onSelectClass: (cls: PublicClass) => void
    externalLevelFilter?: { level: string; seq: number } | null
}

type ModeFilter = 'all' | 'online' | 'offline'

const CalendarIcon = () => (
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
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
)

const ClockIcon = () => (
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
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
)

const WalletIcon = () => (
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
        <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
        <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
        <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
)

const GlobeIcon = () => (
    <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
)

const BuildingIcon = () => (
    <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M3 21h18" />
        <path d="M5 21V7l8-4v18" />
        <path d="M19 21V11l-6-4" />
    </svg>
)

function formatDateVi(dateStr: string): string {
    const parsed = new Date(dateStr)
    if (Number.isNaN(parsed.getTime())) return dateStr
    return parsed.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}

function formatTuitionVnd(amount: number): string {
    if (!Number.isFinite(amount) || amount <= 0) {
        return 'Liên hệ'
    }
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(amount)
}

export function OpenClassesSection({
    classes,
    isLoading = false,
    isDark = false,
    formatLevel,
    onSelectClass,
    externalLevelFilter = null,
}: OpenClassesSectionProps) {
    const [modeFilter, setModeFilter] = useState<ModeFilter>('all')
    const [levelFilter, setLevelFilter] = useState<string>('all')

    useEffect(() => {
        if (externalLevelFilter?.level) {
            setModeFilter('all')
            setLevelFilter(externalLevelFilter.level)
        }
    }, [externalLevelFilter])

    const uniqueLevels = useMemo(() => {
        const seen = new Set<string>()
        for (const cls of classes) {
            if (cls.course_level) {
                seen.add(cls.course_level)
            }
        }
        return Array.from(seen)
    }, [classes])

    const filteredClasses = useMemo(() => {
        return classes.filter((cls) => {
            if (modeFilter === 'online' && !cls.is_online) return false
            if (modeFilter === 'offline' && cls.is_online) return false
            if (levelFilter !== 'all' && cls.course_level !== levelFilter) {
                return false
            }
            return true
        })
    }, [classes, modeFilter, levelFilter])

    const hasActiveFilters = modeFilter !== 'all' || levelFilter !== 'all'

    return (
        <div className={s.wrapper}>
            <div className={s.sectionHeader}>
                <span className={s.sectionEyebrow}>Lịch khai giảng</span>
                <h2 className={s.sectionHeading}>Lớp đang mở tuyển sinh</h2>
                <p className={s.sectionSubtitle}>
                    Chọn lớp học phù hợp với trình độ và hình thức học của bạn
                    để đăng ký tư vấn ngay.
                </p>
            </div>

            {classes.length > 0 && (
                <div className={s.filterBar}>
                    <div
                        className={s.modePills}
                        role="group"
                        aria-label="Lọc theo hình thức học"
                    >
                        <button
                            type="button"
                            className={`${s.modePill} ${modeFilter === 'all' ? s.modePillActive : ''}`}
                            aria-pressed={modeFilter === 'all'}
                            onClick={() => setModeFilter('all')}
                        >
                            Tất cả
                        </button>
                        <button
                            type="button"
                            className={`${s.modePill} ${modeFilter === 'online' ? s.modePillActive : ''}`}
                            aria-pressed={modeFilter === 'online'}
                            onClick={() => setModeFilter('online')}
                        >
                            Online
                        </button>
                        <button
                            type="button"
                            className={`${s.modePill} ${modeFilter === 'offline' ? s.modePillActive : ''}`}
                            aria-pressed={modeFilter === 'offline'}
                            onClick={() => setModeFilter('offline')}
                        >
                            Offline
                        </button>
                    </div>

                    <div className={s.levelFilterWrap}>
                        <label
                            htmlFor="open-classes-level-filter"
                            className={s.levelLabel}
                        >
                            Trình độ:
                        </label>
                        <select
                            id="open-classes-level-filter"
                            aria-label="Lọc theo trình độ"
                            className={s.levelSelect}
                            value={levelFilter}
                            onChange={(e) => setLevelFilter(e.target.value)}
                        >
                            <option value="all">Tất cả trình độ</option>
                            {uniqueLevels.map((level) => (
                                <option key={level} value={level}>
                                    {formatLevel(level)}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            )}

            {isLoading && classes.length === 0 ? (
                <div className={s.grid3} aria-busy="true">
                    <div className={s.skeletonCard} />
                    <div className={s.skeletonCard} />
                    <div className={s.skeletonCard} />
                </div>
            ) : filteredClasses.length === 0 ? (
                <div className={s.emptyState}>
                    <p className={s.emptyText}>
                        {classes.length === 0
                            ? 'Hiện chưa có lớp mở tuyển sinh mới. Vui lòng để lại thông tin tư vấn để được thông báo sớm nhất.'
                            : 'Không tìm thấy lớp học phù hợp với bộ lọc hiện tại.'}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            className={s.resetFilterBtn}
                            onClick={() => {
                                setModeFilter('all')
                                setLevelFilter('all')
                            }}
                        >
                            Xóa bộ lọc
                        </button>
                    )}
                </div>
            ) : (
                <div className={s.grid3}>
                    {filteredClasses.map((cls) => {
                        const capacity = Math.max(1, cls.max_students)
                        const enrolled = Math.max(
                            0,
                            cls.max_students - cls.available_spots
                        )
                        const progressPercent = Math.min(
                            100,
                            Math.round((enrolled / capacity) * 100)
                        )
                        const isFull = cls.available_spots <= 0
                        const isAlmostFull =
                            cls.available_spots > 0 && cls.available_spots <= 3

                        return (
                            <BorderGlow
                                key={cls.id}
                                className={s.cardGlowCard}
                                borderRadius={24}
                                edgeSensitivity={32}
                                glowColor={isDark ? '200 85 65' : '345 80 60'}
                                backgroundColor={
                                    isDark
                                        ? 'rgba(15, 23, 42, 0.72)'
                                        : 'rgba(255, 255, 255, 0.72)'
                                }
                                colors={
                                    isDark
                                        ? ['#38bdf8', '#fb7185', '#818cf8']
                                        : ['#d62839', '#ef325f', '#175676']
                                }
                                glowRadius={36}
                                glowIntensity={1.15}
                            >
                                <div className={s.cardInner}>
                                    <div className={s.cardTopRow}>
                                        <span className={s.levelBadge}>
                                            {formatLevel(cls.course_level)}
                                        </span>
                                        <span
                                            className={`${s.modeBadge} ${cls.is_online ? s.modeOnline : s.modeOffline}`}
                                        >
                                            {cls.is_online ? (
                                                <GlobeIcon />
                                            ) : (
                                                <BuildingIcon />
                                            )}
                                            <span>
                                                {cls.is_online
                                                    ? 'Online'
                                                    : 'Offline'}
                                            </span>
                                        </span>
                                    </div>

                                    <div className={s.titleGroup}>
                                        <h3 className={s.classTitle}>
                                            {cls.name}
                                        </h3>
                                        <p className={s.courseSubtitle}>
                                            {cls.course_name}
                                        </p>
                                    </div>

                                    <div className={s.metaList}>
                                        <div className={s.metaRow}>
                                            <span className={s.metaLabel}>
                                                <CalendarIcon />
                                                <span>Thời gian</span>
                                            </span>
                                            <span className={s.metaValue}>
                                                {formatDateVi(cls.start_date)} -{' '}
                                                {formatDateVi(cls.end_date)}
                                            </span>
                                        </div>

                                        <div className={s.metaRow}>
                                            <span className={s.metaLabel}>
                                                <ClockIcon />
                                                <span>Lịch học</span>
                                            </span>
                                            <span className={s.metaValue}>
                                                {cls.sessions_per_week} buổi /
                                                tuần
                                            </span>
                                        </div>

                                        <div className={s.metaRow}>
                                            <span className={s.metaLabel}>
                                                <WalletIcon />
                                                <span>Học phí</span>
                                            </span>
                                            <span className={s.tuitionValue}>
                                                {formatTuitionVnd(
                                                    cls.fee_amount
                                                )}
                                            </span>
                                        </div>
                                    </div>

                                    <div className={s.seatsBlock}>
                                        <div className={s.seatsHeader}>
                                            <span className={s.seatsText}>
                                                Còn {cls.available_spots}/
                                                {cls.max_students} chỗ
                                            </span>
                                            {isAlmostFull && (
                                                <span
                                                    className={
                                                        s.seatsUrgentBadge
                                                    }
                                                >
                                                    Sắp hết chỗ
                                                </span>
                                            )}
                                            {isFull && (
                                                <span
                                                    className={s.seatsFullBadge}
                                                >
                                                    Đã đủ sĩ số
                                                </span>
                                            )}
                                        </div>
                                        <div
                                            className={s.progressTrack}
                                            role="progressbar"
                                            aria-valuenow={progressPercent}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                        >
                                            <div
                                                className={s.progressFill}
                                                style={{
                                                    width: `${progressPercent}%`,
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div className={s.cardFooter}>
                                        <button
                                            type="button"
                                            className={s.ctaBtn}
                                            onClick={() => onSelectClass(cls)}
                                        >
                                            {isFull
                                                ? 'Đăng ký danh sách chờ'
                                                : 'Đăng ký tư vấn lớp này'}
                                        </button>
                                    </div>
                                </div>
                            </BorderGlow>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
