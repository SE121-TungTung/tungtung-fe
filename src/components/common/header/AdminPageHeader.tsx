import { useEffect, type ReactNode } from 'react'
import {
    useBreadcrumbStore,
    type BreadcrumbCrumb,
} from '../../../stores/breadcrumb.store'
import s from './AdminPageHeader.module.css'

export interface AdminPageHeaderProps {
    title: string
    subtitle?: ReactNode
    actions?: ReactNode
    /** Optional breadcrumb segments pushed to the AdminTopbar. */
    breadcrumbs?: BreadcrumbCrumb[]
    /** When true, replaces the topbar's nav-derived crumbs (use for routes unmatched by the sidebar). */
    replaceBreadcrumbs?: boolean
    className?: string
}

export function AdminPageHeader({
    title,
    subtitle,
    actions,
    breadcrumbs,
    replaceBreadcrumbs = false,
    className,
}: AdminPageHeaderProps) {
    const setTrail = useBreadcrumbStore((state) => state.setTrail)
    const clearTrail = useBreadcrumbStore((state) => state.clearTrail)
    const serialized = breadcrumbs ? JSON.stringify(breadcrumbs) : ''

    useEffect(() => {
        if (!serialized) {
            clearTrail()
            return
        }
        const parsed = JSON.parse(serialized) as BreadcrumbCrumb[]
        setTrail(parsed, replaceBreadcrumbs)
        return () => {
            clearTrail()
        }
    }, [serialized, replaceBreadcrumbs, setTrail, clearTrail])

    return (
        <header className={[s.header, className].filter(Boolean).join(' ')}>
            <div className={s.textBlock}>
                <h1 className={s.title}>{title}</h1>
                {subtitle && <div className={s.subtitle}>{subtitle}</div>}
            </div>
            {actions && <div className={s.actions}>{actions}</div>}
        </header>
    )
}
