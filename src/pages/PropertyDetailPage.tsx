import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useData, useScope } from '../state/DataContext'
import { listMonths, monthlySeries, summarize } from '../lib/finance'
import { generateAlerts } from '../lib/alerts'
import { EXPENSE_LABELS, formatCurrency, formatMonth, formatPercent } from '../lib/formatters'
import { EXPENSE_CATEGORIES } from '../types/finance'
import { Card, CardHeader, EmptyState, cx, linkClass } from '../components/ui/primitives'
import { PageHeader } from '../components/layout/PageHeader'
import { ArrowLeft } from '../components/ui/icons'
import { Legend, SERIES } from '../components/charts/chartKit'
import { SummaryPanel } from '../components/dashboard/Kpis'
import { TrendChart } from '../components/charts/TrendChart'
import { AlertList } from '../components/dashboard/AlertsPanel'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

/** Category overruns above this share of budget are shown in red. */
const SERIOUS_OVERRUN_PCT = 10

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3 first:border-t-0">
      <dt className="text-[13.5px] text-ink-2">{label}</dt>
      <dd className="num text-right">
        <span className="text-[14px] font-medium text-ink">{value}</span>
        {note && <span className="block text-[12px] text-muted">{note}</span>}
      </dd>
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
            <Link to="/properties" className={`text-[13px] ${linkClass}`}>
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
      <PageHeader
        title={property.name}
        meta={`${property.type} in ${property.borough}, ${property.units} units`}
        back={
          <Link to="/properties" className="mb-2 inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink print:hidden">
            <ArrowLeft size={14} /> All properties
          </Link>
        }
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

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card aria-labelledby="trend-title" className="xl:col-span-8">
              <CardHeader
                id="trend-title"
                title="Monthly trend"
                meta={
                  <Legend
                    items={[
                      { label: 'Income', color: SERIES.income },
                      { label: 'Expenses', color: SERIES.expenses },
                      { label: 'Surplus', color: SERIES.surplus },
                    ]}
                  />
                }
              />
              <div className="px-3 pb-4 sm:px-4">
                <TrendChart data={trend} />
              </div>
            </Card>
            <Card aria-labelledby="flags-title" className="xl:col-span-4">
              <CardHeader id="flags-title" title="Financial flags" meta={alerts.length ? `${alerts.length} this period` : undefined} />
              <div className="px-5 pb-4 sm:px-6">
                {alerts.length ? (
                  <AlertList alerts={alerts} showProperty={false} />
                ) : (
                  <p className="py-6 text-center text-[13px] text-muted">No automated flags for {scope.periodLabel}.</p>
                )}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
            <Card aria-labelledby="cat-title" className="xl:col-span-8">
              <CardHeader
                id="cat-title"
                title="Expenses by category"
                action={
                  <span className="flex items-center gap-4">
                    <span className="hidden items-center gap-1.5 text-[13px] text-muted sm:flex" aria-hidden>
                      <span className="h-3.5 w-0.5 rounded-full bg-ink" /> Budget
                    </span>
                    <Link to="/budget" className={`text-[13px] ${linkClass}`}>
                      Budget detail
                    </Link>
                  </span>
                }
              />
              <ul className="num flex flex-col px-5 pb-4 text-[13.5px] sm:px-6">
                {EXPENSE_CATEGORIES.map((c) => {
                  const actual = s.expenses[c]
                  const budget = s.expenseBudgets[c]
                  const over = budget > 0 && actual > budget
                  const pct = budget > 0 ? ((actual - budget) / budget) * 100 : null
                  const within = budget > 0 ? Math.min(actual, budget) : actual
                  // Quiet until wrong: small overruns are amber and muted, large ones red
                  const serious = pct !== null && pct > SERIOUS_OVERRUN_PCT
                  return (
                    <li key={c} className="grid grid-cols-[170px_1fr_200px] items-center gap-4 border-t border-line py-2.5 first:border-t-0 max-sm:grid-cols-[1fr_auto] max-sm:gap-y-2">
                      <span className="text-ink">{EXPENSE_LABELS[c]}</span>
                      {/* Bullet graph: actual as a bar, the budget as a short perpendicular line, any overrun in red */}
                      <span aria-hidden className="relative h-2 rounded-full bg-line max-sm:col-span-2 max-sm:row-start-2">
                        <span className="absolute inset-y-0 left-0 rounded-full bg-ink-2/55" style={{ width: `${(within / maxCat) * 100}%` }} />
                        {over && (
                          <span
                            className={cx('absolute inset-y-0 rounded-r-full', serious ? 'bg-down' : 'bg-warn')}
                            style={{ left: `${(budget / maxCat) * 100}%`, width: `${((actual - budget) / maxCat) * 100}%` }}
                          />
                        )}
                        {budget > 0 && <span className="absolute -top-1.5 -bottom-1.5 w-0.5 rounded-full bg-ink" style={{ left: `${(budget / maxCat) * 100}%` }} />}
                      </span>
                      <span className="text-right">
                        <span className="font-medium text-ink">{formatCurrency(actual)}</span>
                        <span className={cx('ml-2 inline-block w-[92px] text-left text-[12.5px]', over && serious ? 'text-down' : 'text-muted')}>
                          {pct === null ? 'no budget' : Math.abs(pct) < 0.5 ? 'on budget' : `${Math.abs(pct).toFixed(0)}% ${pct > 0 ? 'over' : 'under'}`}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Card>
            <Card aria-labelledby="bal-title" className="xl:col-span-4">
              <CardHeader id="bal-title" title="Balances" meta={`${formatMonth(scope.periodEnd, 'short')} month-end`} />
              <dl className="px-5 pb-3 sm:px-6">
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
                <p className="mx-5 mb-5 rounded-lg bg-warn/[.08] px-3 py-2 text-[12.5px] text-warn-ink sm:mx-6">
                  Balances are from {formatMonth(b.asOf[property.id])}, the latest month reported.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
