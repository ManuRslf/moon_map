import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

const photonParis = readFileSync(
  new URL('../src/providers/geocoding/fixtures/photon-paris.json', import.meta.url),
  'utf8',
);

/** Ground elevation (m) the stubbed Open-Meteo returns. */
export const ELEVATION_M = 36;

/** A shared link to Paris (Horizons fixture site). */
export const PARIS = 'lat=48.8566&lon=2.3522&elev=35&place=Paris';

interface Fixtures {
  /** Deterministic network: Photon and Open-Meteo answer from fixtures (tests may re-route). */
  stubbedApis: undefined;
  /** Every test fails on console errors, except ones containing an allowed fragment. */
  allowConsoleError: (fragment: string) => void;
}

export const test = base.extend<Fixtures>({
  stubbedApis: [
    async ({ page }, use) => {
      await page.route('https://photon.komoot.io/**', (route) =>
        route.fulfill({ contentType: 'application/json', body: photonParis }),
      );
      await page.route('https://api.open-meteo.com/v1/elevation**', (route) =>
        route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({ elevation: [ELEVATION_M] }),
        }),
      );
      await use(undefined);
    },
    { auto: true },
  ],
  allowConsoleError: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use((fragment) => allowed.push(fragment));
      expect(errors.filter((e) => !allowed.some((fragment) => e.includes(fragment)))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
