/**
 * Rule-based management summary. Builds a short written report from the
 * active dataset using templates; every figure is calculated, nothing is
 * hardcoded and no external service or language model is involved.
 */
import { EXPENSE_CATEGORIES, type FinancialAlert, type MonthlyRecord } from '../types/finance'
import { summarize, summarizeByProperty } from './finance'
import { EXPENSE_LABELS, formatCurrency, formatPercent, formatSignedCurrency } from './formatters'
import { THRESHOLDS } from './alerts'

export function buildManagementSummary(
  records: MonthlyRecord[],
  scopeLabel: string,
  periodLabel: string,
  alerts: FinancialAlert[],
  periodEnd?: string,
): string[] {
  if (records.length === 0) return [`No financial data is available for ${scopeLabel} in ${periodLabel}.`]

  const s = summarize(records, periodEnd)
  const lines: string[] = []

  // 1. Headline result
  const surplusWord = s.surplus >= 0 ? 'an operating surplus' : 'an operating deficit'
  lines.push(
    `${scopeLabel} recorded ${formatCurrency(s.operatingIncome)} of operating income and ${formatCurrency(s.operatingExpenses)} of operating expenses in ${periodLabel}, for ${surplusWord} of ${formatCurrency(Math.abs(s.surplus))}` +
      (s.margin !== null ? ` (${formatPercent(s.margin)} margin).` : '.'),
  )

  // 2. Expenses vs budget, with the largest adverse category
  if (s.budgetedExpenses > 0) {
    const pct = ((s.operatingExpenses - s.budgetedExpenses) / s.budgetedExpenses) * 100
    const direction = pct > 0 ? 'exceeded' : 'came in under'
    let line = `Operating expenses ${direction} budget by ${formatPercent(Math.abs(pct))} (${formatCurrency(Math.abs(s.operatingExpenses - s.budgetedExpenses))}).`
    const worst = EXPENSE_CATEGORIES.map((c) => ({ c, over: s.expenses[c] - s.expenseBudgets[c] })).sort(
      (a, b) => b.over - a.over,
    )[0]
    if (worst && worst.over > 0) {
      line += ` The largest overrun was ${EXPENSE_LABELS[worst.c].toLowerCase()}, ${formatCurrency(worst.over)} over budget.`
    }
    lines.push(line)
  }

  // 3. Which property drove the variance (portfolio scope only)
  const byProperty = summarizeByProperty(records, periodEnd)
  if (byProperty.length > 1) {
    const budgeted = byProperty.filter((p) => p.summary.surplusVariance !== null)
    const worst = [...budgeted].sort((a, b) => (a.summary.surplusVariance as number) - (b.summary.surplusVariance as number))[0]
    if (worst && (worst.summary.surplusVariance as number) < 0) {
      const ws = worst.summary
      const topCategory = EXPENSE_CATEGORIES.map((c) => ({ c, over: ws.expenses[c] - ws.expenseBudgets[c] })).sort((a, b) => b.over - a.over)[0]
      const incomeShortfall = -ws.incomeVariance
      // Name whichever moved the surplus more: an income shortfall or the largest expense overrun
      const driver =
        incomeShortfall > 0 && incomeShortfall >= topCategory.over
          ? `, driven mainly by income ${formatCurrency(incomeShortfall)} below budget`
          : topCategory.over > 0
            ? `, driven mainly by ${EXPENSE_LABELS[topCategory.c].toLowerCase()} (${formatCurrency(topCategory.over)} over budget)`
            : ''
      lines.push(
        `${worst.property.name} had the largest adverse surplus variance, ${formatSignedCurrency(ws.surplusVariance)} against budget${driver}.`,
      )
    }

    // 4. Collections across properties
    const rated = byProperty.filter((p) => p.summary.collectionRate !== null)
    const above = rated.filter((p) => (p.summary.collectionRate as number) >= THRESHOLDS.collectionRateMin).length
    lines.push(
      `Collections were at or above ${THRESHOLDS.collectionRateMin}% at ${above} of ${rated.length} properties; the portfolio collection rate was ${formatPercent(s.collectionRate)}.`,
    )
  } else if (s.collectionRate !== null) {
    lines.push(`The building collected ${formatPercent(s.collectionRate)} of current charges billed.`)
  }

  // 5. Receivables and reserves (balances)
  const ar = s.balances.receivables.value
  const over90 = s.balances.aging.receivables_over_90.value
  if (ar !== null) {
    lines.push(
      `Outstanding receivables stood at ${formatCurrency(ar)}` +
        (over90 !== null && ar > 0 ? `, of which ${formatPercent((over90 / ar) * 100)} is more than 90 days past due.` : '.'),
    )
  }

  // 6. Flags
  if (alerts.length) {
    const high = alerts.filter((a) => a.severity === 'high').length
    lines.push(
      `${alerts.length} automated financial flag${alerts.length === 1 ? '' : 's'} ${alerts.length === 1 ? 'was' : 'were'} raised (${high} high severity).`,
    )
  } else {
    lines.push('No automated financial flags were raised for this period.')
  }

  return lines
}
