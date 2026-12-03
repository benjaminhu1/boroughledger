import { useMemo, useState } from 'react'
import { useScope } from '../state/DataContext'
import { expenseVariance, revenueVariance, summarize, summarizeByProperty, variancePercent } from '../lib/finance'
import { EXPENSE_LABELS, formatCurrency, formatPercent } from '../lib/formatters'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../types/finance'
import { downloadText, toCsv } from '../lib/csv'
import { fileSlug } from '../lib/exports'
import { Button, Card, CardHeader, EmptyState, Select, StatusTag, type Tone } from '../components/ui/primitives'
import { PageHeader } from '../components/layout/PageHeader'
import { Download } from '../components/ui/icons'
import { KpiBand, KpiCard } from '../components/dashboard/Kpis'
import { Delta, directionOf } from '../components/ui/Delta'
import { VarianceBridge } from '../components/charts/VarianceBridge'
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
    render: (r) => <span className={r.variance < 0 ? 'text-down' : r.variance > 0 ? 'text-money' : ''}>{formatCurrency(r.variance)}</span>,
  },
  { key: 'pct', header: '% variance', align: 'right', sortValue: (r) => r.pct, render: (r) => <span className="text-ink-2">{formatPercent(r.pct)}</span> },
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

  const bridge = categoryRows.map((r) => ({ label: r.kind === 'revenue' ? 'Income' : r.label, amount: r.variance }))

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
        meta={`${property ? property.name : 'All properties'}, ${periodLabel}`}
        actions={
          <Button onClick={exportCsv} disabled={!periodRecords.length}>
            <Download /> Export CSV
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
              delta={
                <Delta
                  direction={directionOf(s.incomeVariancePct)}
                  favorable={s.incomeVariance >= 0}
                  text={s.incomeVariancePct === null ? 'No budget' : formatPercent(Math.abs(s.incomeVariancePct))}
                  title={`${formatCurrency(Math.abs(s.incomeVariance))} ${s.incomeVariance >= 0 ? 'above' : 'below'} budget`}
                />
              }
              caption={`${formatCurrency(Math.abs(s.incomeVariance))} ${s.incomeVariance >= 0 ? 'above' : 'below'} budget`}
            />
            <KpiCard label="Budgeted operating expenses" value={formatCurrency(s.budgetedExpenses)} />
            <KpiCard
              label="Actual operating expenses"
              value={formatCurrency(s.operatingExpenses)}
              delta={
                <Delta
                  direction={directionOf(expOverPct)}
                  favorable={s.expenseVariance >= 0}
                  text={expOverPct === null ? 'No budget' : formatPercent(Math.abs(expOverPct))}
                />
              }
              caption={expOverPct === null ? undefined : `${formatCurrency(Math.abs(s.expenseVariance))} ${s.expenseVariance >= 0 ? 'under' : 'over'} budget`}
            />
            <KpiCard
              label="Surplus vs budget"
              value={s.surplusVariance === null ? 'N/A' : formatCurrency(s.surplusVariance)}
              delta={
                s.surplusVariance === null ? undefined : (
                  <Delta
                    direction={directionOf(s.surplusVariance, 0.5)}
                    favorable={s.surplusVariance >= 0}
                    text={s.surplusVariance >= 0 ? 'Better' : 'Worse'}
                  />
                )
              }
              caption={`Actual ${formatCurrency(s.surplus)}, budget ${formatCurrency(s.budgetedSurplus)}`}
            />
          </KpiBand>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
            <Card aria-labelledby="bva-bridge" className="xl:col-span-5">
              <CardHeader id="bva-bridge" title="What moved the surplus" meta="Variance vs budget" />
              <div className="px-5 pt-1 pb-6 sm:px-6">
                <VarianceBridge items={bridge} />
              </div>
            </Card>
            <Card aria-labelledby="bva-table" className="overflow-hidden xl:col-span-7">
              <CardHeader
                id="bva-table"
                title="Variance by category"
                action={
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <Select label="Expense category" hideLabel value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="min-w-0 flex-1 sm:w-52 sm:flex-none">
                      <option value="all">All categories</option>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {EXPENSE_LABELS[c]}
                        </option>
                      ))}
                    </Select>
                    <Select label="Variance" hideLabel value={direction} onChange={(e) => setDirection(e.target.value as typeof direction)} className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                      <option value="all">All variances</option>
                      <option value="favorable">Favorable only</option>
                      <option value="unfavorable">Unfavorable only</option>
                    </Select>
                  </div>
                }
              />
              <SortableTable
                caption={`Budget variance by category, ${periodLabel}`}
                columns={columns}
                rows={visibleRows}
                rowKey={(r) => r.key}
                empty={<p className="px-5 py-8 text-center text-[13px] text-muted">No categories match these filters. Try “All variances”.</p>}
                footer={
                  category === 'all' && direction === 'all' ? (
                    <tr>
                      <th scope="row" className="h-11 pl-5 text-left sm:pl-6">
                        Operating surplus
                      </th>
                      <td className="num px-3 text-right">{formatCurrency(s.budgetedSurplus)}</td>
                      <td className="num px-3 text-right">{formatCurrency(s.surplus)}</td>
                      <td className={`num px-3 text-right ${s.surplusVariance === null ? 'text-muted' : s.surplusVariance < 0 ? 'text-down' : 'text-money'}`}>
                        {formatCurrency(s.surplusVariance)}
                      </td>
                      {/* No % for the surplus: a small budgeted surplus makes the ratio meaningless (e.g. (3,464%)) */}
                      <td className="num px-3 text-right text-muted">—</td>
                      <td className="pr-5 sm:pr-6" />
                    </tr>
                  ) : undefined
                }
              />
              <p className="border-t border-line px-5 py-3 text-[12.5px] leading-relaxed text-muted sm:px-6">
                Positive variances are favorable; unfavorable ones are in parentheses. Income variance is actual − budget; expense variance is budget −
                actual. % variance divides by |budget| and reads N/A for a zero budget. It is not shown for the surplus, where a small budgeted
                surplus would make the ratio misleading. “Significant” marks unfavorable variances of {SIGNIFICANT_PCT}% or more, or with no budget.
              </p>
            </Card>
          </div>

          {!property && (
            <Card aria-labelledby="bva-prop" className="overflow-hidden">
              <CardHeader
                id="bva-prop"
                title={`Variance by property: ${category === 'all' ? 'total operating expenses' : EXPENSE_LABELS[category].toLowerCase()}`}
                meta="Worst first"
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
