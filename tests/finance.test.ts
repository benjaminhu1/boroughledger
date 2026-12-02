import { describe, expect, it } from 'vitest'
import {
  aggregateBalances,
  budgetedOperatingExpenses,
  collectionRate,
  expenseVariance,
  monthsInPeriod,
  operatingExpenses,
  operatingIncome,
  revenueVariance,
  summarize,
  surplusMargin,
  trailingMonths,
  variancePercent,
} from '../src/lib/finance'
import { makeRecord } from './fixtures'

describe('manually verifiable fixture', () => {
  const r = makeRecord()
  const s = summarize([r])

  it('computes operating income and expenses', () => {
    expect(operatingIncome(r)).toBe(100_000)
    expect(operatingExpenses(r)).toBe(70_000)
    expect(budgetedOperatingExpenses(r)).toBe(65_000)
  })
  it('computes surplus and margin', () => {
    expect(s.surplus).toBe(30_000)
    expect(s.margin).toBeCloseTo(30, 10)
  })
  it('computes the favorable expense variance and percentage', () => {
    expect(s.expenseVariance).toBe(-5_000)
    expect(s.expenseVariancePct).toBeCloseTo(-7.6923, 3)
  })
  it('computes surplus variance against budgeted surplus (100k - 65k = 35k)', () => {
    expect(s.budgetedSurplus).toBe(35_000)
    expect(s.surplusVariance).toBe(-5_000)
  })
})

describe('income and expense totals', () => {
  it('sums every income category', () => {
    const r = makeRecord({
      maintenance_charges_income: 50_000,
      common_charges_income: 1_000,
      parking_storage_income: 2_000,
      laundry_income: 300,
      other_operating_income: 700,
    })
    expect(operatingIncome(r)).toBe(54_000)
  })
  it('sums every expense category', () => {
    const r = makeRecord({
      payroll_expense: 10,
      utilities_expense: 20,
      repairs_maintenance_expense: 30,
      insurance_expense: 40,
      property_tax_expense: 50,
      management_fee_expense: 60,
      administrative_expense: 70,
    })
    expect(operatingExpenses(r)).toBe(280)
  })
  it('does not deduct capital expenditures from the operating surplus', () => {
    const s = summarize([makeRecord({ capital_expenditures: 50_000 })])
    expect(s.surplus).toBe(30_000)
    expect(s.capitalExpenditures).toBe(50_000)
  })
})

describe('variance conventions', () => {
  it('revenue variance is actual minus budget', () => {
    expect(revenueVariance(105, 100)).toBe(5)
    expect(revenueVariance(95, 100)).toBe(-5)
  })
  it('expense variance is budget minus actual (positive = favorable)', () => {
    expect(expenseVariance(90, 100)).toBe(10)
    expect(expenseVariance(110, 100)).toBe(-10)
  })
  it('percentage uses the absolute budget', () => {
    expect(variancePercent(10, 100)).toBe(10)
    expect(variancePercent(10, -100)).toBe(10)
  })
  it('returns null (N/A) when the budget is zero', () => {
    expect(variancePercent(500, 0)).toBeNull()
  })
  it('returns null margin when income is zero', () => {
    expect(surplusMargin(-100, 0)).toBeNull()
    const s = summarize([makeRecord({ maintenance_charges_income: 0 })])
    expect(s.margin).toBeNull()
  })
})

describe('collection rate', () => {
  it('is collected / billed', () => {
    expect(collectionRate(95, 100)).toBe(95)
  })
  it('is null when nothing was billed', () => {
    expect(collectionRate(0, 0)).toBeNull()
  })
  it('is weighted by dollars billed, not an average of property rates', () => {
    const big = makeRecord({ property_id: 'A', charges_billed: 900_000, current_charges_collected: 891_000 }) // 99%
    const small = makeRecord({ property_id: 'B', charges_billed: 100_000, current_charges_collected: 80_000 }) // 80%
    const s = summarize([big, small])
    expect(s.collectionRate).toBeCloseTo(97.1, 10) // 971k / 1,000k, not (99 + 80) / 2 = 89.5
  })
})

describe('balance aggregation', () => {
  const jan = makeRecord({ month: '2026-01', reserve_fund_balance: 100, operating_account_balance: 10 })
  const feb = makeRecord({ month: '2026-02', reserve_fund_balance: 200, operating_account_balance: 20 })
  const other = makeRecord({
    property_id: 'B',
    property_name: 'B',
    month: '2026-02',
    reserve_fund_balance: 1_000,
    operating_account_balance: 5,
  })

  it('uses the latest month per property instead of summing months', () => {
    const b = aggregateBalances([jan, feb])
    expect(b.reserveFund.value).toBe(200)
    expect(b.operatingAccount.value).toBe(20)
  })
  it('sums latest balances across properties', () => {
    expect(aggregateBalances([jan, feb, other]).reserveFund.value).toBe(1_200)
  })
  it('flags properties whose latest data is older than the period end', () => {
    const b = aggregateBalances([jan, other], '2026-02')
    expect(b.staleProperties).toEqual(['Test Building'])
  })
  it('sums the four aging buckets into receivables', () => {
    expect(aggregateBalances([feb]).receivables.value).toBe(6_000)
  })
})

describe('missing data', () => {
  it('reports unavailable balances instead of zero', () => {
    const r = makeRecord({ reserve_fund_balance: null, receivables_over_90: null })
    const b = aggregateBalances([r])
    expect(b.reserveFund.value).toBeNull()
    expect(b.reserveFund.missingFor).toEqual(['Test Building'])
    expect(b.receivables.value).toBeNull()
  })
  it('sums partial balances and lists who is missing', () => {
    const a = makeRecord({ reserve_fund_balance: 500 })
    const b = makeRecord({ property_id: 'B', property_name: 'B', reserve_fund_balance: null })
    const res = aggregateBalances([a, b])
    expect(res.reserveFund.value).toBe(500)
    expect(res.reserveFund.missingFor).toEqual(['B'])
  })
  it('reports capex as unavailable when no row has it', () => {
    expect(summarize([makeRecord({ capital_expenditures: null })]).capitalExpenditures).toBeNull()
  })
  it('summarizes an empty selection without NaN', () => {
    const s = summarize([])
    expect(s.operatingIncome).toBe(0)
    expect(s.margin).toBeNull()
    expect(s.collectionRate).toBeNull()
    expect(s.expenseVariancePct).toBeNull()
  })
})

describe('periods', () => {
  const months = ['2025-12', '2026-01', '2026-02', '2026-03']
  it('month mode returns the single month', () => {
    expect(monthsInPeriod({ month: '2026-02', mode: 'month' }, months)).toEqual(['2026-02'])
  })
  it('YTD mode returns January through the month of the same year', () => {
    expect(monthsInPeriod({ month: '2026-02', mode: 'ytd' }, months)).toEqual(['2026-01', '2026-02'])
  })
  it('trailing months crosses year boundaries', () => {
    expect(trailingMonths('2026-02', 4)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
  })
})
