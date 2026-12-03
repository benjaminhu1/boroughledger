import type { ExpenseCategory } from '../../types/finance'
import { EXPENSE_CATEGORIES } from '../../types/finance'
import { EXPENSE_LABELS, formatCurrency, formatPercent } from '../../lib/formatters'

/**
 * Ranked breakdown: one row per expense category, largest first. Each row has
 * the amount, its share, and a slim share bar along the row's bottom edge.
 * Budget is shown only where a category ran over, as a quiet red figure.
 */
export function ExpenseBreakdown({ expenses, budgets }: {
  expenses: Record<ExpenseCategory, number>
  budgets?: Record<ExpenseCategory, number>
}) {
  const total = EXPENSE_CATEGORIES.reduce((a, c) => a + expenses[c], 0)
  const rows = [...EXPENSE_CATEGORIES].sort((a, b) => expenses[b] - expenses[a])
  const max = Math.max(1, ...rows.map((c) => expenses[c]))
  if (total === 0) return <p className="py-6 text-center text-[13px] text-muted">No operating expenses in this period.</p>

  return (
    <table className="num w-full border-collapse text-[13.5px]">
      <caption className="sr-only">Operating expenses by category, largest first</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Category</th>
          <th scope="col">Amount</th>
          <th scope="col">Share of expenses</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((c) => {
          const share = (expenses[c] / total) * 100
          const over = budgets && budgets[c] > 0 ? expenses[c] - budgets[c] : 0
          return (
            <tr key={c} className="relative">
              <th scope="row" className="relative py-0 pr-3 text-left font-normal text-ink">
                <span className="flex h-11 items-center pb-1.5">{EXPENSE_LABELS[c]}</span>
                {/* Share bar spans the whole row: track and fill sit under all three cells */}
              </th>
              <td className="py-0 pr-4 text-right">
                <span className="flex h-11 items-center justify-end gap-2 pb-1.5">
                  {over > 0.5 && (
                    <span className="text-[12px] text-down" title={`${formatCurrency(over)} over the ${formatCurrency(budgets![c])} budget`}>
                      {formatCurrency(over)} over
                    </span>
                  )}
                  <span className="font-medium text-ink">{formatCurrency(expenses[c])}</span>
                </span>
              </td>
              <td className="w-12 py-0 text-right text-muted">
                <span className="flex h-11 items-center justify-end pb-1.5">{formatPercent(share, 0)}</span>
                <span aria-hidden className="pointer-events-none absolute right-0 bottom-1.5 left-0 h-[3px] rounded-full bg-line" />
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-1.5 left-0 h-[3px] rounded-full bg-ink-2/70"
                  style={{ width: `${(expenses[c] / max) * 100}%` }}
                />
              </td>
            </tr>
          )
        })}
      </tbody>
      <tfoot>
        <tr className="text-[13px]">
          <th scope="row" className="pt-3 text-left font-medium text-ink">
            Total
          </th>
          <td className="pt-3 pr-4 text-right font-medium text-ink">{formatCurrency(total)}</td>
          <td className="pt-3 text-right text-muted">100%</td>
        </tr>
      </tfoot>
    </table>
  )
}
