import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BrandLogo } from '@/components/common/brand/BrandLogo'
import { UserAvatar } from '@/components/common/avatar'
import NotificationBell from '@/components/feature/notification/NotificationBell'
import SideMenuSet, {
    type SideMenuItem,
} from '@/components/common/menu/SideMenuSet'
import { useUIStore } from '@/stores/ui.store'
import {
    getAdminPageTitle,
    type AdminNavIconKey,
    type AdminSidebarGroup,
} from '@/config/navigation.config'
import type { Role } from '@/types/auth'
import s from './AdminSidebar.module.css'

const ROLE_LABELS: Partial<Record<Role, string>> = {
    office_admin: 'Giáo vụ',
    center_admin: 'Quản trị Trung tâm',
    system_admin: 'Quản trị Hệ thống',
}

const renderNavIcon = (icon: AdminNavIconKey): React.ReactNode => {
    const common = {
        width: 18,
        height: 18,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.85,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        'aria-hidden': true,
    }

    switch (icon) {
        case 'dashboard':
            return (
                <svg {...common}>
                    <rect x="3" y="3" width="7" height="9" rx="1.5" />
                    <rect x="14" y="3" width="7" height="5" rx="1.5" />
                    <rect x="14" y="12" width="7" height="9" rx="1.5" />
                    <rect x="3" y="16" width="7" height="5" rx="1.5" />
                </svg>
            )
        case 'analytics':
            return (
                <svg {...common}>
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
            )
        case 'messages':
            return (
                <svg {...common}>
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
            )
        case 'management':
            return (
                <svg {...common}>
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
            )
        case 'schedule':
            return (
                <svg {...common}>
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
            )
        case 'kpi':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="5" />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                </svg>
            )
        case 'finance':
            return (
                <svg {...common}>
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
            )
        case 'system':
            return (
                <svg {...common}>
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
            )
        case 'users':
            return (
                <svg {...common}>
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            )
        case 'shield':
            return (
                <svg {...common}>
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
            )
        case 'health':
            return (
                <svg {...common}>
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
            )
        case 'audit':
            return (
                <svg {...common}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="13" y2="17" />
                </svg>
            )
        case 'settings':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
            )
    }
}

const ChevronDownIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
    >
        <polyline points="6 9 12 15 18 9" />
    </svg>
)

const SidebarToggleIcon: React.FC<{ collapsed: boolean }> = ({ collapsed }) => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <line x1="9" y1="3" x2="9" y2="21" />
        {collapsed ? (
            <polyline points="13 9 16 12 13 15" />
        ) : (
            <polyline points="16 9 13 12 16 15" />
        )}
    </svg>
)

const MenuIcon: React.FC = () => (
    <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
)

const CloseIcon: React.FC = () => (
    <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
)

export interface AdminSidebarProps {
    groups: AdminSidebarGroup[]
    userRole: Role
    collapsed: boolean
    onToggleCollapse: () => void
    mobileOpen: boolean
    onCloseMobile: () => void
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
    groups,
    userRole,
    collapsed,
    onToggleCollapse,
    mobileOpen,
    onCloseMobile,
}) => {
    const location = useLocation()
    const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() => {
        const initial: Record<string, boolean> = {}
        for (const group of groups) {
            for (const item of group.items) {
                if (item.subItems?.some((sub) => sub.active)) {
                    initial[item.id] = true
                }
            }
        }
        return initial
    })

    // Auto-open any submenu containing the active route
    useEffect(() => {
        setOpenMenus((prev) => {
            let changed = false
            const next = { ...prev }
            for (const group of groups) {
                for (const item of group.items) {
                    if (
                        item.subItems?.some((sub) => sub.active) &&
                        !next[item.id]
                    ) {
                        next[item.id] = true
                        changed = true
                    }
                }
            }
            return changed ? next : prev
        })
    }, [groups])

    // Close mobile drawer on Escape
    useEffect(() => {
        if (!mobileOpen) return
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onCloseMobile()
            }
        }
        window.addEventListener('keydown', handleKey)
        return () => window.removeEventListener('keydown', handleKey)
    }, [mobileOpen, onCloseMobile])

    const handleSubmenuToggle = (itemId: string) => {
        if (collapsed && !mobileOpen) {
            onToggleCollapse()
            setOpenMenus((prev) => ({ ...prev, [itemId]: true }))
            return
        }
        setOpenMenus((prev) => ({ ...prev, [itemId]: !prev[itemId] }))
    }

    const isCompact = collapsed && !mobileOpen
    const roleLabel = ROLE_LABELS[userRole] ?? 'Quản trị viên'
    const settingsActive = location.pathname.startsWith('/settings')

    return (
        <>
            {mobileOpen && (
                <div
                    className={s.mobileBackdrop}
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            <aside
                className={[
                    s.sidebar,
                    collapsed ? s.sidebarCollapsed : '',
                    mobileOpen ? s.sidebarMobileOpen : '',
                ]
                    .filter(Boolean)
                    .join(' ')}
                aria-label="Điều hướng quản trị"
            >
                <div className={s.sidebarHeader}>
                    {!isCompact && (
                        <Link
                            to="/dashboard"
                            className={s.brandLink}
                            onClick={onCloseMobile}
                            aria-label="TungTung — Trang chủ quản trị"
                        >
                            <BrandLogo
                                height={34}
                                alt="TungTung"
                                className={s.brandLogo}
                            />
                        </Link>
                    )}

                    <button
                        type="button"
                        className={s.collapseBtn}
                        onClick={onToggleCollapse}
                        aria-label={
                            collapsed
                                ? 'Mở rộng thanh điều hướng'
                                : 'Thu gọn thanh điều hướng'
                        }
                        title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
                    >
                        <SidebarToggleIcon collapsed={collapsed} />
                    </button>

                    <button
                        type="button"
                        className={s.mobileCloseBtn}
                        onClick={onCloseMobile}
                        aria-label="Đóng thanh điều hướng"
                    >
                        <CloseIcon />
                    </button>
                </div>

                <nav className={s.navScroll}>
                    {groups.map((group) => (
                        <div key={group.id} className={s.group}>
                            {group.label && !isCompact && (
                                <p className={s.groupLabel}>{group.label}</p>
                            )}
                            <div className={s.groupItems}>
                                {group.items.map((item) => {
                                    const hasSubmenu = Boolean(
                                        item.subItems &&
                                            item.subItems.length > 0
                                    )

                                    if (!hasSubmenu && item.href) {
                                        return (
                                            <Link
                                                key={item.id}
                                                to={item.href}
                                                onClick={onCloseMobile}
                                                title={
                                                    isCompact
                                                        ? item.label
                                                        : undefined
                                                }
                                                aria-current={
                                                    item.active
                                                        ? 'page'
                                                        : undefined
                                                }
                                                className={[
                                                    s.navItem,
                                                    item.active
                                                        ? s.navItemActive
                                                        : '',
                                                ]
                                                    .filter(Boolean)
                                                    .join(' ')}
                                            >
                                                <span className={s.navIcon}>
                                                    {renderNavIcon(item.icon)}
                                                </span>
                                                {!isCompact && (
                                                    <>
                                                        <span
                                                            className={
                                                                s.navLabel
                                                            }
                                                        >
                                                            {item.label}
                                                        </span>
                                                        {item.badge && (
                                                            <span
                                                                className={
                                                                    s.navBadge
                                                                }
                                                            >
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                    </>
                                                )}
                                            </Link>
                                        )
                                    }

                                    const isOpen =
                                        !isCompact &&
                                        Boolean(openMenus[item.id])
                                    const submenuId = `admin-submenu-${item.id}`

                                    return (
                                        <div key={item.id}>
                                            <button
                                                type="button"
                                                aria-expanded={isOpen}
                                                aria-controls={submenuId}
                                                title={
                                                    isCompact
                                                        ? item.label
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    handleSubmenuToggle(item.id)
                                                }
                                                className={[
                                                    s.navItem,
                                                    item.active
                                                        ? s.navItemParentActive
                                                        : '',
                                                    isCompact && item.active
                                                        ? s.navItemActive
                                                        : '',
                                                ]
                                                    .filter(Boolean)
                                                    .join(' ')}
                                            >
                                                <span className={s.navIcon}>
                                                    {renderNavIcon(item.icon)}
                                                </span>
                                                {!isCompact && (
                                                    <>
                                                        <span
                                                            className={
                                                                s.navLabel
                                                            }
                                                        >
                                                            {item.label}
                                                        </span>
                                                        <span
                                                            className={[
                                                                s.navChevron,
                                                                isOpen
                                                                    ? s.navChevronOpen
                                                                    : '',
                                                            ]
                                                                .filter(Boolean)
                                                                .join(' ')}
                                                        >
                                                            <ChevronDownIcon />
                                                        </span>
                                                    </>
                                                )}
                                            </button>

                                            {!isCompact && (
                                                <div
                                                    id={submenuId}
                                                    inert={!isOpen}
                                                    className={[
                                                        s.submenuWrapper,
                                                        isOpen
                                                            ? s.submenuWrapperOpen
                                                            : '',
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' ')}
                                                >
                                                    <div
                                                        className={
                                                            s.submenuInner
                                                        }
                                                    >
                                                        <div
                                                            className={
                                                                s.submenuList
                                                            }
                                                        >
                                                            {item.subItems?.map(
                                                                (sub) => (
                                                                    <Link
                                                                        key={
                                                                            sub.id
                                                                        }
                                                                        to={
                                                                            sub.href
                                                                        }
                                                                        onClick={
                                                                            onCloseMobile
                                                                        }
                                                                        aria-current={
                                                                            sub.active
                                                                                ? 'page'
                                                                                : undefined
                                                                        }
                                                                        className={[
                                                                            s.subItem,
                                                                            sub.active
                                                                                ? s.subItemActive
                                                                                : '',
                                                                        ]
                                                                            .filter(
                                                                                Boolean
                                                                            )
                                                                            .join(
                                                                                ' '
                                                                            )}
                                                                    >
                                                                        {
                                                                            sub.label
                                                                        }
                                                                    </Link>
                                                                )
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    ))}
                </nav>

                <div className={s.sidebarFooter}>
                    {!isCompact && (
                        <div className={s.roleBadge}>{roleLabel}</div>
                    )}
                    <Link
                        to="/settings"
                        onClick={onCloseMobile}
                        title={isCompact ? 'Cài đặt' : undefined}
                        aria-current={settingsActive ? 'page' : undefined}
                        className={[
                            s.navItem,
                            settingsActive ? s.navItemActive : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                    >
                        <span className={s.navIcon}>
                            {renderNavIcon('settings')}
                        </span>
                        {!isCompact && (
                            <span className={s.navLabel}>Cài đặt</span>
                        )}
                    </Link>
                </div>
            </aside>
        </>
    )
}

export interface AdminTopbarProps {
    groups: AdminSidebarGroup[]
    userRole: Role
    userId?: string
    userName: string
    userAvatarUrl?: string | null
    userMenuItems: SideMenuItem[]
    onOpenMobile: () => void
}

export const AdminTopbar: React.FC<AdminTopbarProps> = ({
    groups,
    userRole,
    userId,
    userName,
    userAvatarUrl,
    userMenuItems,
    onOpenMobile,
}) => {
    const [menuOpen, setMenuOpen] = useState(false)
    const menuRef = useRef<HTMLDivElement>(null)
    const theme = useUIStore((state) => state.theme)
    const { section, title } = getAdminPageTitle(groups)
    const roleLabel = ROLE_LABELS[userRole] ?? 'Quản trị viên'

    useEffect(() => {
        if (!menuOpen) return
        const handleOutside = (e: MouseEvent) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(e.target as Node)
            ) {
                setMenuOpen(false)
            }
        }
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setMenuOpen(false)
            }
        }
        document.addEventListener('mousedown', handleOutside)
        window.addEventListener('keydown', handleKey)
        return () => {
            document.removeEventListener('mousedown', handleOutside)
            window.removeEventListener('keydown', handleKey)
        }
    }, [menuOpen])

    return (
        <header className={s.topbar}>
            <div className={s.topbarLeft}>
                <button
                    type="button"
                    className={s.mobileMenuBtn}
                    onClick={onOpenMobile}
                    aria-label="Mở thanh điều hướng"
                >
                    <MenuIcon />
                </button>

                <div className={s.breadcrumb}>
                    {section && (
                        <>
                            <span className={s.breadcrumbSection}>
                                {section}
                            </span>
                            <span
                                className={s.breadcrumbSep}
                                aria-hidden="true"
                            >
                                /
                            </span>
                        </>
                    )}
                    <span className={s.breadcrumbTitle}>{title}</span>
                </div>
            </div>

            <div className={s.topbarRight}>
                <NotificationBell />

                <div className={s.userMenuWrap} ref={menuRef}>
                    <button
                        type="button"
                        className={s.userTrigger}
                        onClick={() => setMenuOpen((prev) => !prev)}
                        aria-expanded={menuOpen}
                        aria-haspopup="menu"
                        aria-label="Mở menu tài khoản"
                    >
                        <UserAvatar
                            userId={userId}
                            src={userAvatarUrl ?? undefined}
                            name={userName}
                            alt={userName}
                            className={s.userAvatar}
                            size={34}
                        />
                        <span className={s.userMeta}>
                            <span className={s.userName}>{userName}</span>
                            <span className={s.userRoleText}>{roleLabel}</span>
                        </span>
                        <span
                            className={[
                                s.userChevron,
                                menuOpen ? s.userChevronOpen : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                        >
                            <ChevronDownIcon />
                        </span>
                    </button>

                    {menuOpen && (
                        <div className={s.userDropdown}>
                            <SideMenuSet
                                title="Tài khoản"
                                items={userMenuItems.map((item) => ({
                                    ...item,
                                    onClick: (e) => {
                                        item.onClick?.(e)
                                        if (item.id !== 'theme-switcher') {
                                            setMenuOpen(false)
                                        }
                                    },
                                }))}
                                mode={theme === 'dark' ? 'dark' : 'light'}
                                variant="glass"
                                width={236}
                            />
                        </div>
                    )}
                </div>
            </div>
        </header>
    )
}
