/**
 * Adversarial QA: malformed and edge-case imports, reconciliation between the
 * screen and the downloaded files, refresh behaviour and console hygiene.
 */
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

let consoleErrors: string[] = []
test.beforeEach(async ({ page }) => {
  consoleErrors = []
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  page.on('pageerror', (e) => consoleErrors.push(e.message))
})
test.afterEach(() => {
  expect(consoleErrors, 'browser console errors').toEqual([])
})

const DEMO = readFileSync('src/data/demo-data.csv', 'utf8').trim().split('\n')
const HEADER = DEMO[0].split(',')
const col = (name: string) => HEADER.indexOf(name)

/** Rewrite cells in the demo rows: fn gets the cells and may mutate them. */
function demoWith(filter: (cells: string[]) => boolean, fn: (cells: string[]) => void = () => {}) {
  const rows = DEMO.slice(1)
    .map((l) => l.split(','))
    .filter(filter)
  rows.forEach(fn)
  return [DEMO[0], ...rows.map((r) => r.join(','))].join('\n')
}

async function upload(page: Page, name: string, text: string) {
  await page.goto('/data')
  await page.getByTestId('csv-input').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) })
}

async function uploadAndLoad(page: Page, name: string, text: string) {
  await upload(page, name, text)
  await page.getByRole('button', { name: /^Load \d+ records/ }).click()
  await expect(page.getByText(/Loaded \d+ records/)).toBeVisible()
}

async function download(page: Page, button: string) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()])
  return readFileSync(await d.path(), 'utf8')
}

const mainText = (page: Page) => page.locator('main').innerText()

test.describe('malformed files are rejected with a clear reason', () => {
  const cases: [string, string, RegExp][] = [
    ['empty.csv', '', /no data rows|Missing required column/],
    ['header-only.csv', DEMO[0], /headers but no data rows/],
    ['not-a-table.csv', 'hello world\nthis is not a csv', /Missing required column/],
    ['missing-column.csv', demoWith(() => true).replace(',payroll_expense', ''), /Missing required column.*payroll_expense/],
    ['bad-number.csv', demoWith((c) => c[0] === 'LNX' && c[5] === '2026-01', (c) => (c[col('payroll_expense')] = '12k')), /payroll_expense must be a number/],
    ['negative.csv', demoWith((c) => c[0] === 'LNX' && c[5] === '2026-01', (c) => (c[col('utilities_expense')] = '-50')), /cannot be negative/],
    ['blank-required.csv', demoWith((c) => c[0] === 'LNX' && c[5] === '2026-01', (c) => (c[col('charges_billed')] = '')), /charges_billed is blank/],
    ['extra-field.csv', DEMO[0] + '\n' + DEMO[1] + ',999', /CSV format problem/],
  ]
  for (const [name, text, message] of cases) {
    test(name, async ({ page }) => {
      await upload(page, name, text)
      await expect(page.getByText(message).first()).toBeVisible()
      await expect(page.getByRole('button', { name: /^Load / })).toHaveCount(0)
    })
  }

  test('non-CSV and Excel files are refused before parsing', async ({ page }) => {
    await page.goto('/data'); await page.getByTestId('csv-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('whatever') })
    await expect(page.getByText(/is not a CSV file/)).toBeVisible()
    await upload(page, 'book.xlsx', 'PK')
    await expect(page.getByText(/Excel files are not supported yet/)).toBeVisible()
  })
})

test('duplicate property-month rows are rejected', async ({ page }) => {
  const dup = demoWith((c) => c[0] === 'LNX') + '\n' + DEMO.find((l) => l.startsWith('LNX,') && l.includes(',2026-03,'))
  await upload(page, 'dupes.csv', dup)
  await expect(page.getByText(/Duplicate record for LNX in 2026-03/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Load / })).toHaveCount(0)
})

test('a file saved by Excel (UTF-8 BOM, CRLF, quoted $ amounts) imports', async ({ page }) => {
  const rows = demoWith((c) => c[0] === 'PKV').split('\n')
  const excel = '﻿' + [rows[0], ...rows.slice(1).map((l) => l.replace(/,(\d{4,}),/, ',"$$$1.00",'))].join('\r\n') + '\r\n'
  await upload(page, 'excel-export.csv', excel)
  await expect(page.getByRole('button', { name: 'Load 11 records' })).toBeVisible()
})

test('zero budgets show N/A, never Infinity or NaN, and raise no budget flags', async ({ page }) => {
  const zero = demoWith(
    (c) => c[0] === 'LNX',
    (c) => {
      for (const h of HEADER) if (h.endsWith('_budget') || h === 'budgeted_operating_income') c[col(h)] = '0'
    },
  )
  await uploadAndLoad(page, 'zero-budgets.csv', zero)
  for (const path of ['/', '/budget', '/reports', '/properties/LNX']) {
    await page.goto(path)
    const text = await mainText(page)
    expect(text, path).not.toMatch(/NaN|Infinity|undefined/)
  }
  await page.goto('/budget')
  await expect(page.getByText('N/A').first()).toBeVisible()
  await page.goto('/')
  // No variance is invented against an implied $0 budget, and no budget flags fire
  await expect(page.getByText('No budget').first()).toBeVisible()
  await expect(page.getByRole('link', { name: /over budget|below budget/i })).toHaveCount(0)
  await page.goto('/properties')
  await expect(page.getByRole('link', { name: /Lenox Court/ }).getByText('No budget')).toBeVisible()
})

test('a building with no row for the selected month is called out, not silently dropped', async ({ page }) => {
  // Hamilton Terrace stops reporting after October
  const gap = demoWith((c) => !(c[0] === 'HMT' && c[5] === '2026-11'))
  await uploadAndLoad(page, 'missing-month.csv', gap)
  for (const path of ['/', '/reports', '/budget', '/collections']) {
    await page.goto(path)
    await expect(page.getByText(/Hamilton Terrace has no data for November 2026/), path).toBeVisible()
  }
  // The downloaded report carries the same disclosure
  await page.goto('/')
  expect(await download(page, 'Export report')).toContain('Hamilton Terrace has no data for November 2026')
  // Year to date: 10 of 11 months
  await page.getByRole('button', { name: 'YTD' }).click()
  await expect(page.getByText(/Hamilton Terrace is missing 1 of 11 months \(Nov\)/)).toBeVisible()
  // A complete file shows no notice
  await page.goto('/data')
  await page.getByRole('button', { name: 'Reset to demo data' }).click()
  await page.goto('/')
  await expect(page.getByText('Incomplete data.')).toHaveCount(0)
})

test('an empty selection shows an empty state, not zeros', async ({ page }) => {
  // Riverside only has data through June; pick it, then a later month
  const partial = demoWith((c) => c[0] !== 'RVH' || c[5] <= '2026-06')
  await uploadAndLoad(page, 'partial.csv', partial)
  await page.goto('/')
  await page.getByRole('combobox', { name: 'Property' }).selectOption({ label: 'Riverside House' })
  await expect(page.getByText('No records for this selection')).toBeVisible()
  for (const path of ['/reports', '/budget', '/collections']) {
    await page.goto(path)
    await expect(page.getByText('No records for this selection')).toBeVisible()
    await expect(page.getByText('$0', { exact: true })).toHaveCount(0)
  }
})

test('exported CSV text cannot run as a spreadsheet formula', async ({ page }) => {
  const evil = demoWith(
    (c) => c[0] === 'LNX',
    (c) => (c[col('property_name')] = '=HYPERLINK("http://example.invalid";"x")'),
  )
  // Commas inside the formula would split the CSV row, so quote the cell
  const quoted = evil.replace(/=HYPERLINK\("http:\/\/example.invalid";"x"\)/g, '"=HYPERLINK(""http://example.invalid"";""x"")"')
  await uploadAndLoad(page, 'formula.csv', quoted)
  await page.goto('/')
  const csv = await download(page, 'Export report')
  expect(csv).not.toMatch(/(^|,)"?=HYPERLINK/m)
  expect(csv).toContain("'=HYPERLINK")
})

test('overview figures match the downloaded report', async ({ page }) => {
  await page.goto('/')
  const csv = await download(page, 'Export report')
  const [h, ...rows] = csv.trim().split(/\r?\n/)
  const head = h.split(',')
  const total = Object.fromEntries(head.map((k, i) => [k, rows.at(-1)!.split(',')[i]]))
  const money = (n: string) => '$' + Math.round(Number(n)).toLocaleString('en-US')
  const text = await mainText(page)
  expect(text).toContain(money(total.operating_income))
  expect(text).toContain(money(total.operating_expenses))
  expect(text).toContain(money(total.operating_surplus))
  expect(text).toContain(`${Number(total.collection_rate_pct).toFixed(1)}%`)
  expect(text).toContain(money(total.outstanding_receivables))
})

test('statement on screen matches the statement CSV line by line', async ({ page }) => {
  await page.goto('/reports')
  const csv = await download(page, 'Export CSV')
  const lines = csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(','))
  const table = page.getByRole('table', { name: /Operating statement/ })
  for (const label of ['Total operating income', 'Total operating expenses', 'Payroll and staffing', 'Repairs and maintenance']) {
    const row = lines.find((l) => l[1] === label)!
    const actual = Number(row[2])
    const onScreen = await table.getByRole('row', { name: new RegExp(`^${label}`) }).locator('td').first().innerText()
    expect(onScreen, label).toBe('$' + Math.round(actual).toLocaleString('en-US'))
    expect(Number.isInteger(actual * 100) || Math.abs(actual * 100 - Math.round(actual * 100)) < 1e-6, `${label} has at most 2 decimals`).toBe(true)
  }
})

test('filters and imported data survive a refresh on every page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox', { name: 'Property' }).selectOption({ label: 'Hamilton Terrace' })
  await page.getByRole('combobox', { name: 'Reporting month' }).selectOption('2026-08')
  await page.getByRole('button', { name: 'YTD' }).click()
  for (const path of ['/budget', '/collections', '/reports']) {
    await page.goto(path)
    await page.reload()
    await expect(page.getByRole('combobox', { name: 'Property' })).toHaveValue('HMT')
    await expect(page.getByRole('combobox', { name: 'Reporting month' })).toHaveValue('2026-08')
    await expect(page.getByRole('button', { name: 'YTD' })).toHaveAttribute('aria-pressed', 'true')
  }
})

test('production security headers are served (CSP blocks outside connections)', async ({ page }) => {
  const res = await page.goto('/')
  const csp = res!.headers()['content-security-policy']
  expect(csp).toContain("connect-src 'self'")
  expect(csp).toContain("frame-ancestors 'none'")
  expect(res!.headers()['x-content-type-options']).toBe('nosniff')
  // The app still works under the policy (any CSP violation would be a console error)
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
})

test('corrupt saved state in localStorage falls back to the demo', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('boroughledger:dataset', '{"csv": 42}')
    localStorage.setItem('boroughledger:filters', '{"propertyId": {"x":1}, "period": null}')
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Portfolio overview' })).toBeVisible()
  await expect(page.getByText('$424,430').first()).toBeVisible()
})

test('mobile: every page is reachable from the drawer and the drawer closes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/')
  for (const name of ['Properties', 'Financial reports', 'Budget vs. actual', 'Collections', 'Data management', 'Overview']) {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const drawer = page.getByRole('dialog', { name: 'Navigation' })
    await drawer.getByRole('link', { name }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, name).toBeLessThanOrEqual(0)
  }
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
