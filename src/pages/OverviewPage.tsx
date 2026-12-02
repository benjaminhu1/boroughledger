import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useData, useScope } from '../state/DataContext'
import { monthlySeries, summarize, summarizeByProperty, trailingMonths } from '../lib/finance'
import { generateAlerts } from '../lib/alerts'
import { buildManagementSummary } from '../lib/summary'
import { formatMonth } from '../lib/formatters'
import { Card, CardHeader, EmptyState, PageHeader } from '../components/ui/primitives'
import { SummaryPanel } from '../components/dashboard/Kpis'
import { IncomeExpenseChart } from '../components/charts/IncomeExpenseChart'
import { ExpenseDonut } from '../components/charts/ExpenseDonut'
import { PropertyPerformanceTable } from '../components/dashboard/PropertyPerformanceTable'
import { AlertsPanel } from '../components/dashboard/AlertsPanel'
import { ManagementSummary } from '../components/dashboard/ManagementSummary'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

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
      <PageHeader
        title="Portfolio overview"
        subtitle={
          scope.property
            ? `${scope.property.name}, ${periodLabel}. Showing one building; choose All properties to compare the portfolio.`
            : `Monitor financial performance across your residential properties. ${periodLabel}.`
        }
      />

      {periodRecords.length === 0 ? (
        <Card>
          <EmptyState
            title="No records for this selection"
            action={
              <button className="text-[13px] font-medium text-forest hover:underline" onClick={() => setPropertyId('all')}>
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

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card aria-labelledby="ie-title" className="xl:col-span-2">
              <CardHeader
                id="ie-title"
                title="Income and expenses"
                description={`Six months ending ${formatMonth(periodEnd)}, ${scope.property ? scope.property.name : 'all properties'}`}
              />
              <div className="px-4 pb-4">
                <IncomeExpenseChart data={trend} height={330} />
              </div>
            </Card>
            <Card aria-labelledby="eb-title">
              <CardHeader id="eb-title" title="Expense breakdown" description={periodLabel} />
              <div className="px-5 pb-5">
                <ExpenseDonut expenses={summary.expenses} />
              </div>
            </Card>
          </div>

          {/* On small screens the flags come before the table and summary */}
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
            <div className="xl:col-start-3 xl:row-start-1">
              <AlertsPanel alerts={alerts} />
            </div>
            <div className="flex min-w-0 flex-col gap-4 xl:col-span-2 xl:col-start-1 xl:row-start-1">
              <Card aria-labelledby="pp-title" className="overflow-hidden">
                <CardHeader
                  id="pp-title"
                  title="Property performance"
                  description="Sorted by surplus vs budget, worst first. Select a building for details."
                  action={
                    <Link to="/properties" className="text-[12.5px] font-medium text-forest hover:underline">
                      All properties
                    </Link>
                  }
                />
                <PropertyPerformanceTable rows={byProperty} compact />
              </Card>
              <ManagementSummary
                lines={summaryLines}
                title={`BoroughLedger management summary: ${scopeLabel}, ${periodLabel}`}
                fileLabel={`${scope.property?.name ?? 'portfolio'} ${periodLabel}`}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
