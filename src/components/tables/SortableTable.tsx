import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { cx } from '../ui/primitives'

export type Column<T> = {
  key: string
  header: string
  /** Value used for sorting; omit to make the column unsortable */
  sortValue?: (row: T) => number | string | null
  render: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

/**
 * Accessible sortable table. Header buttons toggle sort direction and
 * aria-sort tells screen readers the current order. Wide tables scroll
 * horizontally inside their container instead of stretching the page.
 */
export function SortableTable<T>({ columns, rows, rowKey, initialSort, caption, onRowClick, footer, empty }: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  caption: string
  onRowClick?: (row: T) => void
  footer?: ReactNode
  empty?: ReactNode
}) {
  const [sort, setSort] = useState(initialSort ?? null)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    if (!col?.sortValue) return rows
    const get = col.sortValue
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      // Unavailable values always sort last
      if (va === null && vb === null) return 0
      if (va === null) return 1
      if (vb === null) return -1
      const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number)
      return sort.dir === 'asc' ? cmp : -cmp
    })
  }, [rows, sort, columns])

  const toggle = (key: string) =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }))

  return (
    <div className="relative overflow-x-auto">
      <table className="num w-full border-collapse text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-y border-line bg-mist/60">
            {columns.map((c) => {
              const active = sort?.key === c.key
              const ariaSort = active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined
              const Icon = active ? (sort!.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cx(
                    'px-3 py-2 text-[12px] font-medium whitespace-nowrap text-muted first:pl-5 last:pr-5',
                    c.align === 'right' ? 'text-right' : 'text-left',
                  )}
                >
                  {c.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggle(c.key)}
                      className={cx(
                        'group inline-flex items-center gap-1 rounded hover:text-ink',
                        c.align === 'right' && 'flex-row-reverse',
                        active && 'text-ink',
                      )}
                    >
                      {c.header}
                      {/* Only the active sort shows its arrow; others appear on hover/focus */}
                      <Icon
                        aria-hidden
                        className={cx('size-3', !active && 'opacity-0 group-hover:opacity-50 group-focus-visible:opacity-50')}
                      />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length}>{empty ?? <p className="px-5 py-8 text-center text-muted">No rows to show.</p>}</td>
            </tr>
          )}
          {sorted.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cx('border-b border-line-soft last:border-b-0', onRowClick && 'cursor-pointer transition-colors hover:bg-mist/60')}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx(
                    'px-3 py-2.5 whitespace-nowrap first:pl-5 last:pr-5',
                    c.align === 'right' && 'text-right',
                    c.className,
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot className="border-t border-line bg-mist/50 font-medium">{footer}</tfoot>}
      </table>
    </div>
  )
}
