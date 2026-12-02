import { useMemo, useState } from 'react'
import { Download, Info } from 'lucide-react'
import { useScope } from '../state/DataContext'
import { expenseVariance, revenueVariance, summarize, summarizeByProperty, variancePercent } from '../lib/finance'
import { EXPENSE_LABELS, formatCurrency, formatPercent, formatSignedCurrency, formatSignedPercent } from '../lib/formatters'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../types/finance'
import { downloadText, toCsv } from '../lib/csv'
import { fileSlug } from '../lib/exports'
import { Button, Card, CardHeader, EmptyState, PageHeader, Select, StatusTag, type Tone } from '../components/ui/primitives'
import { KpiBand, KpiCard } from '../components/dashboard/Kpis'
import { Delta, directionOf } from '../components/ui/Delta'
import { BudgetActualChart } from '../components/charts/OtherCharts'
import { SortableTable, type Column } from '../components/tables/SortableTable'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

/** Variances worse than this share of budget are called out as significant. */
const SIGNIFICANT_PCT = 10

type VarianceRow = {
  key: string
  label: string
  kind: 'revenue' | 'expense'
  budget: number
  actual: number
  variance: number // favorable convention
  pct: number | null
}

function makeRow(key: string, label: string, kind: VarianceRow['kind'], actual: number, budget: number): VarianceRow {
  const variance = kind === 'revenue' ? revenueVariance(actual, budget) : expenseVariance(actual, budget)
  return { key, label, kind, budget, actual, variance, pct: variancePercent(variance, budget) }
}

function status(r: VarianceRow): { tone: Tone; text: string } {
  if (Math.round(r.variance) === 0) return { tone: 'neutral', text: 'On budget' }
  if (r.variance > 0) return { tone: 'positive', text: 'Favorable' }
  if (r.pct === null || r.pct <= -SIGNIFICANT_PCT) return { tone: 'negative', text: 'Significant' }
  return { tone: 'warning', text: 'Unfavorable' }
}

const columns: Column<VarianceRow>[] = [
  { key: 'name', header: 'Financial category', sortValue: (r) => r.label, render: (r) => <span className="text-ink">{r.label}</span> },
  { key: 'budget', header: 'Budget', align: 'right', sortValue: (r) => r.budget, render: (r) => formatCurrency(r.budget) },
  { key: 'actual', header: 'Actual', align: 'right', sortValue: (r) => r.actual, render: (r) => formatCurrency(r.actual) },
  {
    key: 'variance',
    header: '$ variance',
    align: 'right',
    sortValue: (r) => r.variance,
    render: (r) => <span className={r.variance < 0 ? 'text-negative' : r.variance > 0 ? 'text-positive' : ''}>{formatSignedCurrency(r.variance)}</span>,
  },
  { key: 'pct', header: '% variance', align: 'right', sortValue: (r) => r.pct, render: (r) => formatSignedPercent(r.pct) },
  {
    key: 'status',
    header: 'Status',
    sortValue: (r) => r.variance,
    render: (r) => {
      const st = status(r)
      return <StatusTag tone={st.tone}>{st.text}</StatusTag>
    },
  },
]

export function BudgetPage() {
  const scope = useScope()
  const { periodRecords, periodEnd, periodLabel, property } = scope
  const [category, setCategory] = useState<'all' | ExpenseCategory>('all')
  const [direction, setDirection] = useState<'all' | 'favorable' | 'unfavorable'>('all')

  const s = useMemo(() => summarize(periodRecords, periodEnd), [periodRecords, periodEnd])
  const byProperty = useMemo(() => summarizeByProperty(periodRecords, periodEnd), [periodRecords, periodEnd])

  const categoryRows = useMemo(() => {
    const rows: VarianceRow[] = [makeRow('income', 'Operating income', 'revenue', s.operatingIncome, s.budgetedIncome)]
    for (const c of EXPENSE_CATEGORIES) rows.push(makeRow(c, EXPENSE_LABELS[c], 'expense', s.expenses[c], s.expenseBudgets[c]))
    return rows
  }, [s])

  const passesDirection = (r: VarianceRow) =>
    direction === 'all' || (direction === 'favorable' ? r.variance > 0 : r.variance < 0)
  const visibleRows = categoryRows.filter((r) => (category === 'all' || r.key === category) && passesDirection(r))

  // Second view: the same comparison per building, for the chosen category (or total expenses)
  const propertyRows = useMemo(
    () =>
      byProperty.map(({ property: p, summary }) =>
        category === 'all'
          ? makeRow(p.id, p.name, 'expense', summary.operatingExpenses, summary.budgetedExpenses)
          : makeRow(p.id, p.name, 'expense', summary.expenses[category], summary.expenseBudgets[category]),
      ),
    [byProperty, category],
  )
  const visiblePropertyRows = propertyRows.filter(passesDirection)

  const chartData = EXPENSE_CATEGORIES.filter((c) => category === 'all' || c === category).map((c) => ({
    label: EXPENSE_LABELS[c],
    budget: s.expenseBudgets[c],
    actual: s.expenses[c],
  }))

  const exportCsv = () => {
    const header = ['period', 'scope', 'category', 'type', 'budget', 'actual', 'favorable_variance', 'variance_pct', 'status']
    const rows = categoryRows.map((r) => [
      periodLabel,
      property?.name ?? 'All properties',
      r.label,
      r.kind,
      r.budget,
      r.actual,
      r.variance,
      r.pct === null ? null : Math.round(r.pct * 100) / 100,
      status(r).text,
    ])
    downloadText(`budget-variance-${fileSlug(property?.name ?? 'portfolio', periodLabel)}.csv`, toCsv(header, rows))
  }

  const expOverPct = s.budgetedExpenses ? ((s.operatingExpenses - s.budgetedExpenses) / s.budgetedExpenses) * 100 : null

  return (
    <>
      <PageHeader
        title="Budget vs. actual"
        subtitle={`Variance analysis for ${property ? property.name : 'all properties'}, ${periodLabel}.`}
        actions={
          <Button variant="primary" onClick={exportCsv} disabled={!periodRecords.length}>
            <Download aria-hidden className="size-4" /> Export CSV
          </Button>
        }
      />

      {periodRecords.length === 0 ? (
        <Card>
          <EmptyState title="No records for this selection">Choose another property or month in the filters above.</EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <CoverageNotice gaps={scope.gaps} />
          <KpiBand cols={5}>
            <KpiCard label="Budgeted operating income" value={formatCurrency(s.budgetedIncome)} />
            <KpiCard
              label="Actual operating income"
              value={formatCurrency(s.operatingIncome)}
              delta={<Delta direction={directionOf(s.incomeVariancePct)} favorable={s.incomeVariance >= 0} text={`${formatSignedCurrency(s.incomeVariance)} vs budget`} />}
            />
            <KpiCard label="Budgeted operating expenses" value={formatCurrency(s.budgetedExpenses)} />
            <KpiCard
              label="Actual operating expenses"
              value={formatCurrency(s.operatingExpenses)}
              delta={
                <Delta
                  direction={directionOf(expOverPct)}
                  favorable={s.expenseVariance >= 0}
                  text={expOverPct === null ? 'No budget' : `${formatPercent(Math.abs(expOverPct))} ${expOverPct > 0 ? 'over' : 'under'} budget`}
                />
              }
            />
            <KpiCard
              label="Operating surplus variance"
              value={s.surplusVariance === null ? 'N/A' : formatSignedCurrency(s.surplusVariance)}
              delta={
                s.surplusVariance === null ? undefined : (
                  <Delta
                    direction={directionOf(s.surplusVariance, 0.5)}
                    favorable={s.surplusVariance >= 0}
                    text={s.surplusVariance >= 0 ? 'Better than budget' : 'Worse than budget'}
                  />
                )
              }
              caption={`Actual ${formatCurrency(s.surplus)}, budget ${formatCurrency(s.budgetedSurplus)}`}
            />
          </KpiBand>

          <div className="flex max-w-[110ch] gap-2.5 px-1 text-[12.5px] leading-relaxed text-muted">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-forest" />
            <p>
              <span className="font-medium text-ink">Sign convention.</span> Variances are shown as favorable (+) or unfavorable (−). For income,
              variance = actual − budget. For expenses, variance = budget − actual, so spending under budget is positive. % variance = variance ÷
              |budget|; it reads N/A when the budget is zero, and is not shown for the operating surplus, where a small budgeted surplus would make the ratio misleading. Unfavorable variances of {SIGNIFICANT_PCT}% or more (or with no budget) are marked “Significant”.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <Select label="Expense category" value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="w-full sm:w-60">
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_LABELS[c]}
                </option>
              ))}
            </Select>
            <Select label="Variance" value={direction} onChange={(e) => setDirection(e.target.value as typeof direction)} className="w-full sm:w-48">
              <option value="all">All variances</option>
              <option value="favorable">Favorable only</option>
              <option value="unfavorable">Unfavorable only</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Card aria-labelledby="bva-chart" className="xl:col-span-2">
              <CardHeader id="bva-chart" title="Operating expenses: budget vs actual" description={periodLabel} />
              <div className="px-4 pb-4">
                <BudgetActualChart data={chartData} />
              </div>
            </Card>
            <Card aria-labelledby="bva-table" className="overflow-hidden xl:col-span-3">
              <CardHeader id="bva-table" title="Variance by category" description="Select a column header to sort" />
              <SortableTable
                caption={`Budget variance by category, ${periodLabel}`}
                columns={columns}
                rows={visibleRows}
                rowKey={(r) => r.key}
                empty={<p className="px-5 py-8 text-center text-[13px] text-muted">No categories match these filters. Try “All variances”.</p>}
                footer={
                  category === 'all' && direction === 'all' ? (
                    <tr>
                      <th scope="row" className="py-2.5 pl-5 text-left">
                        Operating surplus
                      </th>
                      <td className="num px-3 py-2.5 text-right">{formatCurrency(s.budgetedSurplus)}</td>
                      <td className="num px-3 py-2.5 text-right">{formatCurrency(s.surplus)}</td>
                      <td className={`num px-3 py-2.5 text-right ${s.surplusVariance === null ? 'text-muted' : s.surplusVariance < 0 ? 'text-negative' : 'text-positive'}`}>
                        {formatSignedCurrency(s.surplusVariance)}
                      </td>
                      {/* No % for the surplus: a small budgeted surplus makes the ratio meaningless (e.g. −3,464%) */}
                      <td className="num px-3 py-2.5 text-right text-muted">—</td>
                      <td className="pr-5" />
                    </tr>
                  ) : undefined
                }
              />
            </Card>
          </div>

          {!property && (
            <Card aria-labelledby="bva-prop" className="overflow-hidden">
              <CardHeader
                id="bva-prop"
                title={`Variance by property: ${category === 'all' ? 'total operating expenses' : EXPENSE_LABELS[category].toLowerCase()}`}
                description="Which buildings drive the portfolio variance"
              />
              <SortableTable
                caption="Expense variance by property"
                columns={columns.map((c) => (c.key === 'name' ? { ...c, header: 'Property' } : c))}
                rows={visiblePropertyRows}
                rowKey={(r) => r.key}
                initialSort={{ key: 'variance', dir: 'asc' }}
                empty={<p className="px-5 py-8 text-center text-[13px] text-muted">No properties match these filters.</p>}
              />
            </Card>
          )}
        </div>
      )}
    </>
  )
}
