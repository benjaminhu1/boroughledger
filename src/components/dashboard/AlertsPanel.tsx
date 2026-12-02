import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { FinancialAlert } from '../../types/finance'
import { formatCurrency, formatPercent } from '../../lib/formatters'
import { Card, CardHeader, cx } from '../ui/primitives'

const fmt = (a: FinancialAlert, v: number | null) => (v === null ? 'none' : a.unit === 'percent' ? formatPercent(v) : formatCurrency(v))

/** Severity marker: a colored bar plus the word, never color alone. */
function Severity({ level }: { level: FinancialAlert['severity'] }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-[11.5px] font-medium', level === 'high' ? 'text-negative' : 'text-warning-ink')}>
      <span aria-hidden className={cx('h-3 w-[3px] rounded-full', level === 'high' ? 'bg-negative' : 'bg-warning')} />
      {level === 'high' ? 'High' : 'Medium'}
    </span>
  )
}

/** Triage list of flags: what, where, why, and the numbers behind it. */
export function AlertList({ alerts, showProperty = true }: { alerts: FinancialAlert[]; showProperty?: boolean }) {
  return (
    <ul className="divide-y divide-line-soft">
      {alerts.map((a) => (
        <li key={a.id}>
          <Link to={a.href} className="group -mx-2 flex items-start gap-3 rounded-md px-2 py-3 transition-colors hover:bg-mist/70">
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-[13px] font-semibold text-ink">
                  {a.category}
                  {showProperty && <span className="font-normal text-muted"> at {a.propertyName}</span>}
                </p>
                <Severity level={a.severity} />
              </div>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{a.explanation}</p>
              <p className="num mt-1 text-[12px] text-muted">
                Actual <span className="font-medium text-ink">{fmt(a, a.actual)}</span>
                <span className="mx-1.5 text-[#C9D0CC]">/</span>
                {a.targetLabel} <span className="font-medium text-ink">{fmt(a, a.target)}</span>
              </p>
            </div>
            <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted opacity-40 group-hover:opacity-100" />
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
        description={alerts.length ? `${alerts.length} automated flags, ${high} high severity` : 'Automated financial flags'}
      />
      <div className="px-5 pb-4">
        {alerts.length === 0 ? (
          <p className="border-t border-line-soft pt-3 text-[13px] text-muted">
            No flags this period. Expenses, income, surplus, collections, repairs and reserves are all within thresholds.
          </p>
        ) : (
          <>
            <div className="border-t border-line-soft">
              <AlertList alerts={shown} />
            </div>
            {alerts.length > limit && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="mt-1 text-[12.5px] font-medium text-forest hover:underline"
                aria-expanded={expanded}
              >
                {expanded ? 'Show fewer' : `Show all ${alerts.length} flags`}
              </button>
            )}
          </>
        )}
        <p className="mt-3 text-[11.5px] text-muted">Rule-based thresholds, such as expenses more than 10% over budget. Not predictions.</p>
      </div>
    </Card>
  )
}
