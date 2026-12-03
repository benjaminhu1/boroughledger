// Shared UI building blocks. Hand-written on the tokens in index.css.
import { forwardRef, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from './icons'

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}

export function Card({ className, children, as: Tag = 'section', ...rest }: {
  className?: string
  children: ReactNode
  as?: 'section' | 'div' | 'article'
  'aria-labelledby'?: string
}) {
  return (
    <Tag className={cx('min-w-0 rounded-[18px] border border-line bg-card shadow-card', className)} {...rest}>
      {children}
    </Tag>
  )
}

/**
 * Panel title row: the name on the left, a short muted fact or control on the
 * right ("November 2026", "vs budget"). Explanations belong in tooltips.
 */
export function CardHeader({ title, id, meta, description, action }: {
  title: string
  id?: string
  meta?: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-[18px] pb-3 sm:px-6">
      <div className="min-w-0">
        <h2 id={id} className="text-[15px] font-medium tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {meta && <div className="text-[13px] text-muted">{meta}</div>}
      {action}
    </div>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md' }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-[10px] font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'md' ? 'h-9 px-3.5 text-[13px]' : 'h-8 px-2.5 text-[12.5px]',
        variant === 'primary' && 'bg-accent text-on-accent hover:bg-accent/90',
        variant === 'secondary' && 'border border-line-strong bg-card text-ink hover:bg-soft',
        variant === 'ghost' && 'text-ink-2 hover:bg-soft hover:text-ink',
        className,
      )}
      {...rest}
    />
  )
})

/** Native select dressed as a pill: keyboard and screen-reader behaviour for free. */
export function Select({ label, hideLabel, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  hideLabel?: boolean
}) {
  return (
    <label className={cx('flex flex-col gap-1', className)}>
      <span className={cx('text-[12px] text-muted', hideLabel && 'sr-only')}>{label}</span>
      <span className="relative">
        <select
          className="h-9 w-full cursor-pointer appearance-none truncate rounded-[10px] border border-line-strong bg-card pr-8 pl-3 text-[13px] font-medium text-ink transition-colors hover:bg-soft/60"
          {...rest}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted" />
      </span>
    </label>
  )
}

/** Segmented control: a soft track with the active option lifted onto a card. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, className }: {
  label: string
  className?: string
  value: T
  options: { value: T; label: string; title?: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className={cx('inline-flex h-9 min-w-0 rounded-[10px] bg-soft p-[3px]', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-w-0 flex-auto rounded-[8px] px-3 whitespace-nowrap max-sm:truncate text-[13px] font-medium transition-colors',
            value === o.value ? 'bg-card text-ink shadow-card ring-1 ring-line' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export type Tone = 'positive' | 'negative' | 'warning' | 'neutral'

export const toneText: Record<Tone, string> = {
  positive: 'text-money',
  negative: 'text-down',
  warning: 'text-warn-ink',
  neutral: 'text-muted',
}

const toneFill: Record<Tone, string> = {
  positive: 'bg-money/10 text-money',
  negative: 'bg-down/10 text-down',
  warning: 'bg-warn/15 text-warn-ink',
  neutral: 'bg-soft text-ink-2',
}

/**
 * Tinted pill for a delta or a status. The text always says what it means
 * (an arrow, a word or a sign), so colour is never the only signal.
 */
export function Pill({ tone, children, title, className }: { tone: Tone; children: ReactNode; title?: string; className?: string }) {
  return (
    <span
      title={title}
      className={cx('inline-flex items-center gap-1 rounded-full px-[7px] py-px text-[12px] font-medium whitespace-nowrap', toneFill[tone], className)}
    >
      {children}
    </span>
  )
}

/** Status label: always text plus colour, never colour alone. */
export function StatusTag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Pill tone={tone}>{children}</Pill>
}

/** Quiet outlined chip, e.g. "Demo data" beside a page title. */
export function Chip({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="inline-flex items-center rounded-full border border-line-strong px-[9px] py-[2px] text-[12px] font-medium text-muted">
      {children}
    </span>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {children && <p className="max-w-sm text-[13px] text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** Text link styled for the app (accent, underline on hover). */
export const linkClass = 'font-medium text-accent hover:underline underline-offset-2'
