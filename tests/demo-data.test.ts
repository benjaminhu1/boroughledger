import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseFinancialCsv } from '../src/lib/csv'
import { generateAlerts } from '../src/lib/alerts'
import { filterRecords, summarize } from '../src/lib/finance'

// Checks that the synthetic dataset tells the story the demo depends on.
const { records } = parseFinancialCsv(readFileSync('src/data/demo-data.csv', 'utf8'))
const nov = filterRecords(records, { months: ['2026-11'] })

describe('demo dataset', () => {
  it('raises the intended November flags', () => {
    const alerts = generateAlerts(nov, 'November 2026', '2026-11')
    const has = (name: string, cat: string) => alerts.some((a) => a.propertyName === name && a.category === cat)
    expect(has('Riverside House', 'Expenses over budget')).toBe(true)
    expect(has('Riverside House', 'Repairs over budget')).toBe(true)
    expect(has('Hamilton Terrace', 'Operating deficit')).toBe(true)
    expect(has('Hamilton Terrace', 'Low collection rate')).toBe(true)
    expect(has('Hamilton Terrace', 'Reserve below target')).toBe(true)
    expect(has('Astoria Gardens', 'Income below budget')).toBe(true)
    expect(alerts.some((a) => a.propertyName === 'Parkview Commons')).toBe(false)
  })

  it('has a mix of favorable and unfavorable buildings in November', () => {
    const ids = [...new Set(nov.map((r) => r.property_id))]
    const variances = ids.map((id) => summarize(nov.filter((r) => r.property_id === id)).surplusVariance as number)
    expect(variances.filter((v) => v > 0).length).toBeGreaterThanOrEqual(2)
    expect(variances.filter((v) => v < 0).length).toBeGreaterThanOrEqual(2)
  })

  it('condo buildings carry no property tax expense or budget', () => {
    const condos = records.filter((r) => r.property_type === 'Condominium')
    expect(condos.every((r) => r.property_tax_expense === 0 && r.property_tax_budget === 0)).toBe(true)
  })

  it('reconciles: portfolio totals equal the sum of property totals', () => {
    const total = summarize(nov).operatingIncome
    const byProp = [...new Set(nov.map((r) => r.property_id))]
      .map((id) => summarize(nov.filter((r) => r.property_id === id)).operatingIncome)
      .reduce((a, b) => a + b, 0)
    expect(total).toBe(byProp)
  })
})
