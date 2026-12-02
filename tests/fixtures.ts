import type { MonthlyRecord } from '../src/types/finance'

/**
 * Hand-checkable fixture (from the project brief):
 *   operating income   $100,000  (all maintenance charges)
 *   operating expenses  $70,000  (all payroll)
 *   budgeted expenses   $65,000
 * Expected: surplus $30,000, margin 30%, favorable expense variance -$5,000,
 * expense variance % = -5,000 / 65,000 = -7.69%.
 */
export function makeRecord(overrides: Partial<MonthlyRecord> = {}): MonthlyRecord {
  return {
    property_id: 'TST',
    property_name: 'Test Building',
    borough: 'Manhattan',
    property_type: 'Cooperative',
    total_units: 40,
    month: '2026-11',
    maintenance_charges_income: 100_000,
    common_charges_income: 0,
    parking_storage_income: 0,
    laundry_income: 0,
    other_operating_income: 0,
    budgeted_operating_income: 100_000,
    payroll_expense: 70_000,
    utilities_expense: 0,
    repairs_maintenance_expense: 0,
    insurance_expense: 0,
    property_tax_expense: 0,
    management_fee_expense: 0,
    administrative_expense: 0,
    payroll_budget: 65_000,
    utilities_budget: 0,
    repairs_maintenance_budget: 0,
    insurance_budget: 0,
    property_tax_budget: 0,
    management_fee_budget: 0,
    administrative_budget: 0,
    charges_billed: 100_000,
    current_charges_collected: 97_000,
    receivables_0_30: 3_000,
    receivables_31_60: 1_000,
    receivables_61_90: 500,
    receivables_over_90: 1_500,
    delinquent_accounts: 2,
    operating_account_balance: 120_000,
    reserve_fund_balance: 400_000,
    minimum_reserve_target: 300_000,
    capital_expenditures: 0,
    ...overrides,
  }
}
