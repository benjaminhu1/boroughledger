import { Pill, type Tone } from './primitives'

/**
 * A comparison pill beside a number. `favorable` decides the colour; the arrow
 * shows direction and the text says what it means, so colour is never the
 * only signal. Neutral comparisons (no budget, flat) stay grey.
 */
export function Delta({ direction, favorable, text, title }: {
  direction: 'up' | 'down' | 'flat'
  favorable: boolean | null
  text: string
  title?: string
}) {
  const tone: Tone = favorable === null || direction === 'flat' ? 'neutral' : favorable ? 'positive' : 'negative'
  const arrow = direction === 'up' ? '↑' : direction === 'down' ? '↓' : '±'
  return (
    <Pill tone={tone} title={title}>
      <span aria-hidden>{arrow}</span>
      {text}
    </Pill>
  )
}

export function directionOf(value: number | null, epsilon = 0.05): 'up' | 'down' | 'flat' {
  if (value === null || Math.abs(value) < epsilon) return 'flat'
  return value > 0 ? 'up' : 'down'
}
