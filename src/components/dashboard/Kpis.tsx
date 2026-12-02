import type { ReactNode } from 'react'
import { Card, cx } from '../ui/primitives'
import { Delta, directionOf } from '../ui/Delta'
import type { Summary, BalanceMetric } from '../../lib/finance'
import { formatCurrency, formatMonth, formatPercent, formatSignedCurrency } from '../../lib/formatters'
import { THRESHOLDS } from '../../lib/alerts'

/**
 * Metric label with its definition available on hover (title) and to screen
 * readers, so the card itself stays numbers-first.
 */
function MetricLabel({ label, definition }: { label: string; definition?: string }) {
  if (!definition) return <p className="text-[13px] text-muted">{label}</p>
  return (
    <p className="text-[13px] text-muted">
      <span title={definition} className="cursor-help underline decoration-[#C9D0CC] decoration-dotted underline-offset-[3px]">
        {label}
      </span>
      <span className="sr-only">: {definition}</span>
    </p>
  )
}

/** One metric: label, value, comparison and the number it was compared with. */
function Metric({ label, definition, value, delta, basis, size = 'lg' }: {
  label: string
  definition?: string
  value: string
  delta?: ReactNode
  basis?: string
  size?: 'lg' | 'sm'
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <MetricLabel label={label} definition={definition} />
      <p
        className={cx(
          'num leading-none font-semibold tracking-[-0.02em] text-ink',
          size === 'lg' ? 'text-[28px]' : 'text-[18px]',
        )}
      >
        {value}
      </p>
      {(delta || basis) && (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {delta}
          {basis && <span className="num text-[12px] text-muted">{basis}</span>}
        </div>
      )}
    </div>
  )
}

/** Stand-alone KPI card (used where a page needs a single row of figures). */
export function KpiCard({ label, value, delta, caption, className }: {
  label: string
  value: string
  delta?: ReactNode
  caption?: string
  className?: string
}) {
  return (
    <div className={cx('flex flex-col gap-1 px-5 py-4', className)}>
      <MetricLabel label={label} />
      <p className="num text-[24px] leading-none font-semibold tracking-[-0.02em] text-ink">{value}</p>
      <div className="mt-1 flex min-h-[18px] flex-col gap-0.5">
        {delta}
        {caption && <p className="num text-[12px] text-muted">{caption}</p>}
      </div>
    </div>
  )
}

/**
 * A band of figures separated by hairlines (1px gaps over the rule color),
 * the shared summary pattern on every page.
 */
export function KpiBand({ children, cols = 4 }: { children: ReactNode; cols?: 4 | 5 }) {
  return (
    <Card as="div" className="overflow-hidden">
      <div className={cx('grid gap-px bg-line-soft sm:grid-cols-2 [&>*]:bg-card', cols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-5 sm:[&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1')}>
        {children}
      </div>
    </Card>
  )
}

function expensesOverPct(s: Summary) {
  return s.budgetedExpenses ? ((s.operatingExpenses - s.budgetedExpenses) / s.budgetedExpenses) * 100 : null
}

function balanceNote(m: BalanceMetric, asOf: string) {
  if (m.value === null) return 'Not reported'
  if (m.missingFor.length) return `Missing for ${m.missingFor.join(', ')}`
  return asOf
}

/**
 * Headline summary for the overview and property pages: four operating KPIs,
 * with point-in-time balances as a quieter second tier underneath.
 */
export function SummaryPanel({ s, periodEnd, capexNote, showBalances = true }: {
  s: Summary
  periodEnd: string
  capexNote: string
  showBalances?: boolean
}) {
  const expOver = expensesOverPct(s)
  const crGap = s.collectionRate === null ? null : s.collectionRate - THRESHOLDS.collectionRateMin
  const incomePct = s.incomeVariancePct

  const kpis = [
    <Metric
      key="income"
      label="Operating income"
      definition="Maintenance or common charges, parking and storage, laundry and other operating income"
      value={formatCurrency(s.operatingIncome)}
      delta={
        <Delta
          direction={directionOf(incomePct)}
          favorable={s.incomeVariance >= 0}
          text={
            incomePct === null
              ? 'No budget'
              : Math.abs(incomePct) < 0.05
                ? 'On budget'
                : `${formatPercent(Math.abs(incomePct))} ${s.incomeVariance >= 0 ? 'above' : 'below'}`
          }
        />
      }
      basis={`Budget ${formatCurrency(s.budgetedIncome)}`}
    />,
    <Metric
      key="expenses"
      label="Operating expenses"
      definition="Payroll, utilities, repairs, insurance, property taxes, management fees and administrative costs. Excludes capital expenditures."
      value={formatCurrency(s.operatingExpenses)}
      delta={
        <Delta
          direction={directionOf(expOver)}
          favorable={s.expenseVariance >= 0}
          text={
            expOver === null
              ? 'No budget'
              : Math.abs(expOver) < 0.05
                ? 'On budget'
                : `${formatPercent(Math.abs(expOver))} ${expOver > 0 ? 'over' : 'under'}`
          }
        />
      }
      basis={`Budget ${formatCurrency(s.budgetedExpenses)}`}
    />,
    <Metric
      key="surplus"
      label="Operating surplus"
      definition="Operating income minus operating expenses"
      value={formatCurrency(s.surplus)}
      delta={
        s.surplusVariance === null ? (
          <span className="text-[12px] text-muted">No budget</span>
        ) : (
          <Delta
            direction={directionOf(s.surplusVariance, 0.5)}
            favorable={s.surplusVariance >= 0}
            text={formatSignedCurrency(s.surplusVariance)}
          />
        )
      }
      basis={[s.surplusVariance === null ? null : 'vs budget', s.margin === null ? null : `${formatPercent(s.margin)} margin`].filter(Boolean).join(', ')}
    />,
    <Metric
      key="collection"
      label="Collection rate"
      definition="Payments applied to this period's charges divided by charges billed, weighted by dollars"
      value={formatPercent(s.collectionRate)}
      delta={
        crGap === null ? undefined : (
          <Delta direction={directionOf(crGap)} favorable={crGap >= 0} text={`${crGap >= 0 ? '+' : '−'}${Math.abs(crGap).toFixed(1)} pts`} />
        )
      }
      basis={`Target ${THRESHOLDS.collectionRateMin}%`}
    />,
  ]

  const asOf = `${formatMonth(periodEnd, 'short')} month-end`
  const reserve = s.balances.reserveFund.value
  const reserveTarget = s.balances.reserveTarget.value
  const balances = [
    { label: 'Outstanding receivables', value: formatCurrency(s.balances.receivables.value), note: balanceNote(s.balances.receivables, asOf) },
    { label: 'Operating accounts', value: formatCurrency(s.balances.operatingAccount.value), note: balanceNote(s.balances.operatingAccount, asOf) },
    {
      label: 'Reserve funds',
      value: formatCurrency(reserve),
      note:
        reserve !== null && reserveTarget && !s.balances.reserveFund.missingFor.length && !s.balances.reserveTarget.missingFor.length
          ? `${formatPercent((reserve / reserveTarget) * 100, 0)} of combined minimum`
          : balanceNote(s.balances.reserveFund, asOf),
    },
    { label: 'Capital expenditures', value: formatCurrency(s.capitalExpenditures), note: s.capitalExpenditures === null ? 'Not reported' : capexNote },
  ]

  return (
    <Card as="div" className="overflow-hidden">
      <div className="grid gap-px bg-line-soft sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k, i) => (
          <div key={i} className="bg-card px-5 py-4">
            {k}
          </div>
        ))}
      </div>
      {showBalances && (
        <dl className="grid grid-cols-2 gap-px border-t border-line bg-line-soft lg:grid-cols-4">
          {balances.map((b) => (
            <div key={b.label} className="min-w-0 bg-[#FAFBFA] px-5 py-3">
              <dt className="text-[12px] text-muted">{b.label}</dt>
              <dd className="num mt-0.5 text-[16px] font-semibold text-ink">{b.value}</dd>
              <dd className="truncate text-[11.5px] text-muted" title={b.note}>
                {b.note}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  )
}
