import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './NavigationMenu.module.css'
import SideMenuSet, { type SideMenuItem } from './SideMenuSet'
import { Link, useNavigate } from 'react-router-dom'
import NotificationBell from '@/components/feature/notification/NotificationBell'
import { BrandLogo } from '@/components/common/brand/BrandLogo'
import { useUIStore } from '@/stores/ui.store'

export type NavItem = {
    id?: string
    label: string
    href?: string
    onClick?: (e: React.MouseEvent) => void
    active?: boolean
    leftIcon?: React.ReactNode
    rightIcon?: React.ReactNode
    dropdownItems?: SideMenuItem[]
}

export interface NavigationMenuProps {
    brand?: React.ReactNode
    items?: NavItem[]
    beforeRightSlot?: React.ReactNode
    rightSlot?: React.ReactNode
    rightSlotDropdownItems?: SideMenuItem[]
    onItemSelect?: (index: number, item: NavItem, e: React.MouseEvent) => void
    className?: string
}

function debounce<Args extends unknown[]>(
    func: (...args: Args) => void,
    wait: number
): (...args: Args) => void {
    let timeout: ReturnType<typeof setTimeout> | null = null
    return (...args: Args) => {
        if (timeout) clearTimeout(timeout)
        timeout = setTimeout(() => func(...args), wait)
    }
}

export default function NavigationMenu({
    brand = (
        <Link
            to="/dashboard"
            className={styles.brand}
            aria-label="TungTung — Trang chủ"
        >
            <BrandLogo
                height={38}
                alt="TungTung"
                className={styles.brandLogo}
            />
        </Link>
    ),
    items = [],
    beforeRightSlot,
    rightSlot,
    rightSlotDropdownItems = [],
    onItemSelect,
    className = '',
}: NavigationMenuProps) {
    const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
    const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({})
    const triggerRefs = useRef<Record<string, HTMLElement | null>>({})

    const [isMobileOpen, setIsMobileOpen] = useState(false)
    const [expandedMobileItems, setExpandedMobileItems] = useState<Set<number>>(
        new Set()
    )
    const navigate = useNavigate()
    const theme = useUIStore((state) => state.theme)
    const baseId = useId()
    const dropdownPanelId = `${baseId}-dropdown`
    const mobileMenuId = `${baseId}-mobile-menu`

    const idFor = (it: NavItem, i: number) => it.id ?? `item-${i}`

    const handleMobileNavigate = (
        href?: string,
        onClick?: (e: React.MouseEvent) => void,
        e?: React.MouseEvent
    ) => {
        setIsMobileOpen(false)
        setExpandedMobileItems(new Set())
        if (onClick && e) onClick(e)
        if (href) navigate(href)
    }

    const toggleMobileExpand = (index: number) => {
        setExpandedMobileItems((prev) => {
            const next = new Set(prev)
            if (next.has(index)) {
                next.delete(index)
            } else {
                next.add(index)
            }
            return next
        })
    }

    const updatePosition = useCallback(() => {
        if (!activeDropdown) return
        const el = triggerRefs.current[activeDropdown]
        if (!el) return
        const rect = el.getBoundingClientRect()

        // Check if dropdown would overflow viewport
        const dropdownHeight = 300 // approximate
        const isNearBottom = rect.bottom + dropdownHeight > window.innerHeight

        if (activeDropdown === 'rightSlot') {
            if (isNearBottom) {
                setMenuStyle({
                    bottom: `${window.innerHeight - rect.top + 8}px`,
                    right: `${window.innerWidth - rect.right}px`,
                })
            } else {
                setMenuStyle({
                    top: `${rect.bottom + 8}px`,
                    right: `${window.innerWidth - rect.right}px`,
                })
            }
        } else {
            const clampedLeft = Math.max(
                16,
                Math.min(rect.left, window.innerWidth - 240)
            )
            if (isNearBottom) {
                setMenuStyle({
                    bottom: `${window.innerHeight - rect.top + 8}px`,
                    left: `${clampedLeft}px`,
                })
            } else {
                setMenuStyle({
                    top: `${rect.bottom + 8}px`,
                    left: `${clampedLeft}px`,
                })
            }
        }
    }, [activeDropdown])

    useEffect(() => {
        updatePosition()
    }, [updatePosition])

    useEffect(() => {
        if (!activeDropdown) return
        const debouncedUpdate = debounce(updatePosition, 100)
        window.addEventListener('resize', debouncedUpdate)
        window.addEventListener('scroll', updatePosition, {
            capture: false,
            passive: true,
        })
        return () => {
            window.removeEventListener('resize', debouncedUpdate)
            window.removeEventListener('scroll', updatePosition, {
                capture: false,
            })
        }
    }, [activeDropdown, updatePosition])

    useEffect(() => {
        if (!activeDropdown) return
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as HTMLElement
            if (
                !target.closest(
                    '[data-dropdown-trigger], [data-dropdown-panel]'
                )
            ) {
                setActiveDropdown(null)
            }
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                const currentId = activeDropdown
                setActiveDropdown(null)
                triggerRefs.current[currentId]?.focus()
            }
        }
        document.addEventListener('click', handleClickOutside)
        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('click', handleClickOutside)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [activeDropdown])

    // Prevent body scroll when mobile menu is open
    useEffect(() => {
        if (isMobileOpen) {
            document.body.style.overflow = 'hidden'
            return () => {
                document.body.style.overflow = ''
            }
        }
    }, [isMobileOpen])

    // Keyboard navigation for mobile menu
    useEffect(() => {
        if (!isMobileOpen) return
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsMobileOpen(false)
                setExpandedMobileItems(new Set())
            }
        }
        document.addEventListener('keydown', handleKeyDown)
        return () => document.removeEventListener('keydown', handleKeyDown)
    }, [isMobileOpen])

    const handleItemClick =
        (item: NavItem, index: number) => (e: React.MouseEvent) => {
            if (item.dropdownItems?.length) {
                e.preventDefault()
                const id = idFor(item, index)
                setActiveDropdown(activeDropdown === id ? null : id)
            } else {
                setActiveDropdown(null)
            }
            item.onClick?.(e)
            onItemSelect?.(index, item, e)
        }

    const getDropdownTitle = (id: string) => {
        if (id === 'rightSlot') return 'Tài khoản'
        const idx = items.findIndex((it, i) => idFor(it, i) === id)
        return idx >= 0 ? items[idx].label : 'Menu'
    }

    return (
        <>
            <nav
                className={`${styles.root} ${className}`.trim()}
                aria-label="Điều hướng chính"
            >
                <div className={styles.left}>{brand}</div>

                <ul className={styles.menu}>
                    {items.map((it, i) => {
                        const id = idFor(it, i)
                        const hasDropdown = Boolean(
                            it.dropdownItems && it.dropdownItems.length > 0
                        )
                        const isLink = Boolean(it.href) && !hasDropdown
                        const isDropdownOpen = activeDropdown === id
                        const itemClass =
                            `${styles.item} ${it.active ? styles.itemActive : ''}`.trim()

                        const content = (
                            <>
                                {it.leftIcon && (
                                    <span
                                        className={styles.icon}
                                        aria-hidden="true"
                                    >
                                        {it.leftIcon}
                                    </span>
                                )}
                                <span className={styles.label}>{it.label}</span>
                                {it.rightIcon && (
                                    <span className={styles.rightIcon}>
                                        {it.rightIcon}
                                    </span>
                                )}
                                {hasDropdown && (
                                    <svg
                                        className={styles.chevron}
                                        width="14"
                                        height="14"
                                        viewBox="0 0 16 16"
                                        fill="none"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="M4 6L8 10L12 6"
                                            stroke="currentColor"
                                            strokeWidth="1.75"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                )}
                            </>
                        )

                        return (
                            <li key={id} className={styles.li}>
                                {isLink ? (
                                    <Link
                                        to={it.href!}
                                        className={itemClass}
                                        aria-current={
                                            it.active ? 'page' : undefined
                                        }
                                        onClick={handleItemClick(it, i)}
                                    >
                                        {content}
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        ref={(el) => {
                                            triggerRefs.current[id] = el
                                        }}
                                        data-dropdown-trigger={
                                            hasDropdown ? 'true' : undefined
                                        }
                                        className={itemClass}
                                        aria-expanded={
                                            hasDropdown
                                                ? isDropdownOpen
                                                : undefined
                                        }
                                        aria-controls={
                                            hasDropdown && isDropdownOpen
                                                ? dropdownPanelId
                                                : undefined
                                        }
                                        onClick={handleItemClick(it, i)}
                                    >
                                        {content}
                                    </button>
                                )}
                            </li>
                        )
                    })}
                </ul>

                <div className={styles.right}>
                    {beforeRightSlot}
                    <NotificationBell />
                    <div className={styles.rightSlotContainer}>
                        {rightSlotDropdownItems.length > 0 ? (
                            <button
                                type="button"
                                ref={(el) => {
                                    triggerRefs.current['rightSlot'] = el
                                }}
                                data-dropdown-trigger="true"
                                className={styles.avatarBtn}
                                data-active={activeDropdown === 'rightSlot'}
                                aria-label="Menu tài khoản"
                                aria-expanded={activeDropdown === 'rightSlot'}
                                aria-controls={
                                    activeDropdown === 'rightSlot'
                                        ? dropdownPanelId
                                        : undefined
                                }
                                onClick={() =>
                                    setActiveDropdown(
                                        activeDropdown === 'rightSlot'
                                            ? null
                                            : 'rightSlot'
                                    )
                                }
                            >
                                {rightSlot}
                            </button>
                        ) : (
                            rightSlot
                        )}
                    </div>

                    <button
                        type="button"
                        className={styles.hamburgerBtn}
                        onClick={() => setIsMobileOpen(true)}
                        aria-label="Mở menu điều hướng"
                        aria-expanded={isMobileOpen}
                        aria-controls={mobileMenuId}
                    >
                        <svg
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M4 6H20M4 12H20M4 18H20"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                            />
                        </svg>
                    </button>
                </div>
            </nav>

            {activeDropdown &&
                createPortal(
                    <div
                        id={dropdownPanelId}
                        data-dropdown-panel="true"
                        style={{
                            position: 'fixed',
                            zIndex: 1000,
                            ...menuStyle,
                        }}
                    >
                        <SideMenuSet
                            mode={theme === 'dark' ? 'dark' : 'light'}
                            title={getDropdownTitle(activeDropdown)}
                            items={(activeDropdown === 'rightSlot'
                                ? rightSlotDropdownItems
                                : (items.find(
                                      (it, i) => idFor(it, i) === activeDropdown
                                  )?.dropdownItems ?? [])
                            ).map((it) => ({
                                ...it,
                                ...(it.subItems && it.subItems.length > 0
                                    ? {}
                                    : {
                                          onClick: (
                                              e:
                                                  | React.MouseEvent
                                                  | React.KeyboardEvent
                                          ) => {
                                              setActiveDropdown(null)
                                              requestAnimationFrame(() =>
                                                  it.onClick?.(e)
                                              )
                                          },
                                      }),
                                ...(it.subItems && it.subItems.length > 0
                                    ? {
                                          subItems: it.subItems.map((sub) => ({
                                              ...sub,
                                              onClick: (
                                                  e:
                                                      | React.MouseEvent
                                                      | React.KeyboardEvent
                                              ) => {
                                                  setActiveDropdown(null)
                                                  requestAnimationFrame(() =>
                                                      sub.onClick?.(e)
                                                  )
                                              },
                                          })),
                                      }
                                    : {}),
                            }))}
                        />
                    </div>,
                    document.body
                )}

            {isMobileOpen &&
                createPortal(
                    <div
                        id={mobileMenuId}
                        className={styles.mobileMenuOverlay}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Menu điều hướng"
                    >
                        <div className={styles.mobileMenuHeader}>
                            {brand}
                            <button
                                type="button"
                                className={styles.mobileCloseBtn}
                                onClick={() => {
                                    setIsMobileOpen(false)
                                    setExpandedMobileItems(new Set())
                                }}
                                aria-label="Đóng menu điều hướng"
                            >
                                <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M6 6L18 18M18 6L6 18"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                    />
                                </svg>
                            </button>
                        </div>

                        <div className={styles.mobileMenuList}>
                            {items.map((item, index) => {
                                const isExpanded =
                                    expandedMobileItems.has(index)
                                const hasDropdown = Boolean(
                                    item.dropdownItems &&
                                    item.dropdownItems.length > 0
                                )

                                return (
                                    <React.Fragment key={idFor(item, index)}>
                                        <button
                                            type="button"
                                            className={`${styles.mobileMenuItem} ${item.active ? styles.mobileMenuItemActive : ''}`.trim()}
                                            onClick={(e) => {
                                                if (hasDropdown) {
                                                    toggleMobileExpand(index)
                                                } else {
                                                    handleMobileNavigate(
                                                        item.href,
                                                        item.onClick,
                                                        e
                                                    )
                                                }
                                            }}
                                            aria-expanded={
                                                hasDropdown
                                                    ? isExpanded
                                                    : undefined
                                            }
                                        >
                                            {item.leftIcon}
                                            <span style={{ flex: 1 }}>
                                                {item.label}
                                            </span>
                                            {item.rightIcon}
                                            {hasDropdown && (
                                                <svg
                                                    width="16"
                                                    height="16"
                                                    viewBox="0 0 16 16"
                                                    fill="none"
                                                    aria-hidden="true"
                                                    style={{
                                                        transform: isExpanded
                                                            ? 'rotate(180deg)'
                                                            : 'rotate(0deg)',
                                                        transition:
                                                            'transform 0.2s ease',
                                                    }}
                                                >
                                                    <path
                                                        d="M4 6L8 10L12 6"
                                                        stroke="currentColor"
                                                        strokeWidth="1.75"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                </svg>
                                            )}
                                        </button>

                                        {hasDropdown && isExpanded && (
                                            <div
                                                className={styles.mobileSubMenu}
                                            >
                                                {item.dropdownItems!.map(
                                                    (subItem, subIndex) =>
                                                        subItem.subItems &&
                                                        subItem.subItems
                                                            .length > 0 ? (
                                                            <div
                                                                key={`${index}-${subIndex}`}
                                                                className={
                                                                    styles.mobileSubGroup
                                                                }
                                                            >
                                                                <div
                                                                    className={
                                                                        styles.mobileGroupLabel
                                                                    }
                                                                >
                                                                    {
                                                                        subItem.label
                                                                    }
                                                                </div>
                                                                {subItem.subItems.map(
                                                                    (
                                                                        nested,
                                                                        nestedIndex
                                                                    ) => (
                                                                        <button
                                                                            type="button"
                                                                            key={`${index}-${subIndex}-${nestedIndex}`}
                                                                            className={`${styles.mobileSubMenuItem} ${nested.active ? styles.mobileSubMenuItemActive : ''}`.trim()}
                                                                            onClick={(
                                                                                e
                                                                            ) =>
                                                                                handleMobileNavigate(
                                                                                    nested.href,
                                                                                    nested.onClick,
                                                                                    e
                                                                                )
                                                                            }
                                                                        >
                                                                            {
                                                                                nested.icon
                                                                            }
                                                                            <span>
                                                                                {
                                                                                    nested.label
                                                                                }
                                                                            </span>
                                                                        </button>
                                                                    )
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                key={`${index}-${subIndex}`}
                                                                className={`${styles.mobileSubMenuItem} ${subItem.active ? styles.mobileSubMenuItemActive : ''}`.trim()}
                                                                onClick={(e) =>
                                                                    handleMobileNavigate(
                                                                        subItem.href,
                                                                        subItem.onClick,
                                                                        e
                                                                    )
                                                                }
                                                            >
                                                                {subItem.icon}
                                                                <span>
                                                                    {
                                                                        subItem.label
                                                                    }
                                                                </span>
                                                            </button>
                                                        )
                                                )}
                                            </div>
                                        )}
                                    </React.Fragment>
                                )
                            })}
                        </div>
                    </div>,
                    document.body
                )}
        </>
    )
}
