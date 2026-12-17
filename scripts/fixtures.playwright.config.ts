import { defineConfig, devices } from '@playwright/test';

/** Runs the hand-run fixture generators in scripts/ (never part of `pnpm e2e`). */
export default defineConfig({
  testDir: '.',
  testMatch: '*.fixtures.ts',
  timeout: 300_000,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
