import type { ReactNode } from 'react'
import { formatCurrency } from '../../lib/formatters'

/*
 * Chart conventions (dashboard-design reference, "Main chart"):
 *  - colour follows the entity: money green for income, grey ink for
 *    expenses, red only for a shortfall;
 *  - bars are a pale fill with a solid rounded cap, so the level reads at the
 *    top edge without a wall of saturated colour;
 *  - the tooltip is a dark card: period on top, exact values below;
 *  - axes are quiet, compact and few.
 */
export const SERIES = {
  income: 'var(--color-money)',
  expenses: 'var(--color-ink-2)',
  budget: 'var(--color-muted)',
  surplus: 'var(--color-accent)',
  shortfall: 'var(--color-down)',
}

export const AXIS = { fill: 'var(--color-muted)', fontSize: 11.5 }
export const GRID = 'var(--color-line)'
export const CURSOR = { fill: 'var(--color-soft)', opacity: 0.7 }

type ShapeProps = { x?: number; y?: number; width?: number; height?: number; fill?: string; horizontal?: boolean }

/** Bar shape: pale body plus a solid cap on the value end. */
export function CapBar({ x = 0, y = 0, width = 0, height = 0, fill = SERIES.income, horizontal = false }: ShapeProps) {
  if (width <= 0 || height <= 0) return null
  const cap = 4
  const r = Math.min(4, (horizontal ? height : width) / 2)
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={r} fill={fill} fillOpacity={0.18} />
      {horizontal ? (
        <rect x={x + width - Math.min(cap, width)} y={y} width={Math.min(cap, width)} height={height} rx={Math.min(2, width / 2)} fill={fill} />
      ) : (
        <rect x={x} y={y} width={width} height={Math.min(cap, height)} rx={Math.min(2, height / 2)} fill={fill} />
      )}
    </g>
  )
}

type TooltipEntry = { name?: string; value?: number; color?: string; dataKey?: string; payload?: Record<string, unknown> }

/** Dark tooltip: the period, then each series with its swatch and exact value. */
export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter = formatCurrency }: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string
  labelFormatter?: (l: string) => string
  valueFormatter?: (v: number | null) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="num min-w-[180px] rounded-[10px] bg-tip px-3 py-2.5 text-[12.5px] text-white shadow-pop">
      {label !== undefined && <p className="mb-1.5 text-white/60">{labelFormatter ? labelFormatter(label) : label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center justify-between gap-5 py-px">
          <span className="flex items-center gap-1.5 text-white/80">
            <span aria-hidden className="size-2 rounded-[3px]" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="text-[13.5px] font-medium">{valueFormatter(p.value ?? null)}</span>
        </p>
      ))}
    </div>
  )
}

/** Legend for the card header: swatch and one or two words per series. */
export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted" aria-hidden>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.dashed ? (
            <span className="w-3 border-t-2 border-dashed" style={{ borderColor: i.color }} />
          ) : (
            <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          )}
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
