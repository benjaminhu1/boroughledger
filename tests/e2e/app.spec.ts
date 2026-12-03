import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// Collect console errors on every page; each test fails if any appear.
let consoleErrors: string[] = []
test.beforeEach(async ({ page }) => {
  consoleErrors = []
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  page.on('pageerror', (e) => consoleErrors.push(e.message))
})
test.afterEach(() => {
  expect(consoleErrors, 'browser console errors').toEqual([])
})

const kpi = (page: Page, label: string) => page.locator('div', { has: page.getByText(label, { exact: true }) }).locator('p.num').first()

test('overview shows KPIs, charts, table and flags with no NaN', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Portfolio overview' })).toBeVisible()
  await expect(kpi(page, 'Operating income')).toHaveText('$424,430')
  await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible()
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
  const text = await page.locator('main').innerText()
  expect(text).not.toMatch(/NaN|Infinity|undefined/)
})

test('property and period filters change the numbers', async ({ page }) => {
  await page.goto('/')
  const income = kpi(page, 'Operating income')
  const before = await income.innerText()
  await page.getByRole('combobox', { name: 'Property' }).selectOption({ label: 'Riverside House' })
  await expect(income).not.toHaveText(before)
  await expect(page.getByText('Riverside House, November 2026')).toBeVisible()
  const riversideNov = await income.innerText()
  await page.getByRole('combobox', { name: 'Reporting month' }).selectOption('2026-10')
  await expect(income).not.toHaveText(riversideNov)
  await page.getByRole('button', { name: 'YTD' }).click()
  await expect(page.getByText(/Year to date through October 2026/).first()).toBeVisible()
})

test('performance table sorts and opens property details', async ({ page }) => {
  await page.goto('/')
  const firstCell = page.getByRole('table', { name: /Property performance/ }).locator('tbody tr').first().locator('td').first()
  await expect(firstCell).toHaveText('Riverside House') // default: worst surplus variance first
  await page.getByRole('button', { name: 'Property', exact: true }).click()
  await expect(firstCell).toHaveText('Astoria Gardens') // A to Z
  await page.getByRole('button', { name: 'Property', exact: true }).click()
  await expect(firstCell).toHaveText('Riverside House') // Z to A
  await page.getByRole('link', { name: 'Parkview Commons' }).first().click()
  await expect(page).toHaveURL(/\/properties\/PKV$/)
  await expect(page.getByRole('heading', { name: 'Parkview Commons', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Monthly trend' })).toBeVisible()
})

test('clicking a financial flag opens the related view', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Show all \d+ flags/ }).click()
  await page.getByRole('link', { name: /Low collection rate.*Hamilton Terrace/s }).click()
  await expect(page).toHaveURL(/\/collections$/)
  await expect(page.getByRole('combobox', { name: 'Property' })).toHaveValue('HMT')
  await expect(page.getByRole('heading', { name: 'Collections', level: 1 })).toBeVisible()
})

test('every navigation link works', async ({ page }) => {
  await page.goto('/')
  for (const [name, heading] of [
    ['Properties', 'Properties'],
    ['Financial reports', 'Financial reports'],
    ['Budget vs. actual', 'Budget vs. actual'],
    ['Collections', 'Collections'],
    ['Data management', 'Data management'],
    ['Overview', 'Portfolio overview'],
  ]) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  }
})

test('export report downloads a valid CSV', async ({ page }) => {
  await page.goto('/')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export report' }).click()])
  const csv = readFileSync(await download.path(), 'utf8')
  const lines = csv.trim().split(/\r?\n/)
  expect(lines[0]).toContain('operating_income')
  expect(lines).toHaveLength(8) // header + 6 properties + portfolio total
  expect(lines.at(-1)).toContain('Portfolio total')
  expect(lines.at(-1)).toContain('424430')
})

test('statement and budget pages export CSV', async ({ page }) => {
  await page.goto('/reports')
  await expect(page.getByRole('rowheader', { name: 'Total operating income' })).toBeVisible()
  let [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
  expect(readFileSync(await download.path(), 'utf8')).toContain('Total operating expenses')
  await page.goto('/budget')
  await page.getByRole('combobox', { name: 'Variance' }).selectOption('unfavorable')
  await expect(page.getByRole('table', { name: /by category/ }).getByText('Favorable', { exact: true })).toHaveCount(0)
  ;[download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
  expect(readFileSync(await download.path(), 'utf8')).toContain('favorable_variance')
})

test('importing valid CSV replaces the data; reset restores the demo', async ({ page }) => {
  // Build a two-property file from the demo data
  const demo = readFileSync('src/data/demo-data.csv', 'utf8').trim().split('\n')
  const subset = [demo[0], ...demo.slice(1).filter((l) => l.startsWith('LNX,') || l.startsWith('PKV,'))].join('\n')

  await page.goto('/data')
  await page.getByTestId('csv-input').setInputFiles({ name: 'two-buildings.csv', mimeType: 'text/csv', buffer: Buffer.from(subset) })
  await expect(page.getByText('Valid records')).toBeVisible()
  await page.getByRole('button', { name: 'Load 22 records' }).click()
  await expect(page.getByText(/Loaded 22 records/)).toBeVisible()

  await page.reload() // imported data persists across refresh
  await expect(page.getByText('two-buildings.csv').first()).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('combobox', { name: 'Property' }).locator('option')).toHaveCount(3) // All + 2
  await expect(page.getByText('Imported data')).toBeVisible()

  await page.goto('/data')
  await page.getByRole('button', { name: 'Reset to demo data' }).click()
  await expect(page.getByText('Demo data restored.')).toBeVisible()
  await page.goto('/')
  await expect(kpi(page, 'Operating income')).toHaveText('$424,430')
})

test('importing invalid CSV shows row-level errors and does not load', async ({ page }) => {
  const demo = readFileSync('src/data/demo-data.csv', 'utf8').trim().split('\n')
  const bad = [demo[0], demo[1].replace('2026-01', '2026-13'), demo[2].replace(',Cooperative,', ',Rental,'), demo[3]].join('\n')
  await page.goto('/data')
  await page.getByTestId('csv-input').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from(bad) })
  await expect(page.getByText(/Invalid month "2026-13"/)).toBeVisible()
  await expect(page.getByText(/Unsupported property type "Rental"/)).toBeVisible()
  await expect(page.getByText('Not loaded: fix errors and upload again')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Load / })).toHaveCount(0)
})

test('properties search shows an empty state', async ({ page }) => {
  await page.goto('/properties')
  await page.getByLabel('Search properties').fill('zzz')
  await expect(page.getByText('No properties match')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search and filters' }).click()
  await expect(page.getByRole('link', { name: /Lenox Court/ })).toBeVisible()
})

test('mobile navigation drawer works without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/properties', '/properties/HMT', '/reports', '/budget', '/collections', '/data', '/']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0)
  }
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('link', { name: 'Budget vs. actual' }).click()
  await expect(page.getByRole('heading', { name: 'Budget vs. actual', level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('unknown routes show a not-found page', async ({ page }) => {
  await page.goto('/nope')
  await expect(page.getByText('Page not found')).toBeVisible()
  await page.goto('/properties/XYZ')
  await expect(page.getByText('Property not found')).toBeVisible()
})

test('theme toggle pins light or dark, survives a reload, and can follow the system again', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const html = page.locator('html')
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const lightBg = await bg()
  const toggle = page.getByRole('group', { name: 'Color theme' })
  await toggle.getByRole('button', { name: 'Dark theme' }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  expect(await bg()).not.toBe(lightBg)
  // The saved choice is applied by theme-init.js before the app loads
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(toggle.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true')
  await toggle.getByRole('button', { name: 'Match system theme' }).click()
  await expect(html).not.toHaveAttribute('data-theme', /.*/)
  expect(await bg()).toBe(lightBg)
  // On phones the toggle lives in the navigation menu
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(toggle).toBeHidden()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('button', { name: 'Light theme' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')
})
