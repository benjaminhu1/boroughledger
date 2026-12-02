import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell as CellColor,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AXIS, ChartDataTable, ChartTooltip, GRID, Legend, SERIES } from './chartKit'
import { formatCompactCurrency, formatCurrency, formatMonth } from '../../lib/formatters'

/** Property trend: income and expense bars with the surplus line. */
export function TrendChart({ data }: { data: { month: string; income: number; expenses: number; surplus: number; hasData: boolean }[] }) {
  const shown = data.filter((d) => d.hasData)
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <Legend
          items={[
            { label: 'Operating income', color: SERIES.income },
            { label: 'Operating expenses', color: SERIES.expenses },
            { label: 'Operating surplus', color: SERIES.surplus },
          ]}
        />
      </div>
      <div className="h-[260px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={shown} barGap={2} barCategoryGap="24%" margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="month" tickFormatter={(m) => formatMonth(m, 'short')} tickLine={false} axisLine={false} tick={AXIS} dy={6} />
            <YAxis tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} tick={AXIS} width={52} />
            <ReferenceLine y={0} stroke="#C9D0CC" />
            <Tooltip cursor={{ fill: '#F1F4F2' }} content={<ChartTooltip labelFormatter={(m) => formatMonth(m)} />} />
            <Bar dataKey="income" animationDuration={450} name="Operating income" fill={SERIES.income} radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Bar dataKey="expenses" animationDuration={450} name="Operating expenses" fill={SERIES.expenses} radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Line dataKey="surplus" animationDuration={450} name="Operating surplus" stroke={SERIES.surplus} strokeWidth={2} dot={{ r: 2.5 }} type="monotone" />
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

/** Horizontal budget vs actual bars per category. */
export function BudgetActualChart({ data }: { data: { label: string; budget: number; actual: number }[] }) {
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <Legend
          items={[
            { label: 'Budget', color: SERIES.budget },
            { label: 'Actual', color: SERIES.actual },
          ]}
        />
      </div>
      <div style={{ height: Math.max(180, data.length * 46) }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" barGap={2} barCategoryGap="26%" margin={{ top: 0, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis type="number" tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} tick={AXIS} />
            <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={{ ...AXIS, fill: '#202F2A' }} width={150} />
            <Tooltip cursor={{ fill: '#F1F4F2' }} content={<ChartTooltip />} />
            <Bar dataKey="budget" animationDuration={450} name="Budget" fill={SERIES.budget} radius={[0, 3, 3, 0]} maxBarSize={14} />
            <Bar dataKey="actual" animationDuration={450} name="Actual" fill={SERIES.actual} radius={[0, 3, 3, 0]} maxBarSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Budget and actual by expense category"
        headers={['Category', 'Budget', 'Actual']}
        rows={data.map((d) => [d.label, formatCurrency(d.budget), formatCurrency(d.actual)])}
      />
    </div>
  )
}

const AGING_COLORS = ['#A9C2B4', '#C79A55', '#B9715F', '#8E3F33']

/** Receivables aging buckets. */
export function AgingChart({ data }: { data: { label: string; value: number | null }[] }) {
  const shown = data.map((d) => ({ ...d, value: d.value ?? 0 }))
  return (
    <div>
      <div className="h-[230px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={shown} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} dy={6} />
            <YAxis tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} tick={AXIS} width={52} />
            <Tooltip cursor={{ fill: '#F1F4F2' }} content={<ChartTooltip />} />
            <Bar dataKey="value" animationDuration={450} name="Outstanding" radius={[3, 3, 0, 0]} maxBarSize={56}>
              {shown.map((_, i) => (
                <CellColor key={i} fill={AGING_COLORS[i]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable caption="Receivables by age" headers={['Age', 'Outstanding']} rows={data.map((d) => [d.label, formatCurrency(d.value)])} />
    </div>
  )
}
