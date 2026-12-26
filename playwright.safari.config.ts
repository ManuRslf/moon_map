import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * The same tests in Safari's engine, the one every browser on an iPhone uses: `pnpm e2e:safari`.
 * Needs `npx playwright install webkit`, or WEBKIT_PATH: a script that starts one.
 */
const executablePath = process.env.WEBKIT_PATH;

export default defineConfig({
  ...base,
  projects: [
    {
      name: 'safari',
      use: {
        ...devices['Desktop Safari'],
        ...(executablePath && { launchOptions: { executablePath } }),
      },
    },
  ],
});
