import React from 'react'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import {
    AttemptStatus,
    type AttemptDetail,
    type QuestionResultDetail,
} from '@/types/test.types'
import s from '../TestResultPage.module.css'
import {
    classifyObjectiveStatus,
    computeObjectiveSummary,
    formatDuration,
    formatSubmittedDate,
    getSkillDisplayLabel,
    type BandDisplay,
    type ObjectiveStatus,
    type ResultSkill,
} from './resultHelpers'
import {
    ArrowLeftIcon,
    CalendarIcon,
    ClockIcon,
    FlagIcon,
    SkillIcon,
} from './ResultIcons'

export type NavigatorFilter = 'all' | ObjectiveStatus

interface ResultHeroSidebarProps {
    result: AttemptDetail
    bandDisplay: BandDisplay
    statusInfo: { label: string; color: string }
    availableSkills: ResultSkill[]
    activeSkill: ResultSkill
    onSelectSkill: (skill: ResultSkill) => void
    skillDetails: QuestionResultDetail[]
    activeQuestionIndex: number
    onSelectQuestion: (index: number) => void
    objectiveFilter: NavigatorFilter
    onChangeObjectiveFilter: (filter: NavigatorFilter) => void
    uiMode: 'light' | 'dark'
    onContinueTest?: () => void
    onBackToList: () => void
}

const BAND_SEGMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

export const ResultHeroSidebar: React.FC<ResultHeroSidebarProps> = ({
    result,
    bandDisplay,
    statusInfo,
    availableSkills,
    activeSkill,
    onSelectSkill,
    skillDetails,
    activeQuestionIndex,
    onSelectQuestion,
    objectiveFilter,
    onChangeObjectiveFilter,
    onContinueTest,
    onBackToList,
}) => {
    const isInProgress = result.status === AttemptStatus.IN_PROGRESS
    const isObjectiveSkill =
        activeSkill === 'reading' || activeSkill === 'listening'
    const summary = computeObjectiveSummary(skillDetails)

    const filledSegments =
        bandDisplay.value !== null ? Math.round(bandDisplay.value) : 0

    // Accuracy ring SVG math (r=42, C = 2 * pi * 42 = 263.89)
    const radius = 42
    const circumference = 2 * Math.PI * radius
    const correctArc =
        summary.total > 0
            ? (summary.correct / summary.total) * circumference
            : 0

    return (
        <aside
            className={s.sidebarColumn}
            aria-label="Tổng quan và điều hướng câu hỏi"
        >
            {/* 3D Frosted Glass Band Score Hero Card (Moodboard 1 & 3) */}
            <section className={s.bandHeroCard}>
                <div className={s.bandHeroTop}>
                    <div className={s.bandHeroHeader}>
                        <span className={s.bandEyebrow}>
                            {bandDisplay.label}
                        </span>
                        <span
                            className={`${s.statusPill} ${
                                statusInfo.color === 'green'
                                    ? s.statusGreen
                                    : statusInfo.color === 'yellow'
                                      ? s.statusYellow
                                      : statusInfo.color === 'blue'
                                        ? s.statusBlue
                                        : s.statusNeutral
                            }`}
                        >
                            {statusInfo.label}
                        </span>
                    </div>

                    <div className={s.bandWatermark} aria-hidden="true">
                        <SkillIcon skill={activeSkill} size={76} />
                    </div>

                    <div className={s.bandScoreRow}>
                        <div className={s.bandNumber}>
                            {isInProgress
                                ? '--'
                                : bandDisplay.value !== null
                                  ? bandDisplay.value.toFixed(1)
                                  : result.totalScore !== null &&
                                      result.totalScore !== undefined
                                    ? result.totalScore.toFixed(1)
                                    : '--'}
                        </div>
                        <div className={s.bandScoreSub}>
                            {isInProgress ? (
                                <span>Đang làm bài</span>
                            ) : bandDisplay.value !== null ? (
                                <span>Thang điểm 9.0</span>
                            ) : (
                                <span>Điểm hệ 10</span>
                            )}
                        </div>
                    </div>

                    {/* 9-Segment Band Strip */}
                    <div className={s.bandSegmentStrip} aria-hidden="true">
                        {BAND_SEGMENTS.map((seg) => (
                            <span
                                key={seg}
                                className={`${s.bandSegment} ${
                                    !isInProgress && seg <= filledSegments
                                        ? s.bandSegmentFilled
                                        : ''
                                }`}
                            />
                        ))}
                    </div>
                </div>

                <div className={s.bandHeroBody}>
                    {/* Objective Accuracy Donut Ring */}
                    {isObjectiveSkill && summary.total > 0 && !isInProgress && (
                        <div className={s.accuracyWidget}>
                            <div className={s.donutWrap}>
                                <svg
                                    viewBox="0 0 100 100"
                                    className={s.donutSvg}
                                    aria-hidden="true"
                                >
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r={radius}
                                        className={s.donutTrack}
                                    />
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r={radius}
                                        className={s.donutProgress}
                                        strokeDasharray={`${correctArc} ${circumference}`}
                                        transform="rotate(-90 50 50)"
                                    />
                                </svg>
                                <div className={s.donutCenter}>
                                    <span className={s.donutRatio}>
                                        {summary.correct}/{summary.total}
                                    </span>
                                    <span className={s.donutCaption}>đúng</span>
                                </div>
                            </div>

                            <div className={s.accuracyStatsList}>
                                <div className={s.accStatRow}>
                                    <span
                                        className={`${s.accDot} ${s.dotCorrect}`}
                                    />
                                    <span className={s.accLabel}>Đúng</span>
                                    <strong className={s.accVal}>
                                        {summary.correct} câu
                                    </strong>
                                </div>
                                <div className={s.accStatRow}>
                                    <span
                                        className={`${s.accDot} ${s.dotIncorrect}`}
                                    />
                                    <span className={s.accLabel}>Sai</span>
                                    <strong className={s.accVal}>
                                        {summary.incorrect} câu
                                    </strong>
                                </div>
                                <div className={s.accStatRow}>
                                    <span
                                        className={`${s.accDot} ${s.dotSkipped}`}
                                    />
                                    <span className={s.accLabel}>Bỏ qua</span>
                                    <strong className={s.accVal}>
                                        {summary.unanswered} câu
                                    </strong>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Metadata Rows */}
                    <dl className={s.metaList}>
                        <div className={s.metaRow}>
                            <dt className={s.metaKey}>
                                <SkillIcon skill={activeSkill} size={15} />
                                <span>Kỹ năng</span>
                            </dt>
                            <dd className={s.metaVal}>
                                {getSkillDisplayLabel(activeSkill)}
                            </dd>
                        </div>

                        <div className={s.metaRow}>
                            <dt className={s.metaKey}>
                                <ClockIcon size={15} />
                                <span>Thời gian làm</span>
                            </dt>
                            <dd className={s.metaVal}>
                                {isInProgress
                                    ? 'Đang tính'
                                    : formatDuration(result.timeTakenSeconds)}
                            </dd>
                        </div>

                        <div className={s.metaRow}>
                            <dt className={s.metaKey}>
                                <CalendarIcon size={15} />
                                <span>Ngày nộp</span>
                            </dt>
                            <dd className={s.metaVal}>
                                {formatSubmittedDate(
                                    result.submittedAt || result.startedAt
                                )}
                            </dd>
                        </div>

                        {result.totalScore !== null &&
                            result.totalScore !== undefined &&
                            !isInProgress && (
                                <div className={s.metaRow}>
                                    <dt className={s.metaKey}>
                                        <span>Điểm quy đổi</span>
                                    </dt>
                                    <dd className={s.metaVal}>
                                        {result.totalScore.toFixed(1)} / 10
                                    </dd>
                                </div>
                            )}
                    </dl>

                    {/* Primary & Secondary Actions */}
                    <div className={s.sidebarActions}>
                        {isInProgress && onContinueTest && (
                            <ButtonPrimary
                                onClick={onContinueTest}
                                className={s.fullWidthBtn}
                            >
                                Tiếp tục làm bài
                            </ButtonPrimary>
                        )}
                        <button
                            type="button"
                            onClick={onBackToList}
                            className={s.backToTestsBtn}
                        >
                            <span
                                className={s.backBtnIconBadge}
                                aria-hidden="true"
                            >
                                <ArrowLeftIcon size={15} />
                            </span>
                            <span className={s.backBtnLabel}>
                                Quay lại danh sách đề
                            </span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Skill Switcher (for multi-skill tests) */}
            {availableSkills.length > 1 && (
                <section
                    className={s.glassCardCompact}
                    aria-label="Chọn kỹ năng"
                >
                    <h3 className={s.navPanelTitle}>Kỹ năng trong bài thi</h3>
                    <div className={s.skillSwitcherGrid}>
                        {availableSkills.map((sk) => {
                            const isActive = sk === activeSkill
                            return (
                                <button
                                    key={sk}
                                    type="button"
                                    onClick={() => onSelectSkill(sk)}
                                    className={`${s.skillSwitchBtn} ${
                                        isActive ? s.skillSwitchBtnActive : ''
                                    }`}
                                    aria-pressed={isActive}
                                >
                                    <SkillIcon skill={sk} size={15} />
                                    <span>{getSkillDisplayLabel(sk)}</span>
                                </button>
                            )
                        })}
                    </div>
                </section>
            )}

            {/* Question Navigator Grid */}
            {skillDetails.length > 0 && (
                <section
                    className={s.glassCardCompact}
                    aria-label="Điều hướng từng câu hỏi"
                >
                    <div className={s.navPanelHeader}>
                        <h3 className={s.navPanelTitle}>
                            {isObjectiveSkill
                                ? 'Bảng câu hỏi'
                                : activeSkill === 'writing'
                                  ? 'Danh sách bài viết'
                                  : 'Danh sách câu hỏi nói'}
                        </h3>
                        <span className={s.navCounter}>
                            {activeQuestionIndex + 1}/{skillDetails.length}
                        </span>
                    </div>

                    {isObjectiveSkill && (
                        <div
                            className={s.filterChipRow}
                            role="group"
                            aria-label="Lọc câu hỏi theo kết quả"
                        >
                            {(
                                [
                                    {
                                        key: 'all',
                                        label: `Tất cả (${summary.total})`,
                                    },
                                    {
                                        key: 'correct',
                                        label: `Đúng (${summary.correct})`,
                                    },
                                    {
                                        key: 'incorrect',
                                        label: `Sai (${summary.incorrect})`,
                                    },
                                    {
                                        key: 'unanswered',
                                        label: `Bỏ qua (${summary.unanswered})`,
                                    },
                                ] as const
                            ).map((chip) => {
                                const isActive = objectiveFilter === chip.key
                                return (
                                    <button
                                        key={chip.key}
                                        type="button"
                                        onClick={() =>
                                            onChangeObjectiveFilter(chip.key)
                                        }
                                        className={`${s.filterChip} ${
                                            isActive ? s.filterChipActive : ''
                                        }`}
                                        aria-pressed={isActive}
                                    >
                                        {chip.label}
                                    </button>
                                )
                            })}
                        </div>
                    )}

                    <div className={s.navigatorGrid}>
                        {skillDetails.map((detail, index) => {
                            const displayNum = detail.orderNumber ?? index + 1
                            const isCurrent = index === activeQuestionIndex

                            let toneClass = s.navBtnNeutral
                            let statusLabel = 'Đã nộp'
                            let matchesFilter = true

                            if (isObjectiveSkill) {
                                const objStatus =
                                    classifyObjectiveStatus(detail)
                                matchesFilter =
                                    objectiveFilter === 'all' ||
                                    objectiveFilter === objStatus
                                if (objStatus === 'correct') {
                                    toneClass = s.navBtnCorrect
                                    statusLabel = 'Đúng'
                                } else if (objStatus === 'incorrect') {
                                    toneClass = s.navBtnIncorrect
                                    statusLabel = 'Sai'
                                } else {
                                    toneClass = s.navBtnSkipped
                                    statusLabel = 'Bỏ qua'
                                }
                            } else {
                                toneClass = s.navBtnSubjective
                                statusLabel =
                                    detail.teacherBandScore != null
                                        ? `Band ${detail.teacherBandScore.toFixed(1)}`
                                        : detail.aiBandScore != null
                                          ? `AI ${detail.aiBandScore.toFixed(1)}`
                                          : 'Đã nộp'
                            }

                            return (
                                <button
                                    key={detail.questionId}
                                    type="button"
                                    onClick={() => onSelectQuestion(index)}
                                    className={[
                                        s.navGridBtn,
                                        toneClass,
                                        isCurrent ? s.navBtnCurrent : '',
                                        !matchesFilter ? s.navBtnDimmed : '',
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                    aria-current={
                                        isCurrent ? 'step' : undefined
                                    }
                                    aria-label={`Câu ${displayNum} (${statusLabel})`}
                                    title={`Câu ${displayNum} • ${statusLabel}`}
                                >
                                    <span>{displayNum}</span>
                                    {detail.flaggedForReview && (
                                        <span
                                            className={s.navFlagDot}
                                            aria-label="Đã gắn cờ"
                                        >
                                            <FlagIcon size={9} />
                                        </span>
                                    )}
                                </button>
                            )
                        })}
                    </div>
                </section>
            )}
        </aside>
    )
}

export default ResultHeroSidebar
