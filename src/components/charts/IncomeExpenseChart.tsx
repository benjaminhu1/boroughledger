import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, CURSOR, CapBar, ChartDataTable, ChartTooltip, GRID, SERIES } from './chartKit'
import { formatCompactCurrency, formatCurrency, formatMonth } from '../../lib/formatters'

type Point = { month: string; income: number; expenses: number; hasData: boolean }

/**
 * Grouped monthly bars: operating income vs operating expenses. The legend
 * lives in the card header. With `fill`, the chart grows to its container's
 * height (never below `height`), so a card beside a taller one has no hole.
 */
export function IncomeExpenseChart({ data, height = 260, fill = false }: { data: Point[]; height?: number; fill?: boolean }) {
  const shown = data.filter((d) => d.hasData)
  return (
    <div className={fill ? 'flex h-full touch-pan-y flex-col' : 'touch-pan-y'}>
      <div style={fill ? { minHeight: height } : { height }} className={fill ? 'flex-1' : undefined} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={shown} barGap={4} barCategoryGap="30%" margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="month" tickFormatter={(m) => formatMonth(m, 'short')} tickLine={false} axisLine={false} tick={AXIS} dy={8} />
            <YAxis tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} tick={AXIS} width={48} tickCount={5} />
            <Tooltip cursor={CURSOR} content={<ChartTooltip labelFormatter={(m) => formatMonth(m)} />} />
            <Bar dataKey="income" isAnimationActive={false} name="Operating income" fill={SERIES.income} shape={<CapBar />} maxBarSize={30} />
            <Bar dataKey="expenses" isAnimationActive={false} name="Operating expenses" fill={SERIES.expenses} shape={<CapBar />} maxBarSize={30} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Monthly operating income and expenses"
        headers={['Month', 'Operating income', 'Operating expenses']}
        rows={shown.map((d) => [formatMonth(d.month), formatCurrency(d.income), formatCurrency(d.expenses)])}
      />
    </div>
  )
}
