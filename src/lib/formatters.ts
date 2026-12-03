import type { ExpenseCategory, IncomeField } from '../types/finance'

// Accounting style: negative amounts in parentheses, e.g. ($4,917)
const usdAccounting = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  currencySign: 'accounting',
  maximumFractionDigits: 0,
})

/**
 * One convention for every negative number in the app: accounting
 * parentheses. $12,345 / ($12,345), 6.6% / (6.6%), $248k / ($248k).
 * Variances use the same format; a positive variance is favorable (see
 * finance.ts), so no "+" is shown. Invalid numbers render as an em dash or
 * N/A, never NaN/Infinity, and rounding never produces "($0)" or "(0.0%)".
 */
export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return usdAccounting.format(Math.round(value) === 0 ? 0 : value)
}

/** Compact currency for chart axes and dense cells: $248k, $1.2M, ($4k) */
export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  let body: string
  if (abs >= 1_000_000) body = `$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`
  else if (abs >= 1_000) body = `$${Math.round(abs / 1_000)}k`
  else body = `$${Math.round(abs)}`
  return value < 0 && body !== '$0' ? `(${body})` : body
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A'
  const abs = Math.abs(value).toFixed(digits)
  // No "(0.0%)" after rounding
  return value < 0 && Number(abs) !== 0 ? `(${abs}%)` : `${abs}%`
}

/** Percentage-point gap, same convention: 1.2 pts / (1.2 pts) */
export function formatPoints(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A'
  const abs = Math.abs(value).toFixed(digits)
  return value < 0 && Number(abs) !== 0 ? `(${abs} pts)` : `${abs} pts`
}

/** "2026-11" -> "November 2026" */
export function formatMonth(month: string, style: 'long' | 'short' = 'long'): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, 1))
  return d.toLocaleDateString('en-US', {
    month: style === 'long' ? 'long' : 'short',
    year: style === 'long' ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
}

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  payroll: 'Payroll and staffing',
  utilities: 'Utilities',
  repairs_maintenance: 'Repairs and maintenance',
  insurance: 'Insurance',
  property_tax: 'Property taxes',
  management_fee: 'Management fees',
  administrative: 'Administrative',
}

export const INCOME_LABELS: Record<IncomeField, string> = {
  maintenance_charges_income: 'Maintenance charges (co-op)',
  common_charges_income: 'Common charges (condo)',
  parking_storage_income: 'Parking and storage',
  laundry_income: 'Laundry',
  other_operating_income: 'Other operating income',
}
