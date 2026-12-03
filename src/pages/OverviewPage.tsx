import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useData, useScope } from '../state/DataContext'
import { monthlySeries, summarize, summarizeByProperty, trailingMonths } from '../lib/finance'
import { generateAlerts } from '../lib/alerts'
import { buildManagementSummary } from '../lib/summary'
import { formatMonth } from '../lib/formatters'
import { Card, CardHeader, EmptyState, linkClass } from '../components/ui/primitives'
import { PageHeader } from '../components/layout/PageHeader'
import { SummaryPanel } from '../components/dashboard/Kpis'
import { IncomeExpenseChart } from '../components/charts/IncomeExpenseChart'
import { ExpenseBreakdown } from '../components/charts/ExpenseBreakdown'
import { Legend, SERIES } from '../components/charts/chartKit'
import { PropertyPerformanceTable } from '../components/dashboard/PropertyPerformanceTable'
import { AlertsPanel } from '../components/dashboard/AlertsPanel'
import { ManagementSummary } from '../components/dashboard/ManagementSummary'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

/*
 * Layout: "Classic strip" from the dashboard-design reference, arranged for
 * monitoring. Target tiles and balances first; then the trend beside the
 * flags, so the problems are above the fold at 1440 x 900; then the building
 * table beside the expense ranking; the written summary last.
 */
export function OverviewPage() {
  const scope = useScope()
  const { setPropertyId } = useData()
  const { periodRecords, propertyRecords, periodEnd, periodLabel, scopeLabel } = scope

  const summary = useMemo(() => summarize(periodRecords, periodEnd), [periodRecords, periodEnd])
  const byProperty = useMemo(() => summarizeByProperty(periodRecords, periodEnd), [periodRecords, periodEnd])
  const alerts = useMemo(() => generateAlerts(periodRecords, periodLabel, periodEnd), [periodRecords, periodLabel, periodEnd])
  const trend = useMemo(() => monthlySeries(propertyRecords, trailingMonths(periodEnd, 6)), [propertyRecords, periodEnd])
  const summaryLines = useMemo(
    () => buildManagementSummary(periodRecords, scopeLabel, periodLabel, alerts, periodEnd),
    [periodRecords, scopeLabel, periodLabel, alerts, periodEnd],
  )

  return (
    <>
      <PageHeader title="Portfolio overview" meta={`${scope.property ? scope.property.name : 'All properties'}, ${periodLabel}`} />

      {periodRecords.length === 0 ? (
        <Card>
          <EmptyState
            title="No records for this selection"
            action={
              <button className={`text-[13px] ${linkClass}`} onClick={() => setPropertyId('all')}>
                Show all properties
              </button>
            }
          >
            The active dataset has no rows for {scopeLabel.toLowerCase()} in {periodLabel}. Pick another month or property.
          </EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <CoverageNotice gaps={scope.gaps} />
          <SummaryPanel
            s={summary}
            periodEnd={periodEnd}
            capexNote={scope.period.mode === 'ytd' ? 'Year to date, from reserves' : `${formatMonth(periodEnd, 'short')}, from reserves`}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card aria-labelledby="ie-title" className="flex flex-col xl:col-span-7">
              <CardHeader
                id="ie-title"
                title="Income and expenses"
                meta={
                  <Legend
                    items={[
                      { label: 'Income', color: SERIES.income },
                      { label: 'Expenses', color: SERIES.expenses },
                    ]}
                  />
                }
              />
              <div className="flex-1 px-3 pb-4 sm:px-4">
                <IncomeExpenseChart data={trend} height={280} fill />
              </div>
            </Card>
            <div className="xl:col-span-5">
              <AlertsPanel alerts={alerts} />
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
            <Card aria-labelledby="pp-title" className="overflow-hidden xl:col-span-7">
              <CardHeader
                id="pp-title"
                title="Property performance"
                action={
                  <Link to="/properties" className={`text-[13px] ${linkClass}`}>
                    All properties
                  </Link>
                }
              />
              <PropertyPerformanceTable rows={byProperty} compact />
            </Card>
            <Card aria-labelledby="eb-title" className="xl:col-span-5">
              <CardHeader id="eb-title" title="Where the money went" meta="Operating expenses" />
              <div className="px-5 pb-5 sm:px-6">
                <ExpenseBreakdown expenses={summary.expenses} budgets={summary.expenseBudgets} />
              </div>
            </Card>
          </div>

          <ManagementSummary
            lines={summaryLines}
            title={`BoroughLedger management summary: ${scopeLabel}, ${periodLabel}`}
            fileLabel={`${scope.property?.name ?? 'portfolio'} ${periodLabel}`}
          />
        </div>
      )}
    </>
  )
}
