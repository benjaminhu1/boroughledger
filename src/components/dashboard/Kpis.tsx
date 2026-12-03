import type { ReactNode } from 'react'
import { cx, toneText, type Tone } from '../ui/primitives'
import type { Summary, BalanceMetric } from '../../lib/finance'
import { formatCurrency, formatMonth, formatPercent } from '../../lib/formatters'
import { THRESHOLDS } from '../../lib/alerts'

/*
 * Headline figures follow two patterns from the dashboard-design reference:
 *  - Target tiles (a soft shell holding the label, a white inner card holding
 *    the number, the goal as a suffix and a tick bar) for the four operating
 *    metrics that have a budget or target.
 *  - A stat strip (no cards, hairline dividers) for the quieter balances.
 * Definitions live in each label's tooltip, so the tiles stay numbers-first.
 */

const TICKS = 56

/**
 * Tick bar: `value` and `target` on one scale. Ticks up to the smaller of the
 * two take `color`; an overrun past the target takes `overColor`; one dark
 * tick marks the target.
 */
function TickBar({ value, target, scale, color, overColor }: {
  value: number
  target: number
  scale: number
  color: string
  overColor: string
}) {
  const at = (v: number) => Math.round((Math.max(0, Math.min(v, scale)) / scale) * TICKS)
  const filled = at(value)
  const mark = Math.min(TICKS - 1, Math.max(0, at(target) - 1))
  return (
    <div className="ticks mt-3" aria-hidden>
      {Array.from({ length: TICKS }, (_, i) => {
        const on = i < filled
        const over = on && i > mark
        return (
          <i
            key={i}
            style={{
              background: i === mark ? 'var(--color-ink)' : on ? (over ? overColor : color) : undefined,
              opacity: i === mark ? 1 : on ? 0.92 : undefined,
            }}
          />
        )
      })}
    </div>
  )
}

function Label({ label, definition }: { label: string; definition?: string }) {
  if (!definition) return <span>{label}</span>
  return (
    <>
      <span title={definition} className="cursor-help decoration-line-strong decoration-dotted underline-offset-[3px] hover:underline">
        {label}
      </span>
      <span className="sr-only">: {definition}</span>
    </>
  )
}

type Gauge = { value: number; target: number; scale: number; color: string; overColor: string }

/** Nested target tile. `label` text is what tests and readers look up. */
function TargetTile({ label, definition, aside, value, suffix, gauge, footLeft, footRight, footTone = 'neutral' }: {
  label: string
  definition?: string
  aside?: string
  value: string
  suffix?: string
  gauge: Gauge | null
  footLeft: string
  footRight?: string
  footTone?: Tone
}) {
  return (
    <div className="min-w-0 rounded-[18px] border border-line bg-soft p-2">
      <div className="flex items-baseline justify-between gap-3 px-3 pt-1.5 pb-2.5 text-[13.5px]">
        <p className="truncate text-ink-2">
          <Label label={label} definition={definition} />
        </p>
        {aside && <span className="shrink-0 text-[13px] text-muted">{aside}</span>}
      </div>
      <div className="rounded-xl border border-line bg-card px-4 pt-4 pb-3.5 shadow-card">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className="num text-[30px] leading-none font-medium tracking-[-0.03em] text-ink">{value}</p>
          {suffix && <span className="num text-[13px] text-muted">{suffix}</span>}
        </div>
        {gauge ? <TickBar {...gauge} /> : <div className="ticks mt-3 opacity-40" aria-hidden />}
        <div className="num mt-3 flex items-baseline justify-between gap-3 text-[13px]">
          <span className={cx('truncate', toneText[footTone])}>{footLeft}</span>
          {footRight && <span className="shrink-0 font-medium text-ink">{footRight}</span>}
        </div>
      </div>
    </div>
  )
}

const GOOD = 'var(--color-money)'
const NEUTRAL = 'var(--color-ink-2)'
const BAD = 'var(--color-down)'

function vsBudget(amount: number, goodWord: string, badWord: string, favorable: boolean) {
  if (Math.round(amount) === 0) return 'On budget'
  return `${formatCurrency(Math.abs(amount))} ${favorable ? goodWord : badWord} budget`
}

/**
 * Quiet until something is wrong: a favorable variance is green, an adverse
 * one stays grey until it crosses the flag threshold, then turns red.
 */
function adverseTone(variance: number, adversePct: number | null, threshold: number): Tone {
  if (adversePct === null || Math.round(variance) === 0) return 'neutral'
  if (variance > 0) return 'positive'
  return adversePct > threshold ? 'negative' : 'neutral'
}

/** The four operating metrics, each against its budget or target. */
export function TargetTiles({ s }: { s: Summary }) {
  const hasIncomeBudget = s.budgetedIncome > 0
  const hasExpenseBudget = s.budgetedExpenses > 0
  const crGap = s.collectionRate === null ? null : s.collectionRate - THRESHOLDS.collectionRateMin
  const budgetedSurplus = s.budgetedSurplus

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <TargetTile
        label="Operating income"
        definition="Maintenance or common charges, parking and storage, laundry and other operating income"
        aside="vs budget"
        value={formatCurrency(s.operatingIncome)}
        suffix={hasIncomeBudget ? `of ${formatCurrency(s.budgetedIncome)}` : undefined}
        gauge={
          hasIncomeBudget
            ? { value: s.operatingIncome, target: s.budgetedIncome, scale: Math.max(s.operatingIncome, s.budgetedIncome), color: GOOD, overColor: GOOD }
            : null
        }
        footLeft={hasIncomeBudget ? vsBudget(s.incomeVariance, 'above', 'below', s.incomeVariance >= 0) : 'No budget loaded'}
        footTone={adverseTone(s.incomeVariance, hasIncomeBudget ? (-s.incomeVariance / s.budgetedIncome) * 100 : null, THRESHOLDS.incomeBelowBudgetPct)}
        footRight={hasIncomeBudget ? formatPercent((s.operatingIncome / s.budgetedIncome) * 100) : undefined}
      />
      <TargetTile
        label="Operating expenses"
        definition="Payroll, utilities, repairs, insurance, property taxes, management fees and administrative costs. Excludes capital expenditures."
        aside="vs budget"
        value={formatCurrency(s.operatingExpenses)}
        suffix={hasExpenseBudget ? `of ${formatCurrency(s.budgetedExpenses)}` : undefined}
        gauge={
          hasExpenseBudget
            ? {
                value: s.operatingExpenses,
                target: s.budgetedExpenses,
                scale: Math.max(s.operatingExpenses, s.budgetedExpenses),
                color: NEUTRAL,
                overColor: BAD,
              }
            : null
        }
        footLeft={hasExpenseBudget ? vsBudget(s.expenseVariance, 'under', 'over', s.expenseVariance >= 0) : 'No budget loaded'}
        footTone={adverseTone(s.expenseVariance, hasExpenseBudget ? (-s.expenseVariance / s.budgetedExpenses) * 100 : null, THRESHOLDS.expenseOverBudgetPct)}
        footRight={hasExpenseBudget ? formatPercent((s.operatingExpenses / s.budgetedExpenses) * 100) : undefined}
      />
      <TargetTile
        label="Operating surplus"
        definition="Operating income minus operating expenses. Capital expenditures are not deducted."
        aside={s.margin === null ? undefined : `${formatPercent(s.margin)} margin`}
        value={formatCurrency(s.surplus)}
        suffix={budgetedSurplus === null ? undefined : `of ${formatCurrency(budgetedSurplus)}`}
        gauge={
          budgetedSurplus !== null && budgetedSurplus > 0
            ? { value: s.surplus, target: budgetedSurplus, scale: Math.max(s.surplus, budgetedSurplus), color: GOOD, overColor: GOOD }
            : null
        }
        footLeft={s.surplusVariance === null ? 'No budget loaded' : vsBudget(s.surplusVariance, 'above', 'below', s.surplusVariance >= 0)}
        footTone={s.surplusVariance === null || Math.round(s.surplusVariance) === 0 ? 'neutral' : s.surplusVariance > 0 ? 'positive' : 'negative'}
        footRight={s.surplus < 0 ? 'Deficit' : undefined}
      />
      <TargetTile
        label="Collection rate"
        definition="Payments applied to this period's charges divided by charges billed, weighted by dollars"
        aside={`Target ${THRESHOLDS.collectionRateMin}%`}
        value={formatPercent(s.collectionRate)}
        gauge={
          s.collectionRate === null
            ? null
            : { value: s.collectionRate, target: THRESHOLDS.collectionRateMin, scale: 100, color: crGap! >= 0 ? GOOD : 'var(--color-warn)', overColor: crGap! >= 0 ? GOOD : 'var(--color-warn)' }
        }
        footLeft={crGap === null ? 'Not reported' : `${Math.abs(crGap).toFixed(1)} pts ${crGap >= 0 ? 'above' : 'below'} target`}
        footTone={crGap === null ? 'neutral' : crGap >= 0 ? 'positive' : 'warning'}
        footRight={crGap === null ? undefined : crGap >= 0 ? 'On target' : 'Below target'}
      />
    </div>
  )
}

/** Stat strip: a row of figures between two hairlines, no cards. */
export function KpiBand({ children, cols = 4 }: { children: ReactNode; cols?: 4 | 5 }) {
  return (
    <div
      className={cx(
        'grid grid-cols-2 border-y border-line [&>*]:border-line max-sm:[&>*:nth-child(odd)]:border-r sm:[&>*]:border-r sm:[&>*:last-child]:border-r-0',
        cols === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-5',
        cols === 5 && 'max-sm:[&>*:last-child]:col-span-2 max-sm:[&>*:last-child]:border-r-0',
      )}
    >
      {children}
    </div>
  )
}

/** One column of the stat strip: label, value with an optional pill, one muted sub-line. */
export function KpiCard({ label, value, delta, caption, title }: {
  label: string
  value: string
  delta?: ReactNode
  caption?: string
  title?: string
  className?: string
}) {
  return (
    <div className="min-w-0 px-4 py-4 first:pl-1 sm:px-5" title={title}>
      <p className="truncate text-[13px] text-ink-2">{label}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="num text-[24px] leading-none font-medium tracking-[-0.025em] text-ink">{value}</p>
        {delta}
      </div>
      {caption && (
        <p className="num mt-1.5 truncate text-[13px] text-muted" title={caption}>
          {caption}
        </p>
      )}
    </div>
  )
}

function balanceNote(m: BalanceMetric, asOf: string) {
  if (m.value === null) return 'Not reported'
  if (m.missingFor.length) return `Missing for ${m.missingFor.join(', ')}`
  return asOf
}

/** Point-in-time balances: the quieter second tier under the target tiles. */
export function BalanceStrip({ s, periodEnd, capexNote }: { s: Summary; periodEnd: string; capexNote: string }) {
  const asOf = `${formatMonth(periodEnd, 'short')} month-end`
  const reserve = s.balances.reserveFund.value
  const reserveTarget = s.balances.reserveTarget.value
  const fullReserve = reserve !== null && !!reserveTarget && !s.balances.reserveFund.missingFor.length && !s.balances.reserveTarget.missingFor.length
  const ratio = fullReserve ? (reserve! / reserveTarget!) * 100 : null
  return (
    <KpiBand>
      <KpiCard label="Outstanding receivables" value={formatCurrency(s.balances.receivables.value)} caption={balanceNote(s.balances.receivables, asOf)} />
      <KpiCard label="Operating accounts" value={formatCurrency(s.balances.operatingAccount.value)} caption={balanceNote(s.balances.operatingAccount, asOf)} />
      <KpiCard
        label="Reserve funds"
        value={formatCurrency(reserve)}
        caption={ratio !== null ? `${formatPercent(ratio, 0)} of combined minimum` : balanceNote(s.balances.reserveFund, asOf)}
      />
      <KpiCard
        label="Capital expenditures"
        value={formatCurrency(s.capitalExpenditures)}
        caption={s.capitalExpenditures === null ? 'Not reported' : capexNote}
      />
    </KpiBand>
  )
}

/** Overview and property pages: target tiles, then balances. */
export function SummaryPanel({ s, periodEnd, capexNote, showBalances = true }: {
  s: Summary
  periodEnd: string
  capexNote: string
  showBalances?: boolean
}) {
  return (
    <div className="flex flex-col gap-4">
      <TargetTiles s={s} />
      {showBalances && <BalanceStrip s={s} periodEnd={periodEnd} capexNote={capexNote} />}
    </div>
  )
}
