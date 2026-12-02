# BoroughLedger project walkthrough

A study guide for explaining this project in an interview. The aim is to understand it well enough to answer follow-up questions, not to memorize lines. Each section points at the files to open, so you can check the claims yourself.

One thing first: Claude Code wrote most of this code from the specification you gave it. Be upfront about that. What you can own is the problem framing, the financial rules, reviewing and verifying the logic, and being able to explain every part. This document is built for that.

---

## 1. The problem it solves

A property manager might oversee 30 co-op and condo buildings. Each month, for each building, they get income and expense figures, a budget, a list of who has not paid, and bank balances, usually spread across spreadsheets. The questions a manager or board asks are simple:

- Which buildings are over budget this month, and on what?
- Is anyone running a deficit?
- Are collections slipping anywhere?
- Do reserves still cover the board's minimum?

BoroughLedger answers those from one CSV file. You open the overview, pick a month, see the flags, click into a building, and export a report.

## 2. Why this project

It sits where Finance and CS overlap. The hard part is not the charts; it is getting the accounting right: what counts as operating income, why capital spending is not an operating expense, why you cannot add up bank balances across months, and how to weight a collection rate. Those are judgment calls a finance student should be able to defend.

## 3. Why React and TypeScript

- **React** builds the UI from components (a KPI card, a table, a chart) that re-render when data changes. When you change the month filter, React recalculates and redraws everything that depends on it.
- **TypeScript** adds types. `MonthlyRecord` (`src/types/finance.ts`) describes exactly which fields a row has, and which may be `null`. If code tries to add a possibly-missing reserve balance as if it were a number, the compiler complains. With money, that guard matters.
- **Vite** is the build tool (fast dev server, production bundle). **Tailwind** handles styling with utility classes. **Recharts** draws the charts.

## 4. How the dataset is structured

One row = one building × one month (`src/data/demo-data.csv`, 66 rows). Columns fall into groups:

- Identity: `property_id`, name, borough, type (Cooperative/Condominium), units, `month` (YYYY-MM)
- Income actuals (5 columns) and one total income budget
- Expenses: 7 categories, each with an `_expense` and a `_budget` column
- Collections: `charges_billed`, `current_charges_collected`
- Balances (optional): four receivable aging buckets, operating account, reserve fund, reserve minimum
- Capital expenditures (optional)

The demo data comes from `scripts/generate-demo-data.ts`. It uses a seeded random generator, so the file is identical every run, and it builds in specific events (a November elevator repair at Riverside House, falling collections at Hamilton Terrace) so the alerts have something to find. See `docs/DATASET.md`.

**Check it yourself:** open the CSV in Excel and filter to `2026-11`. Add up Riverside House's seven expense columns and compare with the Overview page for Riverside in November ($70,819).

## 5. How CSV data flows into the app

1. **Upload** (`src/pages/DataPage.tsx`): the file is read with `file.text()` in the browser. Nothing is sent anywhere.
2. **Parse** (`src/lib/csv.ts`): Papa Parse turns the text into an array of row objects keyed by header.
3. **Validate** (`src/lib/validation.ts`): each row is checked for required columns, numbers, dates, property type, negative amounts, duplicates and whether the aging buckets sum to `total_receivables`. Problems are reported with the spreadsheet row number. Blank required values are errors; blank optional values become `null`, never `0`.
4. **Load**: if there are no errors, `importDataset` in `src/state/DataContext.tsx` replaces the active records and saves the CSV text to `localStorage`, so a refresh keeps it.

The bundled demo CSV goes through the same `parseFinancialCsv` function on startup, so the import path runs on every page load.

## 6. How React state drives filters

`DataContext.tsx` holds the app-wide state: the records, the selected property (`'all'` or an ID) and the period (`{ month, mode: 'month' | 'ytd' }`). The header dropdowns call `setPropertyId` and `setMonth`.

Pages call `useScope()`, which works out which months are in the period (`monthsInPeriod`) and filters the records. Each page then passes those records to the finance functions inside `useMemo`, which caches results until the inputs change. Change a filter, the state updates, `useScope` returns new records, and every number and chart recalculates. Nothing is hardcoded, which is why the same page works for one building, the whole portfolio, or an imported file.

## 7. How the financial calculations work

All in `src/lib/finance.ts`, as plain functions with no UI code:

- `operatingIncome`, `operatingExpenses`: sum the relevant columns.
- `summarize(records)`: the workhorse. It sums flows (income, expenses, billed, collected, capex) across all records given, then computes surplus, margin, variances and collection rate.
- **Variance sign convention:** "favorable" is positive. Revenue: actual − budget. Expense: budget − actual. Percent: ÷ |budget|, or `null` (shown as N/A) when the budget is 0.
- **Collection rate** = total collected ÷ total billed. For a portfolio, it sums the dollars first. Averaging percentages would let a small building count as much as a big one (there is a test showing 97.1% vs a wrong 89.5%).
- **Balances** (`aggregateBalances`): receivables and bank accounts are snapshots. For year to date, it takes each building's latest month and adds across buildings, never across months. Adding January's through November's reserve balances would be meaningless.
- **Capital expenditures** are shown separately and not subtracted from the operating surplus. They are paid from reserves.

**Check it yourself:** `tests/fixtures.ts` has a fixture you can do by hand: $100k income, $70k expenses, $65k budget. The surplus is $30k, the margin 30%, and the expense variance −$5,000, which is −5,000 ÷ 65,000 = −7.69%. `tests/finance.test.ts` asserts these numbers.

## 8. How the alert rules work

`src/lib/alerts.ts` loops over each building's summary for the period and applies fixed thresholds:

| Rule | Threshold | Severity |
| --- | --- | --- |
| Expenses over budget | > 10% | high if > 20% |
| Operating deficit | surplus < 0 | high |
| Income below budget | > 5% under | high if > 10% |
| Low collection rate | < 95% | high if < 90% |
| Repairs over budget | > 15% | high if > 40% |
| Reserve below target | reserve < building's minimum | high |

Each alert stores the actual value, the target, an explanation built from the numbers, and a link (e.g. `/collections?property=HMT`). These are rules, not AI or predictions, and the UI labels them "automated financial flags". The tests check the boundary cases: exactly 10% over budget does not flag, and 10.002% does.

## 9. How charts get their data

Charts are presentation only. For example, `OverviewPage` calls `monthlySeries(records, trailingMonths(month, 6))`, which runs `summarize` once per month, and passes the result to `IncomeExpenseChart`. The donut gets `summary.expenses`. Because charts, tables and exports all read from `summarize`, they always agree. Each chart also renders a hidden HTML table of the same numbers for screen readers.

## 10. How it was tested

- **Unit tests (Vitest, 71 tests):** the finance functions, every alert rule, CSV validation errors, and a check that the demo data raises the intended flags and that the portfolio total equals the sum of the buildings. Run `npm test`.
- **Browser tests (Playwright, 36 tests, 21 of them adversarial QA tests):** they open the real app in Chromium and check that filters change the numbers, sorting works, links and flags navigate, exports download valid CSVs, imports load and survive a refresh, bad files show row errors, mobile has no sideways scrolling, and the console stays error-free. Run `npm run test:e2e`.
- **Independent reconciliation:** `npm run reconcile` recomputes the key figures from the raw CSV with plain string splitting and compares them with the app and its exports (66 checks).
- **QA review:** Claude Code reviewed the app as a QA engineer and financial controller would. It found and fixed silent gaps when a building is missing a month, a "$0 budget" treated as a real budget, CSV formula injection, a misleading surplus %, and a summary sentence that blamed the wrong cause. See `docs/QA_REVIEW.md`.
- Screenshots at desktop, tablet and phone sizes were reviewed by eye. That review found real bugs: a chart captured mid-animation, a 244px mobile overflow caused by a screen-reader label escaping a scroll container, and a clipped status column. All were fixed.

## 11. Where Claude Code helped

Claude Code generated the project structure, the components, the finance functions, the synthetic data generator, the tests and these docs from a detailed specification. It also ran the tests and browser checks and fixed the problems it found. Be honest about this in interviews. A good framing is: "I specified the financial rules and the product, used Claude Code to build it, and then verified the logic with tests and by hand."

## 12. What needs human financial judgment

- Choosing the thresholds (why 95% collections? why 10% expense variance?). These are reasonable defaults, but a real board might set different ones.
- Deciding that operating surplus, not NOI or cap rate, is the right measure for co-ops and condos.
- Recognizing income when billed (accrual) and keeping collections separate.
- Treating capital spending as a reserve item, not an operating expense.
- Deciding that a missing number is "unavailable" rather than zero. Silently using zero would make a building look healthier than it is.
- Interpreting a flag. "Repairs 92% over budget" might be a one-off elevator repair, not a trend.

## 13. Limitations

Simplified analytics, not accounting: no general ledger, no audit trail, no prior-year comparisons, income budgets only as a total, no Excel import, single-user data in the browser, and estimated (not real) delinquent counts in the demo data.

## 14. What I would build next

Prior-year and trailing-twelve-month comparisons; a reserve study projection (will reserves cover the next five years of planned capital work?); a year-end forecast from the year-to-date run rate; Excel import; and a small backend so a management team can share one dataset.

---

## Practice questions

**1. Walk me through the project in one minute.**
It is a dashboard for property managers running NYC co-ops and condos. You upload monthly building financials as a CSV, and it shows portfolio KPIs against budget, flags buildings that break specific rules, and lets you drill into a building, run a variance analysis or export a statement. It is React and TypeScript, entirely in the browser, with unit and browser tests.

**2. How do you calculate the portfolio collection rate, and why that way?**
Sum of current-period payments ÷ sum of charges billed across buildings. Averaging each building's percentage would weight a 36-unit building the same as a 96-unit one. With a $900k building at 99% and a $100k building at 80%, the true rate is 97.1%; the average of the two rates is 89.5%.

**3. Why don't you add up reserve balances across months for year to date?**
A balance is a snapshot at a point in time. Adding January's balance to February's double-counts the same money. For any multi-month view the app uses each building's latest month and adds across buildings only.

**4. What is the difference between an operating expense and a capital expenditure here?**
Operating expenses are recurring costs of running the building (payroll, utilities, repairs). Capital expenditures are larger improvements, such as a roof or façade work, usually paid from reserves. Including them in operating expenses would make the operating surplus look like a deficit in any month with a project, so they are reported on their own line.

**5. Explain your variance sign convention.**
Positive always means better than budget. For income that is actual − budget; for expenses it is budget − actual. So spending $5,000 more than budget shows as −$5,000. Percent variance divides by the absolute budget, and shows N/A when the budget is zero instead of dividing by zero.

**6. When would percent variance be N/A in your data?**
Property tax for condos. Condo unit owners pay property tax directly to the city, so the building's tax budget is $0. The code returns `null` and the UI shows N/A.

**7. How does the alert system work? Is it AI?**
No. It is six fixed rules applied to the calculated numbers per building, for example "operating expenses more than 10% over budget". Each alert stores the actual value, the target and a link. I call them automated flags so nobody mistakes them for predictions.

**8. What happens if someone uploads a file with a blank reserve balance?**
Reserve balance is an optional column, so a blank becomes `null`. The reserve metric then shows "unavailable" or "missing for X" rather than $0, and the reserve alert is skipped for that building. A blank in a required column, like payroll, is an error and the file is not loaded.

**9. How did you make sure the numbers are right?**
All calculations are pure functions in one file, with 71 unit tests, including a hand-calculable fixture and boundary cases for every alert. A test also checks that the portfolio total equals the sum of the buildings. Charts, tables and exports all call the same `summarize` function, so they cannot drift apart.

**10. How does changing the month filter update the whole page?**
The filter lives in React context. Changing it updates state; `useScope` recomputes which records are in the period; each page's `useMemo` re-runs the finance functions on the new records; React re-renders. No values are hardcoded.

**11. Why did you use operating surplus instead of NOI or cap rate?**
Co-ops and condos are owned by their residents and budgeted to roughly break even, with surpluses going to reserves. Investor metrics like cap rate assume a rental property producing a return for an owner, which is not how these buildings work.

**12. What was the hardest bug?**
On a phone-width screen the page scrolled sideways by 244px. It turned out to be a screen-reader-only label inside a table: it is absolutely positioned, so it escaped the table's scroll container. Making the scroll container `position: relative` fixed it, and the browser test now checks every page at 390px wide.

**13. How is user data kept private?**
The CSV is read and processed in the browser. There is no server or API call, and the only storage is the browser's own `localStorage`. The data model is building-level, with no resident names or account numbers.

**14. If a board said "95% collections is too strict for us", how would you change it?**
The thresholds are constants in `src/lib/alerts.ts` (`THRESHOLDS`). The quick fix is to change the number. The better fix is to make it a per-building setting, as the reserve minimum already is.

**15. What would you do differently, or next?**
Add prior-year comparison, because seasonality (heating in winter) makes month-over-month comparisons misleading. After that, a reserve projection against planned capital work, which is what boards worry about most.

**16. What did the QA review catch that the original tests missed?**
The math was right; the problems were in what the numbers implied. If a building had no row for the selected month, it silently dropped out of the totals, so the portfolio looked smaller and healthier. A building with no budget showed its whole surplus as a favorable variance against an implied $0 budget. The fixes were a coverage check with an "Incomplete data" notice (also written into exports) and treating "no budget" as `null` rather than 0. The lesson: test what a reader would conclude, not only the arithmetic.

**17. How much of this did you write yourself?**
Answer honestly. Claude Code generated most of the code from my specification. My part was defining the problem and the financial rules, reviewing the logic, and verifying it with the tests and the hand-checked examples. This walkthrough is how I made sure I understand every piece.
