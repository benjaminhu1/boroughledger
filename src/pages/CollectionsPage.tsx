import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useScope } from '../state/DataContext'
import { summarize, summarizeByProperty, type Summary } from '../lib/finance'
import { formatCurrency, formatMonth, formatPercent, formatPoints } from '../lib/formatters'
import { THRESHOLDS } from '../lib/alerts'
import type { Property } from '../types/finance'
import { Card, CardHeader, EmptyState, StatusTag } from '../components/ui/primitives'
import { PageHeader } from '../components/layout/PageHeader'
import { KpiBand, KpiCard } from '../components/dashboard/Kpis'
import { Delta, directionOf } from '../components/ui/Delta'
import { AgingBar } from '../components/charts/AgingBar'
import { SortableTable, type Column } from '../components/tables/SortableTable'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

type Row = { property: Property; summary: Summary }

/**
 * Splits the receivable balance into what is unpaid from this period's
 * charges versus arrears carried over from earlier months.
 */
function splitReceivables(s: Summary) {
  const total = s.balances.receivables.value
  const currentUnpaid = s.chargesBilled - s.currentCollected
  return { total, currentUnpaid, carriedOver: total === null ? null : Math.max(0, total - currentUnpaid) }
}

export function CollectionsPage() {
  const scope = useScope()
  const navigate = useNavigate()
  const { periodRecords, periodEnd, property, period } = scope
  const s = useMemo(() => summarize(periodRecords, periodEnd), [periodRecords, periodEnd])
  const rows = useMemo(() => summarizeByProperty(periodRecords, periodEnd), [periodRecords, periodEnd])
  const split = splitReceivables(s)
  const aging = s.balances.aging
  const gap = s.collectionRate === null ? null : s.collectionRate - THRESHOLDS.collectionRateMin

  const columns: Column<Row>[] = [
    {
      key: 'name',
      header: 'Property',
      sortValue: (r) => r.property.name,
      render: (r) => (
        <Link to={`/properties/${r.property.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-ink underline-offset-2 hover:text-accent hover:underline">
          {r.property.name}
        </Link>
      ),
    },
    { key: 'billed', header: 'Billed', align: 'right', sortValue: (r) => r.summary.chargesBilled, render: (r) => formatCurrency(r.summary.chargesBilled) },
    { key: 'collected', header: 'Collected', align: 'right', sortValue: (r) => r.summary.currentCollected, render: (r) => formatCurrency(r.summary.currentCollected) },
    {
      key: 'rate',
      header: 'Rate',
      align: 'right',
      sortValue: (r) => r.summary.collectionRate,
      render: (r) => <span className="font-medium text-ink">{formatPercent(r.summary.collectionRate)}</span>,
    },
    {
      key: 'current',
      header: 'Unpaid',
      align: 'right',
      sortValue: (r) => r.summary.chargesBilled - r.summary.currentCollected,
      render: (r) => formatCurrency(r.summary.chargesBilled - r.summary.currentCollected),
    },
    { key: 'ar', header: 'Total receivables', align: 'right', sortValue: (r) => r.summary.balances.receivables.value, render: (r) => formatCurrency(r.summary.balances.receivables.value) },
    {
      key: 'over90',
      header: 'Over 90 days',
      align: 'right',
      sortValue: (r) => r.summary.balances.aging.receivables_over_90.value,
      render: (r) => formatCurrency(r.summary.balances.aging.receivables_over_90.value),
    },
    {
      key: 'delinquent',
      header: 'Delinquent',
      align: 'right',
      sortValue: (r) => r.summary.balances.delinquentAccounts.value,
      render: (r) => r.summary.balances.delinquentAccounts.value ?? '—',
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.summary.collectionRate,
      render: (r) =>
        r.summary.collectionRate === null ? (
          <StatusTag tone="neutral">No billing</StatusTag>
        ) : r.summary.collectionRate < THRESHOLDS.collectionRateMin ? (
          <StatusTag tone="warning">Below target</StatusTag>
        ) : (
          <StatusTag tone="positive">On target</StatusTag>
        ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Collections"
        meta={`${property ? property.name : 'All properties'}, ${scope.periodLabel}. Building totals only, no resident data.`}
      />
      {periodRecords.length === 0 ? (
        <Card>
          <EmptyState title="No records for this selection">Choose another property or month in the filters above.</EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <CoverageNotice gaps={scope.gaps} />
          <KpiBand cols={5}>
            <KpiCard label="Charges billed" value={formatCurrency(s.chargesBilled)} caption="Maintenance, common charges, parking" />
            <KpiCard label="Paid on current charges" value={formatCurrency(s.currentCollected)} caption="Excludes recovered arrears" />
            <KpiCard
              label="Collection rate"
              value={formatPercent(s.collectionRate)}
              delta={
                gap === null ? undefined : (
                  <Delta direction={directionOf(gap)} favorable={gap >= 0} text={formatPoints(Math.abs(gap))} title={`${formatPoints(gap)} against the ${THRESHOLDS.collectionRateMin}% target`} />
                )
              }
              caption={`Target ${THRESHOLDS.collectionRateMin}%`}
            />
            <KpiCard
              label="Outstanding receivables"
              value={formatCurrency(split.total)}
              caption={split.total === null ? 'Aging not reported' : `At ${formatMonth(periodEnd, 'short')} month-end`}
            />
            <KpiCard
              label="Delinquent accounts"
              value={s.balances.delinquentAccounts.value === null ? 'N/A' : String(s.balances.delinquentAccounts.value)}
              caption="31+ days past due"
            />
          </KpiBand>

          <Card aria-labelledby="aging-title">
            <CardHeader
              id="aging-title"
              title="Receivables aging"
              meta={`${formatMonth(periodEnd)} month-end, by days outstanding`}
            />
            <div className="px-5 pt-1 pb-6 sm:px-6">
              <AgingBar
                buckets={[
                  { label: '0–30 days', value: aging.receivables_0_30.value },
                  { label: '31–60 days', value: aging.receivables_31_60.value },
                  { label: '61–90 days', value: aging.receivables_61_90.value },
                  { label: 'Over 90 days', value: aging.receivables_over_90.value },
                ]}
              />
              {period.mode === 'month' && split.total !== null && (
                <p className="num mt-5 border-t border-line pt-4 text-[13px] text-muted">
                  <span className="font-medium text-ink">{formatCurrency(split.currentUnpaid)}</span> is unpaid from {formatMonth(periodEnd)} charges;{' '}
                  <span className="font-medium text-ink">{formatCurrency(split.carriedOver)}</span> is carried over from earlier months.
                </p>
              )}
            </div>
          </Card>

          <Card aria-labelledby="coll-table" className="overflow-hidden">
            <CardHeader
              id="coll-table"
              title="Collections by property"
              meta={<span title="“Unpaid” is from this period's charges; the rest of total receivables is older arrears.">Lowest rate first</span>}
            />
            <SortableTable
              caption="Collections by property"
              columns={columns}
              rows={rows}
              rowKey={(r) => r.property.id}
              initialSort={{ key: 'rate', dir: 'asc' }}
              onRowClick={(r) => navigate(`/properties/${r.property.id}`)}
            />
          </Card>
        </div>
      )}
    </>
  )
}
