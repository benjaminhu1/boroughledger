# Demo dataset

`src/data/demo-data.csv` (also served as `public/sample-data.csv`) holds 66 rows: six fictional buildings × January–November 2026, one row per building per month. It is produced by `scripts/generate-demo-data.ts` using a seeded random number generator, so `npm run generate:data` always writes the same file.

All names and numbers are fictional. Nothing was scraped or taken from real buildings.

## Buildings

| ID | Name | Borough | Type | Units |
| --- | --- | --- | --- | --- |
| LNX | Lenox Court | Manhattan | Cooperative | 48 |
| RVH | Riverside House | Manhattan | Condominium | 72 |
| HMT | Hamilton Terrace | Manhattan | Cooperative | 36 |
| PKV | Parkview Commons | Brooklyn | Condominium | 96 |
| AST | Astoria Gardens | Queens | Cooperative | 54 |
| HHR | Hudson Heights Residence | Manhattan | Condominium | 64 |

## Columns

Required: `property_id, property_name, borough, property_type, total_units, month`, then the income columns `maintenance_charges_income, common_charges_income, parking_storage_income, laundry_income, other_operating_income`, then `budgeted_operating_income`. Each of the seven expense categories has an actual and a budget column (`payroll_expense` / `payroll_budget`, and likewise for `utilities`, `repairs_maintenance`, `insurance`, `property_tax`, `management_fee` and `administrative`). Last come `charges_billed` and `current_charges_collected`.

Optional: `receivables_0_30, receivables_31_60, receivables_61_90, receivables_over_90, total_receivables` (used only to check the buckets), `delinquent_accounts, operating_account_balance, reserve_fund_balance, minimum_reserve_target, capital_expenditures`.

## Modeling assumptions

- **Income** is recognized when billed. Co-ops bill maintenance and condos bill common charges, priced per unit. Parking/storage is billed to residents; laundry and other income come from vendors and fees.
- **Property tax:** co-ops pay the building's real estate taxes. Condo unit owners are taxed directly, so condo property tax and its budget are $0, which exercises the "N/A when budget is zero" rule. Lenox Court's co-op abatement credit is 4% larger than budgeted.
- **Expense budgets** scale with unit count. Utilities follow a heating season (highest in January–February). Actuals start at budget with small seeded noise.
- **Built-in events:** snow-removal overtime in January–February, a cold February, a July insurance renewal (12% above budget at Astoria Gardens, Hamilton Terrace and Riverside House; re-bid 2–4% below budget at Hudson Heights, Lenox Court and Parkview), a July roof leak at Parkview, and a November elevator repair at Riverside House. Hamilton Terrace has rising repairs from September and legal fees on arrears in November. Astoria Gardens loses a garage tenant in September and an expected sublet fee in November.
- **Collections:** each building has a typical in-month collection rate (Hamilton Terrace's declines through the fall). Unpaid charges roll through the aging buckets each month, with a fixed share recovered from each bucket (62%, 42%, 28%, 7%).
- **Cash:** the operating account rises with collections, recovered arrears and vendor income, and falls with expenses and a fixed monthly transfer to reserves.
- **Reserves** earn about 0.25% a month, receive the transfer and pay for capital projects (Hamilton Terrace façade work under Local Law 11, a Lenox Court roof, a Parkview boiler conversion, and others).
- **Delinquent accounts** are estimated as balances 31+ days old divided by the average monthly charge.

## November 2026 story (default view)

The default month is designed to show the alert system working: Riverside House is over budget on repairs and total expenses, Hamilton Terrace runs a deficit with low collections and reserves under its minimum, Astoria Gardens has an income shortfall and a small deficit, and Parkview Commons is clean. The other three buildings come in better than budget (Hudson Heights +$297, Lenox Court +$822, Parkview +$930), so the portfolio shows a realistic mix rather than every building missing. `tests/demo-data.test.ts` checks this.
