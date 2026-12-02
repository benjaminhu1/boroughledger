import { useRef, useState, type DragEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, FileDown, FileUp, RotateCcw, Upload, XCircle } from 'lucide-react'
import demoCsv from '../data/demo-data.csv?raw'
import { useData } from '../state/DataContext'
import { BLANK_TEMPLATE, downloadText, parseFinancialCsv } from '../lib/csv'
import { listMonths, listProperties } from '../lib/finance'
import { formatMonth } from '../lib/formatters'
import { Button, Card, CardHeader, PageHeader, StatusTag, cx } from '../components/ui/primitives'

type Parsed = ReturnType<typeof parseFinancialCsv> & { fileName: string; text: string }

const MAX_BYTES = 5 * 1024 * 1024
const PREVIEW_COLUMNS = ['property_id', 'property_name', 'property_type', 'month', 'charges_billed', 'current_charges_collected', 'payroll_expense', 'utilities_expense']

export function DataPage() {
  const { records, source, importDataset, resetToDemo } = useData()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const months = listMonths(records)
  const properties = listProperties(records)

  async function handleFile(file: File | undefined) {
    setMessage(null)
    setParsed(null)
    setFileError(null)
    if (!file) return
    if (/\.xlsx?$/i.test(file.name)) {
      setFileError('Excel files are not supported yet. In Excel, choose File > Save As > CSV (Comma delimited), then upload the .csv file.')
      return
    }
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setFileError(`“${file.name}” is not a CSV file. Upload a .csv file that uses the template headers.`)
      return
    }
    if (file.size > MAX_BYTES) {
      setFileError('The file is larger than 5 MB. Split it into smaller files or remove unused columns.')
      return
    }
    // Read and parse locally; nothing is uploaded to a server.
    const text = await file.text()
    setParsed({ ...parseFinancialCsv(text), fileName: file.name, text })
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const apply = () => {
    if (!parsed || parsed.errors.length || !parsed.records.length) return
    const saved = importDataset(parsed.records, parsed.text, parsed.fileName)
    setMessage(
      `Loaded ${parsed.records.length} records from ${parsed.fileName}. Every page now uses this dataset.` +
        (saved ? '' : ' The browser had no room to save it, so it will be gone after a refresh.'),
    )
    setParsed(null)
  }

  const reset = () => {
    resetToDemo()
    setParsed(null)
    setFileError(null)
    setMessage('Demo data restored.')
  }

  const valid = parsed && parsed.errors.length === 0 && parsed.records.length > 0
  const shownErrors = parsed?.errors.slice(0, 40) ?? []

  return (
    <>
      <PageHeader title="Data management" subtitle="Import a CSV of monthly building financials, or go back to the demo dataset. Files are processed in your browser and never uploaded." />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card aria-labelledby="active-title">
          <CardHeader id="active-title" title="Active dataset" />
          <dl className="num grid grid-cols-2 gap-y-3 px-5 pb-4 text-[13px]">
            <div className="col-span-2">
              <dt className="text-muted">Source</dt>
              <dd className="font-medium text-ink">
                {source.kind === 'demo' ? 'Demo data (fictional buildings, synthetic figures)' : source.fileName}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Records</dt>
              <dd className="font-medium text-ink">{records.length}</dd>
            </div>
            <div>
              <dt className="text-muted">Properties</dt>
              <dd className="font-medium text-ink">{properties.length}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted">Months covered</dt>
              <dd className="font-medium text-ink">
                {months.length ? `${formatMonth(months[0])} to ${formatMonth(months[months.length - 1])}` : '—'}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-line-soft px-5 py-4">
            <Button onClick={() => downloadText('boroughledger-sample-data.csv', demoCsv)}>
              <FileDown aria-hidden className="size-4" /> Download sample dataset
            </Button>
            <Button onClick={() => downloadText('boroughledger-template.csv', BLANK_TEMPLATE)}>
              <FileDown aria-hidden className="size-4" /> Download blank template
            </Button>
            <Button onClick={reset} disabled={source.kind === 'demo'}>
              <RotateCcw aria-hidden className="size-4" /> Reset to demo data
            </Button>
          </div>
        </Card>

        <Card aria-labelledby="import-title" className="xl:col-span-2">
          <CardHeader id="import-title" title="Import CSV" description="One row per property per month. Use the blank template for the expected column headers." />
          <div className="px-5 pb-5">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cx(
                'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-9 text-center transition-colors',
                dragging ? 'border-forest bg-positive-soft' : 'border-line bg-mist/40',
              )}
            >
              <Upload aria-hidden className="size-6 text-forest" />
              <p className="text-[14px] font-medium text-ink">Drag a CSV file here</p>
              <p className="text-[12.5px] text-muted">or</p>
              <Button variant="primary" onClick={() => inputRef.current?.click()}>
                <FileUp aria-hidden className="size-4" /> Choose file
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                aria-label="Choose a CSV file to import"
                data-testid="csv-input"
                onChange={(e) => {
                  handleFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>

            <div aria-live="polite" className="mt-4 flex flex-col gap-3">
              {message && (
                <p className="flex items-center gap-2 rounded-md bg-positive-soft px-3.5 py-2.5 text-[13px] text-positive">
                  <CheckCircle2 aria-hidden className="size-4 shrink-0" /> {message}
                  {message.startsWith('Loaded') && (
                    <button className="ml-auto font-medium underline" onClick={() => navigate('/')}>
                      Open overview
                    </button>
                  )}
                </p>
              )}
              {fileError && (
                <p className="flex items-start gap-2 rounded-md bg-negative-soft px-3.5 py-2.5 text-[13px] text-negative">
                  <XCircle aria-hidden className="mt-0.5 size-4 shrink-0" /> {fileError}
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      {parsed && (
        <div className="mt-4 flex flex-col gap-4">
          <Card aria-labelledby="validation-title">
            <CardHeader
              id="validation-title"
              title="Validation summary"
              description={parsed.fileName}
              action={
                valid ? (
                  <Button variant="primary" onClick={apply}>
                    Load {parsed.records.length} records
                  </Button>
                ) : (
                  <StatusTag tone="negative">Not loaded: fix errors and upload again</StatusTag>
                )
              }
            />
            <dl className="num grid grid-cols-2 gap-3 px-5 pb-4 text-[13px] sm:grid-cols-4">
              <div>
                <dt className="text-muted">Rows read</dt>
                <dd className="text-[18px] font-semibold text-ink">{parsed.rawRows.length}</dd>
              </div>
              <div>
                <dt className="text-muted">Valid records</dt>
                <dd className="text-[18px] font-semibold text-ink">{parsed.records.length}</dd>
              </div>
              <div>
                <dt className="text-muted">Errors</dt>
                <dd className={cx('text-[18px] font-semibold', parsed.errors.length ? 'text-negative' : 'text-ink')}>{parsed.errors.length}</dd>
              </div>
              <div>
                <dt className="text-muted">Warnings</dt>
                <dd className={cx('text-[18px] font-semibold', parsed.warnings.length ? 'text-warning-ink' : 'text-ink')}>{parsed.warnings.length}</dd>
              </div>
            </dl>
            {parsed.missingOptionalColumns.length > 0 && (
              <p className="mx-5 mb-4 rounded-md bg-mist px-3.5 py-2.5 text-[12.5px] text-muted">
                Optional columns not in this file: {parsed.missingOptionalColumns.join(', ')}. Related metrics will show as unavailable, not as zero.
              </p>
            )}
            {shownErrors.length > 0 && (
              <div className="border-t border-line-soft px-5 py-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-negative">
                  <XCircle aria-hidden className="size-4" /> Errors (the file is not loaded until these are fixed)
                </h3>
                <ul className="num max-h-72 space-y-1 overflow-y-auto text-[12.5px]">
                  {shownErrors.map((e, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-14 shrink-0 text-muted">{e.row === null ? 'File' : `Row ${e.row}`}</span>
                      <span className="text-ink">{e.message}</span>
                    </li>
                  ))}
                </ul>
                {parsed.errors.length > shownErrors.length && (
                  <p className="mt-2 text-[12px] text-muted">…and {parsed.errors.length - shownErrors.length} more.</p>
                )}
              </div>
            )}
            {parsed.warnings.length > 0 && (
              <div className="border-t border-line-soft px-5 py-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-warning-ink">
                  <AlertTriangle aria-hidden className="size-4" /> Warnings (the file can still be loaded)
                </h3>
                <ul className="num max-h-48 space-y-1 overflow-y-auto text-[12.5px]">
                  {parsed.warnings.slice(0, 20).map((w, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-14 shrink-0 text-muted">{w.row === null ? 'File' : `Row ${w.row}`}</span>
                      <span className="text-ink">{w.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {parsed.rawRows.length > 0 && (
            <Card aria-labelledby="preview-title" className="overflow-hidden">
              <CardHeader id="preview-title" title="Data preview" description={`First ${Math.min(10, parsed.rawRows.length)} of ${parsed.rawRows.length} rows, selected columns`} />
              <div className="relative overflow-x-auto">
                <table className="num w-full text-[12.5px]">
                  <thead>
                    <tr className="border-y border-line bg-mist/70 text-muted">
                      <th scope="col" className="px-3 py-2 pl-5 text-left font-medium">
                        Row
                      </th>
                      {PREVIEW_COLUMNS.map((c) => (
                        <th key={c} scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rawRows.slice(0, 10).map((r, i) => {
                      const hasError = parsed.errors.some((e) => e.row === i + 2)
                      return (
                        <tr key={i} className={cx('border-b border-line-soft', hasError && 'bg-negative-soft/50')}>
                          <td className="px-3 py-1.5 pl-5 text-muted">
                            {i + 2}
                            {hasError && <span className="sr-only"> (has errors)</span>}
                          </td>
                          {PREVIEW_COLUMNS.map((c) => (
                            <td key={c} className="px-3 py-1.5 whitespace-nowrap text-ink">
                              {r[c] || <span className="text-muted">blank</span>}
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      <Card aria-labelledby="format-title" className="mt-4">
        <CardHeader id="format-title" title="File format" />
        <div className="grid gap-x-8 gap-y-2 px-5 pb-5 text-[12.5px] text-muted md:grid-cols-2">
          <p>
            <span className="font-medium text-ink">Required:</span> property_id, property_name, borough, property_type (Cooperative or Condominium),
            total_units, month (YYYY-MM), the five income columns, budgeted_operating_income, seven expense columns and their *_budget columns,
            charges_billed and current_charges_collected.
          </p>
          <p>
            <span className="font-medium text-ink">Optional:</span> the four receivables aging buckets (all or none), total_receivables (checked
            against the buckets), delinquent_accounts, operating_account_balance, reserve_fund_balance, minimum_reserve_target and
            capital_expenditures.
          </p>
          <p>Amounts may include $ and commas. Blank required cells are errors; enter 0 when an amount is truly zero.</p>
          <p>Each property can appear once per month. Expenses are entered as positive numbers.</p>
        </div>
      </Card>
    </>
  )
}
