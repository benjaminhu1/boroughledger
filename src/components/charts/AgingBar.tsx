import { formatCurrency, formatPercent } from '../../lib/formatters'

// One hue's intensities, ending in the warning and danger hues: older balances read as more serious
const COLORS = ['color-mix(in srgb, var(--color-ink-2) 30%, transparent)', 'color-mix(in srgb, var(--color-ink-2) 60%, transparent)', 'var(--color-warn)', 'var(--color-down)']

/**
 * Receivables aging as a segmented share bar: one rounded pill per bucket,
 * widths proportional to the balance, with the amounts in a legend under it.
 * Plain HTML: the legend doubles as the accessible data list.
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
      <div aria-hidden className="flex h-2.5 w-full gap-1">
        {values.map((v, i) =>
          v > 0 ? (
            <span
              key={i}
              title={`${buckets[i].label}: ${formatCurrency(v)}`}
              style={{ flexGrow: v, flexBasis: 0, background: COLORS[i], minWidth: 6 }}
              className="h-full rounded-full"
            />
          ) : null,
        )}
      </div>
      <dl className="num mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {buckets.map((b, i) => (
          <div key={b.label}>
            <dt className="flex items-center gap-1.5 text-[13px] text-ink-2">
              <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: COLORS[i] }} />
              {b.label}
            </dt>
            <dd className="mt-1 text-[18px] font-medium tracking-[-0.02em] text-ink">{formatCurrency(b.value)}</dd>
            <dd className="text-[12.5px] text-muted">{formatPercent(((b.value as number) / total) * 100)} of total</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
