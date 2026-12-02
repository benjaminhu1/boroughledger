import { describe, expect, it } from 'vitest'
import { generateAlerts } from '../src/lib/alerts'
import { makeRecord } from './fixtures'

const categories = (records = [makeRecord()]) => generateAlerts(records, 'November 2026').map((a) => a.category)

describe('financial alerts', () => {
  it('raises no alerts for a healthy building', () => {
    const healthy = makeRecord({ payroll_expense: 60_000, payroll_budget: 60_000 })
    expect(categories([healthy])).toEqual([])
  })

  it('flags expenses more than 10% over budget, not at exactly 10%', () => {
    expect(categories([makeRecord({ payroll_expense: 66_001, payroll_budget: 60_000 })])).toContain('Expenses over budget')
    expect(categories([makeRecord({ payroll_expense: 66_000, payroll_budget: 60_000 })])).not.toContain(
      'Expenses over budget',
    )
  })

  it('flags a negative operating surplus as high severity', () => {
    const alerts = generateAlerts([makeRecord({ payroll_expense: 101_000, payroll_budget: 101_000 })], 'Nov')
    const deficit = alerts.find((a) => a.category === 'Operating deficit')
    expect(deficit?.severity).toBe('high')
    expect(deficit?.actual).toBe(-1_000)
  })

  it('flags income more than 5% below budget', () => {
    expect(categories([makeRecord({ budgeted_operating_income: 106_000, payroll_budget: 70_000 })])).toContain(
      'Income below budget',
    )
  })

  it('flags collection rate below 95% with actual and target values', () => {
    const alert = generateAlerts([makeRecord({ current_charges_collected: 93_000, payroll_budget: 70_000 })], 'Nov').find(
      (a) => a.category === 'Low collection rate',
    )
    expect(alert?.actual).toBeCloseTo(93)
    expect(alert?.target).toBe(95)
    expect(alert?.href).toBe('/collections?property=TST')
  })

  it('flags repairs more than 15% over their own budget', () => {
    const r = makeRecord({
      payroll_budget: 70_000,
      repairs_maintenance_expense: 1_200,
      repairs_maintenance_budget: 1_000,
      payroll_expense: 68_800,
    })
    expect(categories([r])).toContain('Repairs over budget')
  })

  it('flags reserves below the property target, and skips when the target is missing', () => {
    expect(categories([makeRecord({ payroll_budget: 70_000, reserve_fund_balance: 250_000 })])).toContain(
      'Reserve below target',
    )
    expect(
      categories([makeRecord({ payroll_budget: 70_000, reserve_fund_balance: 250_000, minimum_reserve_target: null })]),
    ).not.toContain('Reserve below target')
  })

  it('lists high severity alerts first', () => {
    const alerts = generateAlerts(
      [makeRecord({ current_charges_collected: 93_000, payroll_expense: 101_000, payroll_budget: 101_000 })],
      'Nov',
    )
    expect(alerts[0].severity).toBe('high')
  })
})
