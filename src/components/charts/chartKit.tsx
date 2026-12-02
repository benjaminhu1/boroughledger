import type { ReactNode } from 'react'
import type { ExpenseCategory } from '../../types/finance'
import { formatCurrency } from '../../lib/formatters'

export const SERIES = {
  income: '#294C3D',
  expenses: '#A9C2B4',
  budget: '#C9D3CD',
  actual: '#4F7F67',
  surplus: '#5E7F99',
}

// Muted greens, blues and warm neutrals; adjacent slices stay distinguishable.
export const EXPENSE_COLORS: Record<ExpenseCategory, string> = {
  payroll: '#294C3D',
  utilities: '#6F9C84',
  repairs_maintenance: '#C79A55',
  insurance: '#5E7F99',
  property_tax: '#A7BCCF',
  management_fee: '#B9CDBF',
  administrative: '#9A8F80',
}

export const AXIS = { fill: '#687770', fontSize: 11.5 }
export const GRID = '#EEF1EF'

type TooltipEntry = { name?: string; value?: number; color?: string; payload?: Record<string, unknown> }

/** Shared tooltip with currency formatting and series swatches. */
export function ChartTooltip({ active, payload, label, labelFormatter }: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string
  labelFormatter?: (l: string) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="num rounded-md border border-line bg-card px-3 py-2 text-[12.5px] shadow-md">
      {label !== undefined && <p className="mb-1 font-medium text-ink">{labelFormatter ? labelFormatter(label) : label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center justify-between gap-4 text-muted">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-sm" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-medium text-ink">{formatCurrency(p.value ?? null)}</span>
        </p>
      ))}
    </div>
  )
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted" aria-hidden>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Screen-reader version of a chart's data. Charts are SVG pictures, so each
 * one ships the same numbers as a real table.
 */
export function ChartDataTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: ReactNode[][] }) {
  // The wrapper is visually hidden; tables ignore sr-only's 1px width on their own
  return (
    <div className="sr-only">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  )
}
