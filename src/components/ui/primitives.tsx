// Small shared UI building blocks (in the spirit of shadcn/ui, hand-written
// to keep dependencies light).
import { forwardRef, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'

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
    <Tag className={cx('min-w-0 rounded-lg border border-line bg-card shadow-[0_1px_2px_rgba(23,43,41,0.04)]', className)} {...rest}>
      {children}
    </Tag>
  )
}

export function CardHeader({ title, id, description, action }: {
  title: string
  id?: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-3">
      <div className="min-w-0">
        <h2 id={id} className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>}
      </div>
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
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'md' ? 'h-9 px-3.5 text-[13px]' : 'h-8 px-2.5 text-[12.5px]',
        variant === 'primary' && 'bg-forest text-white hover:bg-forest-hover',
        variant === 'secondary' && 'border border-line bg-card text-ink hover:bg-mist',
        variant === 'ghost' && 'text-muted hover:bg-mist hover:text-ink',
        className,
      )}
      {...rest}
    />
  )
})

export function Select({ label, hideLabel, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  hideLabel?: boolean
}) {
  return (
    <label className={cx('flex flex-col gap-1', className)}>
      <span className={cx('text-[12px] font-medium text-muted', hideLabel && 'sr-only')}>{label}</span>
      <span className="relative">
        <select
          className="h-9 w-full cursor-pointer appearance-none rounded-md border border-line bg-card pr-8 pl-3 text-[13px] text-ink transition-colors hover:border-[#c9d0cc]"
          {...rest}
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted" />
      </span>
    </label>
  )
}

export function SegmentedControl<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-9 rounded-md border border-line bg-card p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-[5px] px-3 text-[12.5px] font-medium transition-colors',
            value === o.value ? 'bg-forest text-white' : 'text-muted hover:text-ink',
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
  positive: 'text-positive',
  negative: 'text-negative',
  warning: 'text-warning-ink',
  neutral: 'text-muted',
}

/** Status label: always text plus color, never color alone. */
export function StatusTag({ tone, children }: { tone: Tone; children: ReactNode }) {
  const styles: Record<Tone, string> = {
    positive: 'bg-positive-soft text-positive',
    negative: 'bg-negative-soft text-negative',
    warning: 'bg-warning-soft text-warning-ink',
    neutral: 'bg-mist text-muted',
  }
  const dot: Record<Tone, string> = {
    positive: 'bg-positive',
    negative: 'bg-negative',
    warning: 'bg-warning',
    neutral: 'bg-muted',
  }
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap', styles[tone])}>
      <span aria-hidden className={cx('size-1.5 rounded-full', dot[tone])} />
      {children}
    </span>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <p className="text-[14px] font-medium text-ink">{title}</p>
      {children && <p className="max-w-sm text-[13px] text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] text-ink md:text-[28px]">{title}</h1>
        <p className="mt-1 text-[13.5px] text-muted">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
    </div>
  )
}
