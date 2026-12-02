/**
 * CSV exports. Each export uses the same summary functions as the screens,
 * so a downloaded file always matches what is displayed.
 */
import { EXPENSE_CATEGORIES, INCOME_FIELDS, type MonthlyRecord } from '../types/finance'
import { summarize, summarizeByProperty, type CoverageGap } from './finance'
import { coverageNote, describeGap } from './coverage'
import { EXPENSE_LABELS, INCOME_LABELS } from './formatters'
import { toCsv } from './csv'

const round2 = (n: number | null) => (n === null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100)

/**
 * Property-level financial summary for the current filters, plus a total row.
 * Buildings missing months are listed with a data_note (and blank figures if
 * they reported nothing), so the file discloses the same gaps as the screen.
 */
export function propertySummaryCsv(records: MonthlyRecord[], periodLabel: string, periodEnd: string, gaps: CoverageGap[] = []): string {
  const header = [
    'period',
    'property_id',
    'property_name',
    'property_type',
    'units',
    'operating_income',
    'budgeted_operating_income',
    'operating_expenses',
    'budgeted_operating_expenses',
    'operating_surplus',
    'budgeted_operating_surplus',
    'surplus_variance',
    'surplus_margin_pct',
    'charges_billed',
    'current_charges_collected',
    'collection_rate_pct',
    'outstanding_receivables',
    'operating_account_balance',
    'reserve_fund_balance',
    'capital_expenditures',
    'data_note',
  ]
  const noteFor = (id: string) => {
    const g = gaps.find((x) => x.property.id === id)
    return g ? describeGap(g) : null
  }
  const line = (id: string, name: string, type: string, units: number | null, recs: MonthlyRecord[]) => {
    const s = summarize(recs, periodEnd)
    return [
      periodLabel,
      id,
      name,
      type,
      units,
      round2(s.operatingIncome),
      round2(s.budgetedIncome),
      round2(s.operatingExpenses),
      round2(s.budgetedExpenses),
      round2(s.surplus),
      round2(s.budgetedSurplus),
      round2(s.surplusVariance),
      round2(s.margin),
      round2(s.chargesBilled),
      round2(s.currentCollected),
      round2(s.collectionRate),
      round2(s.balances.receivables.value),
      round2(s.balances.operatingAccount.value),
      round2(s.balances.reserveFund.value),
      round2(s.capitalExpenditures),
      id === 'ALL' ? coverageNote(gaps) : noteFor(id),
    ]
  }
  const rows = summarizeByProperty(records, periodEnd).map(({ property: p }) =>
    line(p.id, p.name, p.type, p.units, records.filter((r) => r.property_id === p.id)),
  )
  // Buildings with no rows at all in the period: listed, figures left blank
  for (const g of gaps) {
    if (g.missingMonths.length === g.expected) {
      const p = g.property
      rows.push([periodLabel, p.id, p.name, p.type, p.units, ...Array(header.length - 6).fill(null), describeGap(g)])
    }
  }
  if (rows.length > 1) {
    const units = summarizeByProperty(records).reduce((a, p) => a + p.property.units, 0)
    rows.push(line('ALL', 'Portfolio total', '', units, records))
  }
  return toCsv(header, rows)
}

/** Income and expense statement (actual, budget, variance, prior period). */
export function statementCsv(
  current: MonthlyRecord[],
  prior: MonthlyRecord[] | null,
  scopeLabel: string,
  periodLabel: string,
  periodEnd: string,
  gaps: CoverageGap[] = [],
): string {
  const s = summarize(current, periodEnd)
  const p = prior ? summarize(prior) : null
  const header = ['section', 'line_item', 'actual', 'budget', 'favorable_variance', 'variance_pct', 'prior_period']
  const pct = (v: number, b: number) => (b === 0 ? null : round2((v / Math.abs(b)) * 100))
  const rows: (string | number | null)[][] = [['Report', `${scopeLabel}, ${periodLabel} (unaudited)`, null, null, null, null, null]]
  for (const f of INCOME_FIELDS) rows.push(['Operating income', INCOME_LABELS[f], s.income[f], null, null, null, p ? p.income[f] : null])
  rows.push([
    'Operating income',
    'Total operating income',
    s.operatingIncome,
    s.budgetedIncome,
    s.incomeVariance,
    round2(s.incomeVariancePct),
    p ? p.operatingIncome : null,
  ])
  for (const c of EXPENSE_CATEGORIES) {
    const v = s.expenseBudgets[c] - s.expenses[c]
    rows.push(['Operating expenses', EXPENSE_LABELS[c], s.expenses[c], s.expenseBudgets[c], v, pct(v, s.expenseBudgets[c]), p ? p.expenses[c] : null])
  }
  rows.push([
    'Operating expenses',
    'Total operating expenses',
    s.operatingExpenses,
    s.budgetedExpenses,
    s.expenseVariance,
    round2(s.expenseVariancePct),
    p ? p.operatingExpenses : null,
  ])
  rows.push(['Operating result', 'Operating surplus (deficit)', s.surplus, s.budgetedSurplus, s.surplusVariance, null, p ? p.surplus : null])
  rows.push(['Operating result', 'Operating surplus margin %', round2(s.margin), null, null, null, p ? round2(p.margin) : null])
  rows.push(['Capital', 'Capital expenditures', s.capitalExpenditures, null, null, null, p ? p.capitalExpenditures : null])
  rows.push(['Month-end balances', 'Operating account', s.balances.operatingAccount.value, null, null, null, null])
  rows.push(['Month-end balances', 'Reserve fund', s.balances.reserveFund.value, null, null, null, null])
  rows.push(['Month-end balances', 'Outstanding receivables', s.balances.receivables.value, null, null, null, null])
  const note = coverageNote(gaps)
  if (note) rows.push(['Note', note, null, null, null, null, null])
  return toCsv(header, rows)
}

export function fileSlug(...parts: string[]) {
  return parts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
