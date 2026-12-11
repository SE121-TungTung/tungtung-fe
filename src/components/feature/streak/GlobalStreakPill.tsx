import React, {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useSystemStreak } from '@/hooks/useSystemStreak'
import {
    ActivityColorIcon,
    ColorfulFlameIcon,
    TierBadgeIcon,
} from './StreakIcons'
import { StreakCalendarModal } from './StreakCalendarModal'
import s from './GlobalStreakPill.module.css'

export const GlobalStreakPill: React.FC = () => {
    const navigate = useNavigate()
    const { data: streak, isLoading } = useSystemStreak(true)
    const [isOpen, setIsOpen] = useState(false)
    const [calendarOpen, setCalendarOpen] = useState(false)
    const [popoverPos, setPopoverPos] = useState<{
        top: number
        right: number
    }>({
        top: 72,
        right: 24,
    })

    const wrapperRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const popoverRef = useRef<HTMLDivElement>(null)

    const updatePosition = useCallback(() => {
        if (!buttonRef.current) return
        const rect = buttonRef.current.getBoundingClientRect()
        setPopoverPos({
            top: Math.round(rect.bottom + 10),
            right: Math.max(12, Math.round(window.innerWidth - rect.right)),
        })
    }, [])

    useLayoutEffect(() => {
        if (!isOpen) return
        updatePosition()
    }, [isOpen, updatePosition])

    useEffect(() => {
        if (!isOpen) return
        const onDocClick = (e: MouseEvent) => {
            const target = e.target as Node
            if (
                wrapperRef.current?.contains(target) ||
                popoverRef.current?.contains(target)
            ) {
                return
            }
            setIsOpen(false)
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsOpen(false)
                buttonRef.current?.focus()
            }
        }
        const onViewportChange = () => updatePosition()

        document.addEventListener('mousedown', onDocClick)
        document.addEventListener('keydown', onKeyDown)
        window.addEventListener('resize', onViewportChange)
        window.addEventListener('scroll', onViewportChange, true)
        return () => {
            document.removeEventListener('mousedown', onDocClick)
            document.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('resize', onViewportChange)
            window.removeEventListener('scroll', onViewportChange, true)
        }
    }, [isOpen, updatePosition])

    const currentStreak = streak?.current_streak ?? 0
    const todayCompleted = streak?.today_completed ?? false
    const currentTier = streak?.current_tier ?? null
    const nextTier = streak?.next_tier ?? null
    const hourNow = new Date().getHours()
    const needsReminder = !todayCompleted && currentStreak > 0 && hourNow >= 20

    const enabledActivities = (streak?.today_activities || []).filter(
        (a) => a.enabled
    )

    const nextProgressPct = (() => {
        if (!nextTier) return 100
        const prevMin = currentTier?.min_days ?? 0
        const span = Math.max(1, nextTier.min_days - prevMin)
        return Math.min(
            100,
            Math.max(0, Math.round(((currentStreak - prevMin) / span) * 100))
        )
    })()

    const popoverNode =
        isOpen && streak && typeof document !== 'undefined'
            ? createPortal(
                  <div
                      ref={popoverRef}
                      className={s.popover}
                      style={{
                          top: `${popoverPos.top}px`,
                          right: `${popoverPos.right}px`,
                      }}
                      role="dialog"
                      aria-label="Chi tiết chuỗi học tập"
                  >
                      <div className={s.popHeader}>
                          <div className={s.popTitleGroup}>
                              <ColorfulFlameIcon
                                  size={26}
                                  active={todayCompleted || currentStreak > 0}
                              />
                              <div>
                                  <div className={s.popMainCount}>
                                      <strong>
                                          {currentStreak} ngày liên tiếp
                                      </strong>
                                      {currentTier && (
                                          <span
                                              className={s.tierChip}
                                              style={{
                                                  borderColor:
                                                      currentTier.badge_color,
                                                  color: currentTier.badge_color,
                                              }}
                                          >
                                              <TierBadgeIcon
                                                  iconKey={
                                                      currentTier.badge_icon_key
                                                  }
                                                  color={
                                                      currentTier.badge_color
                                                  }
                                                  imageUrl={
                                                      currentTier.badge_image_url
                                                  }
                                                  size={13}
                                              />
                                              <span>{currentTier.name}</span>
                                          </span>
                                      )}
                                  </div>
                                  <span className={s.popSubtext}>
                                      {todayCompleted
                                          ? 'Hôm nay bạn đã hoàn thành chuỗi học tập.'
                                          : 'Hoàn thành 1 hoạt động bất kỳ bên dưới để giữ chuỗi hôm nay.'}
                                  </span>
                              </div>
                          </div>
                      </div>

                      {nextTier && (
                          <div className={s.nextTierBox}>
                              <div className={s.nextTierRow}>
                                  <span>Mốc tiếp theo: {nextTier.name}</span>
                                  <strong>
                                      Còn {streak.days_to_next_tier ?? 0} ngày
                                  </strong>
                              </div>
                              <div className={s.progressTrack}>
                                  <div
                                      className={s.progressFill}
                                      style={{ width: `${nextProgressPct}%` }}
                                  />
                              </div>
                          </div>
                      )}

                      <div className={s.weekRow}>
                          {streak.week_overview.map((day) => (
                              <div key={day.date} className={s.weekCell}>
                                  <span className={s.weekLabel}>
                                      {day.weekday_label}
                                  </span>
                                  <span
                                      className={`${s.weekDot} ${s[`week_${day.status}`] || ''}`}
                                  >
                                      {day.status === 'completed' ? (
                                          <svg
                                              width="12"
                                              height="12"
                                              viewBox="0 0 24 24"
                                              fill="none"
                                              stroke="#ffffff"
                                              strokeWidth="3"
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              aria-hidden="true"
                                          >
                                              <polyline points="20 6 9 17 4 12" />
                                          </svg>
                                      ) : null}
                                  </span>
                              </div>
                          ))}
                      </div>

                      <div className={s.activitiesSection}>
                          <div className={s.activitiesTitle}>
                              Hoạt động hôm nay
                          </div>
                          <div className={s.activitiesList}>
                              {enabledActivities.map((act) => {
                                  const pct = Math.min(
                                      100,
                                      Math.round(
                                          (act.current_count /
                                              Math.max(1, act.min_count)) *
                                              100
                                      )
                                  )
                                  return (
                                      <button
                                          key={act.activity_type}
                                          type="button"
                                          className={`${s.actItem} ${act.qualifies_streak ? s.actItemDone : ''}`}
                                          onClick={() => {
                                              setIsOpen(false)
                                              navigate(act.action_route)
                                          }}
                                      >
                                          <span className={s.actLeft}>
                                              <ActivityColorIcon
                                                  type={act.activity_type}
                                                  size={17}
                                              />
                                              <span className={s.actLabel}>
                                                  {act.label}
                                              </span>
                                          </span>
                                          <span className={s.actRight}>
                                              <span className={s.actCount}>
                                                  {act.current_count}/
                                                  {act.min_count} {act.unit}
                                              </span>
                                              <span
                                                  className={
                                                      act.qualifies_streak
                                                          ? s.actBadgeDone
                                                          : s.actBadgePct
                                                  }
                                              >
                                                  {act.qualifies_streak
                                                      ? 'Đạt'
                                                      : `${pct}%`}
                                              </span>
                                          </span>
                                      </button>
                                  )
                              })}
                          </div>
                      </div>

                      <div className={s.popFooter}>
                          <button
                              type="button"
                              className={s.calendarBtn}
                              onClick={() => {
                                  setIsOpen(false)
                                  setCalendarOpen(true)
                              }}
                          >
                              Xem lịch học &amp; Cấp độ huy hiệu
                          </button>
                      </div>
                  </div>,
                  document.body
              )
            : null

    return (
        <div className={s.wrapper} ref={wrapperRef}>
            <button
                ref={buttonRef}
                type="button"
                className={`${s.pillBtn} ${todayCompleted ? s.pillDone : ''} ${needsReminder ? s.pillReminder : ''}`}
                onClick={() => setIsOpen((v) => !v)}
                aria-expanded={isOpen}
                aria-label={`Chuỗi học tập ${currentStreak} ngày`}
                title={
                    todayCompleted
                        ? `Chuỗi ${currentStreak} ngày · Hôm nay đã đạt`
                        : needsReminder
                          ? `Chuỗi ${currentStreak} ngày · Hoàn thành bài học trước 23:59!`
                          : `Chuỗi ${currentStreak} ngày · Chưa đạt hôm nay`
                }
            >
                <ColorfulFlameIcon
                    size={19}
                    active={todayCompleted || currentStreak > 0}
                    className={todayCompleted ? s.flameGlow : undefined}
                />
                <span className={s.pillCount}>
                    {isLoading ? '…' : currentStreak}
                </span>
                {currentTier && (
                    <span className={s.pillTierBadge}>
                        <TierBadgeIcon
                            iconKey={currentTier.badge_icon_key}
                            color={currentTier.badge_color}
                            imageUrl={currentTier.badge_image_url}
                            size={14}
                        />
                    </span>
                )}
                {!todayCompleted && currentStreak > 0 && (
                    <span className={s.pendingDot} aria-hidden="true" />
                )}
            </button>

            {popoverNode}

            {streak && (
                <StreakCalendarModal
                    isOpen={calendarOpen}
                    onClose={() => setCalendarOpen(false)}
                    currentStreak={streak.current_streak}
                    longestStreak={streak.longest_streak}
                    totalActiveDays={streak.total_active_days}
                    allTiers={streak.all_tiers}
                    currentTier={streak.current_tier}
                />
            )}
        </div>
    )
}
