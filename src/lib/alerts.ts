/**
 * Rule-based financial flags. These are fixed thresholds applied to the
 * calculated numbers (not predictions). Each rule produces an alert with the
 * actual value, the target it was compared to, and a plain-language reason.
 */
import type { FinancialAlert, MonthlyRecord, Severity } from '../types/finance'
import { formatCurrency, formatPercent } from './formatters'
import { summarizeByProperty } from './finance'

export const THRESHOLDS = {
  expenseOverBudgetPct: 10, // operating expenses > budget by more than 10%
  incomeBelowBudgetPct: 5, // operating income < budget by more than 5%
  collectionRateMin: 95, // collection rate below 95%
  repairsOverBudgetPct: 15, // repairs & maintenance > its budget by more than 15%
} as const

const pctOver = (actual: number, budget: number) => (budget === 0 ? null : ((actual - budget) / budget) * 100)

export function generateAlerts(records: MonthlyRecord[], periodLabel: string, periodEnd?: string): FinancialAlert[] {
  const alerts: FinancialAlert[] = []

  for (const { property, summary: s } of summarizeByProperty(records, periodEnd)) {
    const base = { propertyId: property.id, propertyName: property.name }
    const push = (a: Omit<FinancialAlert, 'id' | 'propertyId' | 'propertyName'>) =>
      alerts.push({ ...base, id: `${property.id}-${a.category}`, ...a })

    const expOver = pctOver(s.operatingExpenses, s.budgetedExpenses)
    if (expOver !== null && expOver > THRESHOLDS.expenseOverBudgetPct) {
      push({
        category: 'Expenses over budget',
        severity: expOver > 20 ? 'high' : 'medium',
        unit: 'currency',
        actual: s.operatingExpenses,
        target: s.budgetedExpenses,
        targetLabel: 'Budget',
        explanation: `Operating expenses were ${formatPercent(expOver)} over budget in ${periodLabel}.`,
        href: `/budget?property=${property.id}`,
      })
    }

    if (s.surplus < 0) {
      push({
        category: 'Operating deficit',
        severity: 'high',
        unit: 'currency',
        actual: s.surplus,
        target: s.budgetedSurplus,
        targetLabel: 'Budget',
        explanation:
          `Expenses exceeded income by ${formatCurrency(-s.surplus)}` +
          (s.budgetedSurplus === null ? '; no budget was loaded.' : `; budget called for ${formatCurrency(s.budgetedSurplus)}.`),
        href: `/properties/${property.id}`,
      })
    }

    const incUnder = s.budgetedIncome === 0 ? null : ((s.budgetedIncome - s.operatingIncome) / s.budgetedIncome) * 100
    if (incUnder !== null && incUnder > THRESHOLDS.incomeBelowBudgetPct) {
      push({
        category: 'Income below budget',
        severity: incUnder > 10 ? 'high' : 'medium',
        unit: 'currency',
        actual: s.operatingIncome,
        target: s.budgetedIncome,
        targetLabel: 'Budget',
        explanation: `Operating income was ${formatPercent(incUnder)} below budget.`,
        href: `/reports?property=${property.id}`,
      })
    }

    if (s.collectionRate !== null && s.collectionRate < THRESHOLDS.collectionRateMin) {
      push({
        category: 'Low collection rate',
        severity: s.collectionRate < 90 ? 'high' : 'medium',
        unit: 'percent',
        actual: s.collectionRate,
        target: THRESHOLDS.collectionRateMin,
        targetLabel: 'Target',
        explanation: `${formatPercent(s.collectionRate)} of current charges collected, below the ${THRESHOLDS.collectionRateMin}% target.`,
        href: `/collections?property=${property.id}`,
      })
    }

    const repOver = pctOver(s.expenses.repairs_maintenance, s.expenseBudgets.repairs_maintenance)
    if (repOver !== null && repOver > THRESHOLDS.repairsOverBudgetPct) {
      push({
        category: 'Repairs over budget',
        severity: repOver > 40 ? 'high' : 'medium',
        unit: 'currency',
        actual: s.expenses.repairs_maintenance,
        target: s.expenseBudgets.repairs_maintenance,
        targetLabel: 'Budget',
        explanation: `Repairs and maintenance ran ${formatPercent(repOver)} over budget.`,
        href: `/budget?property=${property.id}`,
      })
    }

    const reserve = s.balances.reserveFund.value
    const target = s.balances.reserveTarget.value
    if (reserve !== null && target !== null && target > 0 && reserve < target) {
      push({
        category: 'Reserve below target',
        severity: 'high',
        unit: 'currency',
        actual: reserve,
        target,
        targetLabel: 'Minimum',
        explanation: `Reserve fund is ${formatCurrency(target - reserve)} below the board's minimum target.`,
        href: `/properties/${property.id}`,
      })
    }
  }

  const rank: Record<Severity, number> = { high: 0, medium: 1 }
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || a.propertyName.localeCompare(b.propertyName))
}
