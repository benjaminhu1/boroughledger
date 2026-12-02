import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cx, toneText, type Tone } from './primitives'

/**
 * A comparison line under a KPI. `favorable` decides the color; the arrow
 * shows direction and the text says what it means, so color is never the
 * only signal.
 */
export function Delta({ direction, favorable, text }: {
  direction: 'up' | 'down' | 'flat'
  favorable: boolean | null
  text: string
}) {
  const tone: Tone = favorable === null || direction === 'flat' ? 'neutral' : favorable ? 'positive' : 'negative'
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus
  return (
    <span className={cx('num inline-flex items-center gap-1 text-[12.5px] font-medium', toneText[tone])}>
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.25} />
      {text}
    </span>
  )
}

export function directionOf(value: number | null, epsilon = 0.05): 'up' | 'down' | 'flat' {
  if (value === null || Math.abs(value) < epsilon) return 'flat'
  return value > 0 ? 'up' : 'down'
}
