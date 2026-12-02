import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useScope } from '../state/DataContext'
import { summarize, summarizeByProperty, type Summary } from '../lib/finance'
import { formatCurrency, formatMonth, formatPercent } from '../lib/formatters'
import { THRESHOLDS } from '../lib/alerts'
import type { Property } from '../types/finance'
import { Card, CardHeader, EmptyState, PageHeader, StatusTag } from '../components/ui/primitives'
import { KpiCard } from '../components/dashboard/Kpis'
import { Delta, directionOf } from '../components/ui/Delta'
import { AgingChart } from '../components/charts/OtherCharts'
import { SortableTable, type Column } from '../components/tables/SortableTable'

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
  const { periodRecords, periodEnd, periodLabel, property, period } = scope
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
        <Link to={`/properties/${r.property.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-ink hover:text-forest hover:underline">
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
      render: (r) => formatPercent(r.summary.collectionRate),
    },
    {
      key: 'current',
      header: 'Unpaid this period',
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
      header: 'Delinquent accts',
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
          <StatusTag tone="negative">Below target</StatusTag>
        ) : (
          <StatusTag tone="positive">On target</StatusTag>
        ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Collections"
        subtitle={`Charges, payments and arrears for ${property ? property.name : 'all properties'}. Building-level totals only; no resident data.`}
      />
      {periodRecords.length === 0 ? (
        <Card>
          <EmptyState title="No records for this selection">Choose another property or month in the filters above.</EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard label="Charges billed" value={formatCurrency(s.chargesBilled)} caption={`${periodLabel}, maintenance/common charges and parking`} />
            <KpiCard label="Payments on current charges" value={formatCurrency(s.currentCollected)} caption="Excludes recovered arrears" />
            <KpiCard
              label="Collection rate"
              value={formatPercent(s.collectionRate)}
              delta={
                gap === null ? undefined : (
                  <Delta direction={directionOf(gap)} favorable={gap >= 0} text={`${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)} pts vs ${THRESHOLDS.collectionRateMin}% target`} />
                )
              }
            />
            <KpiCard
              label="Outstanding receivables"
              value={formatCurrency(split.total)}
              caption={
                split.total === null
                  ? 'Aging not reported in this dataset'
                  : period.mode === 'month'
                    ? `${formatCurrency(split.currentUnpaid)} this month, ${formatCurrency(split.carriedOver)} carried over`
                    : `As of ${formatMonth(periodEnd)}`
              }
            />
            <KpiCard
              label="Delinquent accounts"
              value={s.balances.delinquentAccounts.value === null ? 'N/A' : String(s.balances.delinquentAccounts.value)}
              caption="Accounts 31+ days past due"
              className="sm:col-span-2 xl:col-span-1"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card aria-labelledby="aging-title">
              <CardHeader id="aging-title" title="Receivables aging" description={`Balance at ${formatMonth(periodEnd)} month-end`} />
              <div className="px-4 pb-2">
                <AgingChart
                  data={[
                    { label: '0–30 days', value: aging.receivables_0_30.value },
                    { label: '31–60', value: aging.receivables_31_60.value },
                    { label: '61–90', value: aging.receivables_61_90.value },
                    { label: 'Over 90', value: aging.receivables_over_90.value },
                  ]}
                />
              </div>
              <dl className="num grid grid-cols-2 gap-3 border-t border-line-soft px-5 py-3 text-[12.5px]">
                <div>
                  <dt className="text-muted">Over 60 days</dt>
                  <dd className="font-semibold text-ink">
                    {aging.receivables_61_90.value !== null && aging.receivables_over_90.value !== null
                      ? formatCurrency(aging.receivables_61_90.value + aging.receivables_over_90.value)
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Share over 90 days</dt>
                  <dd className="font-semibold text-ink">
                    {split.total && aging.receivables_over_90.value !== null ? formatPercent((aging.receivables_over_90.value / split.total) * 100) : 'N/A'}
                  </dd>
                </div>
              </dl>
            </Card>
            <Card aria-labelledby="coll-table" className="overflow-hidden xl:col-span-2">
              <CardHeader
                id="coll-table"
                title="Collections by property"
                description="“Unpaid this period” is from current charges; the rest of total receivables is carried over from earlier months."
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
        </div>
      )}
    </>
  )
}
