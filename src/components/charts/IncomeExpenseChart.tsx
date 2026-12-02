import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, ChartDataTable, ChartTooltip, GRID, Legend, SERIES } from './chartKit'
import { formatCompactCurrency, formatCurrency, formatMonth } from '../../lib/formatters'

type Point = { month: string; income: number; expenses: number; hasData: boolean }

/** Grouped monthly bars: operating income vs operating expenses. */
export function IncomeExpenseChart({ data, height = 260 }: { data: Point[]; height?: number }) {
  const shown = data.filter((d) => d.hasData)
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <Legend
          items={[
            { label: 'Operating income', color: SERIES.income },
            { label: 'Operating expenses', color: SERIES.expenses },
          ]}
        />
      </div>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={shown} barGap={3} barCategoryGap="28%" margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="month"
              tickFormatter={(m) => formatMonth(m, 'short')}
              tickLine={false}
              axisLine={false}
              tick={AXIS}
              dy={6}
            />
            <YAxis tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} tick={AXIS} width={52} />
            <Tooltip
              cursor={{ fill: '#F1F4F2' }}
              content={<ChartTooltip labelFormatter={(m) => formatMonth(m)} />}
            />
            <Bar dataKey="income" isAnimationActive={false} name="Operating income" fill={SERIES.income} radius={[3, 3, 0, 0]} maxBarSize={28} />
            <Bar dataKey="expenses" isAnimationActive={false} name="Operating expenses" fill={SERIES.expenses} radius={[3, 3, 0, 0]} maxBarSize={28} />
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
