/**
 * Plain-language description of missing months, shared by the on-screen
 * notice and the CSV exports so a downloaded file discloses the same gaps.
 */
import type { CoverageGap } from './finance'
import { formatMonth } from './formatters'

export function describeGap(g: CoverageGap): string {
  const name = g.property.name
  if (g.expected === 1) return `${name} has no data for ${formatMonth(g.missingMonths[0])}`
  if (g.missingMonths.length === g.expected) return `${name} has no data in this period`
  const list = g.missingMonths.length <= 3 ? ` (${g.missingMonths.map((m) => formatMonth(m, 'short')).join(', ')})` : ''
  return `${name} is missing ${g.missingMonths.length} of ${g.expected} months${list}`
}

/** One sentence for exports, or null when the data is complete. */
export function coverageNote(gaps: CoverageGap[]): string | null {
  if (gaps.length === 0) return null
  return `Incomplete data: ${gaps.map(describeGap).join('; ')}. Totals include only reported months; missing months are not counted as zero.`
}
