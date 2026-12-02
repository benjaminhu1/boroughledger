import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useData, useScope } from '../state/DataContext'
import { filterRecords, summarizeByProperty } from '../lib/finance'
import { generateAlerts } from '../lib/alerts'
import { formatCurrency, formatPercent, formatSignedCurrency } from '../lib/formatters'
import { Card, EmptyState, PageHeader, StatusTag, cx } from '../components/ui/primitives'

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

  const q = query.trim().toLowerCase()
  const filtered = rows.filter(
    ({ property: p }) =>
      (type === 'all' || p.type === type) &&
      (!q || p.name.toLowerCase().includes(q) || p.borough.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)),
  )

  return (
    <>
      <PageHeader title="Properties" subtitle={`${rows.length} buildings under management. Figures for ${scope.periodLabel}.`} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search properties</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, borough or ID"
            className="h-9 w-full rounded-md border border-line bg-card pr-3 pl-9 text-[13px] placeholder:text-muted"
          />
        </label>
        <div role="group" aria-label="Filter by property type" className="flex gap-1">
          {(['all', 'Cooperative', 'Condominium'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cx(
                'h-9 rounded-md border px-3 text-[12.5px] font-medium transition-colors',
                type === t ? 'border-forest bg-forest text-white' : 'border-line bg-card text-muted hover:text-ink',
              )}
            >
              {t === 'all' ? 'All types' : t === 'Cooperative' ? 'Co-ops' : 'Condos'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No properties match"
            action={
              <button
                className="text-[13px] font-medium text-forest hover:underline"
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
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ property: p, summary: s }) => {
            const flags = alerts.filter((a) => a.propertyId === p.id)
            const high = flags.some((a) => a.severity === 'high')
            return (
              <li key={p.id}>
                <Link
                  to={`/properties/${p.id}`}
                  className="block h-full rounded-lg border border-line bg-card p-5 transition-colors hover:border-[#BFCBC4] hover:bg-[#FBFCFB]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-[16px] font-semibold text-ink">{p.name}</h2>
                      <p className="text-[12.5px] text-muted">
                        {p.borough} · {p.type} · {p.units} units
                      </p>
                    </div>
                    {flags.length > 0 ? (
                      <StatusTag tone={high ? 'negative' : 'warning'}>
                        {flags.length} flag{flags.length > 1 ? 's' : ''}
                      </StatusTag>
                    ) : (
                      <StatusTag tone="positive">On track</StatusTag>
                    )}
                  </div>
                  <dl className="num mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px]">
                    <div>
                      <dt className="text-muted">Operating income</dt>
                      <dd className="text-[15px] font-semibold text-ink">{formatCurrency(s.operatingIncome)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Operating surplus</dt>
                      <dd className={cx('text-[15px] font-semibold', s.surplus < 0 ? 'text-negative' : 'text-ink')}>
                        {formatCurrency(s.surplus)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Surplus vs budget</dt>
                      <dd className={cx('font-medium', s.surplusVariance < 0 ? 'text-negative' : 'text-positive')}>
                        {formatSignedCurrency(s.surplusVariance)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Collection rate</dt>
                      <dd className="font-medium text-ink">{formatPercent(s.collectionRate)}</dd>
                    </div>
                  </dl>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-4 text-[12px] text-muted">All buildings and financial figures in the demo dataset are fictional.</p>
    </>
  )
}
