import type { CoverageGap } from '../../lib/finance'
import { describeGap } from '../../lib/coverage'
import { Alert } from '../ui/icons'

/**
 * Says which buildings are missing months in the selected period. Missing
 * months are left out of totals (never treated as zero), so the reader needs
 * to know the totals cover less than the whole portfolio. One page-level note.
 */
export function CoverageNotice({ gaps }: { gaps: CoverageGap[] }) {
  if (gaps.length === 0) return null
  return (
    <div role="status" className="flex gap-2.5 rounded-xl border border-warn/35 bg-warn/[.08] px-4 py-3 text-[13px] text-ink">
      <Alert className="mt-0.5 shrink-0 text-warn-ink" />
      <p>
        <span className="font-medium text-warn-ink">Incomplete data. </span>
        {gaps.map(describeGap).join('; ')}. Totals, rates and flags on this page include only the months each building reported; missing months
        are not counted as zero.
      </p>
    </div>
  )
}
