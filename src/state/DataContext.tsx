/**
 * App-wide state: the active dataset and the global filters.
 *
 * The demo dataset is the bundled CSV, parsed through the same validator as
 * uploads. An imported dataset replaces it and is saved to localStorage so it
 * survives a refresh; "Reset to demo data" clears it.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import demoCsv from '../data/demo-data.csv?raw'
import { parseFinancialCsv } from '../lib/csv'
import { coverageGaps, listMonths, listProperties, monthsInPeriod, filterRecords } from '../lib/finance'
import { formatMonth } from '../lib/formatters'
import type { MonthlyRecord, Period, PeriodMode, Property } from '../types/finance'

const DATASET_KEY = 'boroughledger:dataset'
const FILTERS_KEY = 'boroughledger:filters'
const demoRecords = parseFinancialCsv(demoCsv).records
// Default to the latest month in the demo data rather than a hardcoded date
const DEFAULT_MONTH = listMonths(demoRecords).at(-1) ?? ''

type DatasetSource = { kind: 'demo' } | { kind: 'imported'; fileName: string; importedAt: string }

type DataContextValue = {
  records: MonthlyRecord[]
  source: DatasetSource
  properties: Property[]
  months: string[]
  propertyId: string // 'all' or a property_id
  setPropertyId: (id: string) => void
  period: Period
  setMonth: (month: string) => void
  setMode: (mode: PeriodMode) => void
  /** Returns false if the file could not be saved for the next visit (storage full) */
  importDataset: (records: MonthlyRecord[], csvText: string, fileName: string) => boolean
  resetToDemo: () => void
}

const DataContext = createContext<DataContextValue | null>(null)

function loadStoredDataset(): { records: MonthlyRecord[]; source: DatasetSource } | null {
  try {
    const raw = localStorage.getItem(DATASET_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as { csv: string; fileName: string; importedAt: string }
    const parsed = parseFinancialCsv(saved.csv)
    if (parsed.errors.length || parsed.records.length === 0) return null
    return { records: parsed.records, source: { kind: 'imported', fileName: saved.fileName, importedAt: saved.importedAt } }
  } catch {
    return null
  }
}

function loadStoredFilters(): { propertyId: string; period: Period } {
  try {
    const raw = localStorage.getItem(FILTERS_KEY)
    if (raw) {
      const f = JSON.parse(raw)
      // Only trust stored filters with the expected shape
      if (
        typeof f?.propertyId === 'string' &&
        /^\d{4}-\d{2}$/.test(f?.period?.month) &&
        (f.period.mode === 'month' || f.period.mode === 'ytd')
      ) {
        return { propertyId: f.propertyId, period: { month: f.period.month, mode: f.period.mode } }
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { propertyId: 'all', period: { month: DEFAULT_MONTH, mode: 'month' } }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [dataset, setDataset] = useState(() => loadStoredDataset() ?? { records: demoRecords, source: { kind: 'demo' } as DatasetSource })
  const [filters, setFilters] = useState(loadStoredFilters)

  const months = useMemo(() => listMonths(dataset.records), [dataset.records])
  const properties = useMemo(() => listProperties(dataset.records), [dataset.records])

  // Keep filters valid for the active dataset (e.g. after an import)
  useEffect(() => {
    setFilters((f) => {
      let next = f
      if (months.length && !months.includes(f.period.month)) {
        next = { ...next, period: { ...next.period, month: months[months.length - 1] } }
      }
      if (f.propertyId !== 'all' && !properties.some((p) => p.id === f.propertyId)) {
        next = { ...next, propertyId: 'all' }
      }
      return next
    })
  }, [months, properties])

  useEffect(() => {
    localStorage.setItem(FILTERS_KEY, JSON.stringify(filters))
  }, [filters])

  const setPropertyId = useCallback((id: string) => setFilters((f) => ({ ...f, propertyId: id })), [])
  const setMonth = useCallback((month: string) => setFilters((f) => ({ ...f, period: { ...f.period, month } })), [])
  const setMode = useCallback((mode: PeriodMode) => setFilters((f) => ({ ...f, period: { ...f.period, mode } })), [])

  const importDataset = useCallback((records: MonthlyRecord[], csvText: string, fileName: string) => {
    const importedAt = new Date().toISOString()
    let saved = true
    try {
      localStorage.setItem(DATASET_KEY, JSON.stringify({ csv: csvText, fileName, importedAt }))
    } catch {
      // Storage full: the dataset still works until the tab is closed, but an
      // older saved import must not come back on refresh instead of this one
      saved = false
      try {
        localStorage.removeItem(DATASET_KEY)
      } catch {
        /* ignore */
      }
    }
    const latest = listMonths(records).at(-1)
    setDataset({ records, source: { kind: 'imported', fileName, importedAt } })
    if (latest) setFilters({ propertyId: 'all', period: { month: latest, mode: 'month' } })
    return saved
  }, [])

  const resetToDemo = useCallback(() => {
    localStorage.removeItem(DATASET_KEY)
    setDataset({ records: demoRecords, source: { kind: 'demo' } })
    setFilters({ propertyId: 'all', period: { month: DEFAULT_MONTH, mode: 'month' } })
  }, [])

  const value: DataContextValue = {
    records: dataset.records,
    source: dataset.source,
    properties,
    months,
    propertyId: filters.propertyId,
    setPropertyId,
    period: filters.period,
    setMonth,
    setMode,
    importDataset,
    resetToDemo,
  }
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside DataProvider')
  return ctx
}

/**
 * Everything a page needs for the current filters: the records in scope,
 * the months in the period, and human-readable labels.
 */
export function useScope(propertyOverride?: string) {
  const { records, properties, months, propertyId: globalProperty, period } = useData()
  const propertyId = propertyOverride ?? globalProperty
  return useMemo(() => {
    const periodMonths = monthsInPeriod(period, months)
    const property = properties.find((p) => p.id === propertyId)
    const propertyRecords = filterRecords(records, { propertyId })
    const periodRecords = filterRecords(propertyRecords, { months: periodMonths })
    const periodLabel =
      period.mode === 'month' ? formatMonth(period.month) : `Year to date through ${formatMonth(period.month)}`
    return {
      propertyId,
      property,
      period,
      periodMonths,
      /** Buildings missing months in this period (left out of those months' totals) */
      gaps: coverageGaps(propertyRecords, periodMonths),
      periodEnd: period.month,
      propertyRecords,
      periodRecords,
      periodLabel,
      scopeLabel: property ? property.name : 'The portfolio',
    }
  }, [records, properties, months, propertyId, period])
}
