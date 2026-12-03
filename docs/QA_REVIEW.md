# QA and financial review

A review of BoroughLedger from the perspective of a QA engineer and a financial controller. The aim was to break the app, recalculate the numbers independently, and check that every figure and statement on screen holds up. The fixes and their regression tests are in commit `93f9949`.

## How it was checked

- **Independent recalculation.** `npm run reconcile` (`scripts/reconcile.ts`) reads the demo CSV with plain string splitting, without the app's parser or finance code. It recomputes income, expenses, variances, surplus, margin, the dollar-weighted collection rate, latest-month balances and capital spending. It does this for the November portfolio, the year to date, Hamilton Terrace for November and Astoria Gardens for the year to date. It then compares those figures with the app's functions, both CSV exports and the alert list. All 66 checks agree to the cent.
- **Screen vs. file.** Browser tests download the overview report and the statement, then check that the on-screen KPIs and statement rows match the downloaded figures.
- **Adversarial browser tests** (`tests/e2e/qa.spec.ts`, 21 tests) cover:
  - Malformed imports: an empty file, headers only, non-tabular text, a missing column, non-numeric and negative amounts, blank required cells, extra fields, `.txt` and `.xlsx` files.
  - Duplicate property-month rows.
  - A file saved by Excel: BOM, CRLF line endings and quoted `$` amounts.
  - Zero budgets, a building missing a month, an empty selection, and a formula-injection attempt.
  - Behaviour after a refresh, corrupt `localStorage`, the mobile drawer on every page, and the production security headers.
- **Console hygiene.** Every browser test fails if the console logs an error. The suite runs against the production build, with the production Content-Security-Policy applied.

## Problems found and fixed

| # | Severity | Problem | Fix |
|---|---|---|---|
| 1 | High | **Missing data was silent.** If a building had no row for the selected month, it dropped out of the portfolio totals, rates, balances and flags, and nothing said so. A portfolio could look smaller and healthier than it was. | `coverageGaps()` finds buildings missing months in the period. An "Incomplete data" notice now appears on Overview, Reports, Budget, Collections and the property page. Both CSV exports carry the same disclosure: missing buildings are listed with blank figures, never zeros. |
| 2 | High | **No budget was treated as a $0 budget.** A building with no budget loaded showed its whole surplus as a favorable "vs budget" variance. A deficit could also rank as the "largest adverse variance". | `Summary.hasBudget` was added. `budgetedSurplus` and `surplusVariance` are `null` when there is no budget, and the screens show "No budget". |
| 3 | High | **CSV formula injection.** An imported property name such as `=HYPERLINK(...)` was written into exports as a live spreadsheet formula. | `toCsv` now prefixes text that starts with `= + - @`, tab or CR with `'`. Numbers stay numeric. |
| 4 | Medium | **Misleading surplus variance %.** The budget table and the statement divided the surplus variance by a small budgeted surplus, showing figures like (3,464%). The CSV export already omitted it. | The surplus % is no longer shown on screen, so the screen matches the export. The sign-convention note explains why. |
| 5 | Medium | **Management summary named the wrong driver.** It always attributed a building's shortfall to its largest expense overrun, even when an income shortfall was larger. | The summary now compares the income shortfall with the largest overrun and names whichever is bigger, with the dollar amount. |
| 6 | Medium | **Import root cause hidden.** With a missing column, every row also failed as "too many fields". Those errors were listed first, in reverse order, and the real cause fell past the 40-error display limit. | Errors are sorted with file-level problems first, then by row. Papa Parse's delimiter-guess message is dropped as noise. |
| 7 | Medium | **Reserve ratio with partial coverage.** "x% of minimum" could compare reserves and minimums reported by different sets of buildings. | The ratio is shown only when every building reports both figures, and it is labelled "of combined minimum". |
| 8 | Low | **Storage-full imports.** If `localStorage` was full, an import silently wasn't saved, and an older saved import could reappear on refresh. | The stale copy is removed, and the success message says the file will be gone after a refresh. |
| 9 | Low | A crash in any page would blank the whole app. | An error boundary shows a "Reset to demo data" recovery screen. |
| 10 | Low | The same property ID could change borough between rows without an error. | Borough was added to the per-property consistency check. |
| 11 | Low | Negative numbers had three formats: `-6.6%`, `−$4,434` and `($4,306)`, sometimes in one card. | Every negative amount, percentage and point gap now uses accounting parentheses (`(6.6%)`, `($4,434)`, `(1.2 pts)`), and rounding never shows `($0)` or `(0.0%)`. A test checks that no formatter emits a minus or plus sign. |
| 12 | Low | Statement and budget exports could contain floating-point noise such as `0.30000000000000004`. | Every exported number is rounded to cents. |
| 13 | Low | The default month was hardcoded as `2026-11`. | It is derived from the latest month in the demo data. |
| 14 | Hardening | No security headers for deployment. | `vercel.json` sets a Content-Security-Policy. `connect-src 'self'` makes the browser block any outside network call, which backs up the "data never leaves your browser" claim. `frame-ancestors 'none'`, `nosniff`, `no-referrer` and a Permissions-Policy are also set. `vite preview` serves the same headers, so the browser tests run under them. |

## Checked and found correct

- **Variance signs.** Revenue variance is actual − budget; expense variance is budget − actual. Percentages divide by \|budget\| and show N/A when the budget is zero, including all-zero budgets, with no Infinity or NaN anywhere.
- **Collection rate.** It is dollar-weighted for every scope. The reconciliation prints the simple average beside it to show the two differ (for the year to date, 96.63% vs 96.40%).
- **Balances.** The latest month per building is summed across buildings for both month and year-to-date views. The reconciliation ties the receivables to the CSV's own `total_receivables` column.
- **Capital spending.** It is reported separately and never included in operating expenses.
- **Edge cases that already worked.** Duplicate rows, bad months, unsupported property types, negative amounts and blank required cells are rejected with row numbers. Excel BOM and CRLF files import. Corrupt saved state falls back to the demo. Unknown routes and property IDs show not-found pages. Filters persist across refresh on every page.
- **Interactions and data handling.** No button is a placeholder: every export, print, copy, sort, filter and navigation control does something verifiable. The source has no `fetch`, `XMLHttpRequest`, `innerHTML` or `eval`.

## Remaining limitations

- **The CSP is not fully strict.** It allows `'unsafe-inline'` styles, because React style attributes and Recharts use inline styles. Scripts are restricted to `'self'`.
- **Header checks are a snapshot.** The headers were verified through `vite preview` and on the live Vercel site (https://boroughledger.vercel.app). The browser suite passed there 33/33, and Vercel also adds HSTS. Nothing re-checks them automatically after a later deploy.
- **Imported data is stored in plain text.** The file is kept unencrypted in the browser's `localStorage`. Anyone with access to that browser profile can read it. Use "Reset to demo data" on a shared computer.
- **Property IDs are case-sensitive.** `LNX` and `lnx` count as two buildings.
- **Unknown `?property=` IDs are ignored.** An unknown ID in the URL is dropped silently instead of showing a message.
- **The prior-month column has no gap check.** It compares whichever buildings reported last month. The coverage notice covers the selected period only.
- **The combined reserve ratio can hide a shortfall.** A building can be below its own minimum while the portfolio ratio looks fine. The per-building "Reserve below target" flag still catches it.
- **Amount parsing is lenient about commas.** It strips every comma, so a malformed value like `1,2,3` reads as 123. Thousands grouping is not validated.
- **Small category budgets give large percentages.** Variance % can be large for a category with a tiny budget. Only the surplus % is suppressed.
- **Some checks were not run.** Print layout was checked by eye in earlier reviews, not by an automated test. Accessibility was checked through roles, labels and keyboard paths, not with a real screen reader.
- **Collection rates can exceed 100%.** Prepayments are allowed, with an import warning.
