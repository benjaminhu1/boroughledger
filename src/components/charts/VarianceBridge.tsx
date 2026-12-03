import { formatCurrency } from '../../lib/formatters'

/**
 * What moved the surplus: income variance and each expense category's
 * variance as movement bars (diagonal hatch marks a change, not a level).
 * Favourable rows first, then unfavourable; the colour is the sign and the
 * amount says it again in accounting format, so colour is never alone.
 */
export function VarianceBridge({ items, netLabel = 'Surplus vs budget' }: { items: { label: string; amount: number }[]; netLabel?: string }) {
  const rows = items.filter((i) => Math.round(i.amount) !== 0)
  const gains = rows.filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount)
  const losses = rows.filter((r) => r.amount < 0).sort((a, b) => a.amount - b.amount)
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.amount)))
  const net = items.reduce((a, i) => a + i.amount, 0)
  if (rows.length === 0) return <p className="py-6 text-center text-[13px] text-muted">Every line came in on budget.</p>

  return (
    <>
    <ul className="num flex flex-col gap-3.5">
      {[...gains, ...losses].map((r) => {
        const good = r.amount > 0
        return (
          <li key={r.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="truncate text-ink">{r.label}</span>
              <span className={good ? 'font-medium text-money' : 'font-medium text-down'}>
                {formatCurrency(r.amount)}
                <span className="sr-only">{good ? ' favorable' : ' unfavorable'}</span>
              </span>
            </div>
            <div className="h-3.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <div
                className="hatch h-full rounded-full"
                style={{ width: `${Math.max(2, (Math.abs(r.amount) / max) * 100)}%`, ['--c' as string]: good ? 'var(--color-money)' : 'var(--color-down)' }}
              />
            </div>
          </li>
        )
      })}
    </ul>
    {/* The movements add up to the surplus variance */}
    <p className="num mt-5 flex items-baseline justify-between border-t border-line pt-3.5 text-[13.5px]">
      <span className="font-medium text-ink">{netLabel}</span>
      <span className={Math.round(net) === 0 ? 'font-medium text-ink' : net > 0 ? 'font-medium text-money' : 'font-medium text-down'}>{formatCurrency(net)}</span>
    </p>
    </>
  )
}
