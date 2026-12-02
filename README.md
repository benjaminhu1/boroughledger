# BoroughLedger

**Financial clarity, building by building.**

BoroughLedger is a financial analytics dashboard for property managers who run residential co-ops and condominiums in New York City. It turns monthly building financials (income, expenses, budgets, collections and balances) into a portfolio view that shows which buildings need attention and why.

It is a personal portfolio project. Every building and figure in the demo is fictional.

![Portfolio overview](docs/screenshots/desktop-overview.png)

**Live demo: [boroughledger.vercel.app](https://boroughledger.vercel.app)**. It opens on the fictional demo data; no sign-in is needed.

## Why I built it

I study Finance and Computer Science at the University of Rochester. Property managers often review building finances across many spreadsheets: one per building, plus budgets, plus an arrears report. That makes it slow to answer basic questions, like which building went over budget this month or where collections are slipping.

I wanted to see whether a small, careful web app could answer those questions straight from a single CSV, while getting the accounting conventions right. Some examples: weighting the collection rate by dollars, keeping capital spending out of the operating surplus, and treating bank balances as snapshots rather than amounts to add up.

## Features

- **Portfolio overview:** operating income, expenses, surplus and collection rate against budget, plus receivables, operating cash, reserves and capital spending. It also has a six-month income vs expense chart, an expense breakdown, a sortable property performance table and a "Needs attention" panel.
- **Automated financial flags:** rule-based checks (not predictions) for expenses over 10% above budget, operating deficits, income more than 5% below budget, collection rate under 95%, repairs over 15% above budget, and reserves below a building's minimum. Each flag shows the actual value, the target and a one-line explanation, and links to the relevant view.
- **Properties:** searchable building cards and a detail page per building, with an 11-month trend, expenses vs budget by category, balances and flags.
- **Financial reports:** an operating statement with actual, budget, favorable variance and prior month, available as month or year to date. It has a printable layout and CSV export.
- **Budget vs. actual:** variance by category and by property, filterable by category and favorable/unfavorable, with the sign convention spelled out on screen.
- **Collections:** charges billed vs collected, receivables aging (0–30, 31–60, 61–90, 90+), and this month's unpaid charges kept separate from arrears carried over.
- **Data management:** drag-and-drop CSV import with row-level validation, a preview, a sample dataset, a blank template and a reset button. Files are processed in the browser and never uploaded.
- **Management summary:** a short written report built from the active data by fixed rules, which you can copy or download. No language model is involved.

## Screenshots

These are captured from the running app by the Playwright suite (`tests/e2e/screenshots.spec.ts`), so they match the current code.

| Property detail | Financial report |
| --- | --- |
| ![Property detail page for a fictional condominium](docs/screenshots/desktop-property-detail.png) | ![Operating statement with budget and prior-month columns](docs/screenshots/desktop-reports.png) |

| Budget vs. actual | Collections |
| --- | --- |
| ![Budget variance by category and by property](docs/screenshots/desktop-budget.png) | ![Collections with receivables aging](docs/screenshots/desktop-collections.png) |

<p>
  <img src="docs/screenshots/mobile-overview.png" alt="Overview on a phone-sized screen" width="260">
  &nbsp;
  <img src="docs/screenshots/mobile-reports.png" alt="Financial report on a phone-sized screen" width="260">
</p>

Tablet and phone versions of every page are in [docs/screenshots](docs/screenshots).

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS 4 · Recharts · Papa Parse · Lucide icons · Geist font · Vitest · Playwright. There is no backend: everything runs client-side, and `localStorage` keeps an imported file and your filters between visits.

## Run it locally

```bash
git clone https://github.com/benjaminhu1/boroughledger.git
cd boroughledger
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm test           # unit tests (Vitest)
npm run reconcile  # recompute key figures from the raw CSV and compare with the app
npx playwright install chromium   # once
npm run test:e2e   # browser tests + screenshots (builds and serves the app)
```

Node 20 or newer is required.

## Using the demo data

The app opens on the demo dataset: six fictional buildings in Manhattan, Brooklyn and Queens, January to November 2026, defaulting to November. Use the header to pick a building, a month, or year to date. All numbers, charts and flags update together.

## Uploading your own CSV

1. Go to **Data management** and download the blank template (or the sample dataset as a worked example).
2. Fill in one row per building per month. Months use `YYYY-MM`. Amounts may include `$` and commas. Expenses are positive numbers.
3. Drag the file onto the upload area. If there are errors, the app lists each row and column that needs fixing and does not load the file.
4. Select **Load N records**. Every page now uses your data. **Reset to demo data** brings the demo back.

Optional columns (aging buckets, bank balances, reserve target, capital expenditures, delinquent accounts) can be left out. The related metrics then show as unavailable rather than as zero. The column list is in [docs/DATASET.md](docs/DATASET.md).

## Financial metrics

| Metric | How it is calculated |
| --- | --- |
| Operating income | Maintenance charges (co-op) + common charges (condo) + parking/storage + laundry + other income |
| Operating expenses | Payroll + utilities + repairs + insurance + property taxes + management fees + administrative |
| Operating surplus | Operating income − operating expenses. Capital expenditures are reported separately and are not deducted. |
| Surplus margin | Surplus ÷ operating income. N/A when income is zero. |
| Favorable variance | Income: actual − budget. Expenses: budget − actual. Positive means better than budget. |
| % variance | Favorable variance ÷ \|budget\|. N/A when the budget is zero (e.g. property tax for condos, whose owners are taxed directly). |
| Collection rate | Current-period payments ÷ charges billed. For several buildings the dollars are summed first; percentages are never averaged. |
| Outstanding receivables | Sum of the four aging buckets |
| Balances | Receivables, operating cash and reserves are month-end snapshots. Multi-month views use each building's latest month, never a sum across months. |

The project uses operating surplus rather than investor metrics like NOI or cap rate, because co-ops and condos are run to break even for their owners rather than to produce a return.

## How it is organized

```
src/
  lib/finance.ts      all financial calculations (pure functions)
  lib/alerts.ts       rule-based flags and thresholds
  lib/validation.ts   CSV row validation; lib/csv.ts parsing and download helpers
  lib/summary.ts      rule-based management summary
  lib/exports.ts      CSV exports (reuse the same summaries as the screens)
  state/DataContext   active dataset + global filters
  pages/              one component per view
  components/         layout, charts, tables, dashboard widgets, UI primitives
  data/demo-data.csv  bundled demo dataset (generated by scripts/generate-demo-data.ts)
tests/                Vitest unit tests; tests/e2e Playwright tests
```

The demo dataset goes through the same CSV parser and validator as an uploaded file, so the import path is exercised on every page load. To add a backend later, `DataContext` is the single place that would fetch records instead of parsing a bundled file.

## Testing

Latest full run, on the released code: **71/71 unit tests passed, 36/36 browser tests passed, 66/66 reconciliation checks passed**, and the production build succeeded with no browser console errors. The browser suite (except the screenshot capture) also passes against the live Vercel site, 33/33, including the production security headers. To repeat that, run `BASE_URL=https://boroughledger.vercel.app npx playwright test tests/e2e/app.spec.ts tests/e2e/qa.spec.ts`.

- **Unit tests (71):** calculations against a hand-checkable fixture ($100k income, $70k expenses, $65k budget, giving a $30k surplus, 30% margin and −$5,000 / −7.69% expense variance), variance signs, zero budgets, the weighted collection rate, latest-month balances, missing data, every alert rule and its boundary, and CSV validation errors. Another test checks that the demo dataset raises the intended flags and that portfolio totals equal the sum of the buildings.
- **Browser tests (36):** filters change the numbers, sorting, row and flag navigation, every sidebar link, all three CSV exports, valid import (including surviving a refresh), reset, invalid import errors, empty states, the mobile drawer, no horizontal overflow at 390px on any page, and no browser console errors.
- **QA review:** `tests/e2e/qa.spec.ts` tries to break the app: malformed, duplicate and Excel-saved files, zero budgets, missing months, formula injection, corrupt saved state, and refreshing on every page. It also checks that the screen matches the downloaded files. `npm run reconcile` recomputes the key figures from the raw CSV without using the app's code. The findings, fixes and remaining limitations are in [docs/QA_REVIEW.md](docs/QA_REVIEW.md).
- **Security headers:** `vercel.json` sets a Content-Security-Policy with `connect-src 'self'`, so the browser itself blocks any request to an outside server. `vite preview` serves the same headers, so the browser tests run under them.

## Known limitations

- This is simplified demonstration analytics, not accounting software. Reports are unaudited, and there is no general ledger, accruals beyond billed charges, or reconciliation.
- Income budgets exist only as a total; individual income lines have no budget.
- Delinquent account counts in the demo data are estimated from balances, since there are no resident-level records by design.
- Prior-period comparison covers the previous month only; there is no prior-year comparison.
- No Excel import yet. Save as CSV first.
- No authentication or multi-user support; data lives in your browser, unencrypted in `localStorage`.
- If a building is missing months in the selected period, those months are left out of the totals and a notice says so. They are never counted as zero.
- More edge cases are listed in [docs/QA_REVIEW.md](docs/QA_REVIEW.md#remaining-limitations).

## Future improvements

- Prior-year and trailing-twelve-month comparisons
- Excel (.xlsx) import
- A reserve study view projecting reserve balances against planned capital work
- A small backend (e.g. Postgres) so a management team can share one dataset
- Budget forecasting for the rest of the year based on year-to-date run rate

## Credits

- Charts by [Recharts](https://recharts.org) (MIT), icons by [Lucide](https://lucide.dev) (ISC), font [Geist](https://vercel.com/font) (SIL OFL), CSV parsing by [Papa Parse](https://www.papaparse.com) (MIT).
- Layout ideas were informed by public dashboard examples such as Tremor and shadcn/ui; no code or assets were copied.
- BoroughLedger is not affiliated with any property management company and uses no real building data.

## AI disclosure

I built this project with Claude Code (Anthropic) as an AI-assisted development tool. It generated much of the code, tests and documentation from my specification. I reviewed the financial logic and tests, and [PROJECT_WALKTHROUGH.md](PROJECT_WALKTHROUGH.md) is my study guide for understanding and verifying how it works.

## Data notice

All data in this repository is synthetic. Building names, unit counts and financial figures are fictional and generated by a seeded script.
