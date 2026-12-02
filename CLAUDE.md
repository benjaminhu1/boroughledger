# BoroughLedger: notes for Claude Code

Client-side React + TypeScript dashboard (Vite, Tailwind 4, Recharts). No backend.

## Commands
- `npm run dev`: dev server on :5173
- `npm run build`: `tsc --noEmit` then Vite build. Must pass before committing.
- `npm test`: Vitest unit tests in `tests/*.test.ts`
- `npm run test:e2e`: Playwright (builds and serves on :4173); also rewrites `docs/screenshots/`
- `npm run generate:data`: regenerates the demo CSV (deterministic)

## Rules
- All financial math lives in `src/lib/finance.ts` (and thresholds in `src/lib/alerts.ts`). Pages and exports call these functions; do not re-implement calculations in components.
- Favorable variance convention: revenue = actual − budget, expense = budget − actual. Percent = variance ÷ |budget|, null when budget is 0.
- Balances (receivables, operating cash, reserves) are point-in-time: use the latest month per property, never sum months.
- Collection rate is dollar-weighted (sum collected ÷ sum billed).
- Missing optional values are `null` and render as unavailable. Never coerce them to 0.
- Format money and percentages with `src/lib/formatters.ts` (never shows NaN/Infinity).
- Status must never rely on color alone: pair it with text or an icon.
- The demo data is fictional; do not add real building or resident data.
