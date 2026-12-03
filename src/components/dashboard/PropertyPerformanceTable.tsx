import { Link, useNavigate } from 'react-router-dom'
import { SortableTable, type Column } from '../tables/SortableTable'
import type { Property } from '../../types/finance'
import type { Summary } from '../../lib/finance'
import { formatCurrency, formatPercent } from '../../lib/formatters'
import { THRESHOLDS } from '../../lib/alerts'
import { cx } from '../ui/primitives'

type Row = { property: Property; summary: Summary }

/**
 * Diverging bar for surplus vs budget. The bar shows size and side; the
 * signed amount next to it says the same thing in text.
 */
function VarianceBar({ value, maxAbs }: { value: number; maxAbs: number }) {
  const pct = maxAbs > 0 ? Math.min(1, Math.abs(value) / maxAbs) * 50 : 0
  const good = value >= 0
  return (
    <span className="inline-flex items-center justify-end gap-2.5">
      <span aria-hidden className="relative hidden h-1.5 w-16 rounded-full bg-line md:block">
        <span className="absolute -top-1 left-1/2 h-3.5 w-px bg-line-strong" />
        <span
          className={cx('absolute top-0 h-1.5', good ? 'left-1/2 rounded-r-full bg-money' : 'right-1/2 rounded-l-full bg-down')}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className={cx('w-[72px] font-medium', good ? 'text-money' : 'text-down')}>{formatCurrency(value)}</span>
    </span>
  )
}

export function PropertyPerformanceTable({ rows, compact = false }: { rows: Row[]; compact?: boolean }) {
  const navigate = useNavigate()
  const maxAbs = Math.max(0, ...rows.map((r) => Math.abs(r.summary.surplusVariance ?? 0)))

  const columns: Column<Row>[] = [
    {
      key: 'name',
      header: 'Property',
      sortValue: (r) => r.property.name,
      render: (r) => (
        <Link
          to={`/properties/${r.property.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-medium text-ink underline-offset-2 hover:text-accent hover:underline"
        >
          {r.property.name}
        </Link>
      ),
    },
    { key: 'units', header: 'Units', align: 'right', sortValue: (r) => r.property.units, render: (r) => r.property.units },
    { key: 'income', header: 'Income', align: 'right', sortValue: (r) => r.summary.operatingIncome, render: (r) => formatCurrency(r.summary.operatingIncome) },
    { key: 'expenses', header: 'Expenses', align: 'right', sortValue: (r) => r.summary.operatingExpenses, render: (r) => formatCurrency(r.summary.operatingExpenses) },
    {
      key: 'surplus',
      header: 'Surplus',
      align: 'right',
      sortValue: (r) => r.summary.surplus,
      render: (r) => (
        <span className={r.summary.surplus < 0 ? 'text-down' : undefined}>
          {formatCurrency(r.summary.surplus)}
        </span>
      ),
    },
    {
      key: 'variance',
      header: 'vs budget',
      align: 'right',
      sortValue: (r) => r.summary.surplusVariance,
      render: (r) =>
        r.summary.surplusVariance === null ? <span className="text-muted">No budget</span> : <VarianceBar value={r.summary.surplusVariance} maxAbs={maxAbs} />,
    },
    {
      key: 'collection',
      header: 'Collection',
      align: 'right',
      sortValue: (r) => r.summary.collectionRate,
      render: (r) => {
        const low = r.summary.collectionRate !== null && r.summary.collectionRate < THRESHOLDS.collectionRateMin
        return (
          <span className={low ? 'font-medium text-warn-ink' : undefined}>
            {formatPercent(r.summary.collectionRate)}
            {low && <span aria-hidden> ▼</span>}
            {low && <span className="sr-only"> (below target)</span>}
          </span>
        )
      },
    },
  ]

  return (
    <SortableTable
      caption="Property performance for the selected period. Select a property to see its details."
      columns={compact ? columns.filter((c) => c.key !== 'units') : columns}
      rows={rows}
      rowKey={(r) => r.property.id}
      initialSort={{ key: 'variance', dir: 'asc' }}
      onRowClick={(r) => navigate(`/properties/${r.property.id}`)}
    />
  )
}
