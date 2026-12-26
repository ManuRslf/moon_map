import { defineConfig, devices } from '@playwright/test';

/** Another one when 4173 is taken: `E2E_PORT=4199 pnpm e2e`. */
const PORT = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // Deliberately not UTC and not Europe: the app must never use the browser's own time zone.
    timezoneId: 'Pacific/Auckland',
    locale: 'en-GB',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // Always build and serve fresh: reusing a running server can silently test a stale build.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
