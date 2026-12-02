import { AlertTriangle } from 'lucide-react'
import type { CoverageGap } from '../../lib/finance'
import { describeGap } from '../../lib/coverage'

/**
 * Says which buildings are missing months in the selected period. Missing
 * months are left out of totals (never treated as zero), so the reader needs
 * to know the totals cover less than the whole portfolio.
 */
export function CoverageNotice({ gaps }: { gaps: CoverageGap[] }) {
  if (gaps.length === 0) return null
  return (
    <div role="status" className="flex gap-2.5 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-[13px] text-warning-ink">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-medium">Incomplete data. </span>
        {gaps.map(describeGap).join('; ')}. Totals, rates and flags on this page include only the months each building reported; missing months
        are not counted as zero.
      </p>
    </div>
  )
}
