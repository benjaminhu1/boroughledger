import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData, useScope } from '../state/DataContext'
import { filterRecords, summarizeByProperty } from '../lib/finance'
import { generateAlerts, THRESHOLDS } from '../lib/alerts'
import { formatCurrency, formatPercent } from '../lib/formatters'
import type { FinancialAlert } from '../types/finance'
import { Card, EmptyState, Pill, SegmentedControl, cx, linkClass } from '../components/ui/primitives'
import { PageHeader } from '../components/layout/PageHeader'
import { ChevronRight, Search } from '../components/ui/icons'

/*
 * Layout: "List and detail" from the dashboard-design reference. One row per
 * building, every row the same shape, so buildings compare down the columns.
 * Flags are named on the row (Deficit, Collections) instead of counted, and a
 * building with no flags simply shows none.
 */

const SHORT: Record<string, string> = {
  'Expenses over budget': 'Expenses',
  'Operating deficit': 'Deficit',
  'Income below budget': 'Income',
  'Low collection rate': 'Collections',
  'Repairs over budget': 'Repairs',
  'Reserve below target': 'Reserve',
}

function FlagPills({ flags }: { flags: FinancialAlert[] }) {
  if (flags.length === 0) return <span className="text-[13px] text-muted">None</span>
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <Pill key={f.id} tone={f.severity === 'high' ? 'negative' : 'warning'} title={f.explanation}>
          {SHORT[f.category] ?? f.category}
        </Pill>
      ))}
    </span>
  )
}

/** Diverging bar for surplus vs budget, centred on zero; the amount repeats it in text. */
function VarianceCell({ value, maxAbs }: { value: number | null; maxAbs: number }) {
  if (value === null) return <span className="text-muted">No budget</span>
  const good = value >= 0
  const pct = maxAbs > 0 ? Math.min(1, Math.abs(value) / maxAbs) * 50 : 0
  return (
    <span className="flex items-center justify-end gap-3">
      <span aria-hidden className="relative hidden h-1.5 w-20 rounded-full bg-line xl:block">
        <span className="absolute -top-1 left-1/2 h-3.5 w-px bg-line-strong" />
        <span className={cx('absolute top-0 h-1.5', good ? 'left-1/2 rounded-r-full bg-money' : 'right-1/2 rounded-l-full bg-down')} style={{ width: `${pct}%` }} />
      </span>
      <span className={cx('font-medium', good ? 'text-money' : 'text-down')}>{formatCurrency(value)}</span>
    </span>
  )
}

const GRID = 'lg:grid lg:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1.5fr_0.8fr_minmax(0,1.7fr)_16px] lg:items-center lg:gap-x-5'

export function PropertiesPage() {
  const { records, setPropertyId } = useData()
  const scope = useScope('all') // this page always lists every building
  // The list covers every building, so the header selector reads "All properties" here
  useEffect(() => setPropertyId('all'), [setPropertyId])
  const [query, setQuery] = useState('')
  const [type, setType] = useState<'all' | 'Cooperative' | 'Condominium'>('all')

  const rows = useMemo(() => summarizeByProperty(scope.periodRecords, scope.periodEnd), [scope.periodRecords, scope.periodEnd])
  const alerts = useMemo(
    () => generateAlerts(filterRecords(records, { months: scope.periodMonths }), scope.periodLabel, scope.periodEnd),
    [records, scope.periodMonths, scope.periodLabel, scope.periodEnd],
  )
  const maxAbs = Math.max(0, ...rows.map((r) => Math.abs(r.summary.surplusVariance ?? 0)))

  const q = query.trim().toLowerCase()
  const filtered = rows
    .filter(
      ({ property: p }) =>
        (type === 'all' || p.type === type) &&
        (!q || p.name.toLowerCase().includes(q) || p.borough.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)),
    )
    .sort((a, b) => a.property.name.localeCompare(b.property.name))

  return (
    <>
      <PageHeader title="Properties" meta={`${rows.length} buildings, ${scope.periodLabel}`} />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 sm:px-6">
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Search properties</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, borough or ID"
              className="h-9 w-full rounded-[10px] border border-line-strong bg-card pr-3 pl-9 text-[13px] placeholder:text-muted"
            />
          </label>
          <SegmentedControl
            className="w-full sm:w-auto"
            label="Filter by property type"
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'Cooperative', label: 'Co-ops' },
              { value: 'Condominium', label: 'Condos' },
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No properties match"
            action={
              <button
                className={`text-[13px] ${linkClass}`}
                onClick={() => {
                  setQuery('')
                  setType('all')
                }}
              >
                Clear search and filters
              </button>
            }
          >
            Nothing matches “{query}”{type !== 'all' ? ` among ${type.toLowerCase()}s` : ''}.
          </EmptyState>
        ) : (
          <>
            <div aria-hidden className={cx('hidden h-9 px-6 text-[12.5px] text-muted', GRID)}>
              <span>Building</span>
              <span className="text-right">Income</span>
              <span className="text-right">Surplus</span>
              <span className="text-right">vs budget</span>
              <span className="text-right">Collected</span>
              <span>Flags</span>
              <span />
            </div>
            <ul className="num">
              {filtered.map(({ property: p, summary: s }) => {
                const flags = alerts.filter((a) => a.propertyId === p.id)
                const lowCollection = s.collectionRate !== null && s.collectionRate < THRESHOLDS.collectionRateMin
                return (
                  <li key={p.id} className="border-t border-line">
                    <Link to={`/properties/${p.id}`} className={cx('group block px-5 py-3.5 transition-colors hover:bg-soft/60 sm:px-6 lg:py-0', GRID, 'lg:h-[68px]')}>
                      <span className="block min-w-0">
                        <span className="block truncate text-[14px] font-medium text-ink group-hover:text-accent">{p.name}</span>
                        <span className="block truncate text-[12.5px] text-muted">
                          {p.type === 'Cooperative' ? 'Co-op' : 'Condo'}, {p.borough}, {p.units} units
                        </span>
                      </span>
                      {/* Phones: the numbers fold into labelled pairs under the name */}
                      <span className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] lg:contents">
                        <span className="flex justify-between gap-2 lg:block lg:text-right">
                          <span className="text-muted lg:sr-only">Income</span>
                          <span className="text-ink">{formatCurrency(s.operatingIncome)}</span>
                        </span>
                        <span className="flex justify-between gap-2 lg:block lg:text-right">
                          <span className="text-muted lg:sr-only">Surplus</span>
                          <span className={s.surplus < 0 ? 'text-down' : 'text-ink'}>{formatCurrency(s.surplus)}</span>
                        </span>
                        <span className="flex justify-between gap-2 lg:block lg:text-right">
                          <span className="text-muted lg:sr-only">vs budget</span>
                          <VarianceCell value={s.surplusVariance} maxAbs={maxAbs} />
                        </span>
                        <span className="flex justify-between gap-2 lg:block lg:text-right">
                          <span className="text-muted lg:sr-only">Collected</span>
                          <span className={lowCollection ? 'font-medium text-warn-ink' : 'text-ink'}>
                            {formatPercent(s.collectionRate)}
                            {lowCollection && <span className="sr-only"> (below target)</span>}
                          </span>
                        </span>
                      </span>
                      <span className="mt-2 block lg:mt-0">
                        <FlagPills flags={flags} />
                      </span>
                      <ChevronRight className="hidden text-muted opacity-40 group-hover:opacity-100 lg:block" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Card>
    </>
  )
}
