import Papa from 'papaparse'
import { validateRows, type ValidationResult } from './validation'
import { ALL_COLUMNS } from './schema'

/** Parse CSV text (all processing stays in the browser) and validate it. */
export function parseFinancialCsv(text: string): ValidationResult & { headers: string[]; rawRows: Record<string, string>[] } {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  })
  const headers = parsed.meta.fields ?? []
  const result = validateRows(headers, parsed.data)
  // Structural parse errors (e.g. a row with too many fields). Papa's
  // delimiter guess is noise here: a non-tabular file already fails on headers.
  for (const e of parsed.errors) {
    if (e.code === 'UndetectableDelimiter') continue
    result.errors.push({ row: e.row !== undefined ? e.row + 2 : null, message: `CSV format problem: ${e.message}.` })
  }
  // File-level problems (missing columns, no rows) first, then by row, so the
  // root cause is never pushed past the on-screen error limit
  result.errors.sort((a, b) => (a.row ?? 0) - (b.row ?? 0))
  return { ...result, headers, rawRows: parsed.data }
}

/**
 * Text that a spreadsheet would run as a formula (=, +, -, @, tab, CR at the
 * start). Imported property names flow into exports, so a crafted name like
 * =HYPERLINK(...) must be neutralized before the file is opened in Excel.
 */
const FORMULA_START = /^[=+\-@\t\r]/

/** One export cell: numbers rounded to cents, formula-like text prefixed with '. */
export function csvCell(v: string | number | null): string | number {
  if (v === null) return ''
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : ''
  return FORMULA_START.test(v) ? `'${v}` : v
}

/** Build CSV text from rows of plain values. Quotes fields when needed. */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return Papa.unparse({ fields: header, data: rows.map((r) => r.map(csvCell)) })
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export const BLANK_TEMPLATE = ALL_COLUMNS.join(',') + '\n'
