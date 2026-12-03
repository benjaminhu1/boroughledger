import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { FinancialAlert } from '../../types/finance'
import { formatCurrency, formatPercent } from '../../lib/formatters'
import { Card, CardHeader, Pill } from '../ui/primitives'
import { ChevronRight } from '../ui/icons'

const fmt = (a: FinancialAlert, v: number | null) => (v === null ? 'none' : a.unit === 'percent' ? formatPercent(v) : formatCurrency(v))

/**
 * Triage list of flags. Each row is the flag on the data (rule, building, the
 * number against its limit) and is itself the action: it opens the view that
 * explains it. The full explanation is the row's tooltip.
 */
export function AlertList({ alerts, showProperty = true }: { alerts: FinancialAlert[]; showProperty?: boolean }) {
  return (
    <ul>
      {alerts.map((a) => (
        <li key={a.id} className="border-t border-line first:border-t-0">
          <Link
            to={a.href}
            title={a.explanation}
            className="group -mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-soft/70"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] text-ink">
                {a.category}
                {showProperty && <span className="text-muted"> at {a.propertyName}</span>}
              </p>
              <p className="num mt-0.5 truncate text-[12.5px] text-muted">
                <span className="font-medium text-ink-2">{fmt(a, a.actual)}</span> vs {a.targetLabel.toLowerCase()} {fmt(a, a.target)}
              </p>
              <span className="sr-only">{a.explanation}</span>
            </div>
            <Pill tone={a.severity === 'high' ? 'negative' : 'warning'}>{a.severity === 'high' ? 'High' : 'Medium'}</Pill>
            <ChevronRight className="shrink-0 text-muted opacity-40 group-hover:opacity-100" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** "Needs attention": automated, rule-based flags for the current filters. */
export function AlertsPanel({ alerts, limit = 6 }: { alerts: FinancialAlert[]; limit?: number }) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? alerts : alerts.slice(0, limit)
  const high = alerts.filter((a) => a.severity === 'high').length
  return (
    <Card aria-labelledby="attention-title" className="flex flex-col">
      <CardHeader
        id="attention-title"
        title="Needs attention"
        meta={
          alerts.length ? (
            <span title="Rule-based thresholds, such as expenses more than 10% over budget. Not predictions.">
              {alerts.length} flags, {high} high
            </span>
          ) : undefined
        }
      />
      <div className="px-5 pb-4 sm:px-6">
        {alerts.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">
            No flags. Expenses, income, surplus, collections, repairs and reserves are within thresholds.
          </p>
        ) : (
          <>
            <AlertList alerts={shown} />
            {alerts.length > limit && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="mt-2 h-8 rounded-[9px] border border-line-strong px-3 text-[12.5px] font-medium text-ink hover:bg-soft"
                aria-expanded={expanded}
              >
                {expanded ? 'Show fewer' : `Show all ${alerts.length} flags`}
              </button>
            )}
          </>
        )}
      </div>
    </Card>
  )
}
