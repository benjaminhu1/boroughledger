import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { FinancialAlert } from '../../types/finance'
import { formatCurrency, formatPercent } from '../../lib/formatters'
import { Card, CardHeader, StatusTag, cx } from '../ui/primitives'

const fmt = (a: FinancialAlert, v: number) => (a.unit === 'percent' ? formatPercent(v) : formatCurrency(v))

export function AlertList({ alerts, showProperty = true }: { alerts: FinancialAlert[]; showProperty?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {alerts.map((a) => (
        <li key={a.id}>
          <Link
            to={a.href}
            className={cx(
              'group block rounded-md border-l-[3px] px-3.5 py-2.5 transition-colors',
              a.severity === 'high' ? 'border-negative bg-negative-soft/60 hover:bg-negative-soft' : 'border-warning bg-warning-soft/70 hover:bg-warning-soft',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-ink">{a.category}</p>
                {showProperty && <p className="text-[12.5px] text-ink">{a.propertyName}</p>}
              </div>
              <StatusTag tone={a.severity === 'high' ? 'negative' : 'warning'}>{a.severity === 'high' ? 'High' : 'Medium'}</StatusTag>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">{a.explanation}</p>
            <p className="num mt-1 flex items-center justify-between text-[12px] text-muted">
              <span>
                Actual <span className="font-medium text-ink">{fmt(a, a.actual)}</span> · {a.targetLabel}{' '}
                <span className="font-medium text-ink">{fmt(a, a.target)}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 opacity-50 group-hover:opacity-100" />
            </p>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** "Needs attention": automated, rule-based flags for the current filters. */
export function AlertsPanel({ alerts, limit = 5 }: { alerts: FinancialAlert[]; limit?: number }) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? alerts : alerts.slice(0, limit)
  const high = alerts.filter((a) => a.severity === 'high').length
  return (
    <Card aria-labelledby="attention-title" className="flex flex-col">
      <CardHeader
        id="attention-title"
        title="Needs attention"
        description={
          alerts.length
            ? `${alerts.length} automated financial flag${alerts.length === 1 ? '' : 's'}, ${high} high severity`
            : 'Automated financial flags'
        }
      />
      <div className="px-5 pb-4">
        {alerts.length === 0 ? (
          <p className="rounded-md bg-positive-soft px-3.5 py-3 text-[13px] text-positive">
            No flags for this period. Every rule passed: expenses, income, surplus, collections, repairs and reserves are within thresholds.
          </p>
        ) : (
          <>
            <AlertList alerts={shown} />
            {alerts.length > limit && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="mt-3 text-[12.5px] font-medium text-forest hover:underline"
                aria-expanded={expanded}
              >
                {expanded ? 'Show fewer flags' : `Show all ${alerts.length} flags`}
              </button>
            )}
          </>
        )}
        <p className="mt-3 text-[11.5px] text-muted">
          Flags come from fixed thresholds (e.g. expenses more than 10% over budget), not predictions.
        </p>
      </div>
    </Card>
  )
}
