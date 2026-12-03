import { useMemo, type ReactNode } from 'react'
import { useScope } from '../state/DataContext'
import { filterRecords, previousMonth, summarize } from '../lib/finance'
import { EXPENSE_LABELS, INCOME_LABELS, formatCurrency, formatMonth, formatPercent } from '../lib/formatters'
import { EXPENSE_CATEGORIES, INCOME_FIELDS, type IncomeField } from '../types/finance'
import { downloadText } from '../lib/csv'
import { fileSlug, statementCsv } from '../lib/exports'
import { Button, Card, EmptyState, cx } from '../components/ui/primitives'
import { PageHeader } from '../components/layout/PageHeader'
import { Download, Printer } from '../components/ui/icons'
import { CoverageNotice } from '../components/dashboard/CoverageNotice'

type LineProps = {
  label: ReactNode
  actual: number | null
  budget?: number | null
  /** Favorable variance (positive = better than budget) */
  variance?: number | null
  prior?: number | null
  showPrior: boolean
  strong?: boolean
  indent?: boolean
  /** Hide the % column (used for the surplus, where a tiny budget makes the ratio meaningless) */
  noPct?: boolean
  /** Close the statement: double rule under the operating result */
  result?: boolean
  format?: (v: number | null) => string
}

function Line({ label, actual, budget, variance, prior, showPrior, strong, indent, noPct, result, format = formatCurrency }: LineProps) {
  const pct = !noPct && variance !== undefined && variance !== null && budget ? (variance / Math.abs(budget)) * 100 : null
  return (
    <tr className={cx(strong ? 'border-t border-line-strong font-medium text-ink' : 'text-ink-2', result && 'border-b-[3px] border-double border-b-line-strong')}>
      <th scope="row" className={cx('h-9 pr-3 text-left font-normal', indent ? 'pl-9 sm:pl-10' : 'pl-5 sm:pl-6', strong && 'font-medium')}>
        {label}
      </th>
      <td className="px-3 text-right text-ink">{format(actual)}</td>
      <td className="px-3 text-right text-muted">{budget === undefined || budget === null ? '—' : format(budget)}</td>
      <td className={cx('px-3 text-right', variance !== undefined && variance !== null && Math.round(variance) !== 0 && (variance < 0 ? 'text-down' : 'text-money'))}>
        {variance === undefined || variance === null ? '—' : formatCurrency(variance)}
      </td>
      <td className="px-3 text-right text-muted">{noPct || variance === undefined || variance === null ? '—' : formatPercent(pct)}</td>
      {showPrior && <td className="pr-5 pl-3 text-right text-muted sm:pr-6">{prior === undefined ? '—' : format(prior)}</td>}
    </tr>
  )
}

function SectionRow({ title, cols }: { title: string; cols: number }) {
  return (
    <tr>
      <th scope="colgroup" colSpan={cols} className="pt-5 pb-1.5 pl-5 text-left text-[13px] font-medium text-ink sm:pl-6">
        {title}
      </th>
    </tr>
  )
}

export function ReportsPage() {
  const scope = useScope()
  const { periodRecords, propertyRecords, period, periodEnd, periodLabel, scopeLabel, property } = scope
  const s = useMemo(() => summarize(periodRecords, periodEnd), [periodRecords, periodEnd])

  // Prior period comparison: previous month (monthly view only)
  const showPrior = period.mode === 'month'
  const priorMonth = previousMonth(period.month)
  const priorRecords = useMemo(() => filterRecords(propertyRecords, { months: [priorMonth] }), [propertyRecords, priorMonth])
  const p = priorRecords.length ? summarize(priorRecords) : null

  // Only show income lines that apply to the building types in scope
  const types = new Set(periodRecords.map((r) => r.property_type))
  const incomeLines = INCOME_FIELDS.filter((f: IncomeField) => {
    if (f === 'maintenance_charges_income') return types.has('Cooperative') || s.income[f] !== 0
    if (f === 'common_charges_income') return types.has('Condominium') || s.income[f] !== 0
    return true
  })
  const cols = showPrior ? 6 : 5

  const exportCsv = () =>
    downloadText(
      `statement-${fileSlug(property?.name ?? 'portfolio', periodLabel)}.csv`,
      statementCsv(periodRecords, showPrior ? priorRecords : null, scopeLabel, periodLabel, periodEnd, scope.gaps),
    )

  return (
    <>
      <PageHeader
        title="Financial reports"
        meta={`${property ? property.name : 'All properties'}, ${periodLabel}`}
        actions={
          <>
            <Button onClick={() => window.print()} disabled={!periodRecords.length}>
              <Printer /> Print
            </Button>
            <Button onClick={exportCsv} disabled={!periodRecords.length}>
              <Download /> Export CSV
            </Button>
          </>
        }
      />

      {periodRecords.length === 0 ? (
        <Card>
          <EmptyState title="No records for this selection">Choose another property or month in the filters above.</EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <CoverageNotice gaps={scope.gaps} />
          <Card className="overflow-hidden print:border-0 print:shadow-none">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-5 pt-6 pb-5 sm:px-6">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-ink">Statement of operating income and expenses</h2>
                <p className="mt-0.5 text-[13px] text-muted">
                  {property ? `${property.name} (${property.type}, ${property.units} units)` : `All properties (${new Set(periodRecords.map((r) => r.property_id)).size})`}, {periodLabel}
                </p>
              </div>
              <p className="text-[12px] text-muted">Unaudited. Positive variance is favorable; unfavorable in parentheses.</p>
            </div>
            <div className="relative overflow-x-auto">
              <table className="num w-full min-w-[640px] border-collapse text-[13.5px]">
                <caption className="sr-only">
                  Operating statement for {scopeLabel}, {periodLabel}
                </caption>
                <thead>
                  <tr className="border-b border-line text-[12.5px] text-muted">
                    <th scope="col" className="h-10 pl-5 text-left font-normal sm:pl-6">
                      Line item
                    </th>
                    <th scope="col" className="px-3 text-right font-normal">
                      Actual
                    </th>
                    <th scope="col" className="px-3 text-right font-normal">
                      Budget
                    </th>
                    <th scope="col" className="px-3 text-right font-normal">
                      Variance
                    </th>
                    <th scope="col" className="px-3 text-right font-normal">
                      Var. %
                    </th>
                    {showPrior && (
                      <th scope="col" className="pr-5 pl-3 text-right font-normal sm:pr-6">
                        {formatMonth(priorMonth, 'short')} {priorMonth.slice(0, 4)}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  <SectionRow title="Operating income" cols={cols} />
                  {incomeLines.map((f) => (
                    <Line key={f} label={INCOME_LABELS[f]} actual={s.income[f]} prior={p ? p.income[f] : null} showPrior={showPrior} indent />
                  ))}
                  <Line
                    label="Total operating income"
                    actual={s.operatingIncome}
                    budget={s.budgetedIncome}
                    variance={s.incomeVariance}
                    prior={p?.operatingIncome ?? null}
                    showPrior={showPrior}
                    strong
                  />
                  <SectionRow title="Operating expenses" cols={cols} />
                  {EXPENSE_CATEGORIES.map((c) => (
                    <Line
                      key={c}
                      label={EXPENSE_LABELS[c]}
                      actual={s.expenses[c]}
                      budget={s.expenseBudgets[c]}
                      variance={s.expenseBudgets[c] - s.expenses[c]}
                      prior={p ? p.expenses[c] : null}
                      showPrior={showPrior}
                      indent
                    />
                  ))}
                  <Line
                    label="Total operating expenses"
                    actual={s.operatingExpenses}
                    budget={s.budgetedExpenses}
                    variance={s.expenseVariance}
                    prior={p?.operatingExpenses ?? null}
                    showPrior={showPrior}
                    strong
                  />
                  <SectionRow title="Operating result" cols={cols} />
                  <Line
                    label={s.surplus >= 0 ? 'Operating surplus' : 'Operating deficit'}
                    actual={s.surplus}
                    budget={s.budgetedSurplus}
                    variance={s.surplusVariance}
                    prior={p?.surplus ?? null}
                    showPrior={showPrior}
                    noPct
                    strong
                    result
                  />
                  <Line
                    label="Operating surplus margin"
                    actual={s.margin}
                    prior={p ? p.margin : null}
                    showPrior={showPrior}
                    format={(v) => formatPercent(v)}
                    indent
                  />
                  <SectionRow title="Capital (not included in operating expenses)" cols={cols} />
                  <Line label="Capital expenditures" actual={s.capitalExpenditures} prior={p ? p.capitalExpenditures : null} showPrior={showPrior} indent />
                  <SectionRow title={`Month-end balances, ${formatMonth(periodEnd)}`} cols={cols} />
                  <Line label="Operating account" actual={s.balances.operatingAccount.value} showPrior={showPrior} indent />
                  <Line label="Reserve fund" actual={s.balances.reserveFund.value} showPrior={showPrior} indent />
                  <Line label="Minimum reserve target" actual={s.balances.reserveTarget.value} showPrior={showPrior} indent />
                  <Line label="Outstanding receivables" actual={s.balances.receivables.value} showPrior={showPrior} indent />
                </tbody>
              </table>
            </div>
            <div className="mt-4 space-y-1 border-t border-line px-5 py-4 text-[12px] text-muted sm:px-6">
              <p>
                Income is recognized when charges are billed. Budgets are tracked for total operating income and for each expense category, so
                individual income lines show no budget.
              </p>
              <p>
                Balances are point-in-time and use each building's latest reported month; they are not summed across months.
                {s.balances.staleProperties.length > 0 && ` Stale data: ${s.balances.staleProperties.join(', ')}.`}
              </p>
              <p>Simplified demonstration report generated by BoroughLedger. Not an audited financial statement.</p>
            </div>
          </Card>
        </div>
      )}
    </>
  )
}
