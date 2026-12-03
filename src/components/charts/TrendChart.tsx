import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, CURSOR, CapBar, ChartDataTable, ChartTooltip, GRID, SERIES } from './chartKit'
import { formatCompactCurrency, formatCurrency, formatMonth } from '../../lib/formatters'

/** Property trend: income and expense bars with the surplus as a line. The legend lives in the card header. */
export function TrendChart({ data }: { data: { month: string; income: number; expenses: number; surplus: number; hasData: boolean }[] }) {
  const shown = data.filter((d) => d.hasData)
  return (
    <div className="touch-pan-y">
      <div className="h-[260px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={shown} barGap={3} barCategoryGap="26%" margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="month" tickFormatter={(m) => formatMonth(m, 'short')} tickLine={false} axisLine={false} tick={AXIS} dy={8} />
            <YAxis tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} tick={AXIS} width={48} tickCount={5} />
            <ReferenceLine y={0} stroke="var(--color-line-strong)" />
            <Tooltip cursor={CURSOR} content={<ChartTooltip labelFormatter={(m) => formatMonth(m)} />} />
            <Bar dataKey="income" isAnimationActive={false} name="Operating income" fill={SERIES.income} shape={<CapBar />} maxBarSize={22} />
            <Bar dataKey="expenses" isAnimationActive={false} name="Operating expenses" fill={SERIES.expenses} shape={<CapBar />} maxBarSize={22} />
            <Line
              dataKey="surplus"
              isAnimationActive={false}
              name="Operating surplus"
              stroke={SERIES.surplus}
              strokeWidth={1.75}
              dot={false}
              activeDot={{ r: 3.5, strokeWidth: 0 }}
              type="monotone"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Monthly income, expenses and surplus"
        headers={['Month', 'Income', 'Expenses', 'Surplus']}
        rows={shown.map((d) => [formatMonth(d.month), formatCurrency(d.income), formatCurrency(d.expenses), formatCurrency(d.surplus)])}
      />
    </div>
  )
}
