/**
 * Regression tests for problems found in the QA and financial-controller
 * review. Each block names the defect it guards against.
 */
import { describe, expect, it } from 'vitest'
import { coverageGaps, summarize, summarizeByProperty } from '../src/lib/finance'
import { generateAlerts } from '../src/lib/alerts'
import { buildManagementSummary } from '../src/lib/summary'
import { csvCell, parseFinancialCsv, toCsv } from '../src/lib/csv'
import { propertySummaryCsv, statementCsv } from '../src/lib/exports'
import { formatCompactCurrency, formatCurrency, formatPercent, formatPoints } from '../src/lib/formatters'
import { validateRows } from '../src/lib/validation'
import { ALL_COLUMNS } from '../src/lib/schema'
import { makeRecord } from './fixtures'

const noBudget = {
  budgeted_operating_income: 0,
  payroll_budget: 0,
} as const

describe('no budget is not a $0 budget', () => {
  it('surplus variance is null when every budget is zero', () => {
    const s = summarize([makeRecord(noBudget)])
    expect(s.hasBudget).toBe(false)
    expect(s.budgetedSurplus).toBeNull()
    expect(s.surplusVariance).toBeNull()
    expect(s.incomeVariancePct).toBeNull()
    expect(s.expenseVariancePct).toBeNull()
  })

  it('a real budget still produces a variance, including a zero one', () => {
    const s = summarize([makeRecord({ budgeted_operating_income: 70_000, payroll_budget: 70_000, payroll_expense: 70_000 })])
    expect(s.surplusVariance).toBe(30_000) // surplus 30,000 vs budgeted 0
    expect(s.budgetedSurplus).toBe(0)
  })

  it('raises no budget flags, and the deficit flag says no budget was loaded', () => {
    const alerts = generateAlerts([makeRecord({ ...noBudget, payroll_expense: 120_000 })], 'November 2026')
    expect(alerts.map((a) => a.category)).toEqual(['Operating deficit'])
    expect(alerts[0].target).toBeNull()
    expect(alerts[0].explanation).toContain('no budget was loaded')
  })

  it('exports leave budget columns blank instead of 0', () => {
    const csv = propertySummaryCsv([makeRecord(noBudget)], 'November 2026', '2026-11').trim().split(/\r?\n/)
    const [h, row] = [csv[0].split(','), csv[1].split(',')]
    expect(row[h.indexOf('budgeted_operating_surplus')]).toBe('')
    expect(row[h.indexOf('surplus_variance')]).toBe('')
  })
})

describe('management summary names the real driver of a surplus shortfall', () => {
  const twoBuildings = (income: number, repairs: number) => [
    makeRecord({ property_id: 'AAA', property_name: 'Alpha', maintenance_charges_income: income, repairs_maintenance_expense: repairs }),
    makeRecord({ property_id: 'BBB', property_name: 'Beta', payroll_budget: 70_000 }),
  ]

  it('blames income when the shortfall is larger than any expense overrun', () => {
    // Alpha: income 10,000 under budget, repairs 500 over (budget 0)
    const lines = buildManagementSummary(twoBuildings(90_000, 500), 'The portfolio', 'November 2026', [])
    const line = lines.find((l) => l.includes('largest adverse surplus variance'))!
    expect(line).toContain('Alpha')
    expect(line).toContain('driven mainly by income $10,000 below budget')
    expect(line).not.toContain('repairs')
  })

  it('blames the expense category when that is larger', () => {
    const lines = buildManagementSummary(twoBuildings(99_000, 8_000), 'The portfolio', 'November 2026', [])
    expect(lines.find((l) => l.includes('largest adverse'))).toContain('repairs and maintenance ($8,000 over budget)')
  })
})

describe('missing months are disclosed, not silently dropped', () => {
  const a = (month: string) => makeRecord({ property_id: 'AAA', property_name: 'Alpha', month })
  const b = (month: string) => makeRecord({ property_id: 'BBB', property_name: 'Beta', month })

  it('finds a building with no row in the selected month', () => {
    const gaps = coverageGaps([a('2026-10'), a('2026-11'), b('2026-10')], ['2026-11'])
    expect(gaps).toHaveLength(1)
    expect(gaps[0].property.name).toBe('Beta')
    expect(gaps[0].missingMonths).toEqual(['2026-11'])
  })

  it('counts missing months in a year-to-date period', () => {
    const gaps = coverageGaps([a('2026-01'), a('2026-02'), a('2026-03'), b('2026-01'), b('2026-03')], ['2026-01', '2026-02', '2026-03'])
    expect(gaps.map((g) => [g.property.id, g.missingMonths])).toEqual([['BBB', ['2026-02']]])
  })

  it('reports nothing for complete data', () => {
    expect(coverageGaps([a('2026-11'), b('2026-11')], ['2026-11'])).toEqual([])
  })
})

describe('CSV exports are safe to open in a spreadsheet', () => {
  it('neutralizes text that a spreadsheet would run as a formula', () => {
    for (const evil of ['=HYPERLINK("http://x";"y")', '+1+1', '-2+3', '@SUM(A1)', '\tcmd']) {
      expect(String(csvCell(evil)).startsWith("'")).toBe(true)
    }
    expect(csvCell('Lenox Court')).toBe('Lenox Court')
  })

  it('keeps negative numbers numeric and rounds to cents', () => {
    expect(csvCell(-4917)).toBe(-4917)
    expect(csvCell(0.1 + 0.2)).toBe(0.3)
    expect(csvCell(1234.5678)).toBe(1234.57)
    expect(csvCell(Number.NaN)).toBe('')
    expect(toCsv(['a'], [[null]])).toBe('a\r\n')
  })

  it('a malicious property name in an import is escaped in every export', () => {
    const r = makeRecord({ property_name: '=cmd|"/c calc"!A0' })
    expect(propertySummaryCsv([r], 'November 2026', '2026-11')).toContain(`"'=cmd|""/c calc""!A0"`)
    expect(statementCsv([r], null, r.property_name, 'November 2026', '2026-11')).toContain("'=cmd")
  })
})

describe('import error reporting', () => {
  const header = ALL_COLUMNS.join(',')

  it('lists the missing-column cause first, before per-row format errors', () => {
    const cols = ALL_COLUMNS.filter((c) => c !== 'payroll_expense')
    const row = ALL_COLUMNS.map(() => '1').join(',') // one field too many for the header
    const text = [cols.join(','), ...Array(50).fill(row)].join('\n')
    const { errors } = parseFinancialCsv(text)
    expect(errors[0].message).toMatch(/Missing required column: payroll_expense/)
    // Remaining errors are in row order
    const rows = errors.slice(1).map((e) => e.row as number)
    expect(rows).toEqual([...rows].sort((x, y) => x - y))
  })

  it('drops the delimiter-guess noise for a non-tabular file', () => {
    const { errors } = parseFinancialCsv('hello world')
    expect(errors.some((e) => /delimit/i.test(e.message))).toBe(false)
    expect(errors[0].message).toMatch(/Missing required columns/)
  })

  it('rejects a property whose borough changes between rows', () => {
    const base = makeRecord()
    const toRow = (o: Record<string, unknown>) => Object.fromEntries(ALL_COLUMNS.map((c) => [c, String(o[c] ?? '')]))
    const { errors } = validateRows([...ALL_COLUMNS], [toRow(base), toRow({ ...base, month: '2026-10', borough: 'Queens' })])
    expect(errors.some((e) => /different name, borough/.test(e.message))).toBe(true)
    expect(header).toContain('borough')
  })
})

describe('percent formatting', () => {
  it('puts negatives in parentheses and never shows (0.0%)', () => {
    expect(formatPercent(-6.6)).toBe('(6.6%)')
    expect(formatPercent(-0.04)).toBe('0.0%')
    expect(formatPercent(12.345)).toBe('12.3%')
  })
})

describe('per-property summaries feed the same numbers as the portfolio', () => {
  it('property rows sum to the portfolio flows', () => {
    const recs = [makeRecord({ property_id: 'AAA' }), makeRecord({ property_id: 'BBB', payroll_expense: 50_000 })]
    const rows = summarizeByProperty(recs)
    const total = summarize(recs)
    expect(rows.reduce((a, r) => a + r.summary.operatingExpenses, 0)).toBe(total.operatingExpenses)
    expect(rows.reduce((a, r) => a + (r.summary.surplusVariance ?? 0), 0)).toBe(total.surplusVariance)
  })
})

describe('exports disclose missing months', () => {
  const a = makeRecord({ property_id: 'AAA', property_name: 'Alpha' })
  const gaps = coverageGaps([a, makeRecord({ property_id: 'BBB', property_name: 'Beta', month: '2026-10' })], ['2026-11'])

  it('property summary lists the missing building with blank figures and a note', () => {
    const lines = propertySummaryCsv([a], 'November 2026', '2026-11', gaps).trim().split(/\r?\n/)
    const beta = lines.find((l) => l.includes(',BBB,'))!
    expect(beta).toContain('Beta has no data for November 2026')
    expect(beta).toMatch(/,,,/) // figures blank, not zero
    expect(lines.at(-1)).toContain('Portfolio total')
    expect(lines.at(-1)).toContain('Incomplete data')
  })

  it('statement ends with the same disclosure', () => {
    expect(statementCsv([a], null, 'The portfolio', 'November 2026', '2026-11', gaps)).toContain('Beta has no data for November 2026')
  })

  it('complete data adds no note', () => {
    expect(statementCsv([a], null, 'Alpha', 'November 2026', '2026-11', [])).not.toContain('Incomplete')
  })
})

describe('one negative-number format', () => {
  it('uses accounting parentheses for amounts, compact amounts and point gaps', () => {
    expect(formatCurrency(-4306)).toBe('($4,306)')
    expect(formatCurrency(4434)).toBe('$4,434')
    expect(formatCurrency(-0.4)).toBe('$0')
    expect(formatCompactCurrency(-20_000)).toBe('($20k)')
    expect(formatCompactCurrency(-0.2)).toBe('$0')
    expect(formatPoints(-1.24)).toBe('(1.2 pts)')
    expect(formatPoints(3.6)).toBe('3.6 pts')
  })

  it('never renders a minus or plus sign', () => {
    const samples = [formatCurrency(-1), formatCompactCurrency(-5_000_000), formatPercent(-12.5), formatPoints(-0.9)]
    for (const s of samples) expect(s).not.toMatch(/[−+-]/)
  })
})
