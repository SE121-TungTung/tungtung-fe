import React from 'react'

export type SkillAccent = 'listening' | 'reading' | 'writing' | 'speaking'

/**
 * Dimensional, 3D-styled layered SVG illustrations for the 4 IELTS skills,
 * crafted strictly within TungTung's Lapis Lazuli / Pacific Cyan / Crimson / Rose palette.
 */
export const SkillIllustration: React.FC<{
    kind: SkillAccent
    className?: string
}> = ({ kind, className }) => {
    switch (kind) {
        case 'listening':
            return (
                <svg
                    viewBox="0 0 140 140"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id="tt-listen-band"
                            x1="24"
                            y1="20"
                            x2="116"
                            y2="108"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#6FB5CF" />
                            <stop offset="48%" stopColor="#175676" />
                            <stop offset="100%" stopColor="#092330" />
                        </linearGradient>
                        <linearGradient
                            id="tt-listen-cup"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="1"
                        >
                            <stop offset="0%" stopColor="#E1F0F9" />
                            <stop offset="45%" stopColor="#4BA3C3" />
                            <stop offset="100%" stopColor="#175676" />
                        </linearGradient>
                        <linearGradient
                            id="tt-listen-rim"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                        >
                            <stop
                                offset="0%"
                                stopColor="#FFFFFF"
                                stopOpacity="0.9"
                            />
                            <stop
                                offset="100%"
                                stopColor="#4BA3C3"
                                stopOpacity="0.2"
                            />
                        </linearGradient>
                    </defs>

                    {/* Soft contact shadow */}
                    <ellipse
                        cx="72"
                        cy="122"
                        rx="42"
                        ry="9"
                        fill="#092330"
                        fillOpacity="0.18"
                    />

                    {/* Ambient acoustic rings */}
                    <path
                        d="M 104 38 C 116 48 120 62 116 76"
                        stroke="#4BA3C3"
                        strokeOpacity="0.55"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                    />
                    <path
                        d="M 113 30 C 128 44 132 64 126 82"
                        stroke="#D62839"
                        strokeOpacity="0.45"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />

                    {/* Outer headband arch */}
                    <path
                        d="M 28 76 C 28 36 52 22 70 22 C 88 22 112 36 112 76"
                        stroke="url(#tt-listen-band)"
                        strokeWidth="13"
                        strokeLinecap="round"
                    />
                    {/* Specular glass highlight on headband */}
                    <path
                        d="M 33 68 C 35 38 54 27 70 27 C 86 27 105 38 107 68"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                    />

                    {/* Left earcup */}
                    <rect
                        x="18"
                        y="64"
                        width="28"
                        height="44"
                        rx="14"
                        fill="url(#tt-listen-cup)"
                        stroke="url(#tt-listen-rim)"
                        strokeWidth="2"
                    />
                    <rect
                        x="38"
                        y="70"
                        width="9"
                        height="32"
                        rx="4.5"
                        fill="#0E3448"
                    />
                    <circle
                        cx="29"
                        cy="86"
                        r="5.5"
                        fill="#FFFBEB"
                        fillOpacity="0.7"
                    />

                    {/* Right earcup */}
                    <rect
                        x="94"
                        y="64"
                        width="28"
                        height="44"
                        rx="14"
                        fill="url(#tt-listen-cup)"
                        stroke="url(#tt-listen-rim)"
                        strokeWidth="2"
                    />
                    <rect
                        x="93"
                        y="70"
                        width="9"
                        height="32"
                        rx="4.5"
                        fill="#0E3448"
                    />
                    <circle
                        cx="111"
                        cy="86"
                        r="5.5"
                        fill="#D62839"
                        fillOpacity="0.85"
                    />

                    {/* Floating equalizer bars inside */}
                    <rect
                        x="56"
                        y="74"
                        width="5"
                        height="20"
                        rx="2.5"
                        fill="#4BA3C3"
                    />
                    <rect
                        x="65"
                        y="64"
                        width="5"
                        height="34"
                        rx="2.5"
                        fill="#175676"
                    />
                    <rect
                        x="74"
                        y="70"
                        width="5"
                        height="26"
                        rx="2.5"
                        fill="#D62839"
                    />
                    <rect
                        x="83"
                        y="78"
                        width="5"
                        height="14"
                        rx="2.5"
                        fill="#4BA3C3"
                    />
                </svg>
            )

        case 'reading':
            return (
                <svg
                    viewBox="0 0 140 140"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id="tt-read-cover"
                            x1="14"
                            y1="38"
                            x2="126"
                            y2="112"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#2484B5" />
                            <stop offset="55%" stopColor="#175676" />
                            <stop offset="100%" stopColor="#092330" />
                        </linearGradient>
                        <linearGradient
                            id="tt-read-page-l"
                            x1="20"
                            y1="30"
                            x2="72"
                            y2="104"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#FFFFFF" />
                            <stop offset="100%" stopColor="#E1F0F9" />
                        </linearGradient>
                        <linearGradient
                            id="tt-read-page-r"
                            x1="70"
                            y1="30"
                            x2="122"
                            y2="104"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#F5FAFD" />
                            <stop offset="100%" stopColor="#D1E7F5" />
                        </linearGradient>
                        <linearGradient
                            id="tt-read-ribbon"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                        >
                            <stop offset="0%" stopColor="#DF5361" />
                            <stop offset="100%" stopColor="#BA324F" />
                        </linearGradient>
                    </defs>

                    <ellipse
                        cx="70"
                        cy="118"
                        rx="48"
                        ry="10"
                        fill="#092330"
                        fillOpacity="0.18"
                    />

                    {/* Hardcover base */}
                    <path
                        d="M 16 46 L 70 60 L 124 46 L 124 102 L 70 114 L 16 102 Z"
                        fill="url(#tt-read-cover)"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                    />

                    {/* Left layered pages */}
                    <path
                        d="M 22 36 C 40 32 56 38 70 48 L 70 104 C 56 96 40 90 22 94 Z"
                        fill="url(#tt-read-page-l)"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                    />

                    {/* Right layered pages */}
                    <path
                        d="M 118 36 C 100 32 84 38 70 48 L 70 104 C 84 96 100 90 118 94 Z"
                        fill="url(#tt-read-page-r)"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                    />

                    {/* Lifted translucent glass page */}
                    <path
                        d="M 70 48 C 82 32 98 24 112 28 L 112 82 C 98 78 82 86 70 104 Z"
                        fill="#FFFFFF"
                        fillOpacity="0.78"
                        stroke="#4BA3C3"
                        strokeOpacity="0.65"
                        strokeWidth="1.6"
                    />

                    {/* Crisp editorial text lines */}
                    <line
                        x1="32"
                        y1="50"
                        x2="60"
                        y2="57"
                        stroke="#175676"
                        strokeOpacity="0.35"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />
                    <line
                        x1="32"
                        y1="61"
                        x2="58"
                        y2="68"
                        stroke="#175676"
                        strokeOpacity="0.25"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />
                    <line
                        x1="32"
                        y1="72"
                        x2="52"
                        y2="77"
                        stroke="#4BA3C3"
                        strokeOpacity="0.6"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />

                    <line
                        x1="80"
                        y1="45"
                        x2="104"
                        y2="39"
                        stroke="#175676"
                        strokeOpacity="0.4"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />
                    <line
                        x1="80"
                        y1="56"
                        x2="102"
                        y2="50"
                        stroke="#D62839"
                        strokeOpacity="0.65"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />
                    <line
                        x1="80"
                        y1="67"
                        x2="98"
                        y2="62"
                        stroke="#175676"
                        strokeOpacity="0.25"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />

                    {/* Crimson bookmark ribbon */}
                    <path
                        d="M 55 24 L 67 27 L 67 60 L 61 53 L 55 58 Z"
                        fill="url(#tt-read-ribbon)"
                    />

                    {/* Glass sparkle */}
                    <path
                        d="M 28 18 Q 28 26 36 26 Q 28 26 28 34 Q 28 26 20 26 Q 28 26 28 18 Z"
                        fill="#4BA3C3"
                        fillOpacity="0.85"
                    />
                </svg>
            )

        case 'writing':
            return (
                <svg
                    viewBox="0 0 140 140"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id="tt-write-sheet"
                            x1="20"
                            y1="26"
                            x2="102"
                            y2="116"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop
                                offset="0%"
                                stopColor="#FFFFFF"
                                stopOpacity="0.92"
                            />
                            <stop
                                offset="100%"
                                stopColor="#E1F0F9"
                                stopOpacity="0.72"
                            />
                        </linearGradient>
                        <linearGradient
                            id="tt-write-pen"
                            x1="60"
                            y1="24"
                            x2="122"
                            y2="86"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#DF5361" />
                            <stop offset="52%" stopColor="#D62839" />
                            <stop offset="100%" stopColor="#BA324F" />
                        </linearGradient>
                        <linearGradient
                            id="tt-write-nib"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="1"
                        >
                            <stop offset="0%" stopColor="#FEF08A" />
                            <stop offset="100%" stopColor="#EAB308" />
                        </linearGradient>
                    </defs>

                    <ellipse
                        cx="68"
                        cy="120"
                        rx="46"
                        ry="9"
                        fill="#092330"
                        fillOpacity="0.18"
                    />

                    {/* Tilted frosted glass document sheet */}
                    <g transform="rotate(-7 64 72)">
                        <rect
                            x="24"
                            y="26"
                            width="74"
                            height="88"
                            rx="14"
                            fill="url(#tt-write-sheet)"
                            stroke="#FFFFFF"
                            strokeWidth="2"
                        />
                        <line
                            x1="38"
                            y1="46"
                            x2="82"
                            y2="46"
                            stroke="#175676"
                            strokeOpacity="0.35"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                        />
                        <line
                            x1="38"
                            y1="59"
                            x2="76"
                            y2="59"
                            stroke="#175676"
                            strokeOpacity="0.25"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                        />
                        <line
                            x1="38"
                            y1="72"
                            x2="68"
                            y2="72"
                            stroke="#4BA3C3"
                            strokeOpacity="0.65"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                        />
                        {/* Expressive ink stroke */}
                        <path
                            d="M 38 90 Q 50 82 58 90 T 76 88"
                            stroke="#D62839"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                        />
                    </g>

                    {/* 3D Fountain Pen */}
                    <g transform="rotate(36 96 62)">
                        {/* Barrel */}
                        <rect
                            x="87"
                            y="14"
                            width="18"
                            height="64"
                            rx="9"
                            fill="url(#tt-write-pen)"
                            stroke="#FFFFFF"
                            strokeOpacity="0.55"
                            strokeWidth="1.6"
                        />
                        {/* Specular highlight stripe */}
                        <line
                            x1="92"
                            y1="22"
                            x2="92"
                            y2="68"
                            stroke="#FFFFFF"
                            strokeOpacity="0.45"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                        />
                        {/* Lapis collar band */}
                        <rect
                            x="86"
                            y="68"
                            width="20"
                            height="9"
                            rx="3"
                            fill="#175676"
                        />
                        {/* Gold nib */}
                        <path
                            d="M 88 77 L 104 77 L 96 102 Z"
                            fill="url(#tt-write-nib)"
                            stroke="#175676"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                        />
                        <circle cx="96" cy="86" r="2.2" fill="#175676" />
                    </g>
                </svg>
            )

        case 'speaking':
        default:
            return (
                <svg
                    viewBox="0 0 140 140"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className={className}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient
                            id="tt-speak-capsule"
                            x1="48"
                            y1="20"
                            x2="94"
                            y2="84"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop offset="0%" stopColor="#DF5361" />
                            <stop offset="50%" stopColor="#BA324F" />
                            <stop offset="100%" stopColor="#175676" />
                        </linearGradient>
                        <linearGradient
                            id="tt-speak-stand"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="1"
                        >
                            <stop offset="0%" stopColor="#4BA3C3" />
                            <stop offset="100%" stopColor="#0E3448" />
                        </linearGradient>
                    </defs>

                    <ellipse
                        cx="70"
                        cy="122"
                        rx="40"
                        ry="8.5"
                        fill="#092330"
                        fillOpacity="0.18"
                    />

                    {/* Floating vocal wave arcs */}
                    <path
                        d="M 32 42 C 24 52 24 68 32 78"
                        stroke="#4BA3C3"
                        strokeOpacity="0.65"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                    />
                    <path
                        d="M 22 34 C 12 48 12 72 22 86"
                        stroke="#D62839"
                        strokeOpacity="0.45"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />
                    <path
                        d="M 108 42 C 116 52 116 68 108 78"
                        stroke="#4BA3C3"
                        strokeOpacity="0.65"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                    />
                    <path
                        d="M 118 34 C 128 48 128 72 118 86"
                        stroke="#D62839"
                        strokeOpacity="0.45"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />

                    {/* Studio mic capsule */}
                    <rect
                        x="49"
                        y="20"
                        width="42"
                        height="62"
                        rx="21"
                        fill="url(#tt-speak-capsule)"
                        stroke="#FFFFFF"
                        strokeOpacity="0.65"
                        strokeWidth="2"
                    />
                    {/* Frosted glass specular highlight */}
                    <rect
                        x="55"
                        y="27"
                        width="9"
                        height="34"
                        rx="4.5"
                        fill="#FFFFFF"
                        fillOpacity="0.32"
                    />
                    {/* Grille lines */}
                    <line
                        x1="60"
                        y1="40"
                        x2="80"
                        y2="40"
                        stroke="#FFFBEB"
                        strokeOpacity="0.65"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />
                    <line
                        x1="58"
                        y1="50"
                        x2="82"
                        y2="50"
                        stroke="#FFFBEB"
                        strokeOpacity="0.65"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />
                    <line
                        x1="60"
                        y1="60"
                        x2="80"
                        y2="60"
                        stroke="#FFFBEB"
                        strokeOpacity="0.65"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />

                    {/* U-bracket cradle */}
                    <path
                        d="M 38 62 C 38 82 52 94 70 94 C 88 94 102 82 102 62"
                        stroke="url(#tt-speak-stand)"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                    />
                    {/* Stand stem & base */}
                    <line
                        x1="70"
                        y1="94"
                        x2="70"
                        y2="112"
                        stroke="#175676"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                    />
                    <rect
                        x="48"
                        y="109"
                        width="44"
                        height="9"
                        rx="4.5"
                        fill="url(#tt-speak-stand)"
                        stroke="#FFFFFF"
                        strokeOpacity="0.5"
                        strokeWidth="1.5"
                    />
                </svg>
            )
    }
}
