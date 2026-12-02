/**
 * Validates parsed CSV rows and converts them into typed MonthlyRecords.
 * Problems are reported with the spreadsheet row number (header = row 1) so
 * the user can find and fix them. Missing values are never replaced with 0.
 */
import { AGING_FIELDS, type MonthlyRecord, type PropertyType } from '../types/finance'
import { OPTIONAL_COLUMNS, REQUIRED_COLUMNS, SIGNED_COLUMNS, TEXT_COLUMNS } from './schema'

export type Issue = { row: number | null; column?: string; message: string }

export type ValidationResult = {
  records: MonthlyRecord[]
  errors: Issue[]
  warnings: Issue[]
  /** Optional columns not present in the file (metrics will be unavailable) */
  missingOptionalColumns: string[]
}

const PROPERTY_TYPES: Record<string, PropertyType> = {
  cooperative: 'Cooperative',
  'co-op': 'Cooperative',
  coop: 'Cooperative',
  condominium: 'Condominium',
  condo: 'Condominium',
}

/** Accepts YYYY-MM, YYYY-MM-DD, or M/YYYY. Returns YYYY-MM or null. */
export function normalizeMonth(raw: string): string | null {
  const s = raw.trim()
  let y: number, m: number
  let match = s.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/)
  if (match) {
    y = Number(match[1])
    m = Number(match[2])
    if (match[3] !== undefined) {
      const d = Number(match[3])
      const probe = new Date(Date.UTC(y, m - 1, d))
      if (probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null
    }
  } else if ((match = s.match(/^(\d{1,2})\/(\d{4})$/))) {
    m = Number(match[1])
    y = Number(match[2])
  } else return null
  if (m < 1 || m > 12 || y < 1900 || y > 2100) return null
  return `${y}-${String(m).padStart(2, '0')}`
}

/** "$1,234.50" -> 1234.5; "(500)" -> -500; "" -> undefined; junk -> NaN */
export function parseAmount(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined
  let s = raw.trim()
  if (s === '') return undefined
  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  s = s.replace(/[$,\s]/g, '')
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN
  const n = Number(s)
  return negative ? -n : n
}

export function validateRows(headers: string[], rows: Record<string, string>[]): ValidationResult {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const records: MonthlyRecord[] = []
  const cols = new Set(headers.map((h) => h.trim()))

  const missingRequired = REQUIRED_COLUMNS.filter((c) => !cols.has(c))
  if (missingRequired.length) {
    errors.push({
      row: null,
      message: `Missing required column${missingRequired.length > 1 ? 's' : ''}: ${missingRequired.join(', ')}. Download the blank template to see the expected headers.`,
    })
    return { records, errors, warnings, missingOptionalColumns: [] }
  }
  const missingOptionalColumns = OPTIONAL_COLUMNS.filter((c) => !cols.has(c))
  if (rows.length === 0) {
    errors.push({ row: null, message: 'The file has headers but no data rows.' })
  }

  const seen = new Map<string, number>()
  const identity = new Map<string, { name: string; borough: string; type: string; units: number; row: number }>()

  rows.forEach((raw, i) => {
    const rowNum = i + 2 // +1 for header, +1 for 1-based numbering
    const rowErrors: Issue[] = []
    const err = (column: string | undefined, message: string) => rowErrors.push({ row: rowNum, column, message })
    const get = (c: string) => (raw[c] ?? '').trim()

    const id = get('property_id')
    if (!id) err('property_id', 'Property ID is blank.')
    else if (!/^[A-Za-z0-9_-]+$/.test(id)) err('property_id', `Property ID "${id}" may only contain letters, numbers, - and _.`)
    if (!get('property_name')) err('property_name', 'Property name is blank.')
    if (!get('borough')) err('borough', 'Borough is blank.')

    const type = PROPERTY_TYPES[get('property_type').toLowerCase()]
    if (!type) err('property_type', `Unsupported property type "${get('property_type')}". Use Cooperative or Condominium.`)

    const month = normalizeMonth(get('month'))
    if (!month) err('month', `Invalid month "${get('month')}". Use YYYY-MM, e.g. 2026-11.`)

    const record: Record<string, unknown> = {
      property_id: id,
      property_name: get('property_name'),
      borough: get('borough'),
      property_type: type,
      month,
    }

    for (const col of [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]) {
      if (TEXT_COLUMNS.has(col)) continue
      const isRequired = (REQUIRED_COLUMNS as readonly string[]).includes(col)
      const value = cols.has(col) ? parseAmount(raw[col]) : undefined
      if (value === undefined) {
        if (isRequired) err(col, `${col} is blank. Enter 0 if the amount is truly zero.`)
        record[col] = null
      } else if (Number.isNaN(value)) {
        err(col, `${col} must be a number (got "${get(col)}").`)
      } else if (value < 0 && !SIGNED_COLUMNS.has(col)) {
        err(col, `${col} cannot be negative (got ${value}).`)
      } else {
        record[col] = value
      }
    }

    const units = record.total_units as number | null
    if (typeof units === 'number' && (units <= 0 || !Number.isInteger(units))) {
      err('total_units', 'Total units must be a whole number greater than 0.')
    }

    // Aging buckets: all or nothing, and must reconcile with total_receivables if given
    const buckets = AGING_FIELDS.map((f) => record[f] as number | null | undefined)
    const present = buckets.filter((b) => typeof b === 'number').length
    if (present > 0 && present < AGING_FIELDS.length) {
      err(undefined, 'Receivable aging is incomplete: fill all four aging buckets or leave all four blank.')
    }
    const total = record.total_receivables as number | null | undefined
    if (present === AGING_FIELDS.length && typeof total === 'number') {
      const bucketSum = (buckets as number[]).reduce((a, b) => a + b, 0)
      if (Math.abs(bucketSum - total) > 1) {
        err('total_receivables', `Aging buckets sum to ${bucketSum.toFixed(2)} but total_receivables is ${total.toFixed(2)}.`)
      }
    }

    // Duplicates and consistency across rows
    if (id && month) {
      const key = `${id}|${month}`
      const first = seen.get(key)
      if (first) err(undefined, `Duplicate record for ${id} in ${month} (also on row ${first}).`)
      else seen.set(key, rowNum)
    }
    if (id && type && typeof units === 'number') {
      const prev = identity.get(id)
      if (!prev) identity.set(id, { name: get('property_name'), borough: get('borough'), type, units, row: rowNum })
      else if (prev.name !== get('property_name') || prev.borough !== get('borough') || prev.type !== type || prev.units !== units) {
        err(undefined, `Property ${id} has a different name, borough, type or unit count than on row ${prev.row}.`)
      }
    }

    // Soft checks: allowed, but worth a look
    const billed = record.charges_billed as number | null
    const collected = record.current_charges_collected as number | null
    if (typeof billed === 'number' && typeof collected === 'number' && collected > billed) {
      warnings.push({ row: rowNum, message: 'Collections exceed charges billed (prepayments?). Collection rate will exceed 100%.' })
    }
    if (type === 'Cooperative' && (record.common_charges_income as number) > 0) {
      warnings.push({ row: rowNum, message: 'Co-op reports condominium common charges; check the property type.' })
    }
    if (type === 'Condominium' && (record.maintenance_charges_income as number) > 0) {
      warnings.push({ row: rowNum, message: 'Condo reports co-op maintenance charges; check the property type.' })
    }

    if (rowErrors.length) errors.push(...rowErrors)
    else {
      delete record.total_receivables
      records.push(record as unknown as MonthlyRecord)
    }
  })

  return { records, errors, warnings, missingOptionalColumns }
}
