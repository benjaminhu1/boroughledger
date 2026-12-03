# BoroughLedger

A financial analytics dashboard for property managers who oversee residential co-ops and condominiums in New York City.

**Live demo: [boroughledger.vercel.app](https://boroughledger.vercel.app)**. It runs on fictional demo data, and no sign-in is required.

![Portfolio overview](docs/screenshots/desktop-overview.png)

## The problem

A property manager may oversee dozens of buildings. Each month, every building produces income and expense figures, a budget, an arrears report and bank balances, often in separate spreadsheets. The questions a manager or board needs answered are straightforward:

- Which buildings went over budget, and on what?
- Is any building running a deficit?
- Are collections slipping?
- Do reserves still meet the board's minimum?

Answering them means combining those spreadsheets by hand. BoroughLedger answers them from a single CSV of monthly building financials.

## Why I built it

I study Finance and Computer Science at the University of Rochester. I wanted a project where the hard part was getting the finance right, not drawing charts. That meant deciding what counts as operating income, keeping capital spending out of the operating result, weighting collection rates by dollars, and treating bank balances as snapshots rather than amounts that add up over time.

## Features

- **Portfolio overview:** operating income, expenses, surplus and collection rate against budget. Below them are receivables, cash, reserves and capital spending. The page also has a six-month trend, an expense breakdown and a property performance table.
- **Automated financial flags:** rule-based checks for:
  - expenses more than 10% over budget;
  - operating deficits;
  - income more than 5% below budget;
  - collection rates under 95%;
  - repairs more than 15% over budget;
  - reserves below a building's minimum.

  Each flag shows the actual figure, the target and a link to the relevant view.
- **Properties:** a searchable list of buildings, plus a detail page for each with an 11-month trend, category variances and balances.
- **Financial reports:** an operating statement with actual, budget, variance and prior month, for a single month or year to date. You can print it or export it as CSV.
- **Budget vs. actual:** variance by expense category and by property, with filters for category and favorable or unfavorable.
- **Collections:** charges billed against collected, receivables aging, and current-month arrears shown separately from older balances.
- **CSV import:** drag-and-drop upload with row-level validation and a preview. Files are processed in the browser and never uploaded.
- **Management summary:** a short written report generated from the active data by fixed rules.
- **Light and dark themes:** follows the system setting by default; a toggle in the top bar (or the phone menu) pins light or dark and remembers the choice.

## Screenshots

| Property detail | Financial report |
| --- | --- |
| ![Property detail page](docs/screenshots/desktop-property-detail.png) | ![Operating statement](docs/screenshots/desktop-reports.png) |

| Budget vs. actual | Collections |
| --- | --- |
| ![Budget variance analysis](docs/screenshots/desktop-budget.png) | ![Collections and receivables aging](docs/screenshots/desktop-collections.png) |

<p>
  <img src="docs/screenshots/mobile-overview.png" alt="Overview on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/mobile-reports.png" alt="Financial report on a phone" width="260">
</p>

![Overview in the dark theme](docs/screenshots/desktop-overview-dark.png)

Tablet and phone versions of every page are in [docs/screenshots](docs/screenshots).

## Financial methodology

| Metric | Calculation |
| --- | --- |
| Operating income | Maintenance charges (co-op) or common charges (condo), plus parking and storage, laundry and other income |
| Operating expenses | Payroll, utilities, repairs, insurance, property taxes, management fees and administrative costs |
| Operating surplus | Operating income − operating expenses. Capital expenditures are reported separately and not deducted. |
| Favorable variance | Income: actual − budget. Expenses: budget − actual. Positive means better than budget. |
| % variance | Favorable variance ÷ \|budget\|. Shown as N/A when the budget is zero. |
| Collection rate | Current-period payments ÷ charges billed. Across buildings, the dollars are summed before dividing, so the rate is weighted by size. |
| Balances | Receivables, cash and reserves are month-end snapshots. Multi-month views use each building's latest month and never add balances across months. |

Negative amounts, percentages and variances are shown in accounting parentheses, for example ($4,434). Missing optional figures are shown as unavailable, never as zero. If a building has no data for part of the selected period, the page and any exported file say so.

I used operating surplus rather than investor metrics such as NOI or cap rate. Co-ops and condos are budgeted to break even for their owners, not to produce a return.

## Architecture

BoroughLedger is a client-side React and TypeScript app with no backend:

1. CSV text is parsed with Papa Parse and checked by a validator, producing typed monthly records.
2. A React context holds the active dataset and filters.
3. Pages pass the records in scope to pure functions in `src/lib/finance.ts`.
4. Charts, tables, alerts, the summary and CSV exports all use those same functions, so they always agree.

**Stack:** React 18, TypeScript, Vite, Tailwind CSS 4, Recharts, Papa Parse, Vitest, Playwright. It is deployed on Vercel.

More detail on the data flow, calculations, validation and state is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it locally

Requires Node 20 or newer.

```bash
git clone https://github.com/benjaminhu1/boroughledger.git
cd boroughledger
npm install
npm run dev          # http://localhost:5173
```

The app opens on the demo dataset. To use your own data, go to **Data management**, download the blank template, fill in one row per building per month, and drop the file onto the upload area. The expected columns are listed in [docs/DATASET.md](docs/DATASET.md).

## Testing

| Command | What it checks | Latest result |
| --- | --- | --- |
| `npm test` | Unit tests: calculations against a hand-checkable fixture, variance signs, zero budgets, weighted collection rates, balances, alert thresholds, CSV validation | 74 / 74 passed |
| `npm run test:e2e` | Browser tests in Chromium: navigation, filters, imports, exports matching the screen, malformed files, refresh, mobile layout, theme toggle, security headers, console errors | 37 / 37 passed |
| `npm run reconcile` | Recomputes key figures from the raw CSV without the app's code and compares them with the app and its exports | 66 / 66 checks passed |
| `npm run build` | Type check and production build | Passed |

The browser suite also passes against the live site, 34 / 34, excluding the screenshot capture. To repeat that run:

```bash
BASE_URL=https://boroughledger.vercel.app npx playwright test tests/e2e/app.spec.ts tests/e2e/qa.spec.ts
```

[docs/QA_REVIEW.md](docs/QA_REVIEW.md) records the issues found during review and how each was fixed.

## Known limitations

- Simplified analytics, not accounting software: there is no general ledger and no audit trail, and reports are unaudited.
- Income is budgeted only as a total. Individual income lines have no budget.
- Comparisons go back one month only. There is no prior-year view.
- CSV import only. Excel files must be saved as CSV first.
- No accounts or shared data. Imported files stay in the browser's `localStorage`, unencrypted.
- Delinquent account counts in the demo data are estimated from balances.

[docs/QA_REVIEW.md](docs/QA_REVIEW.md#remaining-limitations) lists further edge cases.

## Data

All data in this repository is synthetic. The six buildings, their unit counts and their financial figures are fictional. They are produced by a seeded script (`npm run generate:data`), and their assumptions are documented in [docs/DATASET.md](docs/DATASET.md). BoroughLedger is not affiliated with any property management company.

## Development

BoroughLedger was developed using Claude Code for AI-assisted implementation, testing, and iteration, with a focus on applying financial concepts to practical property management workflows.

## Credits

[Recharts](https://recharts.org) (MIT), the [Public Sans](https://public-sans.digital.gov) font (SIL OFL) and [Papa Parse](https://www.papaparse.com) (MIT). The layout and component patterns (target tiles, stat strip, ranked lists, movement bars) follow the guidelines and examples in [dashboard-design-skill](https://github.com/abdiraimov-otabek/dashboard-design-skill) (MIT). The icons are drawn for this project.
