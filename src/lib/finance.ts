/**
 * Financial calculations. Every number on screen comes from these functions,
 * so the charts, tables, alerts and exports all reconcile with each other.
 *
 * Conventions
 * - Expenses are stored as positive numbers.
 * - "Favorable variance" is positive when results beat budget:
 *     revenue: actual - budget
 *     expense: budget - actual
 * - Percentages return null (shown as "N/A") when the denominator is zero.
 * - Flows (income, expenses, collections, capex) are summed across months.
 *   Balances (receivables, bank accounts, reserves) are point-in-time
 *   snapshots: we take the latest month for each property, never a sum.
 */
import {
  AGING_FIELDS,
  EXPENSE_CATEGORIES,
  INCOME_FIELDS,
  budgetField,
  expenseField,
  type ExpenseCategory,
  type IncomeField,
  type MonthlyRecord,
  type Period,
  type Property,
} from '../types/finance'

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

// ---------- Single-record building blocks ----------

export function operatingIncome(r: MonthlyRecord): number {
  return sum(INCOME_FIELDS.map((f) => r[f]))
}

export function operatingExpenses(r: MonthlyRecord): number {
  return sum(EXPENSE_CATEGORIES.map((c) => r[expenseField(c)]))
}

export function budgetedOperatingExpenses(r: MonthlyRecord): number {
  return sum(EXPENSE_CATEGORIES.map((c) => r[budgetField(c)]))
}

// ---------- Ratios and variances ----------

/** Operating surplus as a % of operating income; null when income is zero. */
export function surplusMargin(surplus: number, income: number): number | null {
  if (income === 0) return null
  return (surplus / income) * 100
}

/** Favorable revenue variance: positive means income beat budget. */
export function revenueVariance(actual: number, budget: number): number {
  return actual - budget
}

/** Favorable expense variance: positive means spending came in under budget. */
export function expenseVariance(actual: number, budget: number): number {
  return budget - actual
}

/** Favorable variance as a % of the absolute budget; null when budget is zero. */
export function variancePercent(favorableVariance: number, budget: number): number | null {
  if (budget === 0) return null
  return (favorableVariance / Math.abs(budget)) * 100
}

/** Current-period collections / charges billed. null when nothing was billed. */
export function collectionRate(collected: number, billed: number): number | null {
  if (billed === 0) return null
  return (collected / billed) * 100
}

// ---------- Periods ----------

/** Months included in a period, given the months present in the data. */
export function monthsInPeriod(period: Period, available: string[]): string[] {
  if (period.mode === 'month') return available.includes(period.month) ? [period.month] : []
  const year = period.month.slice(0, 4)
  return available.filter((m) => m.startsWith(year) && m <= period.month)
}

export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 2, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** The n months ending at `month`, oldest first (used for trend charts). */
export function trailingMonths(month: string, n: number): string[] {
  const out = [month]
  while (out.length < n) out.unshift(previousMonth(out[0]))
  return out
}

export function filterRecords(
  records: MonthlyRecord[],
  opts: { propertyId?: string; months?: string[] },
): MonthlyRecord[] {
  return records.filter(
    (r) =>
      (!opts.propertyId || opts.propertyId === 'all' || r.property_id === opts.propertyId) &&
      (!opts.months || opts.months.includes(r.month)),
  )
}

export function listMonths(records: MonthlyRecord[]): string[] {
  return [...new Set(records.map((r) => r.month))].sort()
}

export function listProperties(records: MonthlyRecord[]): Property[] {
  const map = new Map<string, Property>()
  for (const r of records) {
    if (!map.has(r.property_id)) {
      map.set(r.property_id, {
        id: r.property_id,
        name: r.property_name,
        borough: r.borough,
        type: r.property_type,
        units: r.total_units,
      })
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
}

// ---------- Balances (point-in-time) ----------

export type BalanceMetric = {
  /** Sum across properties that reported a value; null if none did */
  value: number | null
  /** Properties whose latest record has no value for this metric */
  missingFor: string[]
}

export type Balances = {
  operatingAccount: BalanceMetric
  reserveFund: BalanceMetric
  reserveTarget: BalanceMetric
  receivables: BalanceMetric
  aging: Record<(typeof AGING_FIELDS)[number], BalanceMetric>
  delinquentAccounts: BalanceMetric
  /** Latest month used per property */
  asOf: Record<string, string>
  /** Properties whose latest record is older than the period end */
  staleProperties: string[]
}

/** Latest record for each property (by month). */
export function latestByProperty(records: MonthlyRecord[]): MonthlyRecord[] {
  const latest = new Map<string, MonthlyRecord>()
  for (const r of records) {
    const prev = latest.get(r.property_id)
    if (!prev || r.month > prev.month) latest.set(r.property_id, r)
  }
  return [...latest.values()]
}

function sumBalance(rows: MonthlyRecord[], get: (r: MonthlyRecord) => number | null): BalanceMetric {
  let total = 0
  let reported = 0
  const missingFor: string[] = []
  for (const r of rows) {
    const v = get(r)
    if (v === null) missingFor.push(r.property_name)
    else {
      total += v
      reported++
    }
  }
  return { value: reported > 0 ? total : null, missingFor }
}

/** Receivables total for a record, or null if any aging bucket is missing. */
export function totalReceivables(r: MonthlyRecord): number | null {
  const buckets = AGING_FIELDS.map((f) => r[f])
  if (buckets.some((b) => b === null)) return null
  return sum(buckets as number[])
}

export function aggregateBalances(records: MonthlyRecord[], periodEnd?: string): Balances {
  const latest = latestByProperty(records)
  const asOf: Record<string, string> = {}
  for (const r of latest) asOf[r.property_id] = r.month
  return {
    operatingAccount: sumBalance(latest, (r) => r.operating_account_balance),
    reserveFund: sumBalance(latest, (r) => r.reserve_fund_balance),
    reserveTarget: sumBalance(latest, (r) => r.minimum_reserve_target),
    receivables: sumBalance(latest, totalReceivables),
    aging: {
      receivables_0_30: sumBalance(latest, (r) => r.receivables_0_30),
      receivables_31_60: sumBalance(latest, (r) => r.receivables_31_60),
      receivables_61_90: sumBalance(latest, (r) => r.receivables_61_90),
      receivables_over_90: sumBalance(latest, (r) => r.receivables_over_90),
    },
    delinquentAccounts: sumBalance(latest, (r) => r.delinquent_accounts),
    asOf,
    staleProperties: periodEnd ? latest.filter((r) => r.month < periodEnd).map((r) => r.property_name) : [],
  }
}

// ---------- Period summary (flows + balances) ----------

export type Summary = {
  recordCount: number
  income: Record<IncomeField, number>
  operatingIncome: number
  budgetedIncome: number
  incomeVariance: number
  incomeVariancePct: number | null

  expenses: Record<ExpenseCategory, number>
  expenseBudgets: Record<ExpenseCategory, number>
  operatingExpenses: number
  budgetedExpenses: number
  expenseVariance: number
  expenseVariancePct: number | null

  surplus: number
  /** False when every income and expense budget in scope is zero (no budget loaded) */
  hasBudget: boolean
  /** null when there is no budget, so a surplus is never shown as a variance against an implied $0 budget */
  budgetedSurplus: number | null
  surplusVariance: number | null
  margin: number | null

  chargesBilled: number
  currentCollected: number
  collectionRate: number | null

  /** null when no record in the period reports capex */
  capitalExpenditures: number | null
  balances: Balances
}

/**
 * Summarize any set of records (one property or many, one month or many).
 * Collection rate is weighted: total collected / total billed, never an
 * average of per-property percentages.
 */
export function summarize(records: MonthlyRecord[], periodEnd?: string): Summary {
  const income = Object.fromEntries(INCOME_FIELDS.map((f) => [f, sum(records.map((r) => r[f]))])) as Record<
    IncomeField,
    number
  >
  const expenses = Object.fromEntries(
    EXPENSE_CATEGORIES.map((c) => [c, sum(records.map((r) => r[expenseField(c)]))]),
  ) as Record<ExpenseCategory, number>
  const expenseBudgets = Object.fromEntries(
    EXPENSE_CATEGORIES.map((c) => [c, sum(records.map((r) => r[budgetField(c)]))]),
  ) as Record<ExpenseCategory, number>

  const opIncome = sum(Object.values(income))
  const budgetedIncome = sum(records.map((r) => r.budgeted_operating_income))
  const opExpenses = sum(Object.values(expenses))
  const budgetedExpenses = sum(Object.values(expenseBudgets))
  const surplus = opIncome - opExpenses
  const hasBudget = budgetedIncome !== 0 || budgetedExpenses !== 0
  const budgetedSurplus = hasBudget ? budgetedIncome - budgetedExpenses : null
  const incVar = revenueVariance(opIncome, budgetedIncome)
  const expVar = expenseVariance(opExpenses, budgetedExpenses)

  const billed = sum(records.map((r) => r.charges_billed))
  const collected = sum(records.map((r) => r.current_charges_collected))

  const capexValues = records.map((r) => r.capital_expenditures).filter((v): v is number => v !== null)

  return {
    recordCount: records.length,
    income,
    operatingIncome: opIncome,
    budgetedIncome,
    incomeVariance: incVar,
    incomeVariancePct: variancePercent(incVar, budgetedIncome),
    expenses,
    expenseBudgets,
    operatingExpenses: opExpenses,
    budgetedExpenses,
    expenseVariance: expVar,
    expenseVariancePct: variancePercent(expVar, budgetedExpenses),
    surplus,
    hasBudget,
    budgetedSurplus,
    surplusVariance: budgetedSurplus === null ? null : surplus - budgetedSurplus,
    margin: surplusMargin(surplus, opIncome),
    chargesBilled: billed,
    currentCollected: collected,
    collectionRate: collectionRate(collected, billed),
    capitalExpenditures: capexValues.length ? sum(capexValues) : null,
    balances: aggregateBalances(records, periodEnd),
  }
}

/** One summary per property, for comparison tables. */
export function summarizeByProperty(records: MonthlyRecord[], periodEnd?: string) {
  const props = listProperties(records)
  return props.map((p) => ({
    property: p,
    summary: summarize(
      records.filter((r) => r.property_id === p.id),
      periodEnd,
    ),
  }))
}

/** Monthly totals for trend charts (income vs expenses). */
export function monthlySeries(records: MonthlyRecord[], months: string[]) {
  return months.map((month) => {
    const rows = records.filter((r) => r.month === month)
    const s = summarize(rows)
    return {
      month,
      hasData: rows.length > 0,
      income: s.operatingIncome,
      expenses: s.operatingExpenses,
      surplus: s.surplus,
      budgetedExpenses: s.budgetedExpenses,
    }
  })
}

// ---------- Data coverage ----------

export type CoverageGap = { property: Property; missingMonths: string[]; expected: number }

/**
 * Buildings in scope that are missing one or more months of the period.
 * Their absent months are simply not in the totals, so the screens must say
 * so instead of silently showing a smaller portfolio.
 */
export function coverageGaps(scopeRecords: MonthlyRecord[], periodMonths: string[]): CoverageGap[] {
  if (periodMonths.length === 0) return []
  return listProperties(scopeRecords)
    .map((property) => {
      const have = new Set(scopeRecords.filter((r) => r.property_id === property.id).map((r) => r.month))
      return { property, missingMonths: periodMonths.filter((m) => !have.has(m)), expected: periodMonths.length }
    })
    .filter((g) => g.missingMonths.length > 0)
}
