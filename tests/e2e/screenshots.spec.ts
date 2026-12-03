import { test } from '@playwright/test'

// Captures README/QA screenshots into docs/screenshots.
// Run: npx playwright test screenshots
const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]
const PAGES = [
  { name: 'overview', path: '/' },
  { name: 'properties', path: '/properties' },
  { name: 'property-detail', path: '/properties/RVH' },
  { name: 'reports', path: '/reports' },
  { name: 'budget', path: '/budget' },
  { name: 'collections', path: '/collections' },
  { name: 'data', path: '/data' },
]

for (const size of SIZES) {
  test(`screenshots at ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    for (const p of PAGES) {
      // Start each page from the default filters (portfolio, November 2026)
      await page.goto('/data')
      await page.evaluate(() => localStorage.clear())
      await page.goto(p.path)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(900) // let chart animations settle
      await page.screenshot({ path: `docs/screenshots/${size.name}-${p.name}.png`, fullPage: size.name !== 'desktop' || p.name !== 'overview' })
    }
    if (size.name === 'desktop') {
      await page.evaluate(() => localStorage.clear())
      await page.goto('/')
      await page.waitForTimeout(900)
      await page.screenshot({ path: 'docs/screenshots/desktop-overview-full.png', fullPage: true })
      // Dark theme, picked with the toggle
      await page.getByRole('button', { name: 'Dark theme' }).click()
      await page.waitForTimeout(300)
      await page.screenshot({ path: 'docs/screenshots/desktop-overview-dark.png' })
    }
  })
}
