import type { ExpenseCategory, IncomeField } from '../types/finance'

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
// Accounting style: negative amounts in parentheses, e.g. ($4,917)
const usdAccounting = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  currencySign: 'accounting',
  maximumFractionDigits: 0,
})

/**
 * $12,345, or ($12,345) when negative (accounting convention used across
 * statements and tables). Never shows NaN/Infinity: invalid numbers render as
 * an em dash. Variances use formatSignedCurrency instead.
 */
export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  // Avoid "($0)" after rounding
  return usdAccounting.format(Math.round(value) === 0 ? 0 : value)
}

/** Signed currency for variances: +$1,200 / −$1,200 */
export function formatSignedCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const rounded = Math.round(value)
  if (rounded === 0) return '$0'
  return `${rounded > 0 ? '+' : '−'}${usd0.format(Math.abs(rounded))}`
}

/** Compact currency for chart axes: $248k, $1.2M */
export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`
  return `${sign}$${Math.round(abs)}`
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A'
  const fixed = value.toFixed(digits)
  // Typographic minus, matching signed amounts; no "-0.0%" after rounding
  return Number(fixed) === 0 ? `${(0).toFixed(digits)}%` : `${fixed.replace('-', '−')}%`
}

export function formatSignedPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A'
  const fixed = value.toFixed(digits)
  if (Number(fixed) === 0) return `${(0).toFixed(digits)}%`
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(digits)}%`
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
