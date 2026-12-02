import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../../types/finance'
import { EXPENSE_LABELS, formatCompactCurrency, formatCurrency, formatPercent } from '../../lib/formatters'
import { ChartDataTable, EXPENSE_COLORS } from './chartKit'

/** Donut of operating expenses by category, total in the center. */
export function ExpenseDonut({ expenses }: { expenses: Record<ExpenseCategory, number> }) {
  const total = EXPENSE_CATEGORIES.reduce((a, c) => a + expenses[c], 0)
  // Zero categories (e.g. property tax for condos) are left out of the ring but kept in the table
  const data = EXPENSE_CATEGORIES.map((c) => ({ key: c, name: EXPENSE_LABELS[c], value: expenses[c] })).filter((d) => d.value > 0)
  const share = (v: number) => (total > 0 ? (v / total) * 100 : null)

  return (
    <div className="flex flex-col gap-4">
      <div className="relative mx-auto size-[184px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={1.2} stroke="none" isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.key} fill={EXPENSE_COLORS[d.key]} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.[0] ? (
                  <div className="num rounded-md border border-line bg-card px-3 py-2 text-[12.5px] shadow-md">
                    <p className="font-medium text-ink">{payload[0].name}</p>
                    <p className="text-muted">
                      {formatCurrency(payload[0].value as number)} · {formatPercent(share(payload[0].value as number))}
                    </p>
                  </div>
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="num text-[22px] font-semibold tracking-[-0.02em] text-ink">{formatCompactCurrency(total)}</span>
          <span className="text-[11.5px] text-muted">Total expenses</span>
        </div>
      </div>
      <ul className="num grid gap-1.5 text-[12.5px]">
        {EXPENSE_CATEGORIES.map((c) => (
          <li key={c} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: EXPENSE_COLORS[c] }} />
            <span className="min-w-0 flex-1 truncate text-ink">{EXPENSE_LABELS[c]}</span>
            <span className="text-muted">{formatPercent(share(expenses[c]), 0)}</span>
            <span className="w-[68px] text-right font-medium text-ink">{formatCurrency(expenses[c])}</span>
          </li>
        ))}
      </ul>
      <ChartDataTable
        caption="Operating expenses by category"
        headers={['Category', 'Amount', 'Share']}
        rows={EXPENSE_CATEGORIES.map((c) => [EXPENSE_LABELS[c], formatCurrency(expenses[c]), formatPercent(share(expenses[c]))])}
      />
    </div>
  )
}
