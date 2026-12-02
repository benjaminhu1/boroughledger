import { defineConfig, devices } from '@playwright/test'

// Set BASE_URL to run the suite against a deployed site instead of a local
// production build, e.g. BASE_URL=https://example.vercel.app npm run test:e2e
const remote = process.env.BASE_URL

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { baseURL: remote ?? 'http://localhost:4173' },
  webServer: remote
    ? undefined
    : {
        command: 'npm run build && npx vite preview --port 4173 --strictPort',
        port: 4173,
        reuseExistingServer: true,
        timeout: 120_000,
      },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
