import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseFinancialCsv } from '../src/lib/csv'
import { normalizeMonth, parseAmount } from '../src/lib/validation'
import { ALL_COLUMNS } from '../src/lib/schema'
import { makeRecord } from './fixtures'

function csvFrom(rows: Record<string, unknown>[], columns: readonly string[] = ALL_COLUMNS) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => r[c] ?? '').join(','))].join('\n')
}
const row = (o: Record<string, unknown> = {}) => ({ ...makeRecord(), total_receivables: 6000, ...o })

describe('CSV import validation', () => {
  it('accepts the bundled demo dataset with no errors', () => {
    const res = parseFinancialCsv(readFileSync('src/data/demo-data.csv', 'utf8'))
    expect(res.errors).toEqual([])
    expect(res.records).toHaveLength(66)
  })

  it('accepts a valid row', () => {
    const res = parseFinancialCsv(csvFrom([row()]))
    expect(res.errors).toEqual([])
    expect(res.records[0].maintenance_charges_income).toBe(100_000)
  })

  it('reports missing required columns', () => {
    const cols = ALL_COLUMNS.filter((c) => c !== 'payroll_expense')
    const res = parseFinancialCsv(csvFrom([row()], cols))
    expect(res.errors[0].message).toContain('payroll_expense')
  })

  it('reports invalid dates with the spreadsheet row number', () => {
    const res = parseFinancialCsv(csvFrom([row(), row({ month: '2026-13' })]))
    expect(res.errors).toHaveLength(1)
    expect(res.errors[0].row).toBe(3)
    expect(res.errors[0].column).toBe('month')
  })

  it('rejects non-numeric amounts', () => {
    const res = parseFinancialCsv(csvFrom([row({ utilities_expense: 'abc' })]))
    expect(res.errors[0].message).toContain('must be a number')
  })

  it('does not treat blank required values as zero', () => {
    const res = parseFinancialCsv(csvFrom([row({ laundry_income: '' })]))
    expect(res.errors[0].column).toBe('laundry_income')
    expect(res.records).toHaveLength(0)
  })

  it('keeps blank optional values as unavailable (null)', () => {
    const res = parseFinancialCsv(csvFrom([row({ reserve_fund_balance: '' })]))
    expect(res.errors).toEqual([])
    expect(res.records[0].reserve_fund_balance).toBeNull()
  })

  it('rejects duplicate property/month records', () => {
    const res = parseFinancialCsv(csvFrom([row(), row()]))
    expect(res.errors[0].message).toContain('Duplicate')
  })

  it('rejects unsupported property types and blank IDs', () => {
    const res = parseFinancialCsv(
      csvFrom([row({ property_type: 'Rental' }), row({ property_id: '', month: '2026-10' })]),
    )
    const msgs = res.errors.map((e) => e.message).join(' ')
    expect(msgs).toContain('Unsupported property type')
    expect(msgs).toContain('Property ID is blank')
  })

  it('rejects negative amounts but allows a negative operating balance', () => {
    expect(parseFinancialCsv(csvFrom([row({ insurance_expense: -5 })])).errors[0].message).toContain('cannot be negative')
    expect(parseFinancialCsv(csvFrom([row({ operating_account_balance: -5 })])).errors).toEqual([])
  })

  it('checks that aging buckets reconcile to total_receivables', () => {
    const res = parseFinancialCsv(csvFrom([row({ total_receivables: 9999 })]))
    expect(res.errors[0].message).toContain('sum to')
  })

  it('rejects partially filled aging buckets', () => {
    const res = parseFinancialCsv(csvFrom([row({ receivables_61_90: '', total_receivables: '' })]))
    expect(res.errors[0].message).toContain('incomplete')
  })

  it('parses currency formatting in amounts', () => {
    expect(parseAmount('$1,234.50')).toBe(1234.5)
    expect(parseAmount('(500)')).toBe(-500)
    expect(parseAmount('')).toBeUndefined()
  })

  it('normalizes month formats', () => {
    expect(normalizeMonth('2026-11')).toBe('2026-11')
    expect(normalizeMonth('2026-11-30')).toBe('2026-11')
    expect(normalizeMonth('11/2026')).toBe('2026-11')
    expect(normalizeMonth('2026-02-30')).toBeNull()
    expect(normalizeMonth('Nov 2026')).toBeNull()
  })
})
