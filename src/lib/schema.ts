import { AGING_FIELDS, EXPENSE_CATEGORIES, INCOME_FIELDS, budgetField, expenseField } from '../types/finance'

/** Columns that must be present (and filled) in every imported row. */
export const REQUIRED_COLUMNS = [
  'property_id',
  'property_name',
  'borough',
  'property_type',
  'total_units',
  'month',
  ...INCOME_FIELDS,
  'budgeted_operating_income',
  ...EXPENSE_CATEGORIES.map(expenseField),
  ...EXPENSE_CATEGORIES.map(budgetField),
  'charges_billed',
  'current_charges_collected',
] as const

/**
 * Optional columns. If a column is missing (or a cell is blank) the related
 * metric is shown as unavailable; it is never treated as zero.
 */
export const OPTIONAL_COLUMNS = [
  ...AGING_FIELDS,
  'total_receivables', // only used to reconcile the aging buckets on import
  'delinquent_accounts',
  'operating_account_balance',
  'reserve_fund_balance',
  'minimum_reserve_target',
  'capital_expenditures',
] as const

export const ALL_COLUMNS: readonly string[] = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]

/** Text columns; every other column is numeric. */
export const TEXT_COLUMNS = new Set(['property_id', 'property_name', 'borough', 'property_type', 'month'])

/** Numeric columns that may legitimately be negative (e.g. an overdrawn account). */
export const SIGNED_COLUMNS = new Set(['operating_account_balance'])
