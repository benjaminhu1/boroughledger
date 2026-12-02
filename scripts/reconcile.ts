/**
 * Independent reconciliation. Re-derives key metrics straight from the demo
 * CSV with naive string splitting (no app parsing or finance code), then
 * compares them with what the app's summary functions and CSV exports produce.
 *
 *   npx vite-node scripts/reconcile.ts
 *
 * Exits non-zero if any figure disagrees by more than half a cent.
 */
import { readFileSync } from 'node:fs'
import { parseFinancialCsv } from '../src/lib/csv'
import { filterRecords, monthsInPeriod, listMonths, summarize, summarizeByProperty } from '../src/lib/finance'
import { generateAlerts } from '../src/lib/alerts'
import { propertySummaryCsv, statementCsv } from '../src/lib/exports'

const text = readFileSync(new URL('../src/data/demo-data.csv', import.meta.url), 'utf8')
const [headerLine, ...lines] = text.trim().split(/\r?\n/)
const header = headerLine.split(',')
const rows = lines.map((l) => {
  const cells = l.split(',')
  return Object.fromEntries(header.map((h, i) => [h, cells[i]])) as Record<string, string>
})
const n = (r: Record<string, string>, c: string) => (r[c] === '' || r[c] === undefined ? null : Number(r[c]))
const sumCol = (rs: Record<string, string>[], cols: string[]) => rs.reduce((a, r) => a + cols.reduce((b, c) => b + (n(r, c) ?? 0), 0), 0)

const INCOME = ['maintenance_charges_income', 'common_charges_income', 'parking_storage_income', 'laundry_income', 'other_operating_income']
const EXP = ['payroll', 'utilities', 'repairs_maintenance', 'insurance', 'property_tax', 'management_fee', 'administrative']

let failures = 0
const check = (label: string, expected: number | null, actual: number | null | undefined) => {
  const ok = expected === null ? actual === null : actual !== null && actual !== undefined && Math.abs(expected - actual) < 0.005
  if (!ok) failures++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(58)} expected ${expected?.toFixed(2) ?? 'null'}  app ${actual?.toFixed?.(2) ?? actual}`)
}

const parsed = parseFinancialCsv(text)
check('rows parsed without errors', rows.length, parsed.errors.length === 0 ? parsed.records.length : -1)

function reconcile(label: string, months: string[], propertyId?: string) {
  console.log(`\n== ${label} ==`)
  const mine = rows.filter((r) => months.includes(r.month) && (!propertyId || r.property_id === propertyId))
  const app = summarize(filterRecords(parsed.records, { months, propertyId }), months.at(-1))

  const income = sumCol(mine, INCOME)
  const expenses = sumCol(mine, EXP.map((c) => `${c}_expense`))
  const budgetExp = sumCol(mine, EXP.map((c) => `${c}_budget`))
  const budgetInc = sumCol(mine, ['budgeted_operating_income'])
  check('operating income', income, app.operatingIncome)
  check('operating expenses (excl. capex)', expenses, app.operatingExpenses)
  check('budgeted expenses', budgetExp, app.budgetedExpenses)
  check('income variance (actual - budget)', income - budgetInc, app.incomeVariance)
  check('expense variance (budget - actual)', budgetExp - expenses, app.expenseVariance)
  check('surplus', income - expenses, app.surplus)
  check('surplus variance', income - expenses - (budgetInc - budgetExp), app.surplusVariance)
  check('margin %', ((income - expenses) / income) * 100, app.margin)

  // Dollar-weighted collection rate, and the (wrong) simple average for contrast
  const billed = sumCol(mine, ['charges_billed'])
  const collected = sumCol(mine, ['current_charges_collected'])
  check('collection rate (dollar-weighted)', (collected / billed) * 100, app.collectionRate)
  const simpleAvg = mine.reduce((a, r) => a + n(r, 'current_charges_collected')! / n(r, 'charges_billed')!, 0) / mine.length * 100
  console.log(`     (simple average of row rates would be ${simpleAvg.toFixed(3)}%; app must not use it)`)

  // Balances: latest month per property, summed across properties
  const latest = new Map<string, Record<string, string>>()
  for (const r of mine) if (!latest.has(r.property_id) || r.month > latest.get(r.property_id)!.month) latest.set(r.property_id, r)
  const L = [...latest.values()]
  check('receivables (latest month, sum of buckets)', sumCol(L, ['receivables_0_30', 'receivables_31_60', 'receivables_61_90', 'receivables_over_90']), app.balances.receivables.value)
  check('receivables tie to total_receivables column', sumCol(L, ['total_receivables']), app.balances.receivables.value)
  check('reserve fund (latest month)', sumCol(L, ['reserve_fund_balance']), app.balances.reserveFund.value)
  check('operating account (latest month)', sumCol(L, ['operating_account_balance']), app.balances.operatingAccount.value)
  check('capital expenditures (flow, summed)', sumCol(mine, ['capital_expenditures']), app.capitalExpenditures)
  return app
}

const months = listMonths(parsed.records)
reconcile('Portfolio, November 2026', ['2026-11'])
const ytd = monthsInPeriod({ month: '2026-11', mode: 'ytd' }, months)
check('YTD covers Jan-Nov (11 months)', 11, ytd.length)
reconcile('Portfolio, YTD through November 2026', ytd)
reconcile('Hamilton Terrace, November 2026', ['2026-11'], 'HMT')
reconcile('Astoria Gardens, YTD', ytd, 'AST')

// ---- Exports agree with the summary functions ----
console.log('\n== Exports ==')
const nov = filterRecords(parsed.records, { months: ['2026-11'] })
const exp = propertySummaryCsv(nov, 'November 2026', '2026-11').trim().split(/\r?\n/)
const eh = exp[0].split(',')
const total = Object.fromEntries(eh.map((h, i) => [h, exp.at(-1)!.split(',')[i]]))
const s = summarize(nov, '2026-11')
check('export total: operating_income', s.operatingIncome, Number(total.operating_income))
check('export total: operating_surplus', s.surplus, Number(total.operating_surplus))
check('export total: collection_rate_pct', Math.round(s.collectionRate! * 100) / 100, Number(total.collection_rate_pct))
check('export total: outstanding_receivables', s.balances.receivables.value, Number(total.outstanding_receivables))
check('export rows: one per property + total', summarizeByProperty(nov).length + 2, exp.length)

const st = statementCsv(nov, null, 'The portfolio', 'November 2026', '2026-11')
const stLine = (label: string) => st.split(/\r?\n/).find((l) => l.includes(label))!.split(',')
check('statement: total operating expenses', s.operatingExpenses, Number(stLine('Total operating expenses')[2]))
check('statement: surplus', s.surplus, Number(stLine('Operating surplus (deficit)')[2]))

// ---- Alerts ----
console.log('\n== Alerts, November 2026 ==')
const alerts = generateAlerts(nov, 'November 2026', '2026-11')
for (const a of alerts) console.log(`     ${a.severity.padEnd(6)} ${a.propertyName.padEnd(26)} ${a.category}`)
check('flag count', 9, alerts.length)

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
