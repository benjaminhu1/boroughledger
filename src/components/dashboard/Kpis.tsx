import type { ReactNode } from 'react'
import { Card, cx } from '../ui/primitives'
import { Delta, directionOf } from '../ui/Delta'
import type { Summary, BalanceMetric } from '../../lib/finance'
import { formatCurrency, formatMonth, formatPercent, formatSignedCurrency } from '../../lib/formatters'
import { THRESHOLDS } from '../../lib/alerts'

export function KpiCard({ label, value, delta, caption, className }: {
  label: string
  value: string
  delta?: ReactNode
  caption?: string
  className?: string
}) {
  return (
    <Card as="div" className={cx('flex flex-col gap-1.5 px-5 py-4', className)}>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="num text-[28px] leading-none font-semibold tracking-[-0.02em] text-ink">{value}</p>
      <div className="mt-1 flex min-h-[18px] flex-col gap-0.5">
        {delta}
        {caption && <p className="text-[11.5px] text-muted">{caption}</p>}
      </div>
    </Card>
  )
}

/** The four headline KPIs, shared by the overview and property detail pages. */
export function KpiRow({ s }: { s: Summary }) {
  const expOverPct = s.budgetedExpenses ? ((s.operatingExpenses - s.budgetedExpenses) / s.budgetedExpenses) * 100 : null
  const crGap = s.collectionRate === null ? null : s.collectionRate - THRESHOLDS.collectionRateMin
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Operating income"
        value={formatCurrency(s.operatingIncome)}
        delta={
          <Delta
            direction={directionOf(s.incomeVariancePct)}
            favorable={s.incomeVariance >= 0}
            text={
              s.incomeVariancePct === null
                ? 'No budget'
                : Math.abs(s.incomeVariancePct) < 0.05
                  ? 'On budget'
                  : `${formatPercent(Math.abs(s.incomeVariancePct))} ${s.incomeVariance >= 0 ? 'above' : 'below'} budget`
            }
          />
        }
        caption="Charges, parking, laundry and other income"
      />
      <KpiCard
        label="Operating expenses"
        value={formatCurrency(s.operatingExpenses)}
        delta={
          <Delta
            direction={directionOf(expOverPct)}
            favorable={s.expenseVariance >= 0}
            text={
              expOverPct === null
                ? 'No budget'
                : Math.abs(expOverPct) < 0.05
                  ? 'On budget'
                  : `${formatPercent(Math.abs(expOverPct))} ${expOverPct > 0 ? 'over' : 'under'} budget`
            }
          />
        }
        caption="Excludes capital expenditures"
      />
      <KpiCard
        label="Operating surplus"
        value={formatCurrency(s.surplus)}
        delta={
          <Delta
            direction={directionOf(s.surplusVariance, 0.5)}
            favorable={s.surplusVariance >= 0}
            text={`${formatSignedCurrency(s.surplusVariance)} vs budget`}
          />
        }
        caption={s.margin === null ? 'Margin unavailable' : `${formatPercent(s.margin)} of operating income`}
      />
      <KpiCard
        label="Collection rate"
        value={formatPercent(s.collectionRate)}
        delta={
          crGap === null ? undefined : (
            <Delta
              direction={directionOf(crGap)}
              favorable={crGap >= 0}
              text={`${crGap >= 0 ? '+' : '−'}${Math.abs(crGap).toFixed(1)} pts vs ${THRESHOLDS.collectionRateMin}% target`}
            />
          )
        }
        caption="Current charges collected ÷ billed"
      />
    </div>
  )
}

function balanceNote(m: BalanceMetric, asOf: string) {
  if (m.value === null) return 'Not reported in this dataset'
  if (m.missingFor.length) return `Missing for ${m.missingFor.join(', ')}`
  return `As of ${asOf}`
}

/** Secondary strip of point-in-time balances and capex. */
export function BalanceStrip({ s, periodEnd, capexLabel }: { s: Summary; periodEnd: string; capexLabel: string }) {
  const asOf = formatMonth(periodEnd, 'short') + ' month-end'
  const reserveTarget = s.balances.reserveTarget.value
  const reserve = s.balances.reserveFund.value
  const items = [
    {
      label: 'Outstanding receivables',
      value: formatCurrency(s.balances.receivables.value),
      note: balanceNote(s.balances.receivables, asOf),
    },
    {
      label: 'Operating accounts',
      value: formatCurrency(s.balances.operatingAccount.value),
      note: balanceNote(s.balances.operatingAccount, asOf),
    },
    {
      label: 'Reserve funds',
      value: formatCurrency(reserve),
      note:
        reserve !== null && reserveTarget !== null
          ? `${formatPercent((reserve / reserveTarget) * 100, 0)} of minimum target`
          : balanceNote(s.balances.reserveFund, asOf),
    },
    {
      label: 'Capital expenditures',
      value: formatCurrency(s.capitalExpenditures),
      note: s.capitalExpenditures === null ? 'Not reported in this dataset' : capexLabel,
    },
  ]
  return (
    <Card as="div" className="grid grid-cols-2 divide-line-soft lg:grid-cols-4 lg:divide-x">
      {items.map((i, idx) => (
        <div key={i.label} className={cx('px-5 py-3.5', idx < 2 && 'border-b border-line-soft lg:border-b-0', idx % 2 === 0 && 'border-r border-line-soft lg:border-r-0')}>
          <p className="text-[12px] text-muted">{i.label}</p>
          <p className="num mt-0.5 text-[18px] font-semibold tracking-[-0.01em] text-ink">{i.value}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-muted" title={i.note}>
            {i.note}
          </p>
        </div>
      ))}
    </Card>
  )
}
