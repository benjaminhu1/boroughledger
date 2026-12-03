# Architecture

BoroughLedger is a single-page React application with no backend. All parsing, validation and calculation run in the browser. The only persistence is `localStorage`, which holds an imported CSV and the selected filters.

## Layers

```
CSV text ──► csv.ts (Papa Parse) ──► validation.ts ──► MonthlyRecord[]
                                                          │
                                         DataContext (records + filters)
                                                          │
                                       useScope() → records in scope
                                                          │
              finance.ts / alerts.ts / summary.ts / exports.ts (pure functions)
                                                          │
                                  pages → components → charts / tables / CSV
```

| Path | Responsibility |
| --- | --- |
| `src/types/finance.ts` | `MonthlyRecord` (one building, one month), field groups, `Period`, `FinancialAlert` |
| `src/lib/schema.ts` | Required, optional, text and signed columns |
| `src/lib/csv.ts` | Parsing, CSV output (`toCsv`), downloads, blank template |
| `src/lib/validation.ts` | Row-level validation and conversion to typed records |
| `src/lib/finance.ts` | All financial calculations |
| `src/lib/alerts.ts` | Threshold rules and `THRESHOLDS` |
| `src/lib/summary.ts` | Rule-based written management summary |
| `src/lib/exports.ts` | Property summary and statement CSVs |
| `src/lib/coverage.ts` | Text describing buildings with missing months |
| `src/lib/theme.ts` | Light, dark or system theme: sets `data-theme` on `<html>` and remembers the choice (`public/theme-init.js` applies it before the app loads, since the CSP allows no inline script) |
| `src/lib/formatters.ts` | Currency, percent and month formatting; every negative number in accounting parentheses |
| `src/state/DataContext.tsx` | Active dataset, filters, persistence, `useScope` |
| `src/pages/` | One component per view (seven routes plus a not-found page) |
| `src/components/` | Layout, target tiles and stat strip, tables, charts, alerts panel, UI primitives, the app's own icon set |
| `src/index.css` | Design tokens: every colour defined once as a `light-dark()` pair, switched by `color-scheme` |

## Data model

One row is one building in one month (`YYYY-MM`). It has:

- **Identity:** ID, name, borough, Cooperative or Condominium, and units.
- **Income:** five income lines and one total income budget.
- **Expenses:** seven expense categories, each with an actual and a budget.
- **Collections:** charges billed and current charges collected.
- **Optional balances:** receivable aging buckets, delinquent accounts, operating account, reserve fund and reserve minimum.
- **Optional flow:** capital expenditures.

Optional values that are missing are stored as `null`, never `0`. The full column list and the demo data assumptions are in [DATASET.md](DATASET.md).

## Import and validation

1. `DataPage` reads the file with `file.text()`. It rejects non-CSV and Excel files, and anything over 5 MB.
2. `parseFinancialCsv` runs Papa Parse with normalized headers, then calls `validateRows`.
3. `validateRows` checks:
   - required columns and blank required cells;
   - numbers, accepting `$`, commas and accounting parentheses;
   - months, in `YYYY-MM`, `YYYY-MM-DD` or `M/YYYY` form;
   - the property type, including aliases;
   - negative amounts, which are allowed only for the operating account;
   - unit counts;
   - aging buckets, which must be all present or all blank and must reconcile with `total_receivables`;
   - duplicate property-month rows;
   - consistent name, borough, type and units for each property.

   Collections above billed charges and income lines that don't match the property type raise warnings. They don't block the import.
4. Errors carry the spreadsheet row number. They are sorted with file-level problems first, then by row. A file with any error is not loaded.

The bundled demo CSV goes through the same parser and validator at startup.

## State and filters

`DataContext` holds the records, the selected property (`'all'` or an ID) and the period (`{ month, mode: 'month' | 'ytd' }`). Stored filters are checked for shape before use, and a corrupt saved dataset falls back to the demo.

`useScope()` derives everything a page needs:

- the months in the period;
- the records for the selected property, and for that property within the period;
- labels for the scope and period;
- `gaps`, the buildings missing months in the period.

Pages pass these records to the finance functions inside `useMemo`, so changing a filter recalculates every figure, chart and flag.

## Financial calculations (`src/lib/finance.ts`)

- **Building blocks:** `operatingIncome` and `operatingExpenses` sum their columns. `budgetedOperatingExpenses` sums the budget columns.
- **Variance:** `revenueVariance` is actual − budget, and `expenseVariance` is budget − actual, so a positive number means better than budget. `variancePercent` divides by |budget| and returns `null` when the budget is 0.
- **Collection rate:** `collectionRate` is collected ÷ billed. `summarize` sums dollars across buildings before dividing, so it is dollar-weighted.
- **`summarize(records, periodEnd)`:**
  - Adds up the flows (income, expenses, budgets, billed, collected and capital expenditures) for any set of records.
  - Computes surplus, margin, the variances and the collection rate.
  - When no budget is loaded, `hasBudget` is false and `surplusVariance` is `null`.
  - Capital expenditures are reported separately and never deducted from operating surplus.
- **Balances:** `aggregateBalances` treats receivables, cash and reserves as point-in-time figures. It takes each building's latest month in scope and sums across buildings, never across months. Each figure also records which buildings didn't report it.
- **Breakdowns and series:** `summarizeByProperty` and `monthlySeries` feed the tables and charts.
- **Coverage:** `coverageGaps` lists buildings missing months in the period. Their absent months are excluded from totals and disclosed on screen and in exports.

Charts, tables, alerts, the written summary and CSV exports all call these functions. Components do not recalculate anything.

## Alerts (`src/lib/alerts.ts`)

Each building's period summary is checked against fixed thresholds:

| Rule | Condition | High severity |
| --- | --- | --- |
| Expenses over budget | more than 10% over | more than 20% over |
| Operating deficit | surplus below 0 | always |
| Income below budget | more than 5% under | more than 10% under |
| Low collection rate | below 95% | below 90% |
| Repairs over budget | more than 15% over | more than 40% over |
| Reserve below minimum | reserve below the building's target | always |

Each alert carries the actual value, the comparison value, an explanation and a link to the relevant view. When a budget is zero, the budget rules are skipped.

## Exports and security

- **Exports:** all CSV output goes through `toCsv`. It rounds numbers to cents and prefixes text that starts with `= + - @`, tab or CR with `'`, so a spreadsheet does not run it as a formula.
- **Headers:** `vercel.json` sets a Content-Security-Policy. Because it uses `connect-src 'self'`, the browser blocks any request to another server. The policy also sets `frame-ancestors 'none'`, `nosniff`, `no-referrer` and a Permissions-Policy. `vite preview` serves the same headers, so local browser tests run under them.
- **Error handling:** an error boundary offers a reset to the demo data if a page fails to render.

## Testing

| Suite | Command | Scope |
| --- | --- | --- |
| Unit (Vitest, 74) | `npm test` | Finance functions against a hand-checkable fixture, variance signs, zero budgets, weighted collection rate, balances, coverage gaps, every alert rule at its boundary, CSV validation, export safety, demo-data expectations |
| Browser (Playwright, 37) | `npm run test:e2e` | Navigation, filters, sorting, exports matching the screen, import, refresh, empty states, malformed and duplicate files, mobile layout, theme toggle, security headers, no console errors, screenshots |
| Reconciliation (66 checks) | `npm run reconcile` | Recomputes key figures from the raw CSV without the app's code and compares them with the app and its exports |

Set `BASE_URL` to run the browser suite against a deployed site. Review findings and known edge cases are in [QA_REVIEW.md](QA_REVIEW.md).

## Build and deployment

Vite builds static assets into `dist/`, with Recharts and the React vendor code in separate chunks. Vercel builds from the GitHub `main` branch. `vercel.json` rewrites unknown paths to `index.html` so that client-side routes survive a refresh.
