import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useUIStore } from '@/stores/ui.store'
import { Tooltip } from '@/components/core/Tooltip'
import { BrandLogo } from '@/components/common/brand/BrandLogo'
import GuestProfilePopover from '@/components/feature/public/GuestProfilePopover'
import s from './PublicHomePage.module.css'

const SunIcon = () => (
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
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
)

const MoonIcon = () => (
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
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
)

const UserCircleIcon = () => (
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
    >
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="10" r="3" />
        <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />
    </svg>
)

export default function PublicHeader() {
    const navigate = useNavigate()
    const location = useLocation()
    const {
        theme,
        setTheme,
        isGuestProfileOpen,
        toggleGuestProfile,
        openGuestProfile,
    } = useUIStore()
    const isDark = theme === 'dark'
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)

    const isLandingPage = location.pathname === '/'
    const isTestsPage = location.pathname.startsWith('/public/tests')

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 20)
        }
        window.addEventListener('scroll', handleScroll, { passive: true })
        handleScroll()
        return () => window.removeEventListener('scroll', handleScroll)
    }, [])

    const toggleTheme = () => {
        setTheme(isDark ? 'light' : 'dark')
    }

    const handleGo = (path: string) => {
        setMobileMenuOpen(false)
        navigate(path)
    }

    return (
        <>
            <header
                className={`${s.headerWrapper} ${scrolled ? s.scrolled : ''}`}
            >
                <div className={s.header}>
                    {/* Brand Logo */}
                    <Link
                        to="/"
                        className={s.logoGroup}
                        aria-label="TungTung — Trang chủ"
                    >
                        <BrandLogo height={38} alt="TungTung" />
                    </Link>

                    {/* Minimal Primary Navigation */}
                    <nav className={s.navLinks} aria-label="Main Navigation">
                        <button
                            type="button"
                            onClick={() => handleGo('/')}
                            className={`${s.navLink} ${isLandingPage ? s.navLinkActive : ''}`}
                        >
                            Giới thiệu
                        </button>
                        <button
                            type="button"
                            onClick={() => handleGo('/public/tests')}
                            className={`${s.navLink} ${isTestsPage ? s.navLinkActive : ''}`}
                        >
                            Thi thử IELTS
                        </button>
                    </nav>

                    {/* Right Action Group: Sáng/Tối, Profile, Đăng nhập */}
                    <div className={s.headerActions}>
                        <Tooltip
                            placement="bottom"
                            content={
                                isDark
                                    ? 'Chuyển sang giao diện Sáng'
                                    : 'Chuyển sang giao diện Tối'
                            }
                        >
                            <button
                                type="button"
                                onClick={toggleTheme}
                                className={s.themeToggleBtn}
                                aria-label={
                                    isDark
                                        ? 'Chuyển sang giao diện Sáng'
                                        : 'Chuyển sang giao diện Tối'
                                }
                            >
                                <span className={s.themeIconWrapper}>
                                    {isDark ? <SunIcon /> : <MoonIcon />}
                                </span>
                                <span className={s.themeToggleText}>
                                    {isDark ? 'Sáng' : 'Tối'}
                                </span>
                            </button>
                        </Tooltip>

                        <button
                            type="button"
                            onClick={toggleGuestProfile}
                            className={`${s.headerProfileBtn} ${isGuestProfileOpen ? s.headerProfileBtnActive : ''}`}
                            aria-expanded={isGuestProfileOpen}
                            aria-haspopup="dialog"
                        >
                            <UserCircleIcon />
                            <span>Profile</span>
                        </button>

                        <button
                            type="button"
                            className={s.headerLoginBtn}
                            onClick={() => handleGo('/login')}
                        >
                            Đăng nhập
                        </button>

                        {/* Mobile Hamburger Button */}
                        <button
                            type="button"
                            className={s.mobileMenuBtn}
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            aria-label="Toggle Menu"
                        >
                            <svg
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                {mobileMenuOpen ? (
                                    <>
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                    </>
                                ) : (
                                    <>
                                        <line x1="3" y1="12" x2="21" y2="12" />
                                        <line x1="3" y1="6" x2="21" y2="6" />
                                        <line x1="3" y1="18" x2="21" y2="18" />
                                    </>
                                )}
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Mobile Nav Dropdown */}
                {mobileMenuOpen && (
                    <div className={s.mobileNavDropdown}>
                        <button
                            type="button"
                            onClick={() => handleGo('/')}
                            className={s.mobileNavLink}
                        >
                            Giới thiệu
                        </button>
                        <button
                            type="button"
                            onClick={() => handleGo('/public/tests')}
                            className={s.mobileNavLink}
                        >
                            Thi thử IELTS
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setMobileMenuOpen(false)
                                openGuestProfile()
                            }}
                            className={s.mobileNavLink}
                        >
                            Profile
                        </button>
                        <div className={s.mobileNavDivider} />
                        <button
                            type="button"
                            onClick={() => handleGo('/login')}
                            className={s.headerLoginBtn}
                            style={{ width: '100%' }}
                        >
                            Đăng nhập
                        </button>
                    </div>
                )}
            </header>

            <GuestProfilePopover />
        </>
    )
}
