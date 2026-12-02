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
  // Structural parse errors (e.g. a row with too many fields)
  for (const e of parsed.errors) {
    result.errors.unshift({ row: e.row !== undefined ? e.row + 2 : null, message: `CSV format problem: ${e.message}.` })
  }
  return { ...result, headers, rawRows: parsed.data }
}

/** Build CSV text from rows of plain values. Quotes fields when needed. */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return Papa.unparse({ fields: header, data: rows.map((r) => r.map((v) => (v === null ? '' : v))) })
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
