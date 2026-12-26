import React, { useId } from 'react'
import s from './UserAvatar.module.css'

export interface StreakFrameOverlayProps {
    styleKey: string
    color?: string
}

const PRESET_STYLES = new Set([
    'cyan_ring',
    'crimson_flame',
    'aurora_prism',
    'gold_laurel',
    'royal_crest',
])

const LAUREL_ANGLES_DEG = [72, 46, 20, -6, -32, -56]

function polar(radius: number, angleDeg: number): { x: number; y: number } {
    const rad = (angleDeg * Math.PI) / 180
    return {
        x: Number((50 + radius * Math.cos(rad)).toFixed(2)),
        y: Number((50 + radius * Math.sin(rad)).toFixed(2)),
    }
}

/**
 * Right-side golden laurel branch centered around (50, 50).
 * Mirrored via `translate(100, 0) scale(-1, 1)` for exact left/right symmetry.
 */
function LaurelBranch({
    goldFill,
    goldStroke,
    highlight,
}: {
    goldFill: string
    goldStroke: string
    highlight: string
}) {
    const start = polar(42.4, 84)
    const end = polar(42.4, -62)

    return (
        <g>
            {/* Main golden stem arc hugging outer bezel */}
            <path
                d={`M ${start.x} ${start.y} A 42.4 42.4 0 0 0 ${end.x} ${end.y}`}
                stroke={goldStroke}
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
            />
            {LAUREL_ANGLES_DEG.map((deg, idx) => {
                const base = polar(42.4, deg)
                // Taper leaves smoothly toward top of wreath
                const scale = 1 - idx * 0.085
                const len = 7.4 * scale
                const w = 2.65 * scale
                // Tangent pointing upward along the right arc is (deg - 90)
                const tangentDeg = deg - 90
                const outerRot = tangentDeg + 34
                const innerRot = tangentDeg - 32
                return (
                    <g key={deg}>
                        {/* Outer leaf */}
                        <path
                            d={`M 0 0 C ${w} ${-len * 0.35}, ${w * 0.85} ${-len * 0.8}, 0 ${-len} C ${-w * 0.85} ${-len * 0.8}, ${-w} ${-len * 0.35}, 0 0 Z`}
                            transform={`translate(${base.x} ${base.y}) rotate(${outerRot + 90})`}
                            fill={goldFill}
                            stroke={goldStroke}
                            strokeWidth="0.45"
                        />
                        {/* Inner leaf */}
                        <path
                            d={`M 0 0 C ${w * 0.86} ${-len * 0.32}, ${w * 0.72} ${-len * 0.76}, 0 ${-len * 0.9} C ${-w * 0.72} ${-len * 0.76}, ${-w * 0.86} ${-len * 0.32}, 0 0 Z`}
                            transform={`translate(${base.x} ${base.y}) rotate(${innerRot + 90})`}
                            fill={highlight}
                            stroke={goldStroke}
                            strokeWidth="0.4"
                        />
                    </g>
                )
            })}
            {/* Small tip leaf at crown end */}
            <path
                d="M 0 0 C 1.8 -2, 1.5 -4.6, 0 -6 C -1.5 -4.6, -1.8 -2, 0 0 Z"
                transform={`translate(${end.x} ${end.y}) rotate(${-62 - 90 + 90})`}
                fill={highlight}
                stroke={goldStroke}
                strokeWidth="0.4"
            />
        </g>
    )
}

function FourPointStar({
    cx,
    cy,
    outer,
    inner,
    fill,
    className,
}: {
    cx: number
    cy: number
    outer: number
    inner: number
    fill: string
    className?: string
}) {
    const d = [
        `M ${cx} ${cy - outer}`,
        `Q ${cx + inner * 0.3} ${cy - inner * 0.3} ${cx + outer} ${cy}`,
        `Q ${cx + inner * 0.3} ${cy + inner * 0.3} ${cx} ${cy + outer}`,
        `Q ${cx - inner * 0.3} ${cy + inner * 0.3} ${cx - outer} ${cy}`,
        `Q ${cx - inner * 0.3} ${cy - inner * 0.3} ${cx} ${cy - outer} Z`,
    ].join(' ')
    return <path d={d} fill={fill} className={className} />
}

export const StreakFrameOverlay: React.FC<StreakFrameOverlayProps> = ({
    styleKey,
    color,
}) => {
    const uid = useId().replace(/:/g, '')

    if (!PRESET_STYLES.has(styleKey)) {
        return null
    }

    switch (styleKey) {
        case 'cyan_ring': {
            const gMain = `sf-cyan-${uid}`
            return (
                <svg
                    className={s.frameOverlay}
                    viewBox="0 0 100 100"
                    fill="none"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={gMain}
                            x1="10"
                            y1="10"
                            x2="90"
                            y2="90"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#e0f2fe" />
                            <stop offset="38%" stopColor={color || '#4ba3c3'} />
                            <stop offset="72%" stopColor="#175676" />
                            <stop offset="100%" stopColor="#67e8f9" />
                        </linearGradient>
                    </defs>
                    {/* Crisp frost bezel */}
                    <circle
                        cx="50"
                        cy="50"
                        r="37.6"
                        stroke={`url(#${gMain})`}
                        strokeWidth="2.8"
                    />
                    {/* Delicate dashed frost rim */}
                    <circle
                        cx="50"
                        cy="50"
                        r="41"
                        stroke="#7dd3fc"
                        strokeOpacity="0.65"
                        strokeWidth="0.95"
                        strokeDasharray="6 5"
                    />
                    {/* Symmetrical starlight glints */}
                    <FourPointStar
                        cx={21.5}
                        cy={21.5}
                        outer={5.6}
                        inner={1.4}
                        fill="#e0f2fe"
                        className={s.frameSparkle}
                    />
                    <FourPointStar
                        cx={78.5}
                        cy={21.5}
                        outer={4.4}
                        inner={1.1}
                        fill="#7dd3fc"
                        className={s.frameSparkleDelayed}
                    />
                    <circle cx={20} cy={78} r="1.7" fill="#bae6fd" />
                </svg>
            )
        }

        case 'crimson_flame': {
            const gFlame = `sf-flame-${uid}`
            const gWisp = `sf-wisp-${uid}`
            return (
                <svg
                    className={s.frameOverlay}
                    viewBox="0 0 100 100"
                    fill="none"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={gFlame}
                            x1="50"
                            y1="8"
                            x2="50"
                            y2="92"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#fde047" />
                            <stop offset="40%" stopColor="#f97316" />
                            <stop offset="78%" stopColor={color || '#d62839'} />
                            <stop offset="100%" stopColor="#881337" />
                        </linearGradient>
                        <linearGradient
                            id={gWisp}
                            x1="50"
                            y1="92"
                            x2="50"
                            y2="24"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#9f1239" />
                            <stop offset="52%" stopColor="#d62839" />
                            <stop offset="86%" stopColor="#fb923c" />
                            <stop offset="100%" stopColor="#fef08a" />
                        </linearGradient>
                    </defs>
                    {/* Right rising flame wisp */}
                    <path
                        d="M 52 90 C 78 88, 92 67, 89 44 C 87 34, 83 27, 80 23 C 81 31, 79 38, 75 43 C 81 34, 82 24, 77 17 C 87 28, 94 46, 91 63 C 87 82, 71 92, 50 93 Z"
                        fill={`url(#${gWisp})`}
                        opacity="0.92"
                    />
                    {/* Mirror left rising flame wisp */}
                    <g transform="translate(100, 0) scale(-1, 1)">
                        <path
                            d="M 52 90 C 78 88, 92 67, 89 44 C 87 34, 83 27, 80 23 C 81 31, 79 38, 75 43 C 81 34, 82 24, 77 17 C 87 28, 94 46, 91 63 C 87 82, 71 92, 50 93 Z"
                            fill={`url(#${gWisp})`}
                            opacity="0.92"
                        />
                    </g>
                    {/* Molten inner bezel */}
                    <circle
                        cx="50"
                        cy="50"
                        r="37.6"
                        stroke={`url(#${gFlame})`}
                        strokeWidth="3"
                    />
                    {/* Ember sparks */}
                    <circle
                        cx="24"
                        cy="18"
                        r="1.9"
                        fill="#fde047"
                        className={s.frameSparkle}
                    />
                    <circle
                        cx="76"
                        cy="16"
                        r="1.6"
                        fill="#fb923c"
                        className={s.frameSparkleDelayed}
                    />
                    <circle
                        cx="50"
                        cy="8.5"
                        r="2.1"
                        fill="#fef08a"
                        className={s.frameSparkle}
                    />
                </svg>
            )
        }

        case 'aurora_prism': {
            const gPrism = `sf-prism-${uid}`
            const gFacet = `sf-facet-${uid}`
            return (
                <svg
                    className={s.frameOverlay}
                    viewBox="0 0 100 100"
                    fill="none"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={gPrism}
                            x1="8"
                            y1="10"
                            x2="92"
                            y2="90"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#67e8f9" />
                            <stop offset="34%" stopColor={color || '#2484b5'} />
                            <stop offset="68%" stopColor="#ba324f" />
                            <stop offset="100%" stopColor="#a5f3fc" />
                        </linearGradient>
                        <linearGradient
                            id={gFacet}
                            x1="0"
                            y1="0"
                            x2="100"
                            y2="100"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#e0f2fe" />
                            <stop offset="50%" stopColor="#4ba3c3" />
                            <stop offset="100%" stopColor="#f472b6" />
                        </linearGradient>
                    </defs>
                    {/* Inner aurora bezel */}
                    <circle
                        cx="50"
                        cy="50"
                        r="37.6"
                        stroke={`url(#${gPrism})`}
                        strokeWidth="2.9"
                    />
                    {/* Slow-orbiting faceted outer prism ring */}
                    <g className={s.auroraOrbit}>
                        <circle
                            cx="50"
                            cy="50"
                            r="42"
                            stroke={`url(#${gFacet})`}
                            strokeWidth="1.2"
                            strokeDasharray="11 5 3 5"
                        />
                        {[0, 90, 180, 270].map((deg) => {
                            const pt = polar(42.8, deg)
                            return (
                                <polygon
                                    key={deg}
                                    points="0,-4.4 2.8,0 0,4.4 -2.8,0"
                                    transform={`translate(${pt.x} ${pt.y}) rotate(${deg + 90})`}
                                    fill={`url(#${gFacet})`}
                                    stroke="#ffffff"
                                    strokeOpacity="0.8"
                                    strokeWidth="0.45"
                                />
                            )
                        })}
                        {[45, 135, 225, 315].map((deg) => {
                            const pt = polar(42, deg)
                            return (
                                <circle
                                    key={deg}
                                    cx={pt.x}
                                    cy={pt.y}
                                    r="1.5"
                                    fill="#e0f2fe"
                                />
                            )
                        })}
                    </g>
                </svg>
            )
        }

        case 'gold_laurel': {
            const gGold = `sf-gold-${uid}`
            const gLeaf = `sf-leaf-${uid}`
            const gLeafHi = `sf-leaf-hi-${uid}`
            return (
                <svg
                    className={s.frameOverlay}
                    viewBox="0 0 100 100"
                    fill="none"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={gGold}
                            x1="12"
                            y1="8"
                            x2="88"
                            y2="92"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#fef9c3" />
                            <stop offset="30%" stopColor="#facc15" />
                            <stop offset="65%" stopColor={color || '#d97706'} />
                            <stop offset="100%" stopColor="#fde047" />
                        </linearGradient>
                        <linearGradient
                            id={gLeaf}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="-8"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#b45309" />
                            <stop offset="55%" stopColor="#f59e0b" />
                            <stop offset="100%" stopColor="#fef08a" />
                        </linearGradient>
                        <linearGradient
                            id={gLeafHi}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="-8"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#d97706" />
                            <stop offset="55%" stopColor="#fde047" />
                            <stop offset="100%" stopColor="#fef9c3" />
                        </linearGradient>
                    </defs>

                    {/* Inner metallic gold bezel hugging avatar seamlessly */}
                    <circle
                        cx="50"
                        cy="50"
                        r="37.6"
                        stroke={`url(#${gGold})`}
                        strokeWidth="2.9"
                    />
                    <circle
                        cx="50"
                        cy="50"
                        r="36.5"
                        stroke="#fef9c3"
                        strokeOpacity="0.65"
                        strokeWidth="0.65"
                    />

                    {/* Right & exact mirrored Left golden laurel branches */}
                    <LaurelBranch
                        goldFill={`url(#${gLeaf})`}
                        goldStroke="#92400e"
                        highlight={`url(#${gLeafHi})`}
                    />
                    <g transform="translate(100, 0) scale(-1, 1)">
                        <LaurelBranch
                            goldFill={`url(#${gLeaf})`}
                            goldStroke="#92400e"
                            highlight={`url(#${gLeafHi})`}
                        />
                    </g>

                    {/* Bottom golden ribbon bow clasp at 6 o'clock */}
                    <g>
                        <path
                            d="M 50 91.5 L 43.2 88.2 C 42 87.6 41.2 89.2 42.4 90.4 L 46.8 94 Z"
                            fill={`url(#${gLeaf})`}
                            stroke="#92400e"
                            strokeWidth="0.55"
                            strokeLinejoin="round"
                        />
                        <path
                            d="M 50 91.5 L 56.8 88.2 C 58 87.6 58.8 89.2 57.6 90.4 L 53.2 94 Z"
                            fill={`url(#${gLeaf})`}
                            stroke="#92400e"
                            strokeWidth="0.55"
                            strokeLinejoin="round"
                        />
                        <circle
                            cx="50"
                            cy="91.5"
                            r="2.4"
                            fill="#fef08a"
                            stroke="#92400e"
                            strokeWidth="0.6"
                        />
                    </g>

                    {/* Top victory star medallion at 12 o'clock */}
                    <g className={s.frameSparkle}>
                        <FourPointStar
                            cx={50}
                            cy={9.2}
                            outer={5.8}
                            inner={1.7}
                            fill="#fef08a"
                        />
                        <circle cx={50} cy={9.2} r="1.4" fill="#d97706" />
                    </g>
                </svg>
            )
        }

        case 'royal_crest': {
            const gRoyalGold = `sf-royal-gold-${uid}`
            const gRoyalRed = `sf-royal-red-${uid}`
            return (
                <svg
                    className={s.frameOverlay}
                    viewBox="0 0 100 100"
                    fill="none"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id={gRoyalGold}
                            x1="15"
                            y1="4"
                            x2="85"
                            y2="94"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#fef9c3" />
                            <stop offset="38%" stopColor="#f59e0b" />
                            <stop offset="72%" stopColor="#b45309" />
                            <stop offset="100%" stopColor="#fde047" />
                        </linearGradient>
                        <linearGradient
                            id={gRoyalRed}
                            x1="20"
                            y1="10"
                            x2="80"
                            y2="90"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor={color || '#d62839'} />
                            <stop offset="55%" stopColor="#9f1239" />
                            <stop offset="100%" stopColor="#d62839" />
                        </linearGradient>
                    </defs>

                    {/* Outer royal crimson band */}
                    <circle
                        cx="50"
                        cy="50"
                        r="40.6"
                        stroke={`url(#${gRoyalRed})`}
                        strokeWidth="3.2"
                    />
                    {/* Inner brushed-gold rim */}
                    <circle
                        cx="50"
                        cy="50"
                        r="37.6"
                        stroke={`url(#${gRoyalGold})`}
                        strokeWidth="2.4"
                    />
                    {/* Beaded filigree dots around perimeter */}
                    {[30, 60, 120, 150, 210, 240, 300, 330].map((deg) => {
                        const pt = polar(40.6, deg)
                        return (
                            <circle
                                key={deg}
                                cx={pt.x}
                                cy={pt.y}
                                r="1.2"
                                fill="#fef08a"
                            />
                        )
                    })}

                    {/* Symmetrical side filigree wings at 3 & 9 o'clock */}
                    <path
                        d="M 91 44 C 95.5 42.5, 97.5 46.5, 94.5 50 C 97.5 53.5, 95.5 57.5, 91 56 L 88.5 50 Z"
                        fill={`url(#${gRoyalGold})`}
                        stroke="#78350f"
                        strokeWidth="0.55"
                    />
                    <g transform="translate(100, 0) scale(-1, 1)">
                        <path
                            d="M 91 44 C 95.5 42.5, 97.5 46.5, 94.5 50 C 97.5 53.5, 95.5 57.5, 91 56 L 88.5 50 Z"
                            fill={`url(#${gRoyalGold})`}
                            stroke="#78350f"
                            strokeWidth="0.55"
                        />
                    </g>

                    {/* Sculpted 3-peak Royal Crown centered at 12 o'clock */}
                    <g>
                        <path
                            d="M 38.5 13.5 L 36.2 4.8 L 44.2 9.4 L 50 1.8 L 55.8 9.4 L 63.8 4.8 L 61.5 13.5 Z"
                            fill={`url(#${gRoyalGold})`}
                            stroke="#78350f"
                            strokeWidth="0.7"
                            strokeLinejoin="round"
                        />
                        <rect
                            x="39"
                            y="12.5"
                            width="22"
                            height="3"
                            rx="1.5"
                            fill={`url(#${gRoyalGold})`}
                            stroke="#78350f"
                            strokeWidth="0.6"
                        />
                        {/* Pearl tips */}
                        <circle cx="36.2" cy="4.8" r="1.4" fill="#fef9c3" />
                        <circle cx="50" cy="1.8" r="1.8" fill="#fef9c3" />
                        <circle cx="63.8" cy="4.8" r="1.4" fill="#fef9c3" />
                        {/* Center ruby gem */}
                        <polygon
                            points="50,6.6 52.1,9.5 50,12.1 47.9,9.5"
                            fill="#d62839"
                            stroke="#fef08a"
                            strokeWidth="0.5"
                        />
                    </g>

                    {/* Bottom ruby diamond clasp at 6 o'clock */}
                    <polygon
                        points="50,86.8 53.6,91.2 50,95.6 46.4,91.2"
                        fill={`url(#${gRoyalRed})`}
                        stroke="#fef08a"
                        strokeWidth="0.9"
                    />
                </svg>
            )
        }

        default:
            return null
    }
}
