import { formatCurrency, formatPercent } from '../../lib/formatters'

// Green-to-rust: older balances read as more serious
const COLORS = ['#A9C2B4', '#C79A55', '#B9715F', '#8E3F33']

/**
 * Receivables aging as one proportional bar with a legend of amounts and
 * shares. Plain HTML: the legend doubles as the accessible data list.
 */
export function AgingBar({ buckets }: { buckets: { label: string; value: number | null }[] }) {
  if (buckets.some((b) => b.value === null)) {
    return <p className="text-[13px] text-muted">Aging buckets are not reported in this dataset.</p>
  }
  const values = buckets.map((b) => b.value as number)
  const total = values.reduce((a, b) => a + b, 0)
  if (total === 0) return <p className="text-[13px] text-muted">No outstanding receivables.</p>

  return (
    <div>
      <div aria-hidden className="flex h-3 w-full gap-0.5 overflow-hidden rounded-sm">
        {values.map((v, i) => (
          <span key={i} style={{ width: `${(v / total) * 100}%`, background: COLORS[i] }} className="h-full first:rounded-l-sm last:rounded-r-sm" />
        ))}
      </div>
      <dl className="num mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {buckets.map((b, i) => (
          <div key={b.label}>
            <dt className="flex items-center gap-1.5 text-[12px] text-muted">
              <span aria-hidden className="size-2 rounded-sm" style={{ background: COLORS[i] }} />
              {b.label}
            </dt>
            <dd className="mt-0.5 text-[16px] font-semibold text-ink">{formatCurrency(b.value)}</dd>
            <dd className="text-[12px] text-muted">{formatPercent(((b.value as number) / total) * 100)} of total</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
