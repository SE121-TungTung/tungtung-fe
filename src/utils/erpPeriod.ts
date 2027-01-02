import type { ContractType, KPIPeriod, PayrollRun } from '@/types/kpi.types'

export const CONTRACT_LABEL_MAP: Record<ContractType, string> = {
    FULL_TIME: 'Toàn thời gian',
    PART_TIME: 'Bán thời gian',
    NATIVE: 'Giáo viên bản ngữ',
}

export function formatContractType(type: string | null | undefined): string {
    if (!type) return 'Chưa phân loại'
    return CONTRACT_LABEL_MAP[type as ContractType] ?? type
}

export function formatPeriodLabel(period: string): string {
    const parts = period.split('-')
    if (parts.length !== 2) return period
    return `Tháng ${parts[1]}/${parts[0]}`
}

export function currentMonthStr(): string {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const YYYY_MM_RE = /^\d{4}-\d{2}$/

function extractValidMonth(raw: string | null | undefined): string | null {
    if (!raw) return null
    const sliced = raw.trim().slice(0, 7)
    return YYYY_MM_RE.test(sliced) ? sliced : null
}

/**
 * Derive the latest KPI month (`YYYY-MM`) from KPI periods.
 * Prefers active periods sorted by `start_date` descending, falling back to all periods.
 */
export function getLatestKpiMonth(
    periods: KPIPeriod[] | undefined
): string | null {
    if (!periods || periods.length === 0) return null

    const sortDesc = (a: KPIPeriod, b: KPIPeriod) =>
        (b.start_date || '').localeCompare(a.start_date || '')

    const active = [...periods].filter((p) => p.is_active).sort(sortDesc)
    for (const p of active) {
        const m = extractValidMonth(p.start_date)
        if (m) return m
    }

    const all = [...periods].sort(sortDesc)
    for (const p of all) {
        const m = extractValidMonth(p.start_date)
        if (m) return m
    }

    return null
}

/**
 * Pick the most sensible default payroll period (`YYYY-MM`):
 * latest completed/existing payroll run, else latest KPI period month, else current month.
 */
export function getLatestPayrollPeriod(
    runs: PayrollRun[] | undefined,
    periods: KPIPeriod[] | undefined
): string {
    if (runs && runs.length > 0) {
        const validRunPeriods = runs
            .map((r) => extractValidMonth(r.period))
            .filter((p): p is string => p !== null)
            .sort((a, b) => b.localeCompare(a))
        if (validRunPeriods.length > 0) return validRunPeriods[0]
    }
    return getLatestKpiMonth(periods) ?? currentMonthStr()
}

/**
 * Build a deduplicated, descending list of `YYYY-MM` select options covering the
 * last 18 calendar months plus any extra periods present in backend data.
 */
export function buildMonthOptions(
    extraPeriods?: Array<string | null | undefined>,
    includeAll = false
): Array<{ label: string; value: string }> {
    const set = new Set<string>()
    const now = new Date()
    let y = now.getFullYear()
    let m = now.getMonth() + 1

    for (let i = 0; i < 18; i++) {
        set.add(`${y}-${String(m).padStart(2, '0')}`)
        m -= 1
        if (m === 0) {
            m = 12
            y -= 1
        }
    }

    if (extraPeriods) {
        for (const raw of extraPeriods) {
            const valid = extractValidMonth(raw)
            if (valid) set.add(valid)
        }
    }

    const sorted = Array.from(set)
        .sort((a, b) => b.localeCompare(a))
        .map((p) => ({ label: formatPeriodLabel(p), value: p }))

    if (includeAll) {
        return [{ label: 'Tất cả các kỳ', value: '' }, ...sorted]
    }
    return sorted
}
