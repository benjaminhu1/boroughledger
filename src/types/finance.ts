// Core data types. A MonthlyRecord mirrors one row of the CSV schema
// (one property, one month), so the import code can map columns 1:1.

export type PropertyType = 'Cooperative' | 'Condominium'

export const INCOME_FIELDS = [
  'maintenance_charges_income',
  'common_charges_income',
  'parking_storage_income',
  'laundry_income',
  'other_operating_income',
] as const
export type IncomeField = (typeof INCOME_FIELDS)[number]

export const EXPENSE_CATEGORIES = [
  'payroll',
  'utilities',
  'repairs_maintenance',
  'insurance',
  'property_tax',
  'management_fee',
  'administrative',
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

/** CSV column for an expense's actual amount, e.g. payroll_expense */
export const expenseField = (c: ExpenseCategory) => `${c}_expense` as const
/** CSV column for an expense's budget, e.g. payroll_budget */
export const budgetField = (c: ExpenseCategory) => `${c}_budget` as const

export type ExpenseFields = { [K in ExpenseCategory as `${K}_expense`]: number }
export type BudgetFields = { [K in ExpenseCategory as `${K}_budget`]: number }

export const AGING_FIELDS = [
  'receivables_0_30',
  'receivables_31_60',
  'receivables_61_90',
  'receivables_over_90',
] as const
export type AgingField = (typeof AGING_FIELDS)[number]

export type MonthlyRecord = {
  property_id: string
  property_name: string
  borough: string
  property_type: PropertyType
  total_units: number
  /** Normalized to YYYY-MM */
  month: string

  maintenance_charges_income: number
  common_charges_income: number
  parking_storage_income: number
  laundry_income: number
  other_operating_income: number
  budgeted_operating_income: number

  /** Charges billed to shareholders/unit owners this month */
  charges_billed: number
  /** Payments applied to this month's charges (excludes arrears recovered) */
  current_charges_collected: number

  // Point-in-time balances. null = not reported for this row.
  receivables_0_30: number | null
  receivables_31_60: number | null
  receivables_61_90: number | null
  receivables_over_90: number | null
  delinquent_accounts: number | null
  operating_account_balance: number | null
  reserve_fund_balance: number | null
  minimum_reserve_target: number | null

  /** Capital spending, reported separately from operating expenses */
  capital_expenditures: number | null
} & ExpenseFields &
  BudgetFields

export type Property = {
  id: string
  name: string
  borough: string
  type: PropertyType
  units: number
}

/** Reporting period: a single month, or year-to-date through that month */
export type PeriodMode = 'month' | 'ytd'
export type Period = { month: string; mode: PeriodMode }

export type Severity = 'high' | 'medium'

export type AlertCategory =
  | 'Expenses over budget'
  | 'Operating deficit'
  | 'Income below budget'
  | 'Low collection rate'
  | 'Repairs over budget'
  | 'Reserve below target'

export type FinancialAlert = {
  id: string
  propertyId: string
  propertyName: string
  category: AlertCategory
  severity: Severity
  /** What the number is: currency amount or a percentage */
  unit: 'currency' | 'percent'
  actual: number
  target: number | null
  /** What `target` is, e.g. "Budget" or "Minimum" */
  targetLabel: 'Budget' | 'Target' | 'Minimum'
  explanation: string
  /** Route to open when the alert is clicked */
  href: string
}
