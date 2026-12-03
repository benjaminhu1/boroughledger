import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Chip, Select, SegmentedControl } from '../ui/primitives'
import { Download } from '../ui/icons'
import { useData, useScope } from '../../state/DataContext'
import { formatMonth } from '../../lib/formatters'
import { downloadText } from '../../lib/csv'
import { fileSlug, propertySummaryCsv } from '../../lib/exports'

/** The global filters: building, reporting month, month or year to date. */
function ScopeControls() {
  const { properties, months, propertyId, setPropertyId, period, setMonth, setMode } = useData()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const onPropertyChange = (id: string) => {
    setPropertyId(id)
    // On the properties pages, the selector opens (or switches) a building
    if (pathname.startsWith('/properties')) navigate(id === 'all' ? '/properties' : `/properties/${id}`)
  }

  return (
    <>
      <Select label="Property" hideLabel value={propertyId} onChange={(e) => onPropertyChange(e.target.value)} className="col-span-2 min-w-0 sm:w-52">
        <option value="all">All properties ({properties.length})</option>
        {properties.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      <Select label="Reporting month" hideLabel value={period.month} onChange={(e) => setMonth(e.target.value)} className="min-w-0 sm:w-[150px]">
        {[...months].reverse().map((m) => (
          <option key={m} value={m}>
            {formatMonth(m)}
          </option>
        ))}
      </Select>
      <SegmentedControl
        className="w-full sm:w-auto sm:shrink-0"
        label="Reporting period"
        value={period.mode}
        onChange={setMode}
        options={[
          { value: 'month', label: 'Month', title: 'The selected month only' },
          { value: 'ytd', label: 'YTD', title: 'January through the selected month' },
        ]}
      />
    </>
  )
}

function ExportReport() {
  const scope = useScope()
  const exportSummary = () => {
    const csv = propertySummaryCsv(scope.periodRecords, scope.periodLabel, scope.periodEnd, scope.gaps)
    downloadText(`boroughledger-${fileSlug(scope.property?.name ?? 'portfolio', scope.periodLabel)}.csv`, csv)
  }
  return (
    <Button onClick={exportSummary} disabled={scope.periodRecords.length === 0} title="Download the property summary for this selection as CSV">
      <Download />
      Export report
    </Button>
  )
}

/**
 * Page header row: title and the demo-data chip on the left; on the right,
 * page actions and the global filters in one group. Pages that do not depend
 * on the filters (data management) pass scoped={false}.
 */
export function PageHeader({ title, meta, actions, scoped = true, back }: {
  title: string
  meta?: ReactNode
  actions?: ReactNode
  scoped?: boolean
  back?: ReactNode
}) {
  const { source } = useData()
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {back}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.025em] text-ink">{title}</h1>
          {source.kind === 'demo' ? (
            <Chip title="Fictional buildings and synthetic figures">Demo data</Chip>
          ) : (
            <Chip title={`Active file: ${source.fileName}`}>Imported data</Chip>
          )}
        </div>
        {meta && <p className="mt-1 text-[13px] text-muted">{meta}</p>}
      </div>
      {/* Phones: building on its own row, then month and period, then the buttons sharing a row */}
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center print:hidden">
        {scoped && <ScopeControls />}
        <div className="col-span-2 flex gap-2 max-sm:[&>button]:flex-1 sm:contents">
          {actions}
          {scoped && <ExportReport />}
        </div>
      </div>
    </div>
  )
}
