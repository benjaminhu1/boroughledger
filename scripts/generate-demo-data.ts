/**
 * Generates the synthetic demo dataset (fictional buildings, fictional numbers).
 *
 * Deterministic: a seeded PRNG means the same CSV comes out on every run.
 * Run with: npm run generate:data
 * Writes src/data/demo-data.csv (bundled into the app) and
 * public/sample-data.csv (downloadable copy).
 *
 * Modeling assumptions are documented in docs/DATASET.md.
 */
import { writeFileSync } from 'node:fs'
import { ALL_COLUMNS } from '../src/lib/schema'
import type { ExpenseCategory, PropertyType } from '../src/types/finance'

// mulberry32: tiny seeded PRNG so the data never changes between runs
function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(20261130)
/** Multiplicative noise in [1 - pct, 1 + pct] */
const jitter = (pct: number) => 1 + (rand() * 2 - 1) * pct
const r0 = (n: number) => Math.round(n)

type Spec = {
  id: string
  name: string
  borough: string
  type: PropertyType
  units: number
  chargePerUnit: number // monthly maintenance (co-op) or common charges (condo)
  parking: number // monthly parking/storage income budget
  otherIncome: number
  taxPerUnit: number // co-ops pay real estate tax; condo owners are taxed directly
  collectionRate: number // typical share of current charges paid in-month
  reserveStart: number
  reserveTarget: number
  reserveContribution: number
  operatingStart: number
  agingStart: [number, number, number, number]
  insuranceRenewal: number // July renewal premium vs budget (1.12 = 12% above)
  taxAbatement: number // share of the property tax budget credited back (co-op abatement)
}

const PROPERTIES: Spec[] = [
  { id: 'LNX', name: 'Lenox Court', borough: 'Manhattan', type: 'Cooperative', units: 48, chargePerUnit: 1480, parking: 0, otherIncome: 900, taxPerUnit: 540, collectionRate: 0.972, reserveStart: 610_000, reserveTarget: 400_000, reserveContribution: 4_000, operatingStart: 142_000, agingStart: [2100, 1300, 700, 1800], insuranceRenewal: 0.97, taxAbatement: 0.04 },
  { id: 'RVH', name: 'Riverside House', borough: 'Manhattan', type: 'Condominium', units: 72, chargePerUnit: 960, parking: 4200, otherIncome: 1300, taxPerUnit: 0, collectionRate: 0.968, reserveStart: 880_000, reserveTarget: 600_000, reserveContribution: 5_500, operatingStart: 198_000, agingStart: [2400, 1500, 900, 2600], insuranceRenewal: 1.12, taxAbatement: 0 },
  { id: 'HMT', name: 'Hamilton Terrace', borough: 'Manhattan', type: 'Cooperative', units: 36, chargePerUnit: 1450, parking: 0, otherIncome: 600, taxPerUnit: 520, collectionRate: 0.945, reserveStart: 365_000, reserveTarget: 300_000, reserveContribution: 1_500, operatingStart: 61_000, agingStart: [2900, 2200, 1600, 6400], insuranceRenewal: 1.12, taxAbatement: 0 },
  { id: 'PKV', name: 'Parkview Commons', borough: 'Brooklyn', type: 'Condominium', units: 96, chargePerUnit: 890, parking: 6800, otherIncome: 1800, taxPerUnit: 0, collectionRate: 0.983, reserveStart: 1_240_000, reserveTarget: 800_000, reserveContribution: 7_000, operatingStart: 265_000, agingStart: [1500, 700, 300, 900], insuranceRenewal: 0.96, taxAbatement: 0 },
  { id: 'AST', name: 'Astoria Gardens', borough: 'Queens', type: 'Cooperative', units: 54, chargePerUnit: 1180, parking: 3600, otherIncome: 1500, taxPerUnit: 410, collectionRate: 0.964, reserveStart: 520_000, reserveTarget: 350_000, reserveContribution: 3_500, operatingStart: 118_000, agingStart: [2300, 1200, 600, 1500], insuranceRenewal: 1.12, taxAbatement: 0 },
  { id: 'HHR', name: 'Hudson Heights Residence', borough: 'Manhattan', type: 'Condominium', units: 64, chargePerUnit: 930, parking: 2400, otherIncome: 1000, taxPerUnit: 0, collectionRate: 0.957, reserveStart: 700_000, reserveTarget: 450_000, reserveContribution: 4_500, operatingStart: 151_000, agingStart: [2600, 1400, 800, 2200], insuranceRenewal: 0.98, taxAbatement: 0 },
]

const MONTHS = Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)
// Heating season drives utilities (index 0 = January)
const UTILITY_SEASON = [1.55, 1.5, 1.25, 0.95, 0.75, 0.8, 0.95, 0.95, 0.75, 0.8, 1.15]
// Share of each aging bucket recovered the following month
const RECOVERY = [0.62, 0.42, 0.28, 0.07]

type Row = Record<string, string | number>

function budgets(p: Spec, m: number): Record<ExpenseCategory, number> {
  return {
    payroll: r0(4000 + 350 * p.units),
    utilities: r0(140 * p.units * UTILITY_SEASON[m]),
    repairs_maintenance: r0(120 * p.units),
    insurance: r0(95 * p.units),
    property_tax: r0(p.taxPerUnit * p.units),
    management_fee: r0(45 * p.units),
    administrative: r0(25 * p.units),
  }
}

const rows: Row[] = []

for (const p of PROPERTIES) {
  let aging = [...p.agingStart]
  let operating = p.operatingStart
  let reserve = p.reserveStart

  MONTHS.forEach((month, m) => {
    const budget = budgets(p, m)
    const charges = r0(p.chargePerUnit * p.units)
    const laundryBudget = r0(8 * p.units)

    // --- Income (accrual basis: charges are income when billed) ---
    let parking = p.parking ? r0(p.parking * jitter(0.03)) : 0
    let other = r0(p.otherIncome * jitter(0.35))
    const laundry = r0(laundryBudget * jitter(0.1))
    // Astoria Gardens: garage tenant left in September, and an expected
    // sublet fee did not arrive in November -> income shortfall.
    if (p.id === 'AST' && m >= 8) parking = r0(900 * jitter(0.05))
    if (p.id === 'AST' && m === 10) other = 250

    // --- Expenses: start at budget, apply noise and scenario events ---
    const actual: Record<ExpenseCategory, number> = {
      payroll: r0(budget.payroll * jitter(0.02) * (m <= 1 ? 1.06 : 1)), // snow-removal overtime
      utilities: r0(budget.utilities * jitter(0.06) * (m === 1 ? 1.12 : 1)), // cold February
      repairs_maintenance: r0(budget.repairs_maintenance * jitter(0.15)),
      insurance: r0(budget.insurance * (m >= 6 ? p.insuranceRenewal : 1)), // July renewal: above budget for some, re-bid below for others
      property_tax: r0(budget.property_tax * (1 - p.taxAbatement)),
      management_fee: budget.management_fee,
      administrative: r0(budget.administrative * jitter(0.12)),
    }
    if (p.id === 'RVH' && m === 10) {
      actual.repairs_maintenance = r0(budget.repairs_maintenance * 1.92) // elevator controller repair
      actual.utilities = r0(budget.utilities * 1.09)
    }
    if (p.id === 'PKV' && m === 6) actual.repairs_maintenance = r0(budget.repairs_maintenance * 1.7) // roof leak
    if (p.id === 'HMT' && m === 10) actual.administrative = r0(budget.administrative + 4800) // legal fees on arrears
    if (p.id === 'HMT' && m >= 8) actual.repairs_maintenance = r0(budget.repairs_maintenance * 1.22)

    // --- Collections ---
    const billed = charges + parking
    // Hamilton Terrace collections deteriorate through the fall
    const rate =
      p.id === 'HMT' ? p.collectionRate - Math.max(0, m - 6) * 0.007 : p.collectionRate
    const collected = r0(billed * Math.min(0.998, rate * jitter(0.006)))

    // Roll the aging buckets forward one month
    const recovered = aging.reduce((s, b, i) => s + b * RECOVERY[i], 0)
    aging = [
      billed - collected,
      r0(aging[0] * (1 - RECOVERY[0])),
      r0(aging[1] * (1 - RECOVERY[1])),
      r0(aging[2] * (1 - RECOVERY[2]) + aging[3] * (1 - RECOVERY[3])),
    ]

    // --- Capital spending, paid from reserves ---
    let capex = 0
    if (p.id === 'HMT' && m >= 3 && m <= 9) capex = 26_000 // facade work (Local Law 11)
    if (p.id === 'LNX' && m === 5) capex = 48_000 // roof replacement
    if (p.id === 'PKV' && (m === 3 || m === 4)) capex = 65_000 // boiler conversion
    if (p.id === 'RVH' && m === 8) capex = 37_000 // lobby renovation
    if (p.id === 'HHR' && m === 9) capex = 22_000 // intercom upgrade

    const opex = Object.values(actual).reduce((a, b) => a + b, 0)
    operating = r0(operating + collected + recovered + laundry + other - opex - p.reserveContribution)
    reserve = r0(reserve * 1.0025 + p.reserveContribution - capex)

    const totalAging = aging.reduce((a, b) => a + b, 0)
    const row: Row = {
      property_id: p.id,
      property_name: p.name,
      borough: p.borough,
      property_type: p.type,
      total_units: p.units,
      month,
      maintenance_charges_income: p.type === 'Cooperative' ? charges : 0,
      common_charges_income: p.type === 'Condominium' ? charges : 0,
      parking_storage_income: parking,
      laundry_income: laundry,
      other_operating_income: other,
      budgeted_operating_income: charges + p.parking + laundryBudget + p.otherIncome,
      charges_billed: billed,
      current_charges_collected: collected,
      receivables_0_30: aging[0],
      receivables_31_60: aging[1],
      receivables_61_90: aging[2],
      receivables_over_90: aging[3],
      total_receivables: totalAging,
      // Estimate of accounts 31+ days past due (balances / average monthly charge)
      delinquent_accounts: Math.min(p.units, Math.round((aging[1] + aging[2] + aging[3]) / p.chargePerUnit)),
      operating_account_balance: operating,
      reserve_fund_balance: reserve,
      minimum_reserve_target: p.reserveTarget,
      capital_expenditures: capex,
    }
    for (const c of Object.keys(budget) as ExpenseCategory[]) {
      row[`${c}_expense`] = actual[c]
      row[`${c}_budget`] = budget[c]
    }
    rows.push(row)
  })
}

const csv = [ALL_COLUMNS.join(','), ...rows.map((r) => ALL_COLUMNS.map((c) => r[c]).join(','))].join('\n') + '\n'
writeFileSync('src/data/demo-data.csv', csv)
writeFileSync('public/sample-data.csv', csv)
console.log(`Wrote ${rows.length} rows (${PROPERTIES.length} properties x ${MONTHS.length} months)`)
