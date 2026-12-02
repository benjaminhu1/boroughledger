import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useData, useScope } from '../state/DataContext'
import { listMonths, monthlySeries, summarize } from '../lib/finance'
import { generateAlerts } from '../lib/alerts'
import { EXPENSE_LABELS, formatCurrency, formatMonth, formatPercent } from '../lib/formatters'
import { EXPENSE_CATEGORIES } from '../types/finance'
import { Card, CardHeader, EmptyState, PageHeader, StatusTag, cx } from '../components/ui/primitives'
import { SummaryPanel } from '../components/dashboard/Kpis'
import { TrendChart } from '../components/charts/OtherCharts'
import { AlertList } from '../components/dashboard/AlertsPanel'
import { EXPENSE_COLORS } from '../components/charts/chartKit'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="py-2.5">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="num text-[15px] font-semibold text-ink">{value}</dd>
      {note && <dd className="text-[11.5px] text-muted">{note}</dd>}
    </div>
  )
}

export function PropertyDetailPage() {
  const { id = '' } = useParams()
  const { properties, propertyId, setPropertyId } = useData()
  const scope = useScope(id)
  const property = properties.find((p) => p.id === id)

  // Keep the header's property selector in sync with the building on screen
  useEffect(() => {
    if (property && propertyId !== id) setPropertyId(id)
  }, [id, property, propertyId, setPropertyId])

  const s = useMemo(() => summarize(scope.periodRecords, scope.periodEnd), [scope.periodRecords, scope.periodEnd])
  const alerts = useMemo(
    () => generateAlerts(scope.periodRecords, scope.periodLabel, scope.periodEnd),
    [scope.periodRecords, scope.periodLabel, scope.periodEnd],
  )
  const trend = useMemo(() => monthlySeries(scope.propertyRecords, listMonths(scope.propertyRecords)), [scope.propertyRecords])

  if (!property) {
    return (
      <Card>
        <EmptyState
          title="Property not found"
          action={
            <Link to="/properties" className="text-[13px] font-medium text-forest hover:underline">
              Back to properties
            </Link>
          }
        >
          There is no building with ID “{id}” in the active dataset.
        </EmptyState>
      </Card>
    )
  }

  const b = s.balances
  const ar = b.receivables.value
  const reserveRatio =
    b.reserveFund.value !== null && b.reserveTarget.value ? (b.reserveFund.value / b.reserveTarget.value) * 100 : null
  const maxCat = Math.max(1, ...EXPENSE_CATEGORIES.map((c) => Math.max(s.expenses[c], s.expenseBudgets[c])))

  return (
    <>
      <Link to="/properties" className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-muted hover:text-ink print:hidden">
        <ArrowLeft aria-hidden className="size-3.5" /> All properties
      </Link>
      <PageHeader
        title={property.name}
        subtitle={`${property.type === 'Cooperative' ? 'Cooperative' : 'Condominium'} in ${property.borough}, ${property.units} units. ${scope.periodLabel}.`}
      />

      {scope.periodRecords.length === 0 ? (
        <Card>
          <EmptyState title="No records for this period">
            {property.name} has no data for {scope.periodLabel}. Choose another reporting month.
          </EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <CoverageNotice gaps={scope.gaps} />
          <SummaryPanel s={s} periodEnd={scope.periodEnd} capexNote="" showBalances={false} />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card aria-labelledby="trend-title" className="xl:col-span-2">
              <CardHeader id="trend-title" title="Monthly trend" description="All months in the dataset for this building" />
              <div className="px-4 pb-4">
                <TrendChart data={trend} />
              </div>
            </Card>
            <Card aria-labelledby="bal-title">
              <CardHeader id="bal-title" title="Balances" description={`Month-end, ${formatMonth(scope.periodEnd)}`} />
              <dl className="grid grid-cols-2 gap-x-4 divide-line-soft px-5 pb-4">
                <Fact label="Operating account" value={formatCurrency(b.operatingAccount.value)} />
                <Fact
                  label="Reserve fund"
                  value={formatCurrency(b.reserveFund.value)}
                  note={reserveRatio !== null ? `${formatPercent(reserveRatio, 0)} of ${formatCurrency(b.reserveTarget.value)} minimum` : undefined}
                />
                <Fact label="Outstanding receivables" value={formatCurrency(ar)} note={b.delinquentAccounts.value !== null ? `${b.delinquentAccounts.value} accounts 31+ days late` : undefined} />
                <Fact label="Over 90 days" value={formatCurrency(b.aging.receivables_over_90.value)} />
                <Fact label="Capital expenditures" value={formatCurrency(s.capitalExpenditures)} note={scope.period.mode === 'ytd' ? 'Year to date' : 'This month'} />
                <Fact label="Surplus margin" value={formatPercent(s.margin)} />
              </dl>
              {b.staleProperties.length > 0 && (
                <p className="mx-5 mb-4 rounded bg-warning-soft px-3 py-2 text-[12px] text-warning-ink">
                  Balances are from {formatMonth(b.asOf[property.id])}, the latest month reported.
                </p>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card aria-labelledby="cat-title" className="xl:col-span-2">
              <CardHeader
                id="cat-title"
                title="Expenses by category"
                description="Actual bar, with budget marked by the vertical line"
                action={
                  <Link to="/budget" className="text-[12.5px] font-medium text-forest hover:underline">
                    Budget detail
                  </Link>
                }
              />
              <ul className="num flex flex-col gap-3 px-5 pb-5 text-[12.5px]">
                {EXPENSE_CATEGORIES.map((c) => {
                  const actual = s.expenses[c]
                  const budget = s.expenseBudgets[c]
                  const over = budget > 0 && actual > budget
                  const pct = budget > 0 ? ((actual - budget) / budget) * 100 : null
                  return (
                    <li key={c} className="grid grid-cols-[150px_1fr_196px] items-center gap-3 max-sm:grid-cols-[1fr_auto]">
                      <span className="text-ink">{EXPENSE_LABELS[c]}</span>
                      <span aria-hidden className="relative h-2.5 rounded-sm bg-line-soft max-sm:col-span-2 max-sm:row-start-2">
                        <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(actual / maxCat) * 100}%`, background: EXPENSE_COLORS[c] }} />
                        {budget > 0 && <span className="absolute -top-1 -bottom-1 w-0.5 bg-ink" style={{ left: `${(budget / maxCat) * 100}%` }} />}
                      </span>
                      <span className={cx('text-right', over && 'text-negative')}>
                        {formatCurrency(actual)}
                        <span className="ml-1.5 text-muted">
                          {pct === null ? '(no budget)' : `(${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct).toFixed(0)}% vs budget)`}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Card>
            <Card aria-labelledby="flags-title">
              <CardHeader id="flags-title" title="Financial flags" description={scope.periodLabel} />
              <div className="px-5 pb-5">
                {alerts.length ? (
                  <AlertList alerts={alerts} showProperty={false} />
                ) : (
                  <p className="flex items-center gap-2 text-[13px] text-muted">
                    <StatusTag tone="positive">On track</StatusTag> No automated flags this period.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
