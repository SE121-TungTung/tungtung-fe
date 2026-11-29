import React from 'react'
import { type MascotActivity } from './loadingTips'
import s from './LoadingPage.module.css'

export interface MascotActivityLoaderProps {
    /** Current mascot animation pose */
    activity?: MascotActivity
    /** Whether loading has reached 100% completion */
    isCompleted?: boolean
    /** Optional interactive click handler to cycle activity */
    onCycleActivity?: () => void
}

export interface RunningMascotLoaderProps {
    /** Whether loading has reached 100% completion */
    isCompleted?: boolean
    /** Optional mascot animation pose */
    activity?: MascotActivity
}

const ACTIVITY_CLASS_MAP: Record<MascotActivity, string> = {
    running: s.modeRunning,
    reading: s.modeReading,
    singing: s.modeSinging,
    drumming: s.modeDrumming,
    thinking: s.modeThinking,
}

/**
 * MascotActivityLoader:
 * Official TungTung Mascot — "Nhóc Dùi Trống Thủ Khoa IELTS"
 * Supports 5 expressive 60fps SVG skeletal animations:
 * - running: energetic 4-phase stride with speed streaks & dust puffs
 * - reading: scholarly hover holding an open IELTS book with flipping pages & sparks
 * - singing: joyful rhythmic sway with studio mic & drifting musical notes
 * - drumming: ceremonial bachi drum beats with expanding acoustic ripples
 * - thinking: levitating brainstorm pose with chin-rest hand & glowing lightbulb
 * Smoothly transitions into a joyful celebration leap at 100% completion.
 */
export const MascotActivityLoader: React.FC<MascotActivityLoaderProps> = ({
    activity = 'running',
    isCompleted = false,
    onCycleActivity,
}) => {
    const modeClass = isCompleted
        ? s.mascotCompleted
        : ACTIVITY_CLASS_MAP[activity]

    const renderBackEffects = () => {
        if (isCompleted) return null

        if (activity === 'running') {
            return (
                <g className={s.speedEffects}>
                    <line
                        x1="-142"
                        y1="-28"
                        x2="-94"
                        y2="-28"
                        stroke="#4BA3C3"
                        strokeWidth="4"
                        strokeLinecap="round"
                        className={s.speedLine1}
                    />
                    <line
                        x1="-152"
                        y1="14"
                        x2="-100"
                        y2="14"
                        stroke="#175676"
                        strokeOpacity="0.65"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        className={s.speedLine2}
                    />
                    <line
                        x1="-132"
                        y1="56"
                        x2="-90"
                        y2="56"
                        stroke="#FACC15"
                        strokeWidth="4"
                        strokeLinecap="round"
                        className={s.speedLine3}
                    />
                    <circle
                        cx="-82"
                        cy="98"
                        r="8.5"
                        fill="#94A3B8"
                        fillOpacity="0.55"
                        className={s.dustPuff1}
                    />
                    <circle
                        cx="-100"
                        cy="92"
                        r="6"
                        fill="#94A3B8"
                        fillOpacity="0.45"
                        className={s.dustPuff2}
                    />
                </g>
            )
        }

        if (activity === 'drumming') {
            return (
                <g className={s.drumRipples}>
                    <circle
                        cx="10"
                        cy="45"
                        r="48"
                        stroke="#D62839"
                        strokeOpacity="0.4"
                        strokeWidth="3"
                        className={s.drumRipple1}
                    />
                    <circle
                        cx="10"
                        cy="45"
                        r="68"
                        stroke="#4BA3C3"
                        strokeOpacity="0.35"
                        strokeWidth="2.5"
                        className={s.drumRipple2}
                    />
                </g>
            )
        }

        return null
    }

    const renderFrontEffects = () => {
        if (isCompleted) {
            return (
                <g className={s.celebrateSparkles}>
                    <path
                        d="M -110 -86 Q -110 -70 -94 -70 Q -110 -70 -110 -54 Q -110 -70 -126 -70 Q -110 -70 -110 -86 Z"
                        fill="#FACC15"
                    />
                    <path
                        d="M 112 -82 Q 112 -66 128 -66 Q 112 -66 112 -50 Q 112 -66 96 -66 Q 112 -66 112 -82 Z"
                        fill="#4BA3C3"
                    />
                    <circle cx="-82" cy="-112" r="5.5" fill="#D62839" />
                    <circle cx="88" cy="-110" r="6" fill="#FACC15" />
                </g>
            )
        }

        if (activity === 'reading') {
            return (
                <g className={s.readingSparks}>
                    <path
                        d="M -96 -66 Q -96 -56 -86 -56 Q -96 -56 -96 -46 Q -96 -56 -106 -56 Q -96 -56 -96 -66 Z"
                        fill="#FACC15"
                        className={s.floatSpark1}
                    />
                    <path
                        d="M 102 -54 Q 102 -45 111 -45 Q 102 -45 102 -36 Q 102 -45 93 -45 Q 102 -45 102 -54 Z"
                        fill="#4BA3C3"
                        className={s.floatSpark2}
                    />
                    <rect
                        x="76"
                        y="-98"
                        width="38"
                        height="22"
                        rx="11"
                        fill="#175676"
                        className={s.floatBadge}
                    />
                    <text
                        x="95"
                        y="-83"
                        textAnchor="middle"
                        fill="#FFFBEB"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="Inter, sans-serif"
                        className={s.floatBadge}
                    >
                        9.0
                    </text>
                </g>
            )
        }

        if (activity === 'singing') {
            return (
                <g className={s.musicNotes}>
                    {/* Floating eighth note 1 */}
                    <g className={s.noteFloat1}>
                        <path
                            d="M 88 -58 L 88 -88 L 106 -94 L 106 -64"
                            stroke="#D62839"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <ellipse
                            cx="83"
                            cy="-58"
                            rx="6"
                            ry="4.5"
                            fill="#D62839"
                        />
                        <ellipse
                            cx="101"
                            cy="-64"
                            rx="6"
                            ry="4.5"
                            fill="#D62839"
                        />
                    </g>
                    {/* Floating eighth note 2 */}
                    <g className={s.noteFloat2}>
                        <path
                            d="M -94 -48 L -94 -76 L -80 -70"
                            stroke="#4BA3C3"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <ellipse
                            cx="-99"
                            cy="-48"
                            rx="5.5"
                            ry="4"
                            fill="#4BA3C3"
                        />
                    </g>
                    {/* Sound wave arcs */}
                    <path
                        d="M 66 -28 Q 76 -20 66 -12"
                        stroke="#FACC15"
                        strokeWidth="3"
                        strokeLinecap="round"
                        className={s.soundWave1}
                    />
                    <path
                        d="M 76 -34 Q 90 -20 76 -6"
                        stroke="#4BA3C3"
                        strokeWidth="3"
                        strokeLinecap="round"
                        className={s.soundWave2}
                    />
                </g>
            )
        }

        if (activity === 'thinking') {
            return (
                <g className={s.ideaGroup}>
                    {/* Thought trail dots */}
                    <circle
                        cx="64"
                        cy="-78"
                        r="4"
                        fill="#4BA3C3"
                        fillOpacity="0.7"
                        className={s.thoughtDot1}
                    />
                    <circle
                        cx="78"
                        cy="-92"
                        r="5.5"
                        fill="#4BA3C3"
                        fillOpacity="0.85"
                        className={s.thoughtDot2}
                    />
                    {/* Glowing lightbulb */}
                    <g className={s.ideaBulb}>
                        <circle
                            cx="102"
                            cy="-108"
                            r="18"
                            fill="#FACC15"
                            fillOpacity="0.2"
                        />
                        <path
                            d="M 102 -121 C 94 -121 89 -115 89 -108 C 89 -103 92 -100 95 -97 L 95 -92 L 109 -92 L 109 -97 C 112 -100 115 -103 115 -108 C 115 -115 110 -121 102 -121 Z"
                            fill="#FACC15"
                            stroke="#175676"
                            strokeWidth="2.5"
                            strokeLinejoin="round"
                        />
                        <line
                            x1="97"
                            y1="-88"
                            x2="107"
                            y2="-88"
                            stroke="#175676"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                        <line
                            x1="102"
                            y1="-130"
                            x2="102"
                            y2="-126"
                            stroke="#D62839"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                        <line
                            x1="122"
                            y1="-116"
                            x2="126"
                            y2="-119"
                            stroke="#D62839"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                        <line
                            x1="82"
                            y1="-116"
                            x2="78"
                            y2="-119"
                            stroke="#D62839"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                    </g>
                </g>
            )
        }

        return null
    }

    const renderEyes = () => {
        if (isCompleted || activity === 'singing') {
            return (
                <g>
                    <path
                        d="M -14 -46 C -8 -58 4 -58 10 -46"
                        stroke="#051118"
                        strokeWidth="5"
                        strokeLinecap="round"
                    />
                    <path
                        d="M 22 -46 C 28 -58 40 -58 46 -46"
                        stroke="#051118"
                        strokeWidth="5"
                        strokeLinecap="round"
                    />
                </g>
            )
        }

        if (activity === 'reading') {
            return (
                <g className={s.readingEyes}>
                    <circle cx="-4" cy="-42" r="8.5" fill="#051118" />
                    <circle cx="-2" cy="-44" r="3" fill="#FFFFFF" />
                    <circle cx="32" cy="-42" r="8.5" fill="#051118" />
                    <circle cx="34" cy="-44" r="3" fill="#FFFFFF" />
                </g>
            )
        }

        if (activity === 'thinking') {
            return (
                <g>
                    <circle cx="-2" cy="-48" r="9" fill="#051118" />
                    <circle cx="1" cy="-52" r="3.2" fill="#FFFFFF" />
                    <circle cx="34" cy="-48" r="9" fill="#051118" />
                    <circle cx="37" cy="-52" r="3.2" fill="#FFFFFF" />
                </g>
            )
        }

        return (
            <g>
                <circle cx="-4" cy="-46" r="9.5" fill="#051118" />
                <circle cx="-6" cy="-50" r="3.5" fill="#FFFFFF" />
                <circle cx="32" cy="-46" r="9.5" fill="#051118" />
                <circle cx="30" cy="-50" r="3.5" fill="#FFFFFF" />
            </g>
        )
    }

    const renderMouth = () => {
        if (activity === 'reading' && !isCompleted) {
            return (
                <path
                    d="M 6 -26 Q 14 -21 22 -26"
                    stroke="#051118"
                    strokeWidth="4"
                    strokeLinecap="round"
                />
            )
        }

        if (activity === 'thinking' && !isCompleted) {
            return <ellipse cx="16" cy="-24" rx="5" ry="4" fill="#D62839" />
        }

        if (activity === 'singing' && !isCompleted) {
            return (
                <g className={s.singingMouth}>
                    <ellipse cx="14" cy="-23" rx="9" ry="11" fill="#BA324F" />
                    <ellipse
                        cx="14"
                        cy="-17"
                        rx="5.5"
                        ry="4.5"
                        fill="#FDA4AF"
                    />
                </g>
            )
        }

        return (
            <g>
                <path
                    d="M 4 -32 Q 14 -26 24 -32 C 26 -18 19 -12 14 -12 C 8 -12 2 -18 4 -32 Z"
                    fill="#D62839"
                />
                <path
                    d="M 8 -21 Q 14 -26 20 -21 C 18 -15 16 -12 14 -12 C 12 -12 9 -15 8 -21 Z"
                    fill="#FDA4AF"
                />
            </g>
        )
    }

    const renderFrontProp = () => {
        if (isCompleted) return null

        if (activity === 'reading') {
            return (
                <g className={s.openBook}>
                    {/* Book cover */}
                    <path
                        d="M -34 32 L 10 42 L 54 32 L 54 74 L 10 82 L -34 74 Z"
                        fill="#175676"
                        stroke="#092330"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                    />
                    {/* Left & right open pages */}
                    <path
                        d="M -29 28 L 10 38 L 10 76 L -29 68 Z"
                        fill="#FFFBEB"
                        stroke="#CBD5E1"
                        strokeWidth="1.5"
                    />
                    <path
                        d="M 49 28 L 10 38 L 10 76 L 49 68 Z"
                        fill="#F8FAFC"
                        stroke="#CBD5E1"
                        strokeWidth="1.5"
                    />
                    {/* Animated turning page */}
                    <path
                        d="M 10 38 Q 28 24 44 30 L 44 66 Q 28 60 10 76 Z"
                        fill="#FFFFFF"
                        fillOpacity="0.92"
                        stroke="#4BA3C3"
                        strokeWidth="1.5"
                        className={s.turningPage}
                    />
                    {/* Text lines on pages */}
                    <line
                        x1="-22"
                        y1="40"
                        x2="2"
                        y2="45"
                        stroke="#94A3B8"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                    <line
                        x1="-22"
                        y1="50"
                        x2="2"
                        y2="55"
                        stroke="#94A3B8"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                    <line
                        x1="18"
                        y1="45"
                        x2="42"
                        y2="40"
                        stroke="#94A3B8"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                    <line
                        x1="18"
                        y1="55"
                        x2="40"
                        y2="50"
                        stroke="#D62839"
                        strokeOpacity="0.65"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </g>
            )
        }

        if (activity === 'singing') {
            return (
                <g className={s.micProp}>
                    <line
                        x1="58"
                        y1="14"
                        x2="42"
                        y2="-12"
                        stroke="#0E3448"
                        strokeWidth="6"
                        strokeLinecap="round"
                    />
                    <circle
                        cx="39"
                        cy="-17"
                        r="10"
                        fill="#175676"
                        stroke="#4BA3C3"
                        strokeWidth="2.5"
                    />
                    <line
                        x1="33"
                        y1="-17"
                        x2="45"
                        y2="-17"
                        stroke="#FFFBEB"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </g>
            )
        }

        return null
    }

    return (
        <div
            className={`${s.mascotStage} ${modeClass}`}
            onClick={onCycleActivity}
            role={onCycleActivity ? 'button' : undefined}
            tabIndex={onCycleActivity ? 0 : undefined}
            onKeyDown={
                onCycleActivity
                    ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              onCycleActivity()
                          }
                      }
                    : undefined
            }
            aria-label={
                onCycleActivity
                    ? 'Nhấn để đổi hoạt động của linh vật TungTung'
                    : undefined
            }
            aria-hidden={onCycleActivity ? undefined : true}
        >
            <svg
                viewBox="-160 -145 320 278"
                className={s.mascotSvg}
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                {/* Ground Shadow */}
                <ellipse
                    cx="0"
                    cy="114"
                    rx="58"
                    ry="10"
                    fill="#051118"
                    fillOpacity="0.14"
                    className={s.mascotShadow}
                />

                {renderBackEffects()}

                {/* Main Animated Body Rig */}
                <g className={s.mascotBodyRig}>
                    {/* 1. Back Arm */}
                    <g className={s.backArm}>
                        <path
                            d="M -38 16 C -66 30 -76 52 -62 68"
                            stroke="#175676"
                            strokeWidth="15"
                            strokeLinecap="round"
                        />
                        <circle cx="-62" cy="68" r="12" fill="#FACC15" />
                    </g>

                    {/* 2. Back Leg (Left Leg) */}
                    <g className={s.backLeg}>
                        <rect
                            x="-28"
                            y="70"
                            width="28"
                            height="38"
                            rx="14"
                            fill="#0E3448"
                        />
                        <rect
                            x="-24"
                            y="98"
                            width="32"
                            height="10"
                            rx="5"
                            fill="#175676"
                        />
                    </g>

                    {/* 3. Front Leg (Right Leg) */}
                    <g className={s.frontLeg}>
                        <rect
                            x="2"
                            y="70"
                            width="28"
                            height="38"
                            rx="14"
                            fill="#175676"
                        />
                        <rect
                            x="6"
                            y="98"
                            width="32"
                            height="10"
                            rx="5"
                            fill="#4BA3C3"
                        />
                    </g>

                    {/* 4. School Drum Torso */}
                    <g className={s.drumTorso}>
                        <rect
                            x="-62"
                            y="0"
                            width="122"
                            height="82"
                            rx="38"
                            fill="#BA324F"
                        />
                        <rect
                            x="-52"
                            y="0"
                            width="118"
                            height="82"
                            rx="38"
                            fill="#D62839"
                        />
                        <circle cx="-36" cy="24" r="4.5" fill="#FDE68A" />
                        <circle cx="-36" cy="58" r="4.5" fill="#FDE68A" />
                        {/* Belly Drumhead */}
                        <circle cx="10" cy="45" r="29" fill="#FFFBEB" />
                        <circle cx="12" cy="45" r="12" fill="#175676" />
                        <circle cx="13" cy="45" r="5.5" fill="#4BA3C3" />
                        {/* Scholar V-Neck Collar & Gold Medal Pin */}
                        <path d="M -32 0 L 8 25 L 44 0 Z" fill="#0E3448" />
                        <path d="M -22 0 L 8 18 L 34 0 Z" fill="#175676" />
                        <circle cx="8" cy="17" r="6" fill="#FACC15" />
                    </g>

                    {/* 5. Front Arm */}
                    <g className={s.frontArm}>
                        <path
                            d="M 36 18 C 64 30 78 12 70 -8"
                            stroke="#175676"
                            strokeWidth="15"
                            strokeLinecap="round"
                        />
                        <circle cx="70" cy="-8" r="12.5" fill="#FACC15" />
                        <circle cx="67" cy="-12" r="4" fill="#FEF9C3" />
                    </g>

                    {/* 6. Round Bachi-Mallet Head & IELTS Scholar Beret */}
                    <g className={s.bachiHead}>
                        <circle cx="4" cy="-44" r="49" fill="#FFFBEB" />
                        <ellipse
                            cx="-18"
                            cy="-34"
                            rx="9.5"
                            ry="5"
                            fill="#D62839"
                            fillOpacity="0.38"
                        />
                        <ellipse
                            cx="36"
                            cy="-34"
                            rx="9.5"
                            ry="5"
                            fill="#D62839"
                            fillOpacity="0.38"
                        />

                        {renderEyes()}
                        {renderMouth()}

                        {/* Tilted Lapis Scholar Beret & Fluttering Gold Tassel */}
                        <g className={s.scholarBeret}>
                            <g transform="translate(0, -44) rotate(-14 -4 -40)">
                                <rect
                                    x="-36"
                                    y="-38"
                                    width="66"
                                    height="11"
                                    rx="5.5"
                                    fill="#0E3448"
                                />
                                <ellipse
                                    cx="-2"
                                    cy="-46"
                                    rx="48"
                                    ry="18"
                                    fill="#175676"
                                />
                                <ellipse
                                    cx="-10"
                                    cy="-49"
                                    rx="32"
                                    ry="10"
                                    fill="#2484B5"
                                />
                                <circle cx="-2" cy="-64" r="5" fill="#FACC15" />
                                <g className={s.beretTassel}>
                                    <path
                                        d="M -38 -44 Q -64 -40 -72 -18"
                                        stroke="#FACC15"
                                        strokeWidth="4.5"
                                        strokeLinecap="round"
                                    />
                                    <circle
                                        cx="-72"
                                        cy="-16"
                                        r="6"
                                        fill="#FACC15"
                                    />
                                    <path
                                        d="M -72 -16 L -78 -4 L -66 -4 Z"
                                        fill="#EAB308"
                                    />
                                </g>
                            </g>
                        </g>
                    </g>

                    {/* Foreground Props (Book / Mic) */}
                    {renderFrontProp()}
                </g>

                {renderFrontEffects()}
            </svg>
        </div>
    )
}

/** Backward-compatible alias for RunningMascotLoader */
export const RunningMascotLoader: React.FC<RunningMascotLoaderProps> = ({
    isCompleted = false,
    activity = 'running',
}) => <MascotActivityLoader activity={activity} isCompleted={isCompleted} />
