import { useEffect, useRef, useState } from 'react'
import s from './SectionDotNav.module.css'

export interface SectionNavItem {
    id: string
    label: string
}

export interface SectionDotNavProps {
    sections: ReadonlyArray<SectionNavItem>
}

export function SectionDotNav({ sections }: SectionDotNavProps) {
    const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '')
    const [scrollTooltipId, setScrollTooltipId] = useState<string | null>(null)
    const [hoveredId, setHoveredId] = useState<string | null>(null)
    const prevActiveRef = useRef<string>(sections[0]?.id ?? '')
    const isInitialMountRef = useRef(true)

    useEffect(() => {
        if (sections.length === 0) return

        const detectActiveSection = () => {
            const probeY = window.innerHeight * 0.38
            let currentId = sections[0].id

            for (const sec of sections) {
                const el = document.getElementById(sec.id)
                if (!el) continue
                const rect = el.getBoundingClientRect()
                if (rect.top <= probeY) {
                    currentId = sec.id
                }
            }

            setActiveId(currentId)
        }

        detectActiveSection()
        window.addEventListener('scroll', detectActiveSection, {
            passive: true,
        })
        window.addEventListener('resize', detectActiveSection, {
            passive: true,
        })
        return () => {
            window.removeEventListener('scroll', detectActiveSection)
            window.removeEventListener('resize', detectActiveSection)
        }
    }, [sections])

    useEffect(() => {
        if (isInitialMountRef.current) {
            isInitialMountRef.current = false
            prevActiveRef.current = activeId
            return
        }

        if (!activeId || activeId === prevActiveRef.current) return
        prevActiveRef.current = activeId
        setScrollTooltipId(activeId)

        const timer = window.setTimeout(() => {
            setScrollTooltipId((curr) => (curr === activeId ? null : curr))
        }, 1500)

        return () => window.clearTimeout(timer)
    }, [activeId])

    const handleClick = (id: string) => {
        const el = document.getElementById(id)
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
        setActiveId(id)
    }

    if (sections.length === 0) return null

    return (
        <nav className={s.rail} aria-label="Điều hướng các mục trên trang">
            <ul className={s.dotList}>
                {sections.map((sec) => {
                    const isActive = sec.id === activeId
                    const showTooltip =
                        hoveredId === sec.id || scrollTooltipId === sec.id

                    return (
                        <li key={sec.id} className={s.dotItem}>
                            <span
                                className={`${s.tooltip} ${showTooltip ? s.tooltipVisible : ''}`}
                                role="status"
                                aria-hidden={!showTooltip}
                            >
                                {sec.label}
                            </span>
                            <button
                                type="button"
                                className={`${s.dotBtn} ${isActive ? s.dotBtnActive : ''}`}
                                onClick={() => handleClick(sec.id)}
                                onMouseEnter={() => setHoveredId(sec.id)}
                                onMouseLeave={() =>
                                    setHoveredId((curr) =>
                                        curr === sec.id ? null : curr
                                    )
                                }
                                onFocus={() => setHoveredId(sec.id)}
                                onBlur={() =>
                                    setHoveredId((curr) =>
                                        curr === sec.id ? null : curr
                                    )
                                }
                                aria-label={sec.label}
                                aria-current={isActive ? 'true' : undefined}
                            >
                                <span className={s.dot} />
                            </button>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}

export default SectionDotNav
