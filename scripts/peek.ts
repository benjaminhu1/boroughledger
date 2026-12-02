// Dev helper: prints alerts and property totals for a month of the demo data.
// Usage: npx vite-node scripts/peek.ts [YYYY-MM]
import { readFileSync } from 'node:fs'
import { parseFinancialCsv } from '../src/lib/csv'
import { generateAlerts } from '../src/lib/alerts'
import { filterRecords, summarize, summarizeByProperty } from '../src/lib/finance'

const month = process.argv[2] ?? '2026-11'
const { records } = parseFinancialCsv(readFileSync('src/data/demo-data.csv', 'utf8'))
const rs = filterRecords(records, { months: [month] })
for (const a of generateAlerts(rs, month, month)) console.log(a.severity, a.propertyName, '|', a.category, '|', a.explanation)
for (const p of summarizeByProperty(rs, month)) {
  const s = p.summary
  console.log(p.property.name, Math.round(s.operatingIncome), Math.round(s.operatingExpenses), Math.round(s.surplus), s.collectionRate?.toFixed(1), s.balances.reserveFund.value)
}
const s = summarize(rs, month)
console.log('TOTAL', s.operatingIncome, s.operatingExpenses, s.surplus, s.collectionRate?.toFixed(2))
console.log('YTD alerts:')
for (const a of generateAlerts(filterRecords(records, {}), 'YTD', '2026-11')) console.log(' ', a.propertyName, '|', a.category)
